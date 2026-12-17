// =====================================================================
// The app: a header (title, timers, language, theme), the calculator, and
// the offline copy (sw.js). Nothing is sent anywhere – the numbers, the
// flours you have and the timers stay in this browser (localStorage).
// =====================================================================
import { L, LANG, h, icon, setLang, readJson, writeJson } from './base.js';
import { doughPanel } from './dough.js';
import { timersButton } from './timers.js';

export const VERSION = '1.0.4';

// ---- theme: auto (the device's), dark or light
const THEME_KEY = 'dc_theme';
const THEMES = ['auto', 'dark', 'light'];
let theme = THEMES.includes(readJson(THEME_KEY)) ? readJson(THEME_KEY) : 'auto';
const meta = document.querySelector('meta[name="theme-color"]');
function applyTheme() {
  const root = document.documentElement;
  if (theme === 'auto') root.removeAttribute('data-theme'); else root.dataset.theme = theme;
  const light = theme === 'light' || (theme === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
  meta?.setAttribute('content', light ? '#EEF1F7' : '#131B2E');
}
applyTheme();
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', applyTheme);
const themeName = () => ({ auto: L('Tema: automatski', 'Theme: automatic'), dark: L('Tema: tamna', 'Theme: dark'), light: L('Tema: svijetla', 'Theme: light') }[theme]);
const themeBtn = h('button', { class: 'dc-hbtn', type: 'button', 'aria-label': themeName(), title: themeName(), onclick: () => {
  theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
  writeJson(THEME_KEY, theme); applyTheme(); paintTheme();
} });
function paintTheme() {
  themeBtn.replaceChildren(icon(theme === 'light' ? 'sun' : theme === 'dark' ? 'moon' : 'sparkle'));
  themeBtn.setAttribute('aria-label', themeName()); themeBtn.title = themeName();
}
paintTheme();

const langBtn = h('button', { class: 'dc-hbtn', type: 'button', lang: LANG === 'hr' ? 'en' : 'hr',
  'aria-label': LANG === 'hr' ? 'Switch to English' : 'Prebaci na hrvatski', onclick: () => setLang(LANG === 'hr' ? 'en' : 'hr') },
icon('globe'), LANG === 'hr' ? 'EN' : 'HR');

document.title = L('Kalkulator tijesta', 'Dough calculator');
document.body.append(
  h('header', { class: 'dc-head' }, h('h1', {}, icon('bread'), L('Kalkulator tijesta', 'Dough calculator')), timersButton(), langBtn, themeBtn),
  h('main', { class: 'dc-main' }, doughPanel()),
  h('footer', { class: 'dc-foot' }, L(`Sve se računa na ovom uređaju i radi bez interneta · v${VERSION}`, `Everything is worked out on this device and works offline · v${VERSION}`)),
);

// ---- offline: the files are kept by the service worker (not on file://)
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !new URLSearchParams(location.search).has('nosw')) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* still works online */ });
}
