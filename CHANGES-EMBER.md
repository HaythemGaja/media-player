# CHANGES-EMBER.md — media-player perfecting pass

Scope read: the whole tree as delivered (12 files, ~1,450 lines):
`index.html`, `manifest.json`, `sw.js`, `src/App.jsx`, `src/index.jsx`,
`src/config/constants.js`, `src/context/AppContext.jsx`,
`src/components/Shared.jsx`, `src/components/Grids.jsx`,
`src/components/HeroBanner.jsx`, `src/components/Modals.jsx`,
`src/pages/Views.jsx`, `src/styles/index.css`.

Nature of the app: a static PWA with no bundler and no `package.json`.
`index.html` fetches the `src/` files, transpiles JSX in the browser with
Babel standalone, and injects them as module scripts in list order against
CDN React/lucide/Tailwind. There was no pre-existing test harness.

**Removals: none.** No file, feature, or UI element was deleted. The only
visibility change beyond the fixes below is that a broken backdrop request
(`/w1280null`) is no longer emitted when a title has neither backdrop nor
poster (see F7).

## Fixes applied

### F1 (critical) Settings crashed the whole app: `handleResetServers` never defined
`src/pages/Views.jsx`, `ProfileView`. The "Reset to Default" button in the
settings section referenced `handleResetServers`, which did not exist
anywhere in the tree (single grep hit: the button). Rendering the settings
section threw `ReferenceError` during render, so the root `ErrorBoundary`
replaced the entire app with the full-screen crash div. Opening the
Settings tab itself worked (default sub-tab is Watchlist); tapping the
gear icon to show the settings section crashed. `DEFAULT_SERVERS` was
already destructured in `ProfileView` but never used — the intended
implementation was simply missing.
Fix: added `handleResetServers` next to `handleRemoveServer`. It restores
`DEFAULT_SERVERS` and falls back to the first default server when the
current selection is not among them.

Browser proof (headless Chrome 158 on this machine, app served over
loopback HTTP): before the fix, gear click → `UI Crash: handleResetServers
is not defined`, no Reset button; after the fix, gear click shows
"App Theme" and "Reset to Default", clicking Reset leaves the app alive
with no crash text.

### F2 Zero-server state crashed the player (three chained guards)
Removing servers in Settings could delete the last one: `handleRemoveServer`
allowed emptying the list and set the selection to `''`. An empty `servers`
array persisted to `vaServers`; on reload `App.jsx` accepted `[]` as-is;
`PlayerOverlay` then evaluated `servers[0].urlTemplate` on `undefined` and
crashed the app on any Play.
Fixes, smallest at each link: (a) `App.jsx` server initializer now accepts
only a non-empty array, otherwise `DEFAULT_SERVERS`; (b) `ProfileView`
`handleRemoveServer` refuses to remove the final server and no longer calls
`setSelectedServerId` inside a state updater; (c) `PlayerOverlay` renders a
closable "No streaming servers configured" message instead of dereferencing
a missing server (defense in depth if state is ever empty another way).

### F3 `PlayerOverlay` broke the rules of hooks; Next Ep could fire with no episode
`src/components/Modals.jsx`. The `useMemo` computing `activeUrl` sat below
`if (!activePlayerMedia) return null;`. In the current mount pattern
(`{activePlayerMedia && <PlayerOverlay/>}`) the hook order happened to stay
stable, but any render with a null media first would change hook order and
throw. Fix: `activeUrl` memo (with null guards) now runs before both early
returns; hook order is unconditional. Also: the "Next Ep" button now
requires a non-null episode (previously it could compute `NaN` for a
season-less record), and the movie URL cleanup additionally strips
reversed `?e={e}&s={s}` and trailing single-param forms so custom server
templates in those shapes do not leak `{s}`/`{e}` placeholders.
Behavior for the six built-in templates is unchanged.

### F4 Themed hover/focus/group classes used in JSX did not exist in CSS
The Play CDN Tailwind build knows nothing about the custom theme utilities,
and `src/styles/index.css` defined only the static forms. Every variant use
silently generated no style: `hover:text-theme` (HeroBanner, Modals),
`hover:bg-theme` (Views history play), `hover:bg-theme-hover` (Grids,
Views Add Server), `hover:border-theme` (Views Create New List),
`focus:border-theme` (Modals season select), `group-hover:border-theme/50`
(Views Schedule cards). Fix: six rules added to `index.css` using the same
`!important` pattern as the existing theme rules, with escaped class names;
the `/50` rule uses `color-mix(... 50% ...)` over a `--theme-light`
fallback declaration. No markup changed.

