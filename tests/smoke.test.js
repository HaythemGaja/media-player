// Zero-dependency smoke tests (Node built-in runner): node --test
// Pins the Ember perfecting-pass fixes. JSX files cannot run under Node
// directly (the app transpiles them in-browser via Babel), so JSX fixes
// are pinned by source assertions; plain JS is evaluated for real.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('constants.js evaluates and server templates carry placeholders', () => {
  const fakeWindow = {};
  vm.runInNewContext(read('src/config/constants.js'), { window: fakeWindow });
  const { DEFAULT_SERVERS, ROW_CONFIGS, GENRE_MAP } = fakeWindow.UIP;
  assert.equal(DEFAULT_SERVERS.length, 6);
  for (const s of DEFAULT_SERVERS) {
    assert.ok(s.urlTemplate.includes('{type}'), s.id);
    assert.ok(s.urlTemplate.includes('{tmdb}') || s.urlTemplate.includes('{imdb}'), s.id);
  }
  for (const key of ['home', 'movies', 'tv']) assert.equal(ROW_CONFIGS[key].length, 4, key);
  assert.equal(GENRE_MAP[28], 'Action');
});

test('sw.js parses as a valid script', () => {
  assert.doesNotThrow(() => new vm.Script(read('sw.js')));
});

test('manifest.json parses with required PWA fields', () => {
  const m = JSON.parse(read('manifest.json'));
  assert.ok(m.name && m.start_url && m.display);
  assert.ok(Array.isArray(m.icons) && m.icons.length > 0);
});

test('index.html loader lists scripts in dependency order', () => {
  const html = read('index.html');
  const order = ['constants.js', 'AppContext.jsx', 'Shared.jsx', 'Grids.jsx', 'HeroBanner.jsx', 'Modals.jsx', 'Views.jsx', 'App.jsx', 'index.jsx'];
  let last = -1;
  for (const name of order) {
    const i = html.indexOf(name);
    assert.ok(i > last, name + ' out of order');
    last = i;
  }
});

test('ProfileView defines handleResetServers used by Reset button', () => {
  const views = read('src/pages/Views.jsx');
  assert.match(views, /const handleResetServers = \(\) =>/);
  assert.match(views, /onClick=\{handleResetServers\}/);
  assert.match(views, /setServers\(DEFAULT_SERVERS\)/);
});

test('removing servers refuses to remove the last server', () => {
  const views = read('src/pages/Views.jsx');
  assert.match(views, /if \(servers\.length <= 1\) return;/);
});

test('stats bucket counts series history as tv', () => {
  const views = read('src/pages/Views.jsx');
  assert.match(views, /item\.Type === 'series' \? 'tv' : item\.Type/);
});

test('search keeps poster-only results and ignores stale responses', () => {
  const views = read('src/pages/Views.jsx');
  assert.ok(views.includes('(i.backdrop_path || i.poster_path)'));
  assert.ok(views.includes('let cancelled = false;'));
});

test('SeeAllView dedupes appended pages by id', () => {
  const grids = read('src/components/Grids.jsx');
  assert.ok(grids.includes('valid.filter(v => !prev.some(p => p.id === v.id))'));
});

test('HeroBanner guards currentIndex modulo items length', () => {
  const hero = read('src/components/HeroBanner.jsx');
  assert.ok(hero.includes('const activeIndex = currentIndex % items.length;'));
  assert.ok(hero.includes('const heroItem = items[activeIndex];'));
  assert.ok(hero.includes('index === activeIndex'));
  assert.ok(hero.includes('idx === activeIndex'));
});

test('App guards localStorage reads and validates saved servers/theme', () => {
  const app = read('src/App.jsx');
  assert.ok(app.includes("try { return localStorage.getItem('vaTmdbKey')"));
  assert.ok(app.includes('Array.isArray(parsed) && parsed.length > 0'));
  assert.ok(app.includes('t.color && t.hover && t.light'));
});

test('launchPlayer guards null season/episode and preserves runtime/genres on replay', () => {
  const app = read('src/App.jsx');
  assert.ok(app.includes('season != null && episode != null'));
  assert.ok(app.includes('|| item.runtime ||'));
  assert.ok(app.includes('|| item.genres || []'));
  assert.ok(app.includes('fullDetails?.external_ids?.imdb_id, Title:'));
});

