"""Bounded command execution for the agent.

The agent needs to *see* failures to diagnose them — run the test suite, the
type checker, the linter. That requires executing commands, which is the single
most dangerous capability in the system, so it is fenced on six sides:

* **Allowlist** — only the base executables in ``ALLOWED_COMMANDS`` may run, and
  the list is configurable via ``AGENT_ALLOWED_COMMANDS``. A base name must be
  bare: ``/usr/bin/python`` is refused, so the allowlist cannot be side-stepped
  by pointing at another binary of the same name.
* **No shell** — arguments are parsed with :func:`shlex.split` and handed to
  ``subprocess`` as a list. There is no shell, so ``;``, ``&&``, ``|``, ``$()``
  and redirection are inert text rather than operators.
* **Argument rules** — an allowlisted base can still be a general-purpose
  interpreter (``python -c``, ``node -e``) or a launcher for a blocked one
  (``git -C``, ``grep --pre``, ``npm exec``), so per-base arguments are refused
  too and *every* token is scanned, not just the first.
* **Confined cwd** — commands run inside the workspace root (or a subdirectory
  of it), never elsewhere on the machine.
* **Timeout** — every command is killed after ``AGENT_COMMAND_TIMEOUT`` seconds,
  together with the processes it started.
* **Output cap** — stdout/stderr stream to disk and only a bounded head and
  tail are read back, so a runaway command cannot exhaust memory.
"""
from __future__ import annotations

import asyncio
import logging
import os
import shlex
import shutil
import signal
import subprocess
import tempfile
from dataclasses import dataclass
from typing import Dict, List, Optional, Set

from config import settings
from services.agent.workspace import Workspace, WorkspaceError

logger = logging.getLogger("cambo.agent.shell")

# Base executables the agent may invoke. Deliberately read-and-verify oriented:
# build, test, lint, inspect. No package installs, no network fetches, no
# process control, and nothing that mutates git history.
#
# Absent on purpose: `npx` (downloads and executes any package), `env` (runs any
# other command, and prints the environment), `find` (`-exec` runs anything).
DEFAULT_ALLOWED = {
    # Python
    "python", "python3", "pytest", "ruff", "mypy", "flake8", "black", "isort",
    # JS/TS
    "node", "npm", "yarn", "pnpm", "tsc", "eslint", "vitest", "jest",
    # inspection
    "git", "ls", "cat", "head", "tail", "wc", "grep", "rg", "file",
    "which", "pwd", "date", "echo", "diff", "tree", "du", "stat",
}

# Arguments that turn an allowlisted base into something else: an interpreter
# that takes code on the command line, or a wrapper that launches another
# program or leaves the workspace.
BLOCKED_ARGS: Dict[str, Set[str]] = {
    "python": {"-c", "-m", "-i", "--interactive"},
    "python3": {"-c", "-m", "-i", "--interactive"},
    "node": {"-e", "--eval", "-p", "--print", "-i", "--interactive", "--input-type"},
    "git": {
        "-C", "-c", "--git-dir", "--work-tree", "--exec-path", "--config-env",
        "--upload-pack", "--receive-pack",
    },
    "grep": {"--pre"},
    "rg": {"--pre"},
}

# git subcommands that mutate history or talk to a remote stay blocked even
# though `git` itself is allowed.
GIT_BLOCKED_SUBCOMMANDS = {
    "push", "reset", "rebase", "clean", "checkout", "switch", "restore",
    "commit", "merge", "cherry-pick", "revert", "stash", "filter-branch",
    "remote", "submodule", "config", "gc", "prune", "am", "apply",
}

# npm/yarn/pnpm subcommands that install or publish stay blocked.
NPM_BLOCKED_SUBCOMMANDS = {
    "install", "i", "add", "remove", "uninstall", "publish", "link",
    "update", "upgrade", "audit", "exec", "create", "init",
}

MAX_OUTPUT_CHARS = 12_000
# Bytes read back from a command's output files. Far more than the model ever
# sees, but bounded so a command printing gigabytes cannot exhaust memory.
MAX_OUTPUT_BYTES = 200_000


@dataclass
class CommandResult:
    command: str
    exit_code: int
    stdout: str
    stderr: str
    duration_ms: float
    timed_out: bool = False

    @property
    def ok(self) -> bool:
        return self.exit_code == 0 and not self.timed_out

    def to_model_text(self) -> str:
        """Render for the model: status line, then whichever streams have content."""
        head = (
            f"$ {self.command}\n"
            f"exit={self.exit_code}"
            f"{' (TIMED OUT)' if self.timed_out else ''} "
            f"({self.duration_ms:.0f}ms)\n"
        )
        body = ""
        if self.stdout.strip():
            body += f"\n--- stdout ---\n{self.stdout.strip()}\n"
        if self.stderr.strip():
            body += f"\n--- stderr ---\n{self.stderr.strip()}\n"
        if not body:
            body = "\n(no output)\n"
        return head + body

    def to_dict(self) -> dict:
        return {
            "command": self.command,
            "exit_code": self.exit_code,
            "stdout": self.stdout,
            "stderr": self.stderr,
            "duration_ms": self.duration_ms,
            "timed_out": self.timed_out,
            "ok": self.ok,
        }


def allowed_commands() -> set[str]:
    configured = (getattr(settings, "agent_allowed_commands", "") or "").strip()
    if not configured:
        return set(DEFAULT_ALLOWED)
    return {c.strip() for c in configured.split(",") if c.strip()}