### F5 Unguarded localStorage reads and unvalidated saved theme in `App`
`src/App.jsx` lines for `vaTmdbKey`/`vaServer`/`vaLanguage` called
`localStorage.getItem` bare in state initializers, unlike every sibling
initializer below them, which is try/catch wrapped. Where storage access
throws (sandboxed/restricted contexts) the app died during its own mount,
above its error boundary. Fix: same try/catch shape as the siblings.
Also: a saved theme object missing `color`/`hover`/`light` (stale shape
from another version) is now rejected in favour of `THEMES[0]`, instead of
writing `undefined` into the CSS custom properties.

### F6 `launchPlayer` polluted watched-state with null keys and lost data on replay
`src/App.jsx`. (a) For TV launches without season/episode it still called
`markEpisodeWatched(id, null, null, true)`, persisting a junk
`{"null":{"null":[null]}}` branch. Now guarded by `season != null &&
episode != null`. (b) History records built from a replay (History tab
Play passes the stored record, no `fullDetails`) dropped previously saved
`runtime` and `genres` (fallbacks consulted only `fullDetails` and
TMDB-shaped fields), degrading Stats on every replay, and missed the
`fullDetails` IMDb fallback the player record already had. Fallbacks added:
`item.runtime`, `item.genres`, `fullDetails.external_ids.imdb_id`.

### F7 Details modal: failure trap, episode-fetch race, wrong-season deep links
`src/components/Modals.jsx`, `DetailsModal`.
- Neither fetch had a `.catch`. If the details fetch failed (bad key,
  network, TMDB error body without `id`), `details` stayed `null` and the
  modal showed an unclosable spinner forever (the loading branch has no
  close affordance and sits above the bottom nav). Fix: reject payloads
  without an `id`, catch failures, and the `!details` branch now shows
  "Failed to load details." with a Close button (tap-outside also closes)
  once loading finishes.
- The season-episodes fetch had no stale-response guard: rapidly switching
  seasons could let an earlier response overwrite a later one while the
  label showed the newer season. Fix: cleanup-flag pattern, plus a catch
  that stops the spinner with an empty list.
- Tapping a "New Episodes" notification or a Schedule card opened the show
  at season 1 even when the new/upcoming episode was in a later season,
  and Start Watching then played S1E1. Fix: initial season now prefers
  `media.newEpInfo`/`media.nextEpInfo` season, and Start Watching targets
  that episode when the displayed season matches it.
- Season `<select>` stored its string value; now `parseInt`ed, keeping the
  season numeric everywhere it is compared/stored.
- Backdrop `<img>` now renders only when a backdrop or poster path exists
  (previously requested `/w1280null`).

### F8 Search: stale responses could overwrite newer results; poster-only titles invisible
`src/pages/Views.jsx`, `SearchView`. The debounced fetch had a cancelled-
timer cleanup but no in-flight guard, so a slow earlier query could repaint
results for a later query; fetch failures were unhandled. Fix: cleanup
flag + catch (clears results). Also the filter required `backdrop_path`
while the row template already falls back to `poster_path`; the filter now
accepts either, so poster-only titles appear in search.

### F9 See All grid could append duplicate titles across pages
`src/components/Grids.jsx`. Page appends concatenated results verbatim;
TMDB trending-shaped pages shift under pagination, producing duplicate
tiles and duplicate React keys. Fix: appended items are filtered against
ids already shown.

### F10 Hero banner index could point past a replaced list
`src/components/HeroBanner.jsx`. `items[currentIndex]` was unguarded; a
refetch replacing the list with a shorter one in the same mount would make
`heroItem` `undefined` and crash the render. (Current navigation unmounts
the banner before key/language changes, so this was latent.) Fix: index
modulo `items.length` (length is non-zero at that point by the earlier
empty return).

### F11 Stats undercounted series-type history
`src/pages/Views.jsx` stats memo bucketed by raw `item.Type`, so history
records typed `'series'` (a spelling the rest of the app accepts) counted
into an invisible bucket and displayed as neither Movies nor Shows. Fix:
`'series'` normalizes to the `'tv'` bucket.

## Tests

