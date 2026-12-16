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

---

# Second fresh-eyes pass (appended)

Scope: the whole tree re-read as new (all 12 source files plus
`tests/smoke.test.js`), with the first-pass section above treated as
already done. Nothing from F1–F11 was redone. Two first-pass test pins
were updated where this pass superseded their implementation (hero
index, movie URL cleanup); both are noted under their fix.

**Removals in this pass: one.** The unused `hls.js` script tag was
removed from `index.html` (G12). No file, feature, or UI element was
deleted. Two visibility changes beyond fixes: the hero banner renders
nothing after a failed fetch instead of an endless loading pulse
(G6), and list sharing now shows a failure alert instead of a false
success alert when the copy fails (G10).

## Fixes applied

### G1 Storage writes could crash the app above its error boundary
`src/App.jsx`. Every persistence effect called `localStorage.setItem`
bare. Where storage throws (private browsing, quota), the effect threw
during `App`'s own commit, above `ErrorBoundary` (the boundary wraps
`App`'s returned tree, not `App` itself), leaving a dead app. The
first pass guarded the reads and listed the writes as found-not-fixed;
they are reachable without any storage corruption, so they are fixed
now. Fix: one `persist(key, value)` helper with try/catch, used by the
theme effect and all nine persistence effects. Exactly one
`localStorage.setItem` call remains in the file, inside the helper.
A failed write now loses persistence silently (same policy as the
guarded reads) but never takes the app down.

### G2 TV Time engine could repaint stale notifications
`src/App.jsx`, the notifications/schedule effect. The effect refires
on every favorites/lists/history/watched change (for example each
episode watched-toggle behind the details modal) and had no
cancellation guard: a slow earlier run could finish last and
overwrite newer notifications, and could clear the loading flag while
the newer run was still in flight. One show whose JSON body failed to
parse also rejected the whole `Promise.all`, freezing notifications
for every show. Fix: cleanup-flag pattern (same shape as F7/F8),
guarding the post-await state writes and the loading-flag clear, plus
a per-show `.catch(() => null)` so one bad show cannot sink the rest.

### G3 Search rows could share a React key across media types
`src/pages/Views.jsx`, `SearchView`. Rows were keyed by bare TMDB id,
but search-multi mixes movies and TV, whose id spaces are independent
(and overlap heavily): a movie and a show with the same numeric id in
one result list produce duplicate keys. Fix: key is now
`${item.media_type}-${item.id}`. Single-type endpoints (rows, See All)
keep bare-id keys, which are unique within one type. This is the local
rendering symptom of the first pass's bare-id identity item; storage
identity is unchanged (see found-not-fixed).

### G4 Records typed `series` broke the details modal and mislabelled history
Stored items can carry `Type: 'series'` (the engine and stats already
accept that spelling). `DetailsModal` derived `type` verbatim, so for
such an item `type` was `'series'`: the details fetch went to
`/3/series/{id}` (TMDB 404, "Failed to load details"), the episodes
section never rendered, and Start Watching would have passed null
season/episode to the player. Reachable by opening a legacy
series-typed favorite, list item, notification, schedule card, or
Continue Watching entry. Fix: normalize once at derivation
(`'series'` → `'tv'`) in `DetailsModal`, covering fetch URL,
episodes, and Play arguments. The History tab row had the matching
label bug (`'series'` records displayed as "Movie"); it now uses the
same tv/series check the rest of the app uses.

### G5 Hero slide opacity/dots used the raw index (F10 completed)
`src/components/HeroBanner.jsx`. F10 modulo-guarded the `heroItem`
lookup, but slide opacity and the active dot still compared against
raw `currentIndex`. If the item list were ever replaced by a shorter
one in the same mount, the text would show slide N while every image
stayed at opacity 0. Fix: one `activeIndex = currentIndex %
items.length` used for the lookup, the opacity comparison, and the
dot. (Reachable today only if the list changes mid-mount; the fetch
deps currently change only from Settings, which unmounts the view.
Fixed anyway to finish F10's intent; the F10 test pin was updated to
the `activeIndex` form.)

### G6 Hero banner pulsed forever after a failed fetch
`src/components/HeroBanner.jsx`. The fetch did not check `res.ok` and
the catch only logged, so a bad/expired key or TMDB outage left the
loading pulse on screen permanently with no signal. Fix: HTTP errors
throw into the catch, which sets a `failed` state; the empty state
then renders nothing (rows below still behave as before: they hide
themselves on empty results). Same honesty pattern as F7.

### G7 Movie URL cleanup broke custom templates with parameters after s/e
`src/components/Modals.jsx`, `PlayerOverlay`. The first-pass chain
removed paired `?s={s}&e={e}` forms, but a custom server template with
anything after the pair produced a malformed URL missing the `?`
(probe-verified: `?s={s}&e={e}&extra=1` → `.../tt123&extra=1`, and
`?s={s}&foo=bar` → `.../tt123?s=&foo=bar`). Custom templates are a
real Settings feature, so these shapes are reachable. Fix: the chain
now strips `&`-prefixed s/e params first, then converts a leading
`?s={s}&`/`?e={e}&` to `?`, then strips remaining leading params —
16 template shapes verified by executing the shipped expression in
the test suite (see Tests). Output for all five built-in templates
carrying s/e placeholders is byte-identical to the old chain
(cross-checked against the old chain in a throwaway probe, and the
movie path was re-run in the browser, below).

### G8 See All grid blanked itself on HTTP errors
`src/components/Grids.jsx`. The fetch ignored `res.ok`; on an error
body, `data.page < data.total_pages` was `undefined < undefined`
(false), so `hasMore` turned off and the grid sat empty with no
retry. Fix: HTTP errors throw into the existing catch, which clears
loading and leaves `hasMore` true, so Load More remains as the retry
affordance for the same page.

### G9 Cast rows could share a key for multi-role actors
`src/components/Modals.jsx`. Cast entries were keyed by `actor.id`;
TMDB lists the same person once per character, so multi-role cast
entries share an id and collide. Fix: key on `actor.cast_id` (unique
per credit) with the person id as fallback.

### G10 List sharing claimed success when the copy failed
`src/pages/Views.jsx`, `handleShareList`. `document.execCommand`
returns false instead of throwing when the copy is refused, and the
code alerted "copied" regardless (the first pass documented this and
deferred a clipboard-mechanism replacement). Fix without changing the
mechanism: the result is now checked; success alerts only on true,
and any failure (false result or thrown error) alerts
"Could not copy list to clipboard." instead of staying silent or
lying.

