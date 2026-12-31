# AGENTS.md — gtv (Git Timeline Viewer)

## Project overview

**gtv** is a read-only desktop app that renders a local git repository's history as a
horizontal timeline of **branch lanes**: every branch gets its own track, is born at a
fork point, and folds back into its parent at a merge. It reconstructs branch lineage
from pure git data — no server, no metadata store, no account. Inspired by gmaster's
Branch Explorer, but an independent codebase.

**Two run modes.** The Tauri desktop app (Rust backend over git2) and the VS Code
extension in `vscode-gtv/` (TypeScript engine over the system git CLI — no Rust, no
native modules). The React frontend is shared verbatim; only the transport differs
(Tauri IPC ↔ VS Code webview postMessage polyfilled through
`vscode-gtv/media/bridge.js`). The lane-layout engine exists twice and MUST stay
equivalent: `src-tauri/src/layout.rs` (Rust) and `vscode-gtv/src/engine/layout.ts`
(1:1 port) — the anti-drift gate is `vscode-gtv/src/engine/equivalence.test.ts`,
which diffs the TS engine's GitData against the Rust `dump_json` example's output
for the same repo, plus `layout.test.ts` (the ported `layout_pure.rs` vectors).

gtv is **read-only by design, with exactly two sanctioned writes**: a branch
switch the user explicitly confirms (`checkout_branch` — SAFE mode: compatible
uncommitted changes are carried over, never forced; a merge/cherry-pick/revert
in progress is refused; a branch already checked out by a sibling worktree of
the same family is refused up front) and fetching remotes (`fetch_remotes` —
`git fetch --all --prune`: updates tracking refs (+auto-followed tags) &
objects & FETCH_HEAD and prunes stale remote-tracking refs, never the
worktree/local branches/HEAD/stash), which runs in two user-visible
forms: a background auto-fetch of the active tab every 60 s and the header's
**Fetch** button (`fetch_repository` — same code path, caller-targeted,
ungated by the auto_fetch setting). Those two exceptions are the entire write
surface. Do not add any other path that mutates the repository.

## Tech stack

- **Desktop shell**: Tauri 2 (`src-tauri/`), app identifier `com.gtv.app`.
- **Backend**: Rust (edition 2021). Key crates: `git2` (0.20) for all git access,
  `tokio` (only used for `task::spawn_blocking` around git work), `portable-pty`
  (integrated terminal) + `base64` (PTY output chunks), `serde`/`serde_json`,
  `chrono`, `thiserror`, `anyhow`, `log` + `env_logger`. The libgit2 bundled via
  `git2`/`libgit2-sys` must stay >= 1.9.4: older versions refuse to open repos whose
  config carries `extensions.relativeWorktrees` (written by git >= 2.48
  `worktree add --relative-paths`). Guarded by `tests/relative_worktrees_ext.rs`.
- **Frontend**: React 19 + TypeScript (strict) + Vite 7, D3 v7 for the timeline
  rendering (used directly, not via React wrappers — D3 owns the SVG DOM inside
  `Timeline.tsx`), `@xterm/xterm` 5.x for the integrated terminal. Tauri plugins:
  `dialog`, `opener`.

## Repository layout