test('PlayerOverlay runs useMemo before the null early return and guards empty servers', () => {
  const modals = read('src/components/Modals.jsx');
  const memoAt = modals.indexOf('const activeUrl = useMemo');
  const returnAt = modals.indexOf('if (!activePlayerMedia) return null;');
  assert.ok(memoAt > -1 && returnAt > memoAt, 'useMemo must precede early return');
  assert.ok(modals.includes('if (!activePlayerMedia || !activeServer) return'));
  assert.ok(modals.includes('if (!activeServer) return'));
  assert.ok(modals.includes("activePlayerMedia.episode != null"));
});

test('player movie URL cleanup strips s/e from every template shape (executed)', () => {
  // Extract the shipped cleanup expression verbatim and execute it. The
  // {type}/{tmdb}/{imdb} pre-substitution mirrors PlayerOverlay's first
  // three replaces; the cleanup chain under test is the real source line.
  const modals = read('src/components/Modals.jsx');
  const line = modals.split('\n').find(l => l.includes('return formatted.replace') && l.includes('-\\{s\\}-\\{e\\}'));
  assert.ok(line, 'movie cleanup line found');
  const expr = line.trim().replace(/^return /, '').replace(/;$/, '');
  const cleanup = new Function('formatted', 'return (' + expr + ');');
  const sub3 = (tpl) => tpl.replace(/\{type\}/g, 'movie').replace(/\{tmdb\}/g, 550).replace(/\{imdb\}/g, 'tt0137523');
  const cases = [
    ['https://proxy.garageband.rocks/embed/{type}/{imdb}/{s}/{e}', 'https://proxy.garageband.rocks/embed/movie/tt0137523'],
    ['https://vsembed.ru/embed/{type}/{imdb}/{s}/{e}', 'https://vsembed.ru/embed/movie/tt0137523'],
    ['https://vidsrc2.ru/embed/{type}/{imdb}?s={s}&e={e}', 'https://vidsrc2.ru/embed/movie/tt0137523'],
    ['https://autoembed.to/{type}/tmdb/{tmdb}-{s}-{e}', 'https://autoembed.to/movie/tmdb/550'],
    ['https://player.smashy.stream/{type}/{tmdb}?s={s}&e={e}', 'https://player.smashy.stream/movie/550'],
    ['https://x.test/embed/{type}/{imdb}?e={e}&s={s}', 'https://x.test/embed/movie/tt0137523'],
    ['https://x.test/embed/{type}/{imdb}?s={s}&e={e}&extra=1', 'https://x.test/embed/movie/tt0137523?extra=1'],
    ['https://x.test/embed/{type}/{imdb}?e={e}&s={s}&extra=1', 'https://x.test/embed/movie/tt0137523?extra=1'],
    ['https://x.test/embed/{type}/{imdb}?extra=1&s={s}&e={e}', 'https://x.test/embed/movie/tt0137523?extra=1'],
    ['https://x.test/embed/{type}/{imdb}?s={s}', 'https://x.test/embed/movie/tt0137523'],
    ['https://x.test/embed/{type}/{imdb}?e={e}', 'https://x.test/embed/movie/tt0137523'],
    ['https://x.test/embed/{type}/{imdb}?season={s}&episode={e}', 'https://x.test/embed/movie/tt0137523'],
    ['https://x.test/embed/{type}/{imdb}?season={s}&episode={e}&x=9', 'https://x.test/embed/movie/tt0137523?x=9'],
    ['https://x.test/embed/{type}/{imdb}/{s}/{e}?foo=bar', 'https://x.test/embed/movie/tt0137523?foo=bar'],
    ['https://x.test/embed/{type}/{imdb}?s={s}&foo=bar', 'https://x.test/embed/movie/tt0137523?foo=bar'],
    ['https://x.test/embed/{type}/{imdb}?foo=bar&e={e}', 'https://x.test/embed/movie/tt0137523?foo=bar'],
  ];
  for (const [tpl, want] of cases) {
    const got = cleanup(sub3(tpl));
    assert.equal(got, want, tpl);
    assert.ok(!/[{}]/.test(got), tpl);
  }
});