### G11 Day labels: negative schedule counts and "1 DAYS"
`src/pages/Views.jsx` Schedule and `src/components/Modals.jsx`
episodes. (a) Schedule computed `daysUntil` unclamped, so a stale
`next_episode_to_air` already in the past displayed "In -1 Days";
the count is now clamped at 0, which displays as "Airs Today". (b)
The episode row always printed `AIRS IN n DAYS`, including
"AIRS IN 1 DAYS" for an episode under 24 hours away; it now
singularizes 1. The first pass's near-midnight off-by-one note is
otherwise unchanged.

### G12 Unused hls.js bundle loaded on every start (removal)
`index.html`. The page loaded `hls.js@latest` (unpinned) on every
start; nothing in `src/` references `Hls` or any HLS playback — the
player is a plain iframe embed. Removed the script tag. This is the
only removal in this pass. No behaviour changes: verified by grep
(zero references before removal) and by the browser runs below.

### Checked in this pass, no defect found
- Every lucide icon destructured anywhere (35 names: Film, Tv,
  Search, Settings, Calendar, Star, PlayCircle, X, Bell, Sparkles,
  ArrowLeft, ExternalLink, Play, User, Plus, Check, ListPlus,
  CheckCircle2, Circle, ChevronDown, Server, Cast, Lock, Info,
  ChevronLeft, ChevronRight, Heart, Trash2, Share2, Clock, PieChart,
  BarChart2, History, Filter, CalendarDays) exists in the pinned
  `lucide-react@0.292.0` build (fetched the esm.sh module and checked
  its export list). No missing-icon render crash is lurking on
  unclicked paths.
- Every themed class used in JSX now has a CSS rule (re-grepped all
  `*-theme*` class tokens against `index.css`): F4 is complete, no
  new variant gap.
- `GENRE_MAP` covers all TMDB movie and TV genre ids.

## Tests

`tests/smoke.test.js` extended (same zero-dependency Node runner).
Two first-pass pins were updated to the new implementations (hero
`activeIndex`; the URL-cleanup regex pin was replaced by a stronger
test that extracts the shipped cleanup expression from `Modals.jsx`
and executes it over 16 template shapes — five built-ins plus eleven
custom shapes — asserting exact URLs and no leftover placeholders).
Ten new tests pin G1–G12 (persist helper is the only `setItem` site;
engine cancellation flag; search composite key; series normalization
in modal and history label; hero failed state; cast `cast_id` key;
honest copy result; schedule clamp and singular DAY; See All
`res.ok` retry; no `hls.js` in `index.html`).

- Command (from `media-player/`): `node --test`
- Exact result: **26 tests, 26 pass, 0 fail** (Node v24.21.0).
- `node --check` passes on `sw.js`, `src/config/constants.js`, and
  `tests/smoke.test.js` (JSX files remain exercised by the browser
  run below, since Node cannot parse them).

### Browser verification on this machine (headless Chrome, loopback HTTP)
System `google-chrome` headless, served with `python3 -m http.server`,
driven over CDP by throwaway probes in `/tmp` (`browser_probe.mjs`,
`browser_probe2.mjs`; fresh Chrome profile per run, nothing added to
the tree). Observed:

- Boot: nav, hero ("TRENDING MOVIES", slide text), and rows render;
  no Crash text, zero uncaught exceptions. (Also proves all edited
  JSX still transpiles and mounts, and the app runs fine without
  the removed hls.js script.)
- Settings path: Settings nav → header gear → "App Theme" and
  "Reset to Default" visible, no crash; clicking Reset leaves the
  section shown with no crash and zero exceptions. (The first
  probe run reported this as not visible because the probe clicked
  only the nav button; the settings section needs the second,
  in-page gear click as well. The focused second probe did both
  clicks and passed. Probe error, not an app defect.)
- Movie path: first row poster → details modal → Play Movie →
  iframe src `https://vidsrc2.ru/embed/movie/tt21357150` (clean
  movie URL, G7 built-in output unchanged). Escape closes.
- Series path (G4 causal check): seeded a legacy favorite
  `{id: 1399, Type: 'series'}` into `vaFavorites`, reloaded, opened
  it from the watchlist — the modal loaded the show (episodes
  section present, no "Failed to load details"), where the old
  derivation fetched `/3/series/1399`.

### Build
Still no build command exists (no `package.json`, bundler, or
lockfile), and none was added. Serving the static tree over HTTP is
the build; that was feasible here and is what the browser runs and
the Node tests used.

## Found, not fixed (mechanism stated)

- **Bare-id identity (first pass) stands.** Storage identity is still
  numeric id alone across favorites, lists, watched, and history;
  G3 fixes only the search-row key locally because a composite key
  needs no migration. The storage fix remains the same larger
  migration described in the first pass.
- **MediaRow and the details first fetch have no stale-response
  guard — latent, currently unreachable.** Their effect deps
  (`tmdbKey`, `dbLanguage`, `hideAdult`, `url`) can only change from
  the Settings tab, which unmounts the rows and the modal first;
  `dbLanguage` additionally has no UI at all (`setDbLanguage` is
  never called, so language is fixed at load). A future in-place
  settings control would make these races real; the G2 pattern is
  the template for fixing them then.
- **`handleNextEpisode` stamps the new episode onto the most recent
  history record for the show.** It copies that record's `season`
  and `epTitle` and updates only `episode`/`historyId`. In the
  normal flow the most recent record is the one `launchPlayer` just
  prepended for the currently playing episode, so the season
  matches; a mismatch needs that record deleted mid-play, and
  `epTitle` is never displayed anywhere (grep: written at launch,
  passed back into `launchPlayer`, never rendered). Latent.
- **Legacy history records with null season/episode** (only
  producible by pre-F6 storage) replayed via the History tab Play
  button still build player URLs with empty s/e segments. The modal
  path is fixed by G4; the direct-play path would need a defaulting
  decision for corrupted legacy data.
- **`isRTL` is hardcoded false** in the context value; the modal's
  `dir` and left/right branches are dead code with no setter or UI.
  Harmless; removing it is churn, not a defect fix.