```
src-tauri/src/
  lib.rs          Tauri builder: plugins, AppState, setup hook (watcher thread),
                  invoke_handler (command registry)
  main.rs         thin entry point calling gtv_lib::run()
  models.rs       all shared data types (CommitNode, BranchLane, GitData, ...) —
                  the single source of truth for the IPC contract
  layout.rs       pure lane-propagation engine; NO git2 dependency, operates only
                  on models so it is unit-testable with hand-built graphs. Seed
                  claim order: main claims first unconditionally — no precedence
                  edge may demote the trunk (the removed R1 ancestor-tip rule let
                  an ancestor-tip branch like release/x steal the whole
                  mainline). The one remaining hard-evidence rule is R2 (the
                  merge DESTINATION claims before the merged source: S's tip is
                  a non-first parent of a merge m on T's chain => T first,
                  exempting main as the source — a sync merge of main into a
                  branch never demotes main), resolved by Kahn; among ready
                  seeds the soft key picks main > merged-tip class > the rest,
                  newest tip first, name as tiebreak (cycles fall back to the
                  same key). Branch tips are protected by the tip wall in the
                  claiming loop, not by ordering. Vertical lane order is the
                  converge rule (2026-10-26, flipping "born earlier = closer"):
                  main on top, side lanes by fork-point time DESCENDING —
                  newly created branches appear right next to main so the
                  long-timeline fan closes toward the trunk; no-fork lanes
                  sink last by name. When the DAG offers no
                  evidence (mutual mid-region forks, no merges),
                  newest-tip-first decides — a documented heuristic limit, not
                  a correctness guarantee. LaneSeed.extra_tips folds
                  a shadowed remote tip into the local lane's walk starts:
                  the lane claims from tip + every extra tip (first-parent
                  chains union for R2, fork points first-wins, converging
                  same-lane starts stop silently), so a behind local main
                  still owns its upstream-only history
  git_reader.rs   all git2 access: refs, chunked revwalk from branch tips
                  (walk_commits + load_more pagination), lazy diff stats,
                  worktree status + SAFE branch checkout (the first
                  sanctioned write; refuses branches held by sibling
                  worktrees) and two-commit compare; lane seeds name a
                  remote-only branch (remote-tracking ref with no local
                  counterpart) `origin/x` and mark its lane is_remote =
                  true (a local branch of the same short name shadows the
                  remote LANE, but the remote tip still folds into the local
                  seed's extra_tips walk starts so upstream-only history
                  stays attributable and origin's top commits never
                  evaporate from the view), so a deleted local branch whose
                  origin ref survives still
                  shows, clearly marked; the second sanctioned
                  write, auto-fetch, runs the SYSTEM git subprocess
                  `git -C <path> fetch --all --prune --quiet` (2026-09-18 user
                  decision: credential fidelity + zero native-dep risk;
                  libgit2 stays default-features = off) and returns a
                  one-line failure summary; change_fingerprint powers the
                  repo-change poller; filter_by_branches builds the filtered
                  view in ONE walk: the ancestor-lane closure (fork_point ->
                  owner -> ... up to main) is read off the session's cached
                  ViewAttribution (owner_of + fork_of maps extracted by
                  attribution_of from the last full view — it depends only on
                  refs+DAG, never on the branch selection), and the filtered
                  walk covers the union of selected + closure seeds so fork
                  edges anchor on the true parent lane even when it (e.g.
                  main) is not selected; only a caller with no cache (the
                  cold path) pays the old pass-1 full build; feeds
                  layout::compute_layout and returns GitData
  commands.rs     #[tauri::command] handlers + AppState (repos registry:
                  repo_id -> RepoSession with view + pagination
                  ViewSession + terminal + attribution (the full-view
                  ViewAttribution cache filter_by_branches reuses; written
                  by the full-build paths open/rebuild_view only, narrow
                  views never touch it), plus active/auto_fetch);
                  rebuild_view is the shared refresh path and never writes
                  include_stale; fetch_repository is the Fetch button's
                  manual fetch (same fetch_remotes write surface as the
                  auto-fetch tick, caller-targeted, ungated)
  terminal.rs     integrated-terminal engine: portable-pty spawn/write/resize,
                  reader + flusher threads (8ms output coalescing), login-shell
                  resolution; spawn_pty takes plain callbacks so tests run
                  without a Tauri app
  watcher.rs      repo-change poller thread: fingerprints EVERY open
                  repository every 1.5s (multi-repo) and emits
                  "repo-changed" per repo so the frontend reloads; a
                  session whose fingerprint fails AND whose directory is
                  gone from disk is emitted as "repo-missing" (an
                  externally deleted worktree, no silent zombie retry);
                  the CAS write-back and the missing detection live in the
                  pure apply_fingerprints seam (ApplyOutcome{changed,
                  missing})
  fetcher.rs      auto-fetch thread: 60s tick fetching the ACTIVE tab's
                  remotes (busy-skip, auto_fetch gate, silent failure log)
src-tauri/tests/
  layout_pure.rs  18 pure-graph algorithm tests (no git repo involved),
                  including the R2 hard-evidence seed-ordering pins and the
                  ancestor-tip-branch mainline regression
  tour_repo.rs    ground-truth benchmark against docs/reference/gmaster-tour
                  (pre-existing failures in fresh clones: the fixture is a
                  contentless gitlink)
  relative_worktrees_ext.rs  regression: repos created by git >= 2.48
                  `worktree add --relative-paths` must open (libgit2 >= 1.9.4)
  multi_repo.rs   the multi-repo registry: repo_id routing isolation,
                  canonical-path dedup (symlink, races), worktree families,
                  close/active semantics, auto-fetch ticks over file://
                  remotes (write-surface whitelist acceptance), the Fetch
                  button's manual fetch (caller-targeted, ungated), the
                  include_stale single-writer pin, and the watcher CAS race
                  + repo-missing detection (deleted dir => missing,
                  transient failure with the dir present => quiet)
  terminal_multi.rs  per-repo terminals: spawn routing/idempotency, output
                  isolation, close-linked kill, unknown ids
  pagination.rs   builds a temp repo via the git CLI and pages through it in
                  small chunks: paged result must equal the full walk, the
                  loaded set must stay downward-closed, and excluded stale
                  seeds must never be loaded
  checkout.rs     the M3.1 write path (temp repos via the git CLI): SAFE branch
                  checkout — clean switch, dirty carry-over, conflict refusal
                  with zero side effects, merge/revert-in-progress refusal,
                  cross-worktree occupancy guard — plus worktree-status
                  bucket counts (staged/untracked/MM)
  compare.rs      two-commit compare (file list with per-file +/−, line-level
                  patches, empty diff, unknown oids) + head_branch branch/
                  detached states + regression pins for the parent-vs-commit
                  diff channel
  search.rs       full-history commit search backend: substring match on
                  subject/author (id-prefix for hex), newest-first, in_view
                  membership in the caller's loaded window
  terminal_pty.rs spawn_pty smoke tests: output streaming, cwd, id monotonicity,
                  drop-kill teardown
  repo_fingerprint.rs  change_fingerprint behavior: stable across reads, moves
                  on commit/branch/tag/checkout, ignores worktree noise
  lane_attribution.rs  lane-ownership integration tests on git-CLI temp repos:
                  branch-from-branch with merge evidence (R2 keeps the parent's
                  internal commits on the parent lane), the filter_by_branches
                  ancestor-lane closure (fork edges anchor
                  on an unselected main), and the attribution-cache
                  transparency pin (cached filter == cold pass-1 filter)
src-tauri/examples/
  dump_json.rs    dev tool: dump a repo's GitData as JSON
  dump_links.rs   dev tool: dump a repo's patch links (cherry-pick/rebase) as JSON
  dump_paged.rs   dev tool: page through a repo's ENTIRE history via load_more
                  and dump the final GitData (pagination stress test)
src/
  api.ts          thin wrappers around tauri invoke(), one per backend command
  types.ts        TypeScript mirror of models.rs — keep in sync by hand
  settings.tsx    Settings context: zh/en i18n dictionaries + preset theme
                  palettes (CSS custom properties applied to :root; App.css
                  consumes them via var(--x)), persisted in localStorage
                  (gtv_lang / gtv_theme / gtv_show_stale / gtv_hide_remotes /
                  gtv_inactive_days / gtv_autofetch). The remotes SWITCH
                  presents ON = show (storage stays gtv_hide_remotes, the UI
                  inverts it): remote-only branches (origin/x lanes, chips,
                  badges) disappear while OFF — selections sent to
                  filterByBranches are pruned via refs.ts pruneRemoteLanes
                  while the backend closure keeps fork-parent lanes as
                  context
  tabs.ts         pure tab-shell state: commondir grouping, next-active
                  after close, gtv_tabs persist/restore (legacy
                  gtv_latest_repo migration, read-once)
  terminalSize.ts bottom-terminal height clamp + persistence (gtv_term_height)
  detailSize.ts   details-panel width clamp + persistence (gtv_details_width)
  compare.ts      compare-pairing pure functions: nextPair (Ctrl+click
                  base/target state machine) + headToLaneTip (pair for the
                  lane-menu "compare with HEAD" item)
  collapse.ts     compressed-view folded segments: collapsedRuns finds each
                  lane's maximal runs of hidden non-key commits (x-sorted) —
                  one +N chip per run; click opens the run's bubble popover
                  (browse/select commits in place), 'Expand on canvas' in
                  the popover keeps the spatial expansion
  delaygate.ts    delay-gate state machine for busy indicators (350ms show-up
                  delay + 500ms minimum show, pure step(gate, busy, now));
                  Timeline's useDelayedBusy wraps it with setTimeout
  edgeflow.ts     pure geometry behind the edge flow markers: flowDirAtChild
                  computes the unit direction code arrives at the child
                  commit off the SAME bezier tangents the Timeline's router
                  authors (diag routes arrive at 45° sign vectors, elbow
                  routes horizontally into a fork's first commit /
                  vertically into a merge commit), arrowAtChild/arrowPoints
                  build the child-end arrowhead (tip r+2 outside the node
                  rim), arrowAlpha gates glyphs by on-screen size (drop
                  below 2.5 CSS px, fade to 4.5), hexToRgba feeds the
                  parent->child fade gradient stops. Code flows parent ->
                  child everywhere — the same convention as the edge-click
                  overlay's marching dots
  laneview.ts     lane view modes (the map model): modeHiddenLanes computes
                  the DISPLAY-level exclusion set for the header modes (all /
                  ★ starred / active top-N / author) — HEAD's lane, starred
                  lanes and manually restored lanes always survive, and a
                  mode that would fold every alive lane is a no-op (a blank
                  canvas helps nobody)
  authors.ts      commit-author index behind the `author` mode: one pass over
                  the loaded commits yields the author list and, per branch
                  lane, the authors with a commit ON it — lane_owner only,
                  refs never widen it (origin/x rides a synced tip without
                  being a lane; a ref-only lane carries nobody). Identity =
                  the lower-cased mail (`n:<name>` when a commit carries
                  none), display name = the most-used one — one person under
                  two mails lists twice, as in git shortlog without a
                  mailmap. authorsInWindow re-counts the picker rows over
                  the date window. All pure
  viewpersist.ts  per-repo view memory: the timeline camera (zoom k + pan
                  x/y, gtv_viewport:<path>) and the date-range pref with its
                  Custom input strings (gtv_daterange:<path>), same defensive
                  localStorage shape as persist.ts; Timeline restores the
                  camera on a repo's first draw (rejected when it aims far
                  outside the scene) and saves it on zoom-end (250ms
                  trailing debounce), so webview reloads and re-opens land
                  where the user left off
  App.tsx         tab shell: open funnel (picker/Cmd+T/drag-drop/restore all
                  through openTab with backend dedup), two-level tab bar,
                  family snapshots + repo-changed refresh, restore, error
                  strip; the repo-missing listener reacts to an externally
                  deleted worktree — a tab whose family still has a main
                  member elsewhere is re-pointed at it through the normal
                  member switch (openTab), otherwise the tab closes, either
                  way with a notice in the error strip
  RepoView.tsx    per-repo view body (one instance per tab, kept alive via
                  display:none): data state, display pipeline, handlers,
                  header/toolbar, panels, per-tab terminal; the identity card
                  carries a worktree-cleanliness dot (wt-status: green clean,
                  amber + count dirty, red merge in progress — refreshed on
                  mount/member-switch/view rebuild, not live); the repo-changed
                  refresh coalesces — an event landing mid-refresh sets a
                  pending flag the in-flight refresh's finally replays once
                  (a one-shot change like a branch delete is never dropped),
                  and it re-applies a narrowed include-set through
                  filterByBranches (refresh_repository only knows the full
                  seed set), UNIONING branches that appeared since the last
                  refresh — new branches (fetch, colleague push) always join
                  the view, the include-set never freezes a snapshot; the
                  background
                  refresh is deliberately SILENT (no UI twin of
                  refreshingRef — it must never light Timeline's render
                  badge) and activation does NOT bump the fit signal (the
                  remembered camera survives tab switches); the date-range
                  pref persists per repo (viewpersist.ts) and is restored on
                  mount; the details slot (CommitDetails AND CompareDetails)
                  is drag-resizable (the .panel-resizer divider feeds
                  --details-w, persisted in detailSize.ts) and Esc or an
                  empty-canvas click dismisses it — Esc peels one layer per
                  press (locate float → author picker → compare pair →
                  details → ref panel),
                  and canvas clicks that follow a pan drag are filtered by
                  movement in Timeline; lane narrowing follows the MAP model
                  — day-to-day verbs are display-level and instant: the
                  header modes (all / ★ starred / active top-N / author,
                  laneview.ts's computed fold set; ★ also expands starred
                  dead lanes via restoredSet, the author mode its lanes via
                  freshnessRestored — a SECOND set, so a manual fold still
                  folds them; the author selection is session-only and kept
                  across 全部, an author the index no longer knows drops out
                  at render through the derived `viewMode` (empty selection
                  = the all view, never a post-paint effect), the lane
                  menu's "Only lanes by X" REPLACES it, and the time scope
                  filters the author mode's LANES as well: authorKeep is
                  read off a second index over the windowed commits
                  (authorIndexScoped), so the author's out-of-window
                  branches vanish — a selection with nothing in range keeps
                  the mode lit and shows the quick bar's note), per-lane
                  fold (chip hover × /
                  lane menu, session-only userCollapsed) reuses the
                  dead-lane sediment pipeline (the DeadKind 'hidden' row),
                  while the narrowed view modes go further: everything
                  outside the keep set is DeadKind 'excluded' and VANISHES
                  (no sediment row, commits dropped from the display data —
                  collapseLanes skips trace rows/bars for 'excluded'), so ★
                  starred/active show exactly those lanes. Manual folds win
                  over the mode; include/exclude (the LOADED set, backend
                  rebuild) is the manager panel's advanced verb and
                  "全部" is the one heavy header verb (restores the full
                  loaded set); the panel is a single-list manager (★
                  starred section, then branches, then folded/archived/
                  dormant eye groups — the old transfer zones, drag-drop
                  and FLIP are gone), stars live in the gtv_branch_pins
                  storage under the hood: lazy-initialized from storage
                  (an empty-init + async load wiped them on every mount —
                  the save effect fires first) and pruned against the live
                  branch list on every change, so a deleted branch leaves
                  no zombie star behind
  components/Timeline.tsx       the D3 timeline (lanes, edges, badges, minimap,
                                ruler, gestures) — ~1000 lines, the rendering core.
                                The zoom handler applies the transform per event
                                (pointer tracking) but frame-coalesces cull /
                                minimap viewport / lane band / ruler through one
                                rAF (the callback reads transformRef, so the last
                                frame of a gesture always culls the resting
                                camera). Full redraws of scenes over
                                HEAVY_SCENE_COMMITS (2500) visible commits
                                light the centered render overlay (dimmed
                                scrim + spinner card) first and draw inside a
                                double rAF (a synchronous block could never
                                paint it) — but ONLY when the draw resets the
                                viewport (repo open, date re-crop,
                                view-from-branch): camera-preserving redraws
                                (watcher refresh, older-history paging,
                                diff-stats merge) swap the scene in place
                                silently; async USER-initiated rebuilds
                                (RepoView's `busy` prop — filter/lens only,
                                never background refresh) light the same
                                overlay through useDelayedBusy. The camera is
                                remembered per repo path (viewpersist.ts):
                                restored on the repo's first draw, saved on
                                zoom-end, and every draw strips the previous
                                draw's d3 zoom listeners (svg.on('.zoom',
                                null)) so redraws never stack gesture
                                handlers.
                                Edge flow style (edgeflow.ts): cross-lane
                                connectors (Branch/Merge) stroke as an alpha
                                gradient — faint at the parent they come from,
                                full strength at the child they land in —
                                built once per model rebuild in scene
                                coordinates (valid under any pan/zoom CTM),
                                plus a child-end arrowhead oriented off the
                                route's real bezier tangents (never the chord
                                slope); arrows drop out below 2.5 CSS screen
                                px so overview zoom stays dot-clean; Direct
                                edges stay flat (they ride the lane bar in
                                the same color) and a hot edge stays solid
                                under its marching-dot overlay; patch links
                                (cherry-pick/rebase) carry the same arrows.
                                Label system: fork/merge 🌱/🔀 annotations are
                                off by default (view-menu toggle, hover tooltip
                                recalls them); a merge whose source lane is
                                excluded/folded always draws a compact 🔀
                                badge on the target node (the edge vanished
                                with its source — the badge is the only
                                evidence of the merge, so it ignores the
                                annotation toggles and never mutes), and
                                remote-tracking pills render as
                                outline style vs the local pills' solid fill,
                                fold into their local twin (name ⤒), and dim
                                the origin/ prefix; below a 28px row height the
                                pills and annotations mute (HEAD and tags stay).
                                Compress mode folds each lane's non-key commits
                                into per-run +N chips (collapse.ts — one chip per
                                maximal hidden stretch, centered on the stretch's
                                x midpoint, hover title carries the count); a chip
                                click opens the run's BUBBLE popover listing the
                                commits (time + subject, click selects — the run
                                never explodes by default: interpolated runs
                                space at 0.7×MIN_SPACING ≈ 20px, under node
                                size, and read as one blob), 'Expand on canvas'
                                inside the popover keeps the spatial expansion
                                (expandedIds), the
                                lane context/search jump expands whole lanes
                                (expandedLanes), and the toolbar's Collapse all
                                clears both granularities; lane chips carry
                                the canvas map-verbs — click focuses the lane
                                (dims the rest), hover × folds it into its
                                sediment row, the ★ glyph marks a favorite,
                                and the context menu gains star/fold next to
                                the existing ops
  components/CommitDetails.tsx  commit detail panel (narrow summary; file
                                rows open the split view)
  components/CompareDetails.tsx two-commit compare panel (Ctrl+click pairing):
                                side summaries, per-file +/− counts
  components/DiffSplitView.tsx  full-width left/right split view for reading
                                file changes (both panels' wide mode): summary
                                + file list on the left, the selected file's
                                patch on the right with a toolbar (line-number
                                toggle gtv_diff_nums, unified/side-by-side
                                gtv_diff_mode); the timeline hides but stays
                                mounted, Esc collapses
  components/FileChangeList.tsx changed-files list with flat/tree layout
                                toggle (gtv_file_mode), shared by DiffSplitView
                                and both narrow panels; tree built by
                                filetree.ts (single-child dir chains compress)
  components/CheckoutDialog.tsx dirty-worktree confirm dialog for the branch
                                switch (three-state copy by status counts)
  components/DiffView.tsx       line-diff renderer (unified or side-by-side,
                                optional line numbers) over diffparse.ts
  components/SettingsDialog.tsx settings modal (Cmd/Ctrl+,): language, theme,
                                stale-branches toggle, About
  components/HelpDialog.tsx   help modal (the "?" button in the global chrome
                                band): quick-start walkthrough + canvas legend
                                with mini SVG samples; long-form content lives
                                in the component per language, not the settings
                                dictionaries
  components/TerminalPanel.tsx  bottom-docked xterm.js panel: keeps its PTY
                                session alive while hidden (VSCode-style),
                                drag-resize handle, restart/exited states.
                                Desktop-only: under the VS Code host
                                (bridge.js sets window.__GTV_HOST__ = 'vscode')
                                the header's terminal button instead invokes
                                open_external_terminal and the extension host
                                surfaces the repo in VS Code's own integrated
                                terminal (find-or-create by `gtv: <name>`)
mock.html         browser-only preview harness + living contract document for
                  the multi-repo frontend surface: mocks window.__TAURI_INTERNALS__
                  (registry semantics, events, terminals, per-repo views) and
                  feeds public/mock-data.json, so the frontend can be debugged
                  and E2E-driven in a plain browser without the Rust backend
vscode-gtv/       the VS Code extension run mode: TypeScript engine over the
                  system git CLI (engine/reader.ts mirrors git_reader.rs —
                  including the filterByBranches ancestor-lane closure read
                  off the cached ViewAttribution (cold path: pass-1 full
                  build); engine/layout.ts is the 1:1 port of layout.rs,
                  R2 precedence (main exempt as source) + Kahn ordering
                  included; engine.ts
                  mirrors commands.rs AppState, Session.attribution
                  included, and its pollFingerprints mirrors the watcher:
                  repo-changed on a moved fingerprint, repo-missing when
                  the session's directory is gone (a merely invalid repo
                  with the directory present stays quiet — fingerprint()
                  degrades rather than throws, so validity is probed
                  first)), webview bridge in
                  media/bridge.js (the __TAURI_INTERNALS__ polyfill over
                  acquireVsCodeApi), frontend bundle synced into media/ by
                  `node esbuild.mjs --sync-web`. Tests: `npm test`
                  (--pool=forks: the engine spawns git subprocesses)
docs/
  roadmap.md / design-v2.md / gmaster-research.md   design docs (written in Chinese)
  reference/gmaster-tour    archived real git repo used as the test fixture
  reference/gmaster-io      archived gmaster website material (research only)
  tools/render_gitdata.py   script for rendering dumped GitData
```