test('DetailsModal fails visibly instead of trapping on spinner, preselects episode season', () => {
  const modals = read('src/components/Modals.jsx');
  assert.ok(modals.includes('Failed to load details.'));
  assert.ok(modals.includes('if (!data || !data.id) throw new Error'));
  assert.ok(modals.includes('media.newEpInfo || media.nextEpInfo'));
  assert.ok(modals.includes('setSeason(parseInt(e.target.value))'));
  assert.ok(modals.includes('(details.backdrop_path || details.poster_path) ? <img'));
  assert.ok(modals.includes('let cancelled = false;'));
});

test('CSS defines the themed variant classes used in JSX', () => {
  const css = read('src/styles/index.css');
  for (const needle of [
    String.raw`.hover\:text-theme:hover`,
    String.raw`.hover\:bg-theme:hover`,
    String.raw`.hover\:bg-theme-hover:hover`,
    String.raw`.hover\:border-theme:hover`,
    String.raw`.focus\:border-theme:focus`,
    String.raw`.group-hover\:border-theme\/50`,
  ]) assert.ok(css.includes(needle), needle);
});

test('App persists storage through one guarded helper only', () => {
  const app = read('src/App.jsx');
  assert.equal(app.split('localStorage.setItem').length - 1, 1);
  assert.ok(app.includes("const persist = (key, value) => { try { localStorage.setItem(key, value); } catch(e) {} };"));
  assert.ok(app.includes("persist('vaFavorites', JSON.stringify(favorites))"));
});

test('TV Time engine ignores stale responses via cancellation flag', () => {
  const app = read('src/App.jsx');
  assert.ok(app.includes('let cancelled = false;'));
  assert.ok(app.includes('if (cancelled) return;'));
  assert.ok(app.includes('if (!cancelled) setLoadingNotifications(false);'));
  assert.ok(app.includes('return () => { cancelled = true; };'));
  assert.ok(app.includes('.catch(() => null)'));
});

test('search rows key on media_type plus id (movie/TV id spaces overlap)', () => {
  const views = read('src/pages/Views.jsx');
  assert.ok(views.includes('key={`${item.media_type}-${item.id}`}'));
});

test('series-typed media opens as tv in modal and labels as episode in history', () => {
  const modals = read('src/components/Modals.jsx');
  assert.ok(modals.includes("const rawType = media.media_type || media.Type || (media.name ? 'tv' : 'movie');"));
  assert.ok(modals.includes("const type = rawType === 'series' ? 'tv' : rawType;"));
  const views = read('src/pages/Views.jsx');
  assert.ok(views.includes("(h.Type === 'tv' || h.Type === 'series') ? `S${h.season} E${h.episode}` : 'Movie'"));
});

test('HeroBanner shows nothing after a failed fetch instead of pulsing forever', () => {
  const hero = read('src/components/HeroBanner.jsx');
  assert.ok(hero.includes('if (!res.ok) throw new Error(`HTTP Error ${res.status}`)'));
  assert.ok(hero.includes('setFailed(true)'));
  assert.ok(hero.includes('failed ? null :'));
});

test('cast rows key on cast_id so multi-role actors do not collide', () => {
  const modals = read('src/components/Modals.jsx');
  assert.ok(modals.includes('key={actor.cast_id || actor.id}'));
});

test('share list only claims copied when execCommand reports success', () => {
  const views = read('src/pages/Views.jsx');
  assert.ok(views.includes("const copied = document.execCommand('copy')"));
  assert.ok(views.includes("if (!copied) throw new Error('Copy failed')"));
  assert.ok(views.includes('alert("Could not copy list to clipboard.")'));
});

test('schedule day counts never go negative and episode label singularizes one day', () => {
  const views = read('src/pages/Views.jsx');
  assert.ok(views.includes('Math.max(0, Math.ceil((airDate - new Date())'));
  const modals = read('src/components/Modals.jsx');
  assert.ok(modals.includes("DAY${daysUntil === 1 ? '' : 'S'}"));
});

test('SeeAll keeps Load More retry after an HTTP error instead of blanking', () => {
  const grids = read('src/components/Grids.jsx');
  assert.ok(grids.includes('if (!res.ok) throw new Error(`HTTP Error ${res.status}`)'));
});

test('index.html does not load the unused hls.js bundle', () => {
  const html = read('index.html');
  assert.ok(!html.includes('hls.js'));
});

