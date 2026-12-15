# Universal Index Player

A static single-page PWA for browsing movies and TV shows (TMDB metadata)
and playing them through third-party embed providers. There is **no build
step and no bundler**: `index.html` fetches the files under `src/`,
transpiles the JSX in the browser with Babel standalone, and mounts the app.
React, ReactDOM, and lucide-react load from esm.sh (pinned versions in the
import map), Tailwind from the Play CDN, and metadata/images from TMDB.

## Run it (clean checkout)

Serve the folder over HTTP(S), then open it in a browser:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000/
```

Any static file server works the same way. Two things will bite if you skip
this:

- **Opening `index.html` as a `file://` page does not work.** The loader
  fetches sibling files (`./src/...`) and browsers block that fetch from
  `file://`, so the page stops at a "Crash: Failed to fetch" screen.
- **An internet connection is required.** The CDN scripts, the TMDB API,
  poster images, and the playback embeds are all remote; without them the
  app cannot load its code or data.

For the PWA bits (service worker, install prompt) serve over HTTPS or
`http://localhost` — service workers do not register on plain HTTP elsewhere
or on `file://`.

## Tests

Zero-dependency, Node's built-in runner (Node 18+). From this folder:

```sh
node --test
```

## Configuration

Everything is set in the in-app **Settings** tab and stored in
`localStorage` on this origin (watchlist, history, watched episodes, custom
lists, theme, servers, API key). Nothing is sent anywhere except the
requests the features themselves make (TMDB API, image CDN, embed player,
YouTube trailer).

- **TMDB API key** — a bundled key is used until you change it in Settings;
  paste your own key there to use it instead.
- **Safe Search (+18)** — hides adult titles in rows, search, and grids.
- **Default Server** — which embed provider plays titles. Built-in
  providers can be removed (the last one cannot) or restored with
  "Reset to Default".
- **Add Custom Server** accepts either:
  - a full embed template using the placeholders `{type}`, `{tmdb}`,
    `{imdb}`, `{s}`, and `{e}` — for example
    `https://example.com/embed/{type}/{tmdb}/{s}/{e}` (the `{s}`/`{e}`
    parts are stripped automatically for movies), or
  - a bare domain, which becomes
    `https://<domain>/embed/{type}/{tmdb}/{s}/{e}`.
  Only http(s) web addresses are accepted (site-relative and
  protocol-relative addresses are fine); other schemes such as
  `javascript:` are rejected, and a saved template that resolves to a
  non-http(s) URL is blocked in the player with an explanation.

Playback itself happens inside the provider's third-party embed page, so
whether a title plays depends on that provider (availability, region, ads)
and is outside this app's control.