## Build, run, and test commands

```bash
npm install                 # frontend deps (also pulls @tauri-apps/cli)
npm run tauri dev           # run the full desktop app (vite dev server + Rust)
npm run build               # typecheck (tsc) + vite production build → dist/
npm run tauri build         # produce a bundled desktop app
npm test                    # frontend pure-function tests (vitest, src/*.test.ts),
                            # 255 cases across 25 files

cd src-tauri
cargo test                  # ALL tests: pure layout tests + tour-repo benchmark
cargo test --test layout_pure   # just the fast pure-graph tests
cargo run --example dump_json -- /path/to/repo > public/mock-data.json
                            # regenerate the mock.html fixture from a real repo
```

There is no CI, no linter config, and no formatter config beyond the defaults.
TypeScript is the gate on the frontend (`npm run build` runs `tsc` with `strict`,
`noUnusedLocals`, `noUnusedParameters`). Frontend pure-function tests use vitest
(`npm test`, 255 cases across 25 files, 4 skipped: `src/inactive.test.ts`,
`src/laneview.test.ts`, `src/laneview.pipeline.test.ts`,
`src/authors.test.ts`,
`src/locate.test.ts`, `src/related.test.ts`, `src/daterange.test.ts`,
`src/refs.test.ts`, `src/persist.test.ts`, `src/viewpersist.test.ts`,
`src/terminalSize.test.ts`, `src/detailSize.test.ts`,
`src/compare.test.ts`, `src/collapse.test.ts`, `src/tabs.test.ts`,
`src/filetree.test.ts`, `src/diffparse.test.ts`, `src/delaygate.test.ts`,
`src/edgeflow.test.ts`,
`src/components/minimap.test.ts`, plus the vscode-gtv engine/e2e files —
`vscode-gtv/src/engine/worktree.test.ts` includes the repo-missing
watcher cases and `vscode-gtv/src/engine/refresh.test.ts` pins the
branch-deletion freshness chain (local delete -> poll -> refresh drops the
lane; fetch prune drops a remote-deleted lane)); all other automated
testing lives in Rust.