test('isSafeEmbedUrl allows http(s)/relative and blocks script schemes (executed)', () => {
  // Evaluate constants.js for real (URL global supplied, as browsers do) and
  // run the shipped checker over hostile and legitimate embed addresses.
  const fakeWindow = {};
  vm.runInNewContext(read('src/config/constants.js'), { window: fakeWindow, URL });
  const { DEFAULT_SERVERS, isSafeEmbedUrl } = fakeWindow.UIP;
  assert.equal(typeof isSafeEmbedUrl, 'function');
  const blocked = [
    'javascript:alert(1)//550',
    'JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    ' javascript:alert(1)',
    'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
    'file:///etc/passwd',
    'vbscript:msgbox(1)',
    'https://exa mple.com/embed/1',
  ];
  for (const u of blocked) assert.equal(isSafeEmbedUrl(u), false, u);
  const allowed = [
    'https://vidsrc2.ru/embed/movie/tt0137523',
    'http://192.168.1.5:8096/embed/tv/550/1/1',
    '//player.example.com/embed/movie/550',
    '/embed/movie/550',
    'https://x.test/embed/{type}/{tmdb}/{s}/{e}',
  ];
  for (const u of allowed) assert.equal(isSafeEmbedUrl(u), true, u);
  for (const s of DEFAULT_SERVERS) {
    assert.equal(isSafeEmbedUrl(s.urlTemplate), true, 'raw template ' + s.id);
    const played = s.urlTemplate.replace(/\{type\}/g, 'tv').replace(/\{tmdb\}/g, 550).replace(/\{imdb\}/g, 'tt0137523').replace(/\{s\}/g, 1).replace(/\{e\}/g, 2);
    assert.equal(isSafeEmbedUrl(played), true, 'played url ' + s.id);
  }
});

test('PlayerOverlay shows the blocked message instead of an iframe for unsafe embed URLs', () => {
  const modals = read('src/components/Modals.jsx');
  assert.ok(modals.includes('LoadingSpinner, isSafeEmbedUrl'));
  assert.ok(modals.includes('!activeUrl || !isSafeEmbedUrl(activeUrl)'));
  assert.ok(modals.includes('was blocked because it is not an http(s) web address'));
  const blockedAt = modals.indexOf('was blocked because');
  const closeAt = modals.indexOf('const closePlayer');
  const noServerAt = modals.indexOf('No streaming servers configured');
  assert.ok(noServerAt > -1 && blockedAt > noServerAt && closeAt > blockedAt, 'blocked branch sits between no-server branch and player render');
});

