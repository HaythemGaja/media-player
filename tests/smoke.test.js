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
  assert.ok(hero.includes('items[currentIndex % items.length]'));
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

test('player movie URL cleanup handles reversed s/e params', () => {
  const modals = read('src/components/Modals.jsx');
  assert.ok(modals.includes(String.raw`[?&](e|episode)=\{e\}&(s|season)=\{s\}`));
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