## Testing strategy

- **`layout.rs` is tested as a pure module.** `tests/layout_pure.rs` builds
  `CommitNode` graphs by hand and asserts lane ownership, fork/merge points, and
  edge types. When changing the lane algorithm, add a hand-built case here.
- **Ground-truth benchmark.** `tests/tour_repo.rs` opens the real archived repo at
  `docs/reference/gmaster-tour` (committed to this repo — do not delete or mutate
  it) and asserts exact lane ownership against what gmaster's own demo renders.
  If a layout change alters lane assignment, this test is the arbiter of whether
  the change is correct.
- **Full-history load by default (2026-10-26).** Each view walks the FULL
  reachable history — no newest-window cap (`FULL` sentinel in both
  engines; hash searches can no longer land outside the loaded set). The
  load_more machinery stays as a dormant compat surface: `load_older_commits`
  pages 2000 at a time skipping already-loaded oids (NOT `revwalk.hide`,
  whose uninteresting flag propagates to ancestors and would suppress the
  very history being paged), `has_more` is false on every default path, and
  the whole loaded set is re-laid out per chunk because lane ownership and
  x coordinates are global. The Timeline keeps the viewport anchored on a
  commit across the relayout. `AppState.session` (ViewSession) tracks the
  seeds/stale set/loaded oids. With a date range active, page-in is
  suppressed in favor of a widen-the-scope hint (the display can't grow, so
  the probe would cascade invisibly).
