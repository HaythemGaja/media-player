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