test('Add Custom Server rejects non-http(s) templates before saving', () => {
  const views = read('src/pages/Views.jsx');
  assert.ok(views.includes('isSafeEmbedUrl } = window.UIP'));
  assert.match(views, /const probeUrl = finalTemplate\.replace\(/);
  assert.ok(views.includes('if (!isSafeEmbedUrl(probeUrl))'));
  assert.ok(views.includes('Server URL must be an http(s) web address'));
});

test('index.html pins the babel and tailwind CDN scripts to exact versions', () => {
  const html = read('index.html');
  assert.ok(html.includes('https://unpkg.com/@babel/standalone@8.1.8/babel.min.js'));
  assert.ok(html.includes('https://cdn.tailwindcss.com/3.4.17'));
  assert.ok(!html.includes('@babel/standalone/babel.min.js'), 'unpinned babel url remains');
  assert.ok(!html.includes('src="https://cdn.tailwindcss.com"'), 'unpinned tailwind url remains');
});

test('every script path in the index.html loader exists on disk', () => {
  const html = read('index.html');
  const paths = [...html.matchAll(/'\.\/(src\/[^']+)'/g)].map(m => m[1]);
  assert.equal(paths.length, 9);
  for (const p of paths) assert.ok(fs.existsSync(path.join(ROOT, p)), p);
});

test('README documents HTTP serving, the file:// failure, and the test command', () => {
  const readme = read('README.md');
  assert.ok(readme.includes('python3 -m http.server'));
  assert.ok(readme.includes('http://localhost:8000/'));
  assert.ok(readme.includes('file://'));
  assert.ok(readme.includes('node --test'));
  assert.ok(!readme.includes('npm install'));
});

test('viewport meta does not disable pinch zoom', () => {
  const html = read('index.html');
  assert.ok(!html.includes('user-scalable=no'), 'user-scalable=no present');
  assert.ok(!html.includes('maximum-scale'), 'maximum-scale present');
  assert.ok(html.includes('width=device-width') && html.includes('viewport-fit=cover'));
});

test('hero backdrops are right-sized (w1280) and only neighbours of the active slide load', () => {
  const hero = read('src/components/HeroBanner.jsx');
  assert.ok(hero.includes('t/p/w1280'), 'w1280 hero backdrop missing');
  assert.ok(!hero.includes('t/p/original'), 'original-size hero backdrop remains');
  assert.ok(hero.includes('const nearActive'), 'neighbour gate missing');
  assert.ok(hero.includes('index === (activeIndex + 1) % items.length'));
  assert.ok(hero.includes('index === (activeIndex + items.length - 1) % items.length'));
});

test('MediaRow posters use w342 for the 112px slot', () => {
  const shared = read('src/components/Shared.jsx');
  assert.ok(shared.includes('image.tmdb.org/t/p/w342${item.poster_path}'));
  assert.ok(!shared.includes('image.tmdb.org/t/p/w500${item.poster_path}'));
});

test('every img in src carries an alt attribute (executed scan)', () => {
  const files = ['src/App.jsx', 'src/components/Shared.jsx', 'src/components/Grids.jsx', 'src/components/HeroBanner.jsx', 'src/components/Modals.jsx', 'src/pages/Views.jsx'];
  for (const f of files) {
    for (const line of read(f).split('\n')) {
      if (line.includes('<img')) assert.ok(line.includes('alt='), f + ': ' + line.trim().slice(0, 80));
    }
  }
});

test('below-fold images lazy-load; the details backdrop stays eager (executed scan)', () => {
  const files = ['src/components/Shared.jsx', 'src/components/Grids.jsx', 'src/components/Modals.jsx', 'src/pages/Views.jsx'];
  for (const f of files) {
    for (const line of read(f).split('\n')) {
      if (!line.includes('<img')) continue;
      if (line.includes('t/p/w1280')) continue; // modal hero backdrop: eager on purpose
      assert.ok(line.includes('loading="lazy"'), f + ': ' + line.trim().slice(0, 80));
    }
  }
});

test('TV Time engine caches show details instead of refetching every show on any state change', () => {
  const app = read('src/App.jsx');
  assert.ok(app.includes('const showCacheRef = useRef(new Map());'));
  assert.ok(app.includes('const cache = showCacheRef.current;'));
  assert.ok(app.includes('filter(id => !cache.has('));
  assert.ok(app.includes('cache.set(`${dbLanguage}|${missingIds[i]}`, show)'));
  assert.ok(app.includes('const details = [...tvShows.keys()].map(id => cache.get('));
  assert.ok(!app.includes('Array.from(tvShows.keys()).map(id =>'), 'fetch-every-show pattern remains');
});

test('clickable cards are keyboard-focusable with Enter/Space activation', () => {
  const shared = read('src/components/Shared.jsx');
  const grids = read('src/components/Grids.jsx');
  const views = read('src/pages/Views.jsx');
  const modals = read('src/components/Modals.jsx');
  const count = (s, re) => (s.match(re) || []).length;
  assert.ok(count(shared, /tabIndex=\{0\}/g) >= 3, 'Shared tab stops: MediaRow, ContinueWatching, NewEpisodes');
  assert.ok(count(grids, /tabIndex=\{0\}/g) >= 1, 'Grids SeeAll card');
  assert.ok(count(views, /tabIndex=\{0\}/g) >= 6, 'Views: search, schedule, favorites, list img, notification, server row');
  assert.ok(modals.includes('tabIndex={isFuture ? -1 : 0}'), 'episode thumbnail (future episodes excluded from tab order)');
  // cards wrapping a nested button must not double-fire on the button's keys
  assert.ok(shared.includes('if (e.target !== e.currentTarget) return;'));
  assert.ok(views.includes('if (e.target !== e.currentTarget) return;'));
  // See All is a real button now, not a clickable span
  assert.ok(shared.includes('<button onClick={() => onSeeAll'));
  assert.ok(!shared.includes('<span onClick={() => onSeeAll'));
});

test('icon-only controls carry accessible names and states', () => {
  const hero = read('src/components/HeroBanner.jsx');
  assert.ok(hero.includes('aria-label="Previous slide"') && hero.includes('aria-label="Next slide"'));
  assert.ok(hero.includes('aria-label={`Go to slide ${idx + 1}:'));
  assert.ok(hero.includes("aria-current={idx === activeIndex ? 'true' : undefined}"));
  const modals = read('src/components/Modals.jsx');
  assert.ok(modals.includes('aria-label="Close"'));
  assert.ok(modals.includes('aria-label="Exit trailer"'));
  assert.ok(modals.includes('aria-pressed={isEpWatched}'));
  assert.ok(modals.includes('aria-label="Season"'));
  assert.ok(modals.includes('title="Trailer"'));
  assert.ok(modals.includes('Video player: ${activePlayerMedia.title}'));
  assert.ok(modals.includes('aria-label="Select server"'));
  const views = read('src/pages/Views.jsx');
  for (const label of ['aria-label="Search movies and shows"', 'aria-label="Notifications"', 'aria-label="Settings"', 'aria-label="List name"', 'aria-label="Server name"', 'aria-label="Server domain or full embed template"', 'aria-label="Safe Search"', 'htmlFor="tmdb-api-key"', 'id="tmdb-api-key"']) {
    assert.ok(views.includes(label), label);
  }
  assert.ok(views.includes('aria-pressed={hideAdult}'));
  assert.ok(views.includes('aria-expanded={showNotif}'));
  const app = read('src/App.jsx');
  assert.ok(app.includes("aria-current={isActive ? 'page' : undefined}"));
  const shared = read('src/components/Shared.jsx');
  assert.ok(shared.includes('role="status"') && shared.includes('aria-label="Loading"'));
  const grids = read('src/components/Grids.jsx');
  assert.ok(grids.includes('aria-label="Back"'));
});

test('hero dots have a 24px-class hit area with the visual bar unchanged', () => {
  const hero = read('src/components/HeroBanner.jsx');
  assert.ok(hero.includes('className="p-2.5 flex items-center justify-center"'));
  assert.ok(hero.includes('<span className={`h-1 rounded-full'));
  // the narrower Info column button measured 20px wide pre-fix; padding lifts it over 24px
  assert.ok(hero.includes('hover:text-white transition-colors px-2'));
});

test('details modal traps Tab, closes on Escape, and restores focus; player traps Tab too', () => {
  const modals = read('src/components/Modals.jsx');
  const detailsPart = modals.split('const PlayerOverlay')[0];
  assert.ok(detailsPart.includes("if (e.key === 'Escape') { onCloseRef.current(); return; }"), 'details Escape handler');
  assert.equal(modals.split("document.addEventListener('keydown', onKeyDown)").length - 1, 2, 'one trap listener per overlay');
  assert.equal(modals.split('tabIndex={-1}').length - 1, 5, 'details x2 roots + player x3 roots are programmatically focusable');
  assert.ok(modals.includes('prevFocus.focus({ preventScroll: true })'), 'focus restored on unmount');
});

test('reduced-motion users get no hero auto-advance and no CSS animation', () => {
  const hero = read('src/components/HeroBanner.jsx');
  assert.ok(hero.includes("window.matchMedia('(prefers-reduced-motion: reduce)').matches"));
  const css = read('src/styles/index.css');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(css.includes('.focus-within\\:border-theme:focus-within'));
});

test('small grey text uses gray-400 (AA contrast), gray-600 text gone (executed scan)', () => {
  const files = ['src/App.jsx', 'src/components/Shared.jsx', 'src/components/Grids.jsx', 'src/components/HeroBanner.jsx', 'src/components/Modals.jsx', 'src/pages/Views.jsx'];
  let gray500Modals = 0;
  for (const f of files) {
    const n = read(f).split('text-gray-500').length - 1;
    if (f.endsWith('Modals.jsx')) gray500Modals = n; else assert.equal(n, 0, f);
    assert.equal(read(f).split('text-gray-600').length - 1, 0, f + ' text-gray-600');
  }
  // the one survivor is the watched-toggle ICON colour (non-text, passes 3:1);
  // its state is conveyed by aria-pressed, not colour alone
  assert.equal(gray500Modals, 1);
});