- **Stale branches** (tip outside the loaded window) were controlled by the
  `showStaleBranches` setting (`localStorage` `gtv_show_stale`), passed to
  `open_repository` as `include_stale`. Under the full-history load no tip
  can fall outside the window, so the toggle is currently an inert no-op
  kept for wiring compat; `set_include_stale` flips the session flag with
  membership-identical results (pinned by
  `set_include_stale_is_a_no_op_under_full_load`).
- The revwalk chunk size (2000) survives as the load_more chunk and in
  tests, which pass small explicit limits to exercise the same paths.

## Code conventions and gotchas

- **IPC contract duplication**: every struct in `models.rs` is mirrored by hand in
  `src/types.ts`. Serde keeps Rust snake_case field names (e.g. `lane_owner`,
  `is_key`, `total_additions`), so the TS interfaces use snake_case too — do not
  camelCase them. When you change one side, change the other and add/remove the
  command in BOTH `lib.rs`'s `invoke_handler!` list and `src/api.ts`.
- New optional fields on serialized structs use `#[serde(default)]` so old dumps
  (e.g. `public/mock-data.json`) keep deserializing.
- `AppState` in `commands.rs` holds the open repo behind `Mutex`; git work is
  blocking, so heavy commands (`open_repository`, `switch_branch`,
  `filter_by_branches`) run inside `task::spawn_blocking`. Follow that pattern.