def _truncate(text: str) -> str:
    if len(text) <= MAX_OUTPUT_CHARS:
        return text
    half = MAX_OUTPUT_CHARS // 2
    return (
        text[:half]
        + f"\n\n…[{len(text) - MAX_OUTPUT_CHARS:,} chars truncated]…\n\n"
        + text[-half:]
    )


def validate(command: str) -> List[str]:
    """Parse and authorise a command, returning its argv. Raises if refused."""
    if not command or not command.strip():
        raise WorkspaceError("Empty command.")

    try:
        argv = shlex.split(command)
    except ValueError as e:
        raise WorkspaceError(f"Could not parse command: {e}") from None

    if not argv:
        raise WorkspaceError("Empty command.")

    # shlex keeps these as literal argv entries rather than operators, but their
    # presence means the model expected a shell — tell it plainly that it has none.
    for token in argv:
        if token in {"&&", "||", ";", "|", ">", ">>", "<", "&"}:
            raise WorkspaceError(
                "Shell operators are not available — commands run without a shell. "
                "Issue one command per call."
            )

    base = argv[0]
    if "/" in base or "\\" in base:
        raise WorkspaceError(
            "Name the executable itself, not a path to it — "
            "'python' rather than '/usr/bin/python'."
        )

    permitted = allowed_commands()
    if base not in permitted:
        raise WorkspaceError(
            f"Command '{base}' is not allowed. Permitted: "
            f"{', '.join(sorted(permitted))}"
        )

    # Every token is checked, not just the first: a global flag can carry the
    # real subcommand past position 1 (`git -C .. push`, `npm --prefix . install`).
    for token in argv[1:]:
        name = token.split("=", 1)[0]
        if token in BLOCKED_ARGS.get(base, ()) or name in BLOCKED_ARGS.get(base, ()):
            raise WorkspaceError(
                f"'{token}' is not allowed with {base} — it would run code or a "
                "command the allowlist does not cover. Write a file and run that, "
                "or ask the user to run it."
            )

    if base == "git":
        for token in argv[1:]:
            if token in GIT_BLOCKED_SUBCOMMANDS:
                raise WorkspaceError(
                    f"'git {token}' is blocked — the agent may inspect the repository "
                    "but never mutate it. Propose file edits instead."
                )

    if base in {"npm", "yarn", "pnpm"}:
        for token in argv[1:]:
            if token in NPM_BLOCKED_SUBCOMMANDS:
                raise WorkspaceError(
                    f"'{base} {token}' is blocked — the agent may not install or publish "
                    "packages. Ask the user to run it themselves if a dependency is missing."
                )

    return argv


def _read_capped(path: str) -> str:
    """A command's output from disk: all of it when small, head and tail when not."""
    try:
        size = os.path.getsize(path)
    except OSError:
        return ""
    with open(path, "rb") as f:
        if size <= MAX_OUTPUT_BYTES:
            return f.read().decode("utf-8", errors="replace")
        half = MAX_OUTPUT_BYTES // 2
        head = f.read(half)
        f.seek(size - half)
        tail = f.read(half)
    return (
        head.decode("utf-8", errors="replace")
        + f"\n\n…[{size - 2 * half:,} bytes truncated]…\n\n"
        + tail.decode("utf-8", errors="replace")
    )


def _kill_tree(proc: asyncio.subprocess.Process) -> None:
    """Kill the command and everything it started — `npm test` also runs node."""
    try:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=5,
            )
        else:
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
    except (OSError, subprocess.SubprocessError):
        pass
    try:
        proc.kill()
    except ProcessLookupError:
        pass


async def run_command(
    ws: Workspace,
    command: str,
    cwd: Optional[str] = None,
    timeout: Optional[float] = None,
) -> CommandResult:
    """Execute an allowlisted command inside the workspace."""
    argv = validate(command)
    workdir = ws.resolve(cwd, must_exist=True) if cwd else ws.root
    if not workdir.is_dir():
        raise WorkspaceError(f"cwd is not a directory: {cwd}")

    limit = timeout or float(getattr(settings, "agent_command_timeout", 90.0))
    loop = asyncio.get_event_loop()
    started = loop.time()

    logger.info("agent exec: %s (cwd=%s)", command, workdir)

    # Output goes to disk rather than a pipe: a command that prints without
    # bound cannot then fill memory while we wait for it to exit.
    tmp = tempfile.mkdtemp(prefix="cambo-agent-")
    try:
        out_path = os.path.join(tmp, "stdout")
        err_path = os.path.join(tmp, "stderr")
        with open(out_path, "wb") as out_f, open(err_path, "wb") as err_f:
            proc = await asyncio.create_subprocess_exec(
                *argv,
                cwd=str(workdir),
                # Nothing to read from: a command that waits on stdin must fail,
                # not hang until the timeout or eat the server's own stdin.
                stdin=asyncio.subprocess.DEVNULL,
                stdout=out_f,
                stderr=err_f,
                **({"start_new_session": True} if os.name != "nt" else {}),
            )
            timed_out = False
            try:
                await asyncio.wait_for(proc.wait(), timeout=limit)
            except asyncio.TimeoutError:
                timed_out = True
                _kill_tree(proc)
                await proc.wait()

        stdout = _read_capped(out_path)
        stderr = _read_capped(err_path)
    finally:
        # A surviving grandchild may still hold the files; losing the temp
        # directory must never cost us the result.
        shutil.rmtree(tmp, ignore_errors=True)

    duration = (loop.time() - started) * 1000
    return CommandResult(
        command=command,
        exit_code=proc.returncode if proc.returncode is not None else -1,
        stdout=_truncate(stdout),
        stderr=_truncate(stderr),
        duration_ms=duration,
        timed_out=timed_out,
    )