- **ErrorBoundary has no recovery affordance** (raw message, no
  reload/reset button) and shows `undefined` for non-Error throws.
  App-level throw surface is now mostly guarded (G1), but the
  boundary itself is unchanged by design scope.
- **Unused icon destructures** (`ExternalLink`, `ChevronDown`,
  `Settings`, `Calendar` in Modals; `Filter` in Views) and the dead
  `ROW_CONFIGS.home` config are harmless leftovers, left in place.
- **Everything in the first pass's found-not-fixed list stands
  unchanged**, including: constant 10% Continue Watching progress;
  Next Episode can pass a season's end; dead `animate-in` classes;
  single remote SVG PWA icon; service worker caches nothing; fragile
  in-browser Babel loader; corrupt-storage shapes beyond
  servers/theme (writes are now guarded by G1, reads still unvalidated
  for favorites/history/lists/watched); bundled TMDB key fallback;
  broken-image icons for poster-less stored items; zoom disabled in
  the viewport meta; schedule near-midnight day-boundary shift (G11
  only clamps the negative display); `MediaRow` items-prop staleness
  and legacy `historyId`-less records.

## Unverified, plainly

- No emulator or physical device (per instructions), and no Safari
  pass: touch scrolling, safe-area insets, private-mode storage
  throwing (G1's trigger) were not reproduced in a real browser —
  G1 is pinned by source test only. Chrome headless on this Linux
  machine only.
- Actual playback inside third-party embeds was not verified (only
  iframe URL construction, as in the first pass); providers may
  block or geo-restrict regardless.
- G6 (hero failed state) and G8 (See All retry) failure paths were
  not forced in the browser because TMDB answered normally during
  the probes; both are pinned by source tests.
- The search composite key (G3) was not forced in the browser (it
  needs a movie and a show with the same id in one multi-search
  result set); pinned by source test.
- Schedule and Stats sub-views were not click-driven in the browser
  this pass; they render from context state and their changed lines
  (G11, G4 label) are pinned by tests. The browser boot exercised
  Movies, Settings gear/reset, details modal, player open/close,
  and the watchlist-to-modal path.
- TMDB/CDN availability and the bundled key's health are as observed
  during the probe runs only.

## Files changed in this pass

- `src/App.jsx` — G1, G2
- `src/components/Modals.jsx` — G4, G7, G9, G11 (episode label)
- `src/pages/Views.jsx` — G3, G4 (history label), G10, G11 (schedule clamp)
- `src/components/HeroBanner.jsx` — G5, G6
- `src/components/Grids.jsx` — G8
- `index.html` — G12 (hls.js script removed)
- `tests/smoke.test.js` — 2 pins updated, 10 tests added (26 total)
- `CHANGES-EMBER.md` — this appended section
- Unchanged this pass: `src/components/Shared.jsx`,
  `src/context/AppContext.jsx`, `src/index.jsx`,
  `src/config/constants.js`, `src/styles/index.css`,
  `manifest.json`, `sw.js`.

No commits were made and no remotes were touched.

---

# Third targeted pass (appended)

Scope: pass-1 and pass-2 sections above treated as done (nothing redone).
This pass covered only the Dec 15 plan themes for this repo: clean-checkout
buildability, README accuracy, and security (in this static PWA the
"exported components" and file/URI questions are the `window.UIP` loader
globals and every URL the app loads code or frames from). Every candidate
below was reproduced before fixing; items that did not clear the bar are
listed under Found, not fixed with their mechanisms.

**Removals: none.** One file was added (`README.md`, H3). One visibility
change beyond the fixes: a saved server template that resolves to a
non-http(s) URL now shows a closable "blocked" message in the player
instead of loading it (H1); previously such a template either executed
or left a dead spinner.

## Fixes applied

### H1 (security) A saved `javascript:` server template executed in the app origin
`src/config/constants.js` (new `isSafeEmbedUrl`), `src/pages/Views.jsx`
(`handleAddServer`), `src/components/Modals.jsx` (`PlayerOverlay`).
Mechanism before the fix: `handleAddServer` kept any pasted template that
contained `{tmdb}` or `{imdb}` verbatim and persisted it in `vaServers`;
`PlayerOverlay` substituted placeholders and set the result as the iframe
`src`. A template such as `javascript:...//{tmdb}` therefore ran script
in an `about:blank` iframe that inherits this app's origin — full access
to `localStorage` — when the victim tapped Play. The realistic entry
point is a "server URL" pasted from a forum, chat, or shared setup guide
into Settings → Add Custom Server (this app's audience does exactly that),
and the template persists across visits.

Evidence before the fix (headless Chrome 158, throwaway probe in `/tmp`):
planting `iframe.src = "javascript:window.parent.__uipPwned = 'ran|' +
origin ..."` on the served app page produced
`javascript_iframe_result: ran|http://127.0.0.1:8917|ls:1` — the script
ran in the app origin and successfully wrote parent `localStorage`.

Fix, at both ends of the path: (a) `isSafeEmbedUrl(url)` in
`constants.js` parses with `URL` (normalizing case and stripping
tab/newline tricks) and accepts only `http:`/`https:`, which also admits
protocol-relative and site-relative addresses that resolve to those
schemes; (b) `handleAddServer` dummy-substitutes `{type}`/`{tmdb}`/
`{imdb}`/`{s}`/`{e}` → `1` in the candidate template and rejects it with
an explanatory alert when the result is not http(s), so nothing unsafe is
newly saved; (c) `PlayerOverlay` checks the fully substituted `activeUrl`
(empty counts as unsafe) and renders the same closable message pattern as
the existing no-server branch, covering templates saved before this fix.
All six default templates and the normal movie/TV URLs are unaffected
(executed in tests and in the browser below).

Browser proof after the fix: with `vaServers` seeded to a
`javascript:` template, Play showed the blocked message, no iframe was
created, and the payload variable stayed unset; in Settings, filling the
real inputs with `javascript:window.__uipPwned3=1//{tmdb}` (values read
back verified), clicking Add Server fired the guard alert ("Server URL
must be an http(s) web address. Example template: ...") and the saved
server count stayed 1; restoring an https default server then played to
`https://vidsrc2.ru/embed/movie/tt21357150` as before.

### H2 (buildability/security) The two CDN helper scripts were unpinned
`index.html`. The page loaded `https://unpkg.com/@babel/standalone/babel.min.js`
(latest, whatever unpkg resolves today) and `https://cdn.tailwindcss.com`
(latest). Babel standalone is the most privileged code on the page — it
transpiles and the loader then executes every app file — and an upstream
major bump (or CDN compromise) would either break boot for every clean
checkout or silently change the code that runs. On the day of this pass
unpkg resolved the unpinned URL to `@8.1.8` and the Tailwind CDN to
`3.4.17`. Fix: pin exactly those versions
(`@babel/standalone@8.1.8/babel.min.js`, `cdn.tailwindcss.com/3.4.17`).
Evidence of zero behaviour change today: both pinned downloads are
byte-identical to the unpinned downloads (`cmp` clean; md5
`2851d373530887fcc6188d5a59585f2c` babel, `7a614b9a197e532c00d09a23b0996b5f`
tailwind), and the post-fix browser probe booted clean on the pinned URLs
with 0 uncaught exceptions. The esm.sh imports (react 18.2.0,
react-dom/client, lucide-react 0.292.0) were already exact-pinned and are
unchanged. Subresource integrity was deliberately not added; see
Found, not fixed.

### H3 (buildability/README) No README existed and the obvious open path dead-ends
The tree contained no `README.md` (or any run instructions) at any point
in passes 1–3. A clean-checkout user who opens `index.html` directly gets
a dead end with no guidance: the loader `fetch`es sibling `src/` files,
which browsers block from `file://`. Evidence (headless Chrome):
navigating to `file://.../media-player/index.html` rendered
`Crash: Failed to fetch` and nothing else. Fix: added `README.md`
recording the actual requirements — serve over HTTP(S) (with the
`python3 -m http.server 8000` example used for the probes below), internet
required (CDN code, TMDB, embeds), PWA registration needs HTTPS/localhost,
`node --test` for tests, and Settings/server-template configuration.
Every command and claim in it was exercised or is pinned by a test
(bare `node --test`, 32/32; HTTP serving; placeholder forms). No code
path changed for this item.

### Checked in this pass, no defect found
- **Loader inventory:** all 9 paths the `index.html` loader fetches exist
  on disk (new executed test reads the paths out of `index.html` itself);
  every reference is relative (`./src/...`, `./manifest.json`, `./sw.js`,
  `./src/styles/index.css`), no absolute `/src/...` paths, so serving
  from a subpath works. A fresh copy of the whole tree in `/tmp` booted
  identically (nav present, no crash, 0 exceptions).
- **Other URL sinks:** the only `innerHTML` writes in the tree are the
  static string in `src/index.jsx` and the loader crash screen in
  `index.html` (see Found, not fixed for why the latter adds no
  privilege). No `dangerouslySetInnerHTML`, `document.write`, `eval`,
  `window.open`, or `location` assignment exists. TMDB titles, list and
  server names render as React text (escaped); the YouTube trailer URL is
  a fixed `https://www.youtube.com/embed/` prefix plus the TMDB video key
  set as a React property. Search queries were already
  `encodeURIComponent`-ed (F-era code, restated).
- **Custom-server domain form:** a bare domain is upgraded to
  `https://<domain>/embed/{type}/{tmdb}/{s}/{e}` by design (the input is
  labelled "Server Domain"); arbitrary shapes belong in the full-template
  form, now documented in the README. Non-http(s) results of either form
  are rejected by H1.
- **Service worker / manifest (security angle):** `sw.js` intercepts no
  requests (`respondWith` is never called) so it cannot poison or pin a
  stale response, and its scope is its own directory. The remote manifest
  icon issue from pass 1 stands unchanged (see below).

## Tests

`tests/smoke.test.js` extended: 6 new tests (26 → 32). No pass-1/2 pin
changed. New coverage: the shipped `isSafeEmbedUrl` executed over 8
blocked shapes (plain/mixed-case/tab-injected/space-prefixed
`javascript:`, `data:`, `file:`, `vbscript:`, invalid host) and 5 allowed
shapes (https, http LAN, protocol-relative, site-relative, raw
placeholder template), plus every default template raw and substituted;
`PlayerOverlay` blocked branch present and ordered before the player
render; `handleAddServer` guard present; both CDN scripts pinned with no
unpinned URL left; all 9 loader paths extracted from `index.html` exist
on disk; README documents serving, the `file://` failure, and
`node --test`.

- Command (from `media-player/`): `node --test`
- Exact result: **32 tests, 32 pass, 0 fail** (Node v24.21.0).
- `node --check` passes on `src/config/constants.js`, `sw.js`, and
  `tests/smoke.test.js` (JSX files remain exercised by the browser run).

### Browser verification on this machine (headless Chrome 158, loopback HTTP)
Throwaway CDP probes in `/tmp/uip-p3/probe.mjs` (fresh profile per run,
nothing added to the tree), run before and after the fixes:

- Pre-fix: HTTP boot clean on then-current CDNs (Babel reported 8.1.8);
  `javascript:` iframe primitive ran in app origin and wrote parent
  `localStorage`; `file://` boot → `Crash: Failed to fetch`.
- Post-fix: HTTP boot clean on pinned CDNs, 0 exceptions; seeded
  `javascript:` template blocked at playback (message visible, no
  iframe, payload unset); Settings add of a verified-filled
  `javascript:` template fired the guard alert and saved nothing;
  normal movie path rebuilt
  `https://vidsrc2.ru/embed/movie/tt21357150`.
- Fresh-copy check: the entire tree copied to `/tmp/uip-p3/fresh` and
  served from there booted with nav present, no crash, 0 exceptions.

### Build
Still no build command (no `package.json`, bundler, or lockfile), and
none was added. Serving the static tree over HTTP is the build; that was
feasible here, including from a fresh copy, and is what the probes used.
The README now says so explicitly, including that `file://` cannot work.

## Found, not fixed (mechanism stated)

- **`window.UIP` component exports are the loader design, not an exposure
  bug.** All components are attached to `window.UIP` because the
  no-bundler loader injects each `src/` file as a module script in order
  and later files read earlier ones from `window`. Cross-origin embed
  iframes cannot reach the parent window (same-origin policy), and any
  script that can reach `window.UIP` is already same-origin code the
  loader itself injected. Closing this means a bundler, which passes 1–2
  already excluded as redesign scope.
- **Loader crash screen interpolates `err.message` into `innerHTML`**
  (`index.html`). The message sources are the fixed loader script list
  (`HTTP Error <status>: <path>`), the static "Babel compiler missing"
  string, and Babel parse errors over the app's own `src/` files. Anyone
  who could put markup into those messages already controls files the
  loader transpiles and executes as module scripts, so the sink grants
  no additional privilege; it can only mangle the crash text. Left as is
  under the evidence bar; switching that one write to `textContent` is a
  safe optional tidy for the owner.
- **No subresource integrity on the CDN scripts.** H2 pins exact versions
  so contents cannot drift silently, but bytes are still whatever the
  pinned URLs serve. SRI on the two classic scripts was not added: this
  loader's esm.sh module imports carry no integrity attribute, so two
  SRI tags would leave the module supply chain uncovered anyway, and a
  wrong hash would brick boot outright with no fallback path. If the
  owner wants integrity, it belongs with a bundled/offline build.
- **An `http://` custom template on an HTTPS deployment is blocked by
  the browser** as mixed content, leaving a blank player. H1 accepts
  http(s) both ways; auto-upgrading http→https at playback was rejected
  because http-only LAN embeds (a real custom-server case) would still
  fail, just with a TLS error instead of a mixed-content block. The
  full-template form lets the user choose `https://` where the provider
  supports it. Not probed in a browser this pass (reasoned from the
  mixed-content rule); the README states templates may be http or https
  without promising either works on every deployment.
- **Player/trailer iframes carry no `sandbox`.** Embed providers are
  cross-origin, so they cannot read this app's storage directly, but an
  unsandboxed embed can open popup ads. Adding `sandbox` risks breaking
  providers that need scripts-plus-storage or popups to play, and real
  playback by third parties is unverified here (see Unverified), so the
  trade-off cannot be evidenced either way in this pass. Not changed.
- **Everything in the pass-1 and pass-2 found-not-fixed lists stands
  unchanged and was not redone**, including: bare-id storage identity
  across media types; constant 10% Continue Watching progress; Next
  Episode past a season's end; dead `animate-in` classes; single remote
  SVG PWA icon (needs binary assets); service worker caches nothing;
  fragile in-browser Babel loader with its 200 ms `setTimeout` in
  `src/index.jsx`; corrupt-storage shapes beyond servers/theme; the
  bundled TMDB key fallback; broken-image icons for poster-less stored
  items; zoom disabled in the viewport meta; dead `ROW_CONFIGS.home`;
  schedule near-midnight day shift; `MediaRow` items-prop staleness and
  legacy `historyId`-less records; latent stale-response guards in
  `MediaRow`/details first fetch; hardcoded `isRTL: false`;
  ErrorBoundary without a recovery button.

## Unverified, plainly

- No Safari or Firefox pass and no physical device: touch scrolling,
  PWA install prompts, service-worker registration on a real phone, and
  WebView behaviour are untested. Chrome 158 headless on this Linux
  machine only (this app is a web PWA; per instructions no emulator was
  started).
- Actual playback inside third-party embeds was not verified (only
  iframe URL construction and the blocked-template branch), as in
  passes 1–2; providers may block, geo-restrict, or fail regardless.
- CDN byte-identity for H2 was verified on the day of the change; the
  pinned URLs' continued availability is the CDNs' to keep.
- The `http://`-on-HTTPS mixed-content item above was reasoned, not
  probed; no HTTPS deployment of this tree exists here.
- Settings sub-views beyond the exercised server add/remove/reset paths
  (Schedule, Stats clicks) were not browser-driven this pass; their
  code is unchanged since pass 2.

## Files changed in this pass

- `src/config/constants.js` — H1 (`isSafeEmbedUrl`)
- `src/components/Modals.jsx` — H1 (playback-time block in `PlayerOverlay`)
- `src/pages/Views.jsx` — H1 (save-time rejection in `handleAddServer`)
- `index.html` — H2 (Babel 8.1.8 and Tailwind 3.4.17 pinned)
- `README.md` — new (H3)
- `tests/smoke.test.js` — 6 tests added (32 total)
- `CHANGES-EMBER.md` — this appended section
- Unchanged this pass: `src/App.jsx`, `src/index.jsx`,
  `src/context/AppContext.jsx`, `src/components/Shared.jsx`,
  `src/components/Grids.jsx`, `src/components/HeroBanner.jsx`,
  `src/styles/index.css`, `manifest.json`, `sw.js`.

No commits were made and no remotes were touched.

---

# Fourth pass — performance and accessibility (appended)

Scope: pass-1 to pass-3 sections above treated as done (nothing redone;
the one standing item this pass supersedes is flagged under I4). This
pass covered only the two new themes: measurable waste (network bytes,
refetches, eager images) and unreachable controls (keyboard, names,
targets, focus, zoom, motion, contrast). Every fix below was measured
before changing anything; candidates that did not clear the bar are
listed under Found, not fixed with their mechanisms.

**Removals: none.** Visibility changes beyond the fixes: small grey
text lightened one Tailwind step (I11); the hero dot row's hit area grew
from 4px to 24px tall so the hero text block sits up to 20px higher
(I6); row "See All" hit areas grew 8px taller (I6); jumping the hero to
a far slide via a dot can now show the neutral backdrop briefly until
that slide's `w1280` image arrives (neighbours stay preloaded, I1);
inputs gained focus borders (I7). No layout, content, or feature
changes otherwise.

## Evidence method

Headless Chrome 158 over loopback HTTP, CDP-driven throwaway probes
(seeded `localStorage`, emulated reduced motion, real Tab/Enter/Escape
key events, accessibility-tree dumps, per-request encoded-byte counts).
This machine's `/tmp` refused file writes (EDQUOT / 0-byte `mv`), so
probes lived in the workspace root during the runs and were deleted
afterwards; every number below is from their captured output. Image
variant sizes were also measured directly: HEAD `content-length` over
5 trending backdrops/posters, and palette contrast ratios computed
from the Tailwind hex values the classes resolve to.

## Fixes applied

### I1 (perf) Hero downloaded ten `original` backdrops (5.30 MB) at boot
`src/components/HeroBanner.jsx`. Cold-boot measurement (movies home,
cache disabled): 8,664,320 encoded bytes total, of which TMDB images
were 7,644,207 (88%) and the hero alone 5,301,423 across all 10 slides
mounted at `t/p/original` (opacity-0 slides included). Direct HEAD
samples: `original` averaged 997,569 B/backdrop vs 141,362 B at
`w1280` (7.1x). Fix: backdrops now use `w1280` (the same size the
details modal already trusts full-screen), and the `src` is only set
for the active slide and its two neighbours, preserving the crossfade
for adjacent moves without mounting seven idle downloads/decodes.
Post-fix boot: 3,125,750 encoded bytes total (−64%), hero `original`
requests 0, exactly 3 hero images carrying `src`. Trade-off: a dot
jump to a non-neighbour slide briefly shows the placeholder until its
`w1280` arrives.

### I2 (perf) TV Time engine refetched every show on any state change
`src/App.jsx`. The notifications/schedule effect depends on
`[favorites, customLists, historyList, watchedEpisodes, tmdbKey,
dbLanguage]` and refetched `/tv/{id}` for every followed show on each
run (G2 fixed the stale-repaint correctness; the waste remained):
playing any movie (history write), toggling one episode watched, or
typing one character of the TMDB key each refetched all N shows.
Probe (5 seeded TV favourites): initial load 5 fetches; one
watched-toggle click → 5 more. Fix: a session cache (`useRef` Map
keyed `language|id`, successes only) — the effect fetches only ids not
yet cached and recomputes notifications/schedule from cached payloads
on later runs. Post-fix probe: toggle → 0 fetches (initial load still
5). Keying by language (not API key) is deliberate: TMDB payloads are
key-independent, so keystrokes in Settings no longer refetch either;
a failed fetch caches nothing and retries next run.

### I3 (perf) Row posters oversized; below-fold lists loaded eagerly
`src/components/Shared.jsx` (MediaRow), plus lazy attributes in
`Shared.jsx`, `Views.jsx`, `Modals.jsx`. (a) MediaRow posters used
`w500` (measured avg 78,654 B) in a 112 CSS px slot; `w342` (avg
39,234 B, 3x the slot) halves those bytes. Stored-item fallbacks
(`item.Poster`, already `w500` URLs) are unchanged, as is the See All
grid's `w500` (its ~152-170px cells justify it at 3x). (b) Only 2 of
14 `<img>` sites were lazy. Seeded probe (40 distinct posters each):
History tab had 32/40 loaded before any scroll, Watchlist 40/40.
`loading="lazy"` added to Continue Watching stills, New Episodes
stills, search results, Schedule posters, Watchlist/List/History/
notification posters, cast photos, and episode stills. Post-fix:
History 17/40 loaded before scroll (Chrome's lazy margin loads some
near-viewport images), Watchlist 35/40, both complete after scrolling.
The details-modal backdrop stays eager on purpose (it is the modal's
above-fold hero), pinned by test.

### I4 (a11y) Viewport disabled pinch zoom
`index.html`. The meta carried `maximum-scale=1.0, user-scalable=no`
(pass 1 restated it as an apparently deliberate lockdown). For
low-vision users on engines that honour it (Android Chrome), content
could not be magnified at all. Fix: both directives removed;
`width=device-width, initial-scale=1.0, viewport-fit=cover` kept. This
supersedes the pass-1 zoom note.

### I5 (a11y) Mouse-only cards unreachable by keyboard
Everywhere a `div`/`span`/`img` with `onClick` opened details, replaced
with the app's existing MediaRow pattern (`tabIndex={0}` + Enter —
extended to Space with `preventDefault`) in: Continue Watching cards,
New Episodes cards, See All grid cards, search results, Schedule
cards, Watchlist items, custom-list poster images, History-adjacent
notification rows, Settings server rows, and episode thumbnails
(future episodes keep `tabIndex={-1}`: they are not actionable). Row
"See All" spans became real `<button>`s. Cards wrapping a nested
button (Continue Watching remove, server remove) guard
`e.target !== e.currentTarget` so the inner button's own keys never
double-fire the card. Probe: before, 24 Tab presses in Search cycled
only nav+input and never landed on any of the 13 results, and 4
cursor-pointer elements were unfocusable (the See All spans); after,
Tab lands on all 13 results in order and unfocusable clickables = 0.
Enter on a focused MediaRow card opens the modal (browser-verified).

### I6 (a11y) Unnamed buttons, 4px targets, silent toggle/tab states
`HeroBanner.jsx`, `Modals.jsx`, `Views.jsx`, `Shared.jsx`,
`Grids.jsx`, `App.jsx`. Chrome accessibility tree pre-fix: 20 buttons
on Movies home, 12 unnamed (2 hero chevrons + 10 dots); targets
measured 6x4px (active dot 20x4px). Fixes: chevrons and dots gained
`aria-label`s (dots name their slide; active dot `aria-current`);
dots restructured to a 24px-tall padded button around the unchanged
visual bar (measured after: 26x24px, active 40x24px); chevrons and the
Continue Watching remove button gained `focus:opacity-100` (they were
`opacity-0` until hover — focusable but invisible); "See All" buttons
padded to 40x24px; hero Info column padded to 36x39px (measured,
was 20px wide); close/back/bell/settings/play/delete/remove-server/
exit-trailer buttons gained labels (`aria-expanded` on the bell);
episode watched toggles gained `aria-pressed` + stateful labels;
profile sub-tabs gained `aria-pressed` + a visible focus colour;
Safe Search toggle gained label + `aria-pressed`; bottom nav gained
`aria-current="page"`. Post-fix AX tree: 24 buttons, 0 unnamed (the
+4 are the former See All spans); zero buttons under 24px in either
dimension on the home view at 1280x820.

### I7 (a11y) Placeholder-only inputs and invisible focus
Search, list-name, server-name, and server-domain inputs had no
accessible name beyond a disappearing placeholder; several inputs
removed the focus outline with no replacement; the TMDB key's
`<label>` was not associated with its input. Fixes: `aria-label` on
all four inputs and the season `<select>`; `htmlFor`/`id` pairing for
the TMDB key; `focus:border-theme` on text inputs (rule already
existed from F4), a new `.focus-within\:border-theme` rule so the
search container highlights while typing, `placeholder:text-gray-400`
on placeholder-bearing inputs, and `focus-visible:text-white` on
profile sub-tabs. Browser check: search input now reports its
accessible name ("Search movies and shows") in the tab walk.

### I8 (a11y) Modals leaked Tab to background controls; details had no Escape
`src/components/Modals.jsx` (both components). Pre-fix tab walk with
the details modal open reached the bottom-nav Schedule/Settings
buttons and then the covered hero Play/Info/Watchlist/dots behind the
opaque overlay; Escape did nothing in the details modal (player
already handled it). Fix, same shape in both overlays: roots are
programmatically focusable (`tabIndex={-1}` + ref) and take initial
focus; a document `keydown` traps Tab/Shift+Tab among the overlay's
visible focusables (including the zero-focusable loading/blocked
branches, where Tab is swallowed), closes details on Escape, and
restores focus to the opener on unmount (the player's existing Escape
effect is unchanged). Post-fix walks: details cycles
Close→Play Movie→Trailer→Watchlist→Add to List only; player cycles
Cast→Select server→Close only; Escape closes details; closing the
player returned focus to the original poster card (probe-verified
end-to-end: Enter on card → modal → Play → Escape → focus back on the
same card).

### I9 (a11y) Unnamed iframes, missing alt text, silent spinner
Both iframes (player, trailer) now carry `title` (player:
`Video player: <title>`; probe-verified `Video player: Avengers:
Doomsday` with the clean movie URL). All 14 `<img>` sites now carry
`alt`: title text where the image is the sole content (See All grid,
Watchlist, list posters), `alt=""` where adjacent text already names
it (hero backdrop vs its `<h1>`, details backdrop vs `<h2>`, search/
schedule/history/notification rows, episode stills, cast photos).
`LoadingSpinner` gained `role="status"` + `aria-label="Loading"`.

### I10 (a11y) Motion ignored prefers-reduced-motion
Hero auto-advanced every 6s under emulated `prefers-reduced-motion`
(probe: heading changed Avengers: Doomsday → Dune: Part Three within
6.8s) with no pause control. Fix: the auto-advance effect returns
early when the media query matches (manual arrows/dots/drag still
work), and `index.css` gained the standard reduced-motion block
collapsing animation/transition durations (spinner, pulse, scales,
crossfade become effectively instant). Post-fix probe: heading
unchanged after 6.8s under the same emulation.

### I11 (a11y) Small grey text failed WCAG AA contrast
Computed ratios (Tailwind hex on the app's backgrounds): `gray-500`
3.45–3.96:1 and `gray-600` 2.21–2.54:1 across page/card/modal
backgrounds — both below AA's 4.5:1 for normal text, and gray-600
below even the 3:1 large-text floor; `gray-400` is 5.58–7.55:1
everywhere. Every text-bearing `text-gray-500` site (bottom-nav idle
labels at 10px, profile sub-tabs, empty states, 10px dates, stats
labels, helpers) and the episode-overview `text-gray-600` branch now
use `gray-400`; a test pins the remaining counts (see Tests). The one
surviving `text-gray-500` is the watched-toggle icon colour —
non-text at 3.84:1 on the modal background passes the 3:1 floor, and
its state is now carried by `aria-pressed`, not colour alone.

### Checked in this pass, no defect found
- MediaRow cards already had `tabIndex`+Enter (the pattern I5 reuses);
  hero chevrons measured 40px targets; bottom-nav buttons already had
  a scale-based focus indicator; search already debounces 500ms; the
  hero interval already cleans up; poster containers everywhere fix
  aspect/height in CSS (checked all 14 img sites — no CLS-shaped hole
  to pin); row/See All images were already lazy.

## Tests

`tests/smoke.test.js` extended: 12 new tests (32 → 44), no pass-1/2/3
pin changed. New coverage: viewport allows zoom; hero `w1280` +
neighbour gate; MediaRow `w342`; executed scans that every `<img>`
has `alt`, that below-fold images are lazy while the details backdrop
stays eager, and that `text-gray-500/600` text sites are gone (one
icon-colour survivor pinned with its reason); engine cache pattern
present and fetch-all pattern absent; per-file keyboard tab-stop
counts and the nested-button target guard; accessible names/states
across all touched files; dot/Info hit-area classes; trap listeners
(2), Escape in details, 5 programmatically-focusable overlay roots;
reduced-motion guard + CSS block.

- Command (from `media-player/`): `node --test`
- Exact result: **44 tests, 44 pass, 0 fail** (Node v24.21.0).
- `node --check` passes on `src/config/constants.js`, `sw.js`, and
  `tests/smoke.test.js`.

### Browser verification on this machine (headless Chrome 158, loopback HTTP)
Throwaway CDP probes (fresh profile per run, removed afterwards), run
before and after the fixes:

- Boot (cache disabled, encoded bytes): pre 8,664,320 total
  (TMDB images 7,644,207; hero originals 5,301,423 / 10 imgs) → post
  3,125,750 (TMDB images 2,095,907; hero originals 0; 3 hero `w1280`
  with `src`). Final check: no crash text, 0 uncaught exceptions, AX
  unnamed buttons 12 → 0, cursor-pointer-but-unfocusable 4 → 0,
  buttons <24px: dots×10 + (post-button-conversion See All×4 at 16px
  tall, subsequently padded) + Info at 20px wide → 0 after padding
  (dots 26x24, See All 40x24, Info 36x39 measured in-browser).
- Keyboard: Search results 0/13 reachable → 13/13 in tab order;
  details modal leaked Tab to covered nav/hero controls and ignored
  Escape → Tab cycles 5 modal controls only, Escape closes; player
  iframe title `(none)` → `Video player: Avengers: Doomsday`, Tab
  cycles its 3 controls, Escape closes, focus restored to the
  originating card.
- Reduced motion (emulated): hero advanced → hero holds still.
- Engine (5 seeded shows): initial 5 fetches both runs; watched
  toggle refetch 5 → 0.
- Lazy lists (40 seeded distinct posters each): History loaded
  pre-scroll 32 → 17, Watchlist 40 → 35; all load after scrolling.

### Build
Still no build command (no `package.json`, bundler, or lockfile), and
none was added. Serving the static tree over HTTP is the build; that
was feasible here and is what the tests and probes used.

## Found, not fixed (mechanism stated)

- **Theme-colour text fails AA in three of four presets.** Computed:
  as text on page/card backgrounds indigo 3.05/2.82:1, Netflix red
  4.00/3.70:1, Max purple 3.54/3.28:1 (normal text needs 4.5:1);
  Hulu green passes as text (11.69:1) but white button text on it is
  1.64:1. White on indigo/netflix/max buttons passes (6.29/4.79/5.42).
  These are user-selectable brand presets; darkening/lightening them
  or adding per-theme text-safe variants is a palette decision for
  the owner, not a smallest-change fix. The neutral greys (I11) were
  swapped because they carried no brand meaning.
- **CDN/code weight is the loader design.** Measured identity sizes:
  Babel standalone 2,287,787 B (548,236 encoded at boot), Tailwind
  Play 407,279 B (127,028 encoded), lucide-react module 428,827 B.
  Removing the in-browser transform/Play-CDN needs a bundler, which
  prior passes excluded as redesign. Deferring the two head scripts
  was examined and rejected: Babel must execute before the loader
  transforms anything either way, so time-to-app does not improve,
  and the loader already races it with a 100ms fallback.
- **200ms mount delay** (`src/index.jsx`). Deliberate order hedge for
  the injected-module loader (pass-1 standing item); shrinking it
  risks a mount race for 200ms on a multi-second CDN boot.
- **App re-renders the tree per keystroke in the TMDB-key input.**
  The context value is an unmemoized object and `setTmdbKey` fires per
  character. Its measurable consequence (engine refetch per
  character) is fixed by I2; the residual render cost is small
  because image `src`s are stable (no refetch/reload) and was not
  measurable in milliseconds here, so a memoization refactor was
  judged churn against regression risk on this pass's bar.
- **History tab renders up to 500 rows** (the `launchPlayer` cap) with
  no virtualization. I3 lazy-loads their images; the DOM cost of 500
  rows remains when that tab is open.
- **No landmark semantics** (no `<nav>`/`<main>`; bottom bar is a div
  of labelled buttons, now with `aria-current`). Headings/buttons are
  navigable and named; a semantics-only markup pass was left out as
  non-control churn.
- **Popover dismissal is mouse-first.** Notifications panel closes
  via its bell toggle or outside click (no Escape); list/server menus
  sit inside the trapped overlays, where Escape closes the whole
  overlay. Reachable, but not per-popover idiomatic.
- **Blocked/no-server player branches have no visible Close button**
  (click-anywhere + "Tap to close" text from H1). Keyboard closes via
  Escape and Tab is trapped (I8); adding a button was deferred to
  avoid reworking the H1-pinned branches for a cosmetic gain.
- **Episode title span remains mouse-only** (`Modals.jsx`): the same
  launch action is keyboard-reachable on the thumbnail tab stop right
  beside it; a second stop for one action would be noise.
- **Font `@import` chain** (`index.css`): the Google Fonts stylesheet
  arrived in 1,252 encoded bytes at boot with `display=swap`; against
  an 8.7MB measured boot dominated by images/code it is not the lever
  the bar asks for. Left as is.
- **Everything in the pass-1 to pass-3 found-not-fixed lists stands**
  except zoom (I4 supersedes it), including: bare-id storage identity;
  constant 10% Continue Watching progress; Next Episode past season
  end; dead `animate-in` classes; single remote SVG PWA icon; service
  worker caches nothing; fragile in-browser loader; corrupt-storage
  shapes beyond servers/theme; bundled TMDB key fallback; broken-image
  icons for poster-less stored items (alt text does not hide the
  graphic; only Continue Watching hides on error); dead
  `ROW_CONFIGS.home`; schedule near-midnight shift; `MediaRow`
  items-prop staleness; legacy `historyId`-less records; latent stale
  guards in `MediaRow`/details first fetch; hardcoded `isRTL: false`;
  ErrorBoundary without a recovery button.

## Unverified, plainly

- No emulator or physical device, no Safari/Firefox (per the standing
  constraints): Chrome 158 headless on this Linux machine only.
  Touch scrolling, phone-viewport wrap of the widened hero dot row,
  and safe-area behaviour were not re-measured on a small viewport
  (target sizes are CSS-px fixed, measured at 1280x820).
- No real screen-reader pass (NVDA/JAWS/VoiceOver): evidence is the
  Chrome accessibility tree plus scripted Tab/Enter/Escape walks.
- Reduced motion was emulated via CDP; no OS-level setting was toggled.
- Actual playback inside third-party embeds was not verified (iframe
  URL + title only, as in prior passes).
- Contrast ratios are arithmetic from palette hex values, not sampled
  rendered pixels, and text over photographic backdrops (hero/details
  titles) varies by image and was not measured.
- Lazy-load counts depend on Chrome's lazy margin at an 820px-tall
  viewport (17/40 History posters still loaded pre-scroll post-fix);
  smaller phone viewports defer more, larger ones less.
- TMDB/CDN availability and image sizes are as observed during the
  probe runs; the 5-backdrop/5-poster size samples are indicative,
  not a census.

## Files changed in this pass

- `index.html` — I4 (viewport zoom lock removed)
- `src/styles/index.css` — I7 (`focus-within` theme rule), I10
  (reduced-motion block)
- `src/App.jsx` — I2 (engine cache), I6 (`aria-current`), I11 (nav grey)
- `src/components/HeroBanner.jsx` — I1 (`w1280` + neighbour gate), I6
  (labels, targets, focus visibility), I9 (alt), I10 (motion guard)
- `src/components/Shared.jsx` — I3 (`w342`, lazy), I5 (card keyboard,
  See All button), I6 (remove label/target), I9 (spinner status, alt)
- `src/components/Grids.jsx` — I5 (card keyboard), I6 (back label),
  I9 (alt)
- `src/components/Modals.jsx` — I3 (lazy stills/photos), I5 (episode
  thumbnail keyboard), I6 (toggle/select/close labels), I7 (select
  label), I8 (traps, Escape, focus restore), I9 (iframe titles, alt),
  I11 (grey text)
- `src/pages/Views.jsx` — I3 (lazy), I5 (search/schedule/favorites/
  list/notification/server keyboard), I6 (bell/gear/play/delete/
  remove labels, tab pressed states), I7 (input labels, focus borders,
  TMDB label pairing), I9 (alt), I11 (grey text)
- `tests/smoke.test.js` — 12 tests added (44 total)
- `CHANGES-EMBER.md` — this appended section
- Unchanged this pass: `src/config/constants.js`,
  `src/context/AppContext.jsx`, `src/index.jsx`, `manifest.json`,
  `sw.js`, `README.md`.

No commits were made and no remotes were touched.