- Backend errors cross IPC as `Result<T, String>` — error messages are user-facing.
- Tauri events (`"terminal-output"`, `"terminal-exit"`, `"repo-changed"`,
  `"repo-missing"`) follow
  the same mirroring rule: payload structs live in `models.rs` and `src/types.ts`,
  and the event-name strings are declared in the doc comments there. PTY output
  crosses IPC as base64 — chunk boundaries split UTF-8 sequences, so it must be
  decoded to bytes on the frontend, never treated as a lossy string.
- Lane colors come from one place: `layout::lane_color` (lane 0 = main blue,
  others rotate through `LANE_PALETTE`). Don't invent colors elsewhere.
- The frontend persists the open tab list in `localStorage` (key `gtv_tabs`,
  `{ members: [{path, commondir}], active }`); a legacy `gtv_latest_repo`
  single value migrates into a one-member restore, read-once. Per-repo view
  state uses the same store: pins `gtv_branch_pins:<path>`, date scope
  `gtv_daterange:<path>`, and the timeline camera `gtv_viewport:<path>`
  (viewpersist.ts). The branch include-set is deliberately NOT persisted
  (the old `gtv_branch_sel` inclusion snapshot locked newer branches out of
  the view) -- it is session-only, starts full, and a refresh UNIONS
  branches that appeared meanwhile. Global (not per-repo) UI prefs:
  `gtv_details_width` (detailSize.ts) and `gtv_term_height`
  (terminalSize.ts).