New file `tests/smoke.test.js` (zero dependencies; Node's built-in runner).
There was no harness before, so this is additive only. Plain-JS files are
executed for real (constants evaluated in a VM with a fake `window`);
JSX fixes are pinned by source assertions because the app only becomes
runnable after in-browser Babel transpilation — the browser run below is
the behavioural check for those.

- Command (from `media-player/`): `node --test`
- Exact result: **16 tests, 16 pass, 0 fail** (Node v24.21.0).
- `node --check` also passes on `sw.js` and `src/config/constants.js`
  (the only non-JSX scripts; JSX syntax is exercised by the browser run).

### Browser verification on this machine (headless Chrome 158, loopback HTTP)
No emulator was started, per instructions. The app was served from
`media-player/` with `python3 -m http.server` and driven over CDP with
throwaway probe scripts kept in `/tmp` (not in the tree):

- Baseline load: nav, hero, rows rendered (90 poster/banner images).
- Baseline Settings: gear click → `UI Crash: handleResetServers is not defined`.
- After fixes: gear click → settings section renders; "Reset to Default"
  present; clicking it → no crash, settings still shown.
- Movie path: first row poster → details modal → Play Movie → iframe src
  `https://vidsrc2.ru/embed/movie/tt21357150` (IMDb resolved, no leftover
  season/episode parameters). Escape closes the player.
- TV path: TV tab → poster → Start Watching → iframe src
  `https://vidsrc2.ru/embed/tv/tt35685457?s=1&e=1`.
- A syntax error introduced by an intermediate version of F7 was caught by
  this probe (Babel parse error surfaced as the loader's Crash screen) and
  corrected before the final run; the results above are from the final code.
- Scroll suspicion checked and dismissed: `body { overflow:hidden }` in
  `index.html` looked like it would block document scrolling, but in Chrome
  the scrolling element remains `html` with visible overflow and
  programmatic scroll works (probe in `/tmp`). No change made there.
- Note: probes needed a fresh Chrome profile per code version; the reused
  profile's heuristic HTTP cache served stale `Views.jsx` and initially
  masked F1's fix. Worth knowing when testing this app locally.

### Build
There is no build command to run: no `package.json`, bundler, or lockfile
exists in the tree, and none was added. "Build" for this app is serving the
static files over HTTP(S). That was feasible here and is what the browser
runs above did. The in-browser loader fetches the `src/` files, so opening
`index.html` via `file://` is expected to fail (fetch of sibling files is
blocked) — hosting over HTTP is required; this was not changed.

## Found, not fixed (mechanism stated)

- **Bare-id identity collides across media types.** Favorites, custom-list
  membership, watched episodes, and history dedupe all key on the numeric
  TMDB id alone, but movie and TV ids are independent namespaces: movie
  1396 and TV 1396 are different works, yet favouriting one marks the other
  favourited, watching episodes of one can satisfy the other's checks, and
  Continue Watching hides the second by id. A correct fix is a composite
  id+type identity with a storage migration for existing
  favorites/lists/history/watched data — larger than a smallest-change fix
  and risky to half-apply, so it is documented here rather than patched
  piecemeal.
- **Continue Watching progress is a constant 10%.** `progress` is written
  as `10` at launch/next-episode and never updated: playback happens inside
  cross-origin third-party embeds, which expose no position/timing to the
  host page, so there is no honest source for a real percentage.
- **Next Episode can increment past the end of a season.** `PlayerOverlay`
  state carries no episode count for the season, so the button cannot know
  the last episode; doing this right means threading season episode counts
  through `launchPlayer`, which the player state does not have.
- **Entrance animations silently do not exist.** `animate-in`, `fade-in`,
  and `slide-in-from-bottom-4` (13 uses) belong to the tailwindcss-animate
  plugin; the Play CDN core build and `index.css` do not provide them, so
  those class names match nothing. Harmless but dead; defining keyframes in
  CSS was left out as cosmetic scope.
- **PWA icon is a single remote SVG.** `manifest.json` declares one
  Wikimedia SVG at 512×512; Chrome installability expects PNG icons at 192
  and 512. Fixing needs generated local icon assets (binary content), which
  is outside this pass.
- **Service worker caches nothing.** `sw.js` uses
  `skipWaiting`/`clients.claim` with an empty fetch handler (no
  `respondWith`), so there is no offline capability. Online-only behaviour
  appears to be the current design; a cache strategy would be new scope.
- **Loader is fragile by construction.** In-browser Babel transform,
  fetch-and-inject script loading, and the 200 ms `setTimeout` in
  `src/index.jsx` assume module execution order with no readiness signal.
  It fails visibly (Crash/Critical Error screens) rather than hanging, the
  observed order was correct in Chrome, and the proper fix (a bundler)
  would be a redesign, which this pass excludes.
- **Clipboard share uses deprecated `execCommand` and always claims
  success.** `handleShareList` alerts "copied" even when `execCommand`
  returns false (it does not throw), and the catch swallows errors.
  Replacing it with `navigator.clipboard` plus fallback is a behaviour
  change deferred to the owner.
- **Corrupt-storage shapes (other than servers/theme) still crash.**
  `vaFavorites`, `vaHistory`, `vaCustomLists`, `vaWatched` parse without
  shape validation; a non-array/non-object JSON value would throw later at
  `.some`/`.map`/`.forEach`. Reachable only via manual localStorage
  corruption or future version skew (servers/theme were fixed because the
  UI itself could produce the bad state). Relatedly, all
  `localStorage.setItem` effects remain unguarded (quota/private-mode
  throws would escape above the error boundary).
- **Pre-existing bundled TMDB key restated.** `App.jsx` falls back to a
  hardcoded TMDB API key when the user has not set one in Settings. It was
  left as found: it is a public client key by TMDB's model, it is
  user-overridable in Settings, and removing it would break first run for
  anyone who never opens Settings. No credentials were added by this pass;
  if the owner prefers, the follow-up is own-key onboarding, not a silent
  deletion.
- **Poster-less thumbnails show broken-image icons.** Favorites, custom
  lists, and notification rows bind `src` to possibly null/undefined
  `Poster` values with no error hiding (Continue Watching already hides
  broken images; the others do not). Rare (requires a source item with no
  poster), cosmetic.
- **Zoom is disabled.** The viewport meta sets `maximum-scale=1.0,
  user-scalable=no` (accessibility cost; appears to be deliberate
  app-style lockdown).
- **`ROW_CONFIGS.home` is dead config.** No Home tab exists in the nav, so
  the `home` rows are never rendered. Left in place rather than deleting
  content.
- **Schedule day counts can be off by one near midnight.**
  `air_date` is date-only and parsed as UTC midnight, while "today" is
  local; around local midnight the "In N Days"/"Airs Today" label can
  shift by a day.
- **Latent row edges.** `MediaRow`'s `items`-prop path never re-syncs after
  first render (no current caller passes `items`), and legacy history
  records lacking `historyId` would all match a remove-by-`historyId`
  filter. Neither is reachable through the present UI.

## Unverified, plainly

- No emulator or physical device was used (per instructions): Android/iOS
  WebView behaviour, touch scrolling, safe-area insets, and PWA install
  prompts are untested.
- No Safari pass; only Chrome 158 headless on this Linux machine.
- Actual playback inside third-party embeds was not verified (only iframe
  URL construction); providers may block, geo-restrict, or fail to load
  regardless of this code.
- Schedule and Stats sub-views were not click-tested in the browser
  (their logic changes, F11 and the Next-Episode guard, are pinned by the
  Node tests only). Lucide icon availability at the pinned 0.292.0 was
  exercised only for icons on the paths clicked.
- TMDB responses, CDN availability, and the bundled key's validity were
  whatever the live services returned during the probe; nothing about
  rate limits or key health can be concluded from one run.
- The `node --test` directory-argument form (`node --test tests/`) failed
  on this Node build while bare `node --test` and the explicit file path
  both pass 16/16; use bare `node --test` from the repo root.

## Files changed

- `src/pages/Views.jsx` — F1, F2(b), F8, F11
- `src/App.jsx` — F2(a), F5, F6
- `src/components/Modals.jsx` — F3, F7
- `src/styles/index.css` — F4
- `src/components/Grids.jsx` — F9
- `src/components/HeroBanner.jsx` — F10
- `tests/smoke.test.js` — new, 16 tests
- `CHANGES-EMBER.md` — this file
- Unchanged, read and restated above: `index.html`, `manifest.json`,
  `sw.js`, `src/index.jsx`, `src/config/constants.js`,
  `src/context/AppContext.jsx`, `src/components/Shared.jsx`.

No commits were made and no remotes were touched.
