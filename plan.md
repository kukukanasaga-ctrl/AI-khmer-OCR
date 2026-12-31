# SASTRA AI — review & fix plan (findings 1–36, P0→P4)

Handoff document for continuing the audit work. Written 2026-12-31 after implementing P0 (1–5) and P1 (6–14).

- **Repo:** `C:\Users\USER\Desktop\jap\sastra-main` (git, branch at `83c35d0`; **19 files modified, nothing committed**)
- **Stack:** FastAPI + Python 3.11 backend (`backend/`), React 19 / TS / Redux Toolkit / RTK Query / Vite 8 / Tailwind 3 / Vitest 5 frontend (`frontend/`), 4 locales (km/en/fr/zh)
- **Secrets in the tree — never read or commit:** `backend/.env`, `backend/data/.jwt_secret`, `.env.neon`
- **Approval status:** the user approved **P0 (1–5) + P1 (6–14) only**. P2 (15–25) and P3 (26–36) were **not** approved — get explicit approval before changing code for them.

## Verification commands & baselines

```bash
# frontend
cd frontend && npx tsc -b --force        # must be clean
cd frontend && npx oxlint                # baseline: 9 warnings, 0 errors, 179 files
cd frontend && npx vitest run            # baseline: 30 files, 278/278 passing

# backend
cd backend && python -m pytest -q -p no:cacheprovider
# baseline after P0/P1: 503 passed, 2 skipped, 0 failed
```

Known environment noise (not a regression): on this Windows machine pytest's session teardown raises
`PermissionError: [WinError 5] ... pytest-current` and exits 1 even when every test passed. Judge by the
progress dots / `-p no:cacheprovider` output, not the exit code. `backend/prompts/khmer_linguistics.py:224`
emits a pre-existing `SyntaxWarning` (`"\e"` invalid escape in a LaTeX string).

## Status

| Tier | Findings | State |
| --- | --- | --- |
| P0 | 1–5 | **Done** |
| P1 | 6–14 | **Done** |
| P2 | 15–25 | Not started, **not approved** |
| P3 | 26–36 | Not started, **not approved** |
| P4 | — | Follow-ups found while implementing (see end) |

---

## P0 — done

**1. RAG path traversal + filesystem side effects** — `backend/services/rag_store.py`, `backend/models/schemas.py`
`_doc_dir()` is now pure (no `mkdir`) and rejects any id that is not `^[A-Za-z0-9_-]{1,64}$`; reads go through
`_safe_dir()` and return `None`/`[]`/`False` for bad ids; `create()` is the only writer. `ChatRequest.document_ids`
and `selected_document_ids` carry the same `StringConstraints` pattern (max 50 items). Removed the now-unused
`_meta_path` / `_chunks_path` / `_emb_path` helpers.

**2. RAG retrieval blocked the event loop** — `backend/services/chat_service.py`, `backend/routes/chat.py`
New `ChatService._rag_data()` wraps `retrieve_rag_context` in `asyncio.to_thread`; the stream route also offloads
`_visible_doc_ids`.

**3. Unbounded blocking web search before the first token** — `backend/services/tools.py`, `backend/services/chat_service.py`
`SEARCH_TIMEOUT_SECONDS = 8.0` is passed to Tavily and to `DDGS(timeout=...)` (both signatures verified).
`build_grounding_context` now submits directory/encyclopedia/web to a 6-worker `ThreadPoolExecutor`, collects with
`future.result(timeout=GROUNDING_TIMEOUT_SECONDS)`, and caches per normalized query for
`GROUNDING_CACHE_TTL_SECONDS = 120` (cache cleared at 200 entries). `_add_live_context` runs grounding and news with
`asyncio.gather`.

**4. Search mode ran the pipeline twice** — `backend/services/chat_service.py`, `backend/routes/chat.py`
The stream route no longer pre-retrieves; `execute_stream` owns retrieval, emits `citations` as a metadata dict, and
search mode runs *before* this turn's retrieval/grounding (its `execute_turn` does its own).
**Behavior change to remember:** `execute_turn`'s `attached` no longer contains retrieved passages, so `is_doc` /
`wants_file` now see only user-attached documents — auto-document generation can newly fire in search mode when RAG
documents are selected.