- Language: code comments, README, and this file are English; the design docs in
  `docs/` (roadmap.md, design-v2.md, gmaster-research.md) are written in Chinese.
  Match the language of the file you are editing.

## Security considerations

- The app is **read-only by design, with exactly two sanctioned writes**:
  `checkout_branch` — a branch switch the user explicitly confirms after a
  dirty-worktree preflight dialog. It is SAFE-mode only (compatible uncommitted
  changes are carried over; a conflict aborts cleanly before anything is
  written; `force` appears nowhere in the codebase), it refuses while a
  merge/cherry-pick/revert is in progress, and it refuses a branch already
  checked out by a sibling worktree (git's own occupancy rule, mirrored). The
  second write is fetching remotes: `git -C <path> fetch --all --prune --quiet` as a
  subprocess with the inherited environment — the ONE place gtv shells out to
  `git` (2026-09-18 user decision: the user's credential helpers/ssh-agent/
  proxy apply verbatim, and libgit2's transports would add openssl-sys/
  libssh2 native deps). It runs as the fetcher's auto-fetch of the active
  tab every 60 s (failures are one silent log line) and as the header's
  Fetch button (`fetch_repository`: same `GitReader::fetch_remotes` path,
  targeted at the caller's repo, ungated by the auto_fetch setting or the
  fetcher busy flag, its failure summary shown in a toast). Its write
  surface is tracking refs (+auto-followed tags) & objects & FETCH_HEAD;
  `--prune` (2026-10-18 user decision, revising the 2026-09-18
  minimum-surface call) additionally deletes stale refs/remotes entries so
  a remote-deleted branch disappears from the graph on the next fetch —
  worktree/local branches/HEAD/stash are still never touched. Outside
  those two paths,
  `GitReader` only opens repos and walks history/diffs; there is
  intentionally no other write path. Do not add commands that mutate the
  user's repository — that red line is unchanged and absolute. All other
  git access stays inside git2.
- The integrated terminal (`terminal.rs` + `TerminalPanel.tsx`) is the other
  deliberate exception: a **user-driven login shell** in a PTY. The user typing
  write commands there is the feature itself — gtv never feeds commands into it
  programmatically, it only relays keystrokes and output, and it watches for
  repo changes by re-reading refs (`change_fingerprint`), never by writing.
  This panel exists only in the desktop app; the VS Code extension has no
  webview PTY, so there the terminal button opens VS Code's own integrated
  terminal (`open_external_terminal` → `vscode.window.createTerminal`) — same
  "user-driven shell" exception, hosted by VS Code itself.
- Tauri capabilities (`src-tauri/capabilities/default.json`) are minimal:
  `core:default`, `opener:default`, `dialog:default` only. The terminal and
  repo-watcher events need no extra grants — `core:default` already covers
  event listen/emit.
- `tauri.conf.json` sets `"csp": null` — acceptable for a local-only app that
  renders no remote content; do not load remote URLs/scripts into the webview.
- The app opens arbitrary local paths chosen by the user via the dialog; parse
  nothing from untrusted input and keep treating repo data as display-only.
