// =====================================================================
// The app: a header (title, timers, language), the calculator, and
// the offline copy (sw.js). Nothing is sent anywhere – the numbers, the
// flours you have and the timers stay in this browser (localStorage).
// =====================================================================
import { L, LANG, h, icon, readJson, setLang, toast } from './base.js';
import { doughPanel } from './dough.js';
import { timersButton } from './timers.js';
import { helpButton, tourFirstTime } from './tour.js';
import { wizardView } from './wizard.js';
import { PLAIN, plainStore, plainPanel } from './plain.js';

const BUGS_URL = 'https://github.com/hrenchi/dough-calculator/issues/new/choose';
export const VERSION = '1.13.1';

// ---- colours: the device's light or dark setting (the browser bar follows it)
const meta = document.querySelector('meta[name="theme-color"]');
const lightMq = matchMedia('(prefers-color-scheme: light)');
const paintBar = () => meta?.setAttribute('content', lightMq.matches ? '#F4EFE8' : '#141110');
paintBar();
lightMq.addEventListener?.('change', paintBar);

const langBtn = h('button', { class: 'dc-hbtn', type: 'button', lang: LANG === 'hr' ? 'en' : 'hr',
  'aria-label': LANG === 'hr' ? 'Switch to English' : 'Prebaci na hrvatski', onclick: () => setLang(LANG === 'hr' ? 'en' : 'hr') },
icon('globe'), LANG === 'hr' ? 'EN' : 'HR');

document.title = L('Kalkulator tijesta', 'Dough calculator');

// ---- two ways in: step by step (a few questions, then the recipe) or the whole calculator ("Advanced").
// Both change the same settings. Someone new starts step by step; whoever used it before, as they were.
const MODE_KEY = 'dc_mode';
// the doughs that don't rise (pasta, shortcrust, stretched): their own panel, picked in the same row of kinds
let store = null;
const panel = doughPanel({ plain: { kinds: () => Object.entries(PLAIN).map(([id, p]) => ({ id, name: p.name(), ic: p.ic })), active: () => store?.active ?? null, pick: (id) => store.setActive(id) } });
store = plainStore(panel.__api);
store.on(() => panel.__api.paintKinds());
const plainView = plainPanel(store);
panel.__api.paintKinds();
// from the end of the guide: the method, the ingredients or the settings, of whichever dough it was
const showPart = (tab) => {
  if (!store.active) { panel.__api.show(tab); return; }
  plainView.__paint();
  const el = document.querySelector(tab === 'bake' ? '.pl-method' : tab === 'weigh' ? '.pl-ingcard' : '.pl');
  if (tab === 'recipe' || !el) scrollTo({ top: 0 }); else el.scrollIntoView({ block: 'start' });
};
let mode = (() => { try { const m = localStorage.getItem(MODE_KEY); if (m === 'wizard' || m === 'advanced') return m; } catch { /* no storage */ } return readJson('dc_dough') ? 'advanced' : 'wizard'; })();
const wizard = wizardView(panel.__api, { plain: store, onAdvanced: (tab) => { setMode('advanced', false); showPart(tab); } });
const modeSeg = h('div', { class: 'pd-seg dc-mode', role: 'radiogroup', 'aria-label': L('Način', 'Mode') });
function setMode(m, tour = true) {
  mode = m === 'wizard' ? 'wizard' : 'advanced';
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* no storage */ }
  wizard.hidden = mode !== 'wizard'; panel.hidden = mode === 'wizard';
  document.body.classList.toggle('is-wizard', mode === 'wizard');
  modeSeg.replaceChildren(...[['wizard', L('Korak po korak', 'Step by step')], ['advanced', L('Napredno', 'Advanced')]].map(([k, t]) => h('button', {
    type: 'button', role: 'radio', 'data-mode': k, 'aria-checked': String(mode === k), onclick: () => { if (mode !== k) { setMode(k); scrollTo({ top: 0 }); } } }, t)));
  if (mode === 'wizard') wizard.__show();
  if (tour) tourFirstTime(mode); // each way's own tour, once
}
// the tour of "Advanced" opens the whole calculator
document.addEventListener('dc-mode', (e) => setMode(e.detail));

document.body.append(
  h('header', { class: 'dc-head' }, h('h1', {}, icon('bread'), L('Kalkulator tijesta', 'Dough calculator')), timersButton(), helpButton(), langBtn),
  h('main', { class: 'dc-main' }, modeSeg, wizard, panel, plainView),
  h('footer', { class: 'dc-foot' }, L(`Sve se računa na ovom uređaju i radi bez interneta · v${VERSION}`, `Everything is worked out on this device and works offline · v${VERSION}`),
    // a plain link to the bug form on GitHub: opened only when tapped, nothing is sent by the app
    h('a', { class: 'dc-bug', href: BUGS_URL, target: '_blank', rel: 'noopener noreferrer' }, L('Prijavi grešku', 'Report a bug'))),
);

setMode(mode);

// ---- offline: the files are kept by the service worker (not on file://)
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !new URLSearchParams(location.search).has('nosw')) {
  const sw = navigator.serviceWorker;
  // a copy newer than this page (a new version came while it was open, or the page came from the copy): offer a reload
  let offered = false;
  const newer = (a, b) => { const x = a.split('.').map(Number); const y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  sw.addEventListener('message', (e) => {
    const v = e.data?.version;
    if (!v || offered || !newer(v.replace(/^dough-v/, ''), VERSION)) return; // an older copy (the page is already the new one): nothing to offer
    offered = true;
    toast(L('Nova verzija je spremna', 'A new version is ready'), 'info', { action: L('Učitaj', 'Reload'), onAction: () => location.reload() });
  });
  const ask = () => sw.controller?.postMessage('version');
  sw.addEventListener('controllerchange', ask);
  sw.register('./sw.js').then((reg) => {
    ask();
    // an open page looks for a new version every hour and when it is looked at again
    setInterval(() => reg.update().catch(() => {}), 3_600_000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => { /* still works online */ });
}