**5. Agent shell allowlist bypass** — `backend/services/agent/shell.py`, `backend/services/agent/toolset.py`, `backend/tests/test_agent.py`
- `npx`, `env`, `find` removed from `DEFAULT_ALLOWED`; a base name containing `/` or `\` is refused.
- `BLOCKED_ARGS` per base, and **every** argv token is scanned (not just `argv[1]`):
  python/python3 `-c -m -i --interactive`; node `-e --eval -p --print -i --interactive --input-type`;
  git `-C -c --git-dir --work-tree --exec-path --config-env --upload-pack --receive-pack`; grep/rg `--pre`.
- git/npm blocked subcommands are matched on any token (`git --no-pager push`, `npm --prefix . install`).
- `stdin=DEVNULL`; stdout/stderr stream to temp files and only head+tail (`MAX_OUTPUT_BYTES = 200_000`) are read back
  before `_truncate`; timeout kills the process tree (`os.killpg` on POSIX, `taskkill /F /T` on Windows).
- Tests: the three `python -c` tests now write a script file; new `test_launchers_and_interpreters_are_blocked` and
  `test_command_has_no_stdin`. `toolset.py`'s `run_command` description no longer advertises `npx`.

---

## P1 — done

**6. Streaming was O(n²) per answer** — `frontend/src/App.tsx`, `ChatContainer.tsx`, `chat/MarkdownContent.tsx`, `chat/CodeBlock.tsx`
Tokens accumulate in `pending` and flush once per `requestAnimationFrame` (flushed on `done` and in `finally`);
`setProcessingStage(null)` fires once on the first token; the lightbox opener is a `useCallback`;
`MarkdownContent` is `memo`-wrapped with a `useMemo`'d `components` object built by a module-level
`markdownComponents(codeAction)` factory; `CodeBlock` memoizes `highlightTokens(code, language)`.

**7. Switching conversations mid-stream corrupted storage** — `frontend/src/App.tsx`, `Sidebar.tsx`, `CommandPalette.tsx`
`streamEpochRef` + `stopStream()` (aborts and invalidates the in-flight stream). `handleSend` and `handleNewChat` call
it; `Sidebar` / `CommandPalette` receive `onStopStream` and call it before replacing the transcript, and restore with a
single `setMessages(conv.messages)` instead of `forEach(addMessage)`. The reader loop and the `finally` block bail out
when the epoch moved, so an old stream can no longer append to, or `persistChat()` over, a newer transcript.

**8. Per-user storage key mismatch** — `frontend/src/App.tsx`
One `userEmail = currentUser?.email?.trim().toLowerCase() || "guest"` now feeds `switchUserChat`,
`switchUserConversations`, `switchUserPins`, `saveConversation` and `resetChat`, matching the slices' own
`getCurrentUserEmail()`.

**9. Editor autosave retried forever** — `frontend/src/features/workspace/editor/EditorView.tsx`, `frontend/src/i18n/translations.ts`
`MAX_SAVE_ATTEMPTS = 5`, `RETRYABLE_STATUSES = {408, 429}` (plus any 5xx and non-numeric RTK statuses); exponential
backoff `2s → 30s` cap; `markUnsaved()` resets the budget on every edit/undo/redo; 409 stays `conflict` and is not
retried; a spinner shows while a retry is pending and a new `saveGaveUp` label (added to the schema + all 4 locales)
replaces "retrying" once the budget is spent. The Save button stays enabled for a manual retry.

**10. `PagePane` forced layout per keystroke** — `frontend/src/features/workspace/editor/PagePane.tsx`
The overflow `useLayoutEffect` deps are now `[width, height, margin]`; measuring happens in the `ResizeObserver`
callback instead of rebuilding the observer on every `page.blocks` change.

**11. Script sanitizer destroyed legitimate content** — `backend/prompts/khmer_linguistics.py`, `backend/routes/chat.py`
Original function kept as `_sanitize_prose`; new `sanitize_unwanted_script(text, user_prompt, *, khmer_context)` only
cleans text that is (or continues) Khmer, and never touches fenced/inline code spans. New `StreamingScriptSanitizer`
holds back a 24-char tail so a phrase split across chunks is still recognised. The route feeds every chunk through it
and flushes once; the second full-answer sanitize pass is gone.

**12. OCR misrouted short visual questions** — `backend/services/chat_service.py`
In `is_ocr_query`, the visual-question check now precedes the `≤3-word → OCR` shortcut.

**13. Auto-image injection was wrong and slow** — `backend/services/chat_service.py`
`_wants_image` requires an explicit visual request via the module-level `VISUAL_REQUEST` regex (English keywords +
Khmer terms), so no image is appended to ordinary explanatory answers and the stream no longer stays open after the text.

**14. Citations / tool calls were lost on streaming paths** — `backend/services/chat_service.py`, `backend/services/provider_manager.py`, `backend/routes/chat.py`
`execute_stream` yields `{"citations": ...}` after retrieval and `{"tool_calls", "citations"}` for search mode;
`ask_stream` is typed `AsyncGenerator[Any, None]`; the route forwards dict chunks as SSE `data:` lines.

---

## P2 — not started, needs approval (polish / a11y / i18n)

Line numbers below are from the **pre-implementation** audit — P0/P1 edits shifted several files
(`App.tsx`, `EditorView.tsx`, `chat.py`, `chat_service.py`, `ChatContainer.tsx`, `CodeBlock.tsx`). Re-locate each
symbol before editing.

**15. ~49 hardcoded English a11y/label strings** — `App.tsx` (scroll button), `chat/CodeBlock.tsx` (Copy/Lines),
`chat/ImageLightbox.tsx`, `chat/MessageActions.tsx`, `ChatTopBar.tsx`, `CommandPalette.tsx`, `Sidebar.tsx`,
`settings/ProfileEditor.tsx`, `editor/EditorView.tsx` (+13 hardcoded JSX strings). The typed 4-locale dictionary
enforces key parity, so add keys to the schema **and** all four locale blocks. Note `saveGaveUp` was added this way.

**16. CommandPalette is not a combobox** — no `aria-activedescendant`, no scroll-into-view for the active row, no focus
trap; its placeholder promises "conversations, files and tools" while files are never searched.

**17. Click-only affordances** — avatar upload is a `<div onClick>` with no role/tabIndex/keyboard handler
(`settings/ProfileEditor.tsx`); `MentionPicker` has no `aria-activedescendant` and silently caps each group at 5.

**18. `window.confirm` / `window.prompt` with hardcoded English** — `editor/EditorView.tsx` (leave-document, rename,
delete) and `editor/ElementsPanel.tsx`.

**19. ChatInput loses typed text three ways** — the transcript overwrites the input; Esc with the `/` picker open wipes
it because `onClose` is `setValue("")`; `maxLength={4000}` truncates with no counter. The textarea is `disabled` while
streaming, so the next message cannot be drafted.

**20. Speech recognition drops the last words** — `hooks/useSpeechRecognition.ts`: `stop()` reads a stale `interim` and
can fire `onResult` twice; `setLang` discards the transcript; the active language (default `km-KH`) is never shown.

**21. Undo is coarse and lossy** — 100 full-document snapshots with one time-based grouping window shared by text and
table edits; the global capture-phase handler also swallows Ctrl+Z/Y/S/B/I/U inside inputs.

**22. Find & replace can't do its job** — `EditorView.tsx`: skips tables, case-sensitive only, cannot match across
inline elements, reports no match count.

**23. NewsPanel background refresh flashes and leaks** — the 15-min interval sets `loading` even when idle or hidden;
`summaryRequests` never evicts successes (unbounded growth, summaries never refresh).

**24. FilesView scales badly** — filters/sorts the whole list per keystroke and refetches *all* files every 2.5s while
one is transcribing; `uploadAll` has no per-file progress; `ensureFolderId()` silently reuses `folders[0]`; the
uploading set breaks on duplicate names.

**25. Editor ref churn** — `blockRef={trackIn(blockEls.current)}` / `pageRef={trackIn(...)}` allocate new closures every
render, so refs detach/attach on each keystroke; panes are not memoized.

---

## P3 — not started, needs approval (hygiene / dead code / observability)

Same stale-line-number warning as P2.

**26. Dead code** — `features/chat/chatApi.ts` `sendMessage` mutation with a broken SSE reader; `ChatContainer` passes a
`provider` prop `MessageBubble` never reads.

**27. Dev checks disabled** — `store.ts` turns off both `serializableCheck` and `immutableCheck`, masking accidental
mutation, while `chatSlice` performs `localStorage` writes inside reducers.

**28. Chat SSE lacks `Cache-Control: no-cache` / `X-Accel-Buffering: no`** — the agent route sets them, `/chat/stream`
does not, so a proxy can buffer the stream.

**29. Non-streaming `/chat` uses `req.image_data`** instead of `req.get_image_data()`, ignoring the `images` alias.

**30. `record_turn` stores full base64 image data URLs per turn** (unbounded DB growth); `session_history` trims by turn
count only with no token budget; the `tokens_used` fallback counts words, badly undercounting Khmer.

**31. `latency_ms` measures only the provider stream** — it excludes document reading, RAG and grounding, so it
understates time-to-first-token.

**32. `embeddings._load()` holds the lock through the whole load and never caches failure** — every request retries the
heavy import when the model is missing.

**33. `rag_store.search` reloads `embeddings.npz` + all of `chunks.jsonl` per document per query**, with no cache and
**no minimum score**, so unrelated chunks are injected as "reference passages"; `chunk_text` returns the whole text as
one chunk when there are no spaces (Chinese documents) and ignores sentence boundaries; `create()` writes
meta/chunks/embeddings non-atomically. (The id validation from P0-1 is already in place here.)

**34. Agent has no wall-clock budget** (24 rounds × 90s ≈ 36 min), `messages` grows with no compaction, same-round tool
calls run sequentially, and the unbounded event queue keeps growing if the client stops reading
(`services/agent/runner.py`).

**35. Agent secret denylist misses `.jwt_secret`** (it exists at `backend/data/.jwt_secret`);
`Workspace.read_text` reads the whole file before slicing; the workspace is a process-wide singleton, so one user's
`POST /api/agent/workspace` changes the root for everyone's in-flight runs.

**36. `document_context` keeps the tail of the conversation but the head of attached documents** — a long attachment's
ending is dropped with no marker, unlike the Files path which marks truncation.

---

## P4 — follow-ups found while implementing

1. **Browser QA is still owed.** P1-6/7/9/10 were verified by `tsc -b`, oxlint and vitest only — nobody has exercised
   them in a browser. Check: streaming smoothness on a long answer, switching conversations mid-stream, new chat
   mid-stream, editor autosave failure/retry/give-up states, overflow marker in `PagePane` after typing.
2. **`prompts/khmer_linguistics.py:224`** — pre-existing `SyntaxWarning` (`"\e"` in a LaTeX string); make it a raw string.
3. **Windows pytest exit code** — the temp-dir teardown failure makes a fully green run exit 1; worth pinning down
   (pytest temp root / symlink cleanup) so CI does not read it as a failure.
4. **`ChatInput` / `ChatContainer` / `CodeBlock`** were touched by P1-6; re-read them before starting P2 items 15, 19, 26.
5. **`saveGaveUp`** is a new i18n key — any new locale must include it.
6. Nothing has been committed. Ask the user before committing or pushing.

## Rules for the next agent

- Do not implement P2/P3 without an explicit go-ahead; the user approved P0+P1 only.
- Re-verify every file:line reference above before editing — the audit predates the P0/P1 changes.
- Keep the verification baselines green (`tsc -b`, oxlint 9 warnings / 0 errors, vitest 278/278, backend pytest 0 failed).
- Do not read or commit `backend/.env`, `backend/data/.jwt_secret`, `.env.neon`.
