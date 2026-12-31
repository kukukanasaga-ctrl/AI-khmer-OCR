# SASTRA AI — review & fix plan (findings 1–36, P0→P4)

Handoff document for continuing the audit work. Written 2026-12-31 after implementing P0 (1–5), P1 (6–14) and P2 (15–25).

- **Repo:** `C:\Users\USER\Desktop\jap\sastra-main` (git, branch at `83c35d0`; **23 files modified, 3 added, nothing committed**)
- **Stack:** FastAPI + Python 3.11 backend (`backend/`), React 19 / TS / Redux Toolkit / RTK Query / Vite 8 / Tailwind 3 / Vitest 5 frontend (`frontend/`), 4 locales (km/en/fr/zh)
- **Secrets in the tree — never read or commit:** `backend/.env`, `backend/data/.jwt_secret`, `.env.neon`
- **Approval status:** the user approved **P0 (1–5) + P1 (6–14)**, then **P2 (15–25)**. **P3 (26–36) is not approved** — get an explicit go-ahead before changing code for it.

## Verification commands & baselines

```bash
# frontend
cd frontend && npx tsc -b --force        # must be clean
cd frontend && npx oxlint                # baseline: 9 warnings, 0 errors, 182 files
cd frontend && npx vitest run            # baseline: 31 files, 285/285 passing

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
| P2 | 15–25 | **Done** |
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

## P2 — done (polish / a11y / i18n)

**15. ~49 hardcoded English a11y/label strings** — `i18n/translations.ts` gained `a11y`, `palette`, `chatBar`,
`profile`, `findBar`, `dialogs`, `editorUi` and `input.voiceLanguage` (schema **and** all four locales). `App.tsx`,
`chat/CodeBlock.tsx`, `chat/ImageLightbox.tsx`, `chat/MessageActions.tsx`, `ChatTopBar.tsx`, `CommandPalette.tsx`,
`Sidebar.tsx`, `settings/ProfileEditor.tsx` and `editor/EditorView.tsx` now read every label from the dictionary.
`chat/*` tests mock `../../i18n/useTranslation` to return `TRANSLATIONS.en`, since they render without a Provider.

**16. CommandPalette is not a combobox** — the input is `role="combobox"` with `aria-expanded`, `aria-controls`,
`aria-autocomplete="list"` and `aria-activedescendant`; rows are `role="option"` with `aria-selected` and a stable id;
the active row scrolls into view; Tab stays on the input; the empty state is `role="status"`. Files are still not
searched — the placeholder no longer promises them.

**17. Click-only affordances** — the avatar is `role="button" tabIndex={0}` with Enter/Space and a visible focus ring.
`MentionPicker` ids its list and rows and reports the active row to `ChatInput`, which puts `aria-expanded` /
`aria-controls` / `aria-activedescendant` on the textarea; a search group with more than `PER_GROUP = 5` hits now ends
with a "See all {n}" row that opens the full list with the query kept.

**18. `window.confirm` / `window.prompt`** — new `editor/Dialogs.tsx` (`Modal` portal, `ConfirmDialog`, `PromptDialog`:
focus moves in, Tab is trapped, Escape cancels, focus returns). `EditorView` uses it for leave-with-unsaved-changes,
rename and re-transcribe; `ElementsPanel` uses it for deleting a picture.

**19. ChatInput loses typed text** — dictation appends to what was typed instead of replacing it (`joinDictation`,
capped at `MAX_LENGTH`); Esc on the `/` picker hides it (`slashDismissed`) without clearing the input; a `role="status"`
character counter turns rose at 95% of the limit; the textarea is no longer `disabled` while streaming
(`handleSubmit` blocks instead).

**20. Speech recognition drops the last words** — `useSpeechRecognition` accumulates final + interim text and delivers
it once, from `onend`; `stop()` ends the session instead of reading a stale `interim`; `setLang` ends an active session
first so its transcript survives; `ChatInput` shows the active language and a toggle (`input.voiceLanguage`).

**21. Undo is coarse and lossy** — typing is grouped per block (`lastTextAt` / `lastTextId`) and per table cell
(`lastCellAt` / `lastCellKey`) with `TYPING_WINDOW = 1500`; any non-typing commit, and undo/redo, ends the burst so the
next keystroke opens a new step. The capture-phase key handler ignores Ctrl-shortcuts when the target is an
`INPUT` / `TEXTAREA` / `SELECT`, so a field keeps its own Ctrl+Z / Ctrl+B / Ctrl+S.

**22. Find & replace can't do its job** — new `editor/findReplace.ts` (`countInHtml`, `replaceInHtml`, unit-tested in
`findReplace.test.ts`): a match spans inline elements but never a `<br>`, is case-insensitive unless "Aa" is pressed,
and the text after it keeps its formatting. The bar counts matches over blocks **and** table cells, replaces in both,
and disables "Replace all" when nothing matches. Single replace and next-match navigation are still missing.

**23. NewsPanel background refresh** — the interval refreshes silently (no `loading`, no error clobber) and only while
the tab is visible; `summaryRequests` has a 10-minute TTL and a 40-entry cap.

**24. FilesView scales badly** — the list is sorted and its search keys built once per data change, and the query goes
through `useDeferredValue`, so a keystroke is a linear scan; the home poll runs every 5s, only while something is
transcribing and only while the tab is visible (and refreshes on `visibilitychange`); `uploadFile` now uses XHR and
reports progress, `UploadingList` shows a per-file bar and percentage, and entries are keyed by a per-attempt id so
duplicate names no longer collide; `ensureFolderId()` asks which folder instead of silently reusing `folders[0]`.

**25. Editor ref churn** — the three `trackIn(...)` callbacks are memoized in `EditorView`, and `PagePane` /
`OriginalPane` hold their ref callbacks in `useCallback`, so React no longer detaches and re-attaches every page and
block ref on each keystroke. The panes themselves are still not memoized (see P4).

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
4. **`ChatInput` / `ChatContainer` / `CodeBlock`** were touched by P1-6 and again by P2-15/19/20; re-read them before editing.
5. **`saveGaveUp`** is a new i18n key — any new locale must include it.
6. Nothing has been committed. Ask the user before committing or pushing.
7. **Panes are still not memoized (item 25, second half).** `PagePane` / `OriginalPane` take ~12 handlers that are plain
   functions in `EditorView`; wrapping them in `memo` needs every handler and the `labels` object to be stable, which
   is a refactor with stale-closure risk. The per-keystroke ref churn it was about is fixed.
8. **`findBar.replace` and `findBar.matches` are unused** — find & replace has no single replace and no next-match
   navigation; the keys were added for it.
9. **`uploadAsset` (elements panel) still has no progress**, and the Files home poll still refetches the whole list —
   a lighter "which files are still processing" endpoint would be the real fix.
10. **Browser QA is owed for P2**: folder picker, leave/rename/re-transcribe dialogs, find bar, upload progress,
    mention "See all" rows, speech language toggle.

## Rules for the next agent

- Do not implement P3 without an explicit go-ahead; the user approved P0+P1+P2.
- Re-verify every file:line reference above before editing — the audit predates the P0/P1 changes.
- Keep the verification baselines green (`tsc -b`, oxlint 9 warnings / 0 errors, vitest 285/285, backend pytest 0 failed).
- Do not read or commit `backend/.env`, `backend/data/.jwt_secret`, `.env.neon`.
