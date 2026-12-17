// =====================================================================
// Kitchen timers: as many as you like, each with a name ("Tjestenina",
// "Pećnica"). Add, pause, +1 minute, remove. When one ends it beeps until
// you stop it (or 2 minutes), and the phone vibrates. Kept on this device,
// so a reload keeps them running. The header's timer button shows the next
// one while any are on.
// =====================================================================
import { L, h, icon, readJson, writeJson, toast, SVG_NS } from './base.js';

const KEY = 'dc_timers';
const RING_MAX_MS = 2 * 60_000;
const listeners = new Set();
let list = (readJson(KEY) ?? []).filter((t) => t && t.id && Number.isFinite(t.total));
let ticker = null;
let audio = null;

const save = () => { writeJson(KEY, list); listeners.forEach((fn) => { try { fn(); } catch { /* next */ } }); run(); };
export const leftMs = (t, now = Date.now()) => (t.end ? Math.max(0, t.end - now) : t.left ?? t.total);
export const fmt = (ms) => {
  const s = Math.ceil(ms / 1000);
  const hh = Math.floor(s / 3600); const mm = Math.floor((s % 3600) / 60); const ss = s % 60;
  return hh ? `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`;
};
const running = () => list.filter((t) => t.end && !t.done);

// ---- sound: made here (no sound file), started from a tap so the browser allows it later
function ctx() {
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { audio = null; }
  return audio;
}
function beep() {
  const a = ctx(); if (!a) return;
  const t0 = a.currentTime;
  for (let i = 0; i < 3; i += 1) {
    const o = a.createOscillator(); const g = a.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t0 + i * 0.28);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + i * 0.28 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.28 + 0.2);
    o.connect(g).connect(a.destination);
    o.start(t0 + i * 0.28); o.stop(t0 + i * 0.28 + 0.22);
  }
}

// ---- the big "done" screen
const alarmTitle = h('h2', { class: 'tm-alarm-title' });
const alarmSub = h('p', { class: 'tm-alarm-sub' });
// a <dialog> of its own: it then opens above any other open window (the timers page too)
const alarmEl = h('dialog', { class: 'tm-alarm', role: 'alertdialog' },
  h('div', { class: 'tm-alarm-card' }, icon('timer'), alarmTitle, alarmSub,
    h('div', { class: 'tm-alarm-acts' },
      h('button', { class: 'if-btn', type: 'button', onclick: () => { ringing().forEach((t) => addTime(t.id, 60_000)); } }, L('+1 min', '+1 min')),
      h('button', { class: 'if-btn is-primary tm-stop', type: 'button', onclick: () => stopAll() }, L('Stop', 'Stop')))));
const ringing = () => list.filter((t) => t.done && !t.quiet);
function paintAlarm() {
  const r = ringing();
  if (!alarmEl.isConnected) { document.body.append(alarmEl); alarmEl.addEventListener('cancel', (e) => { e.preventDefault(); stopAll(); }); }
  if (!r.length) { if (alarmEl.open) alarmEl.close(); return; }
  // above everything, also above a window opened after it
  // windows open on top of each other in the order they were opened; ours is moved to the end of the
  // page when it opens, so "the last open window on the page" is the one on top
  const open = [...document.querySelectorAll('dialog[open]')];
  if (!alarmEl.open || open[open.length - 1] !== alarmEl) {
    if (alarmEl.open) alarmEl.close();
    document.body.append(alarmEl);
    try { alarmEl.showModal(); } catch { alarmEl.setAttribute('open', ''); }
  }
  alarmTitle.textContent = r.length === 1 ? L(`${r[0].name}: gotovo!`, `${r[0].name}: done!`) : L(`Gotovo: ${r.map((t) => t.name).join(', ')}`, `Done: ${r.map((t) => t.name).join(', ')}`);
  alarmSub.textContent = L(`Postavljeno na ${fmt(r[0].total)}`, `Set for ${fmt(r[0].total)}`);
}
function stopAll() {
  for (const t of ringing()) t.quiet = true;
  list = list.filter((t) => !(t.done && t.quiet && t.autoRemove));
  save();
}

let lastBeep = 0;
function tick() {
  const now = Date.now();
  let changed = false;
  for (const t of list) {
    if (t.end && !t.done && t.end <= now) {
      t.done = true; t.doneAt = now; changed = true;
      try { navigator.vibrate?.([300, 150, 300, 150, 300]); } catch { /* no vibration */ }
    }
    // rings until stopped, then goes quiet by itself
    if (t.done && !t.quiet && now - t.doneAt > RING_MAX_MS) { t.quiet = true; changed = true; }
  }
  if (changed) { writeJson(KEY, list); }
  if (ringing().length && now - lastBeep > 1200) { lastBeep = now; beep(); }
  paintAlarm();
  listeners.forEach((fn) => { try { fn(); } catch { /* next */ } });
  if (!running().length && !ringing().length) { clearInterval(ticker); ticker = null; }
}
function run() { if (!ticker && (running().length || ringing().length)) { ticker = setInterval(tick, 250); } paintAlarm(); }

// ---- changing the list
export function addTimer(name, ms) {
  ctx(); // from the tap: the sound may play later
  const n = list.filter((t) => !t.done).length + 1;
  const t = { id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: String(name || '').trim() || L(`Timer ${n}`, `Timer ${n}`), total: ms, end: Date.now() + ms, done: false };
  list.push(t);
  save();
  return t;
}
export function addTime(id, ms) {
  const t = list.find((x) => x.id === id); if (!t) return;
  if (t.done) { t.done = false; t.quiet = false; t.end = Date.now() + ms; t.total = ms; }
  else if (t.end) t.end += ms; else t.left = (t.left ?? t.total) + ms;
  save();
}
export function pauseTimer(id) {
  const t = list.find((x) => x.id === id); if (!t || t.done) return;
  if (t.end) { t.left = Math.max(0, t.end - Date.now()); t.end = null; } else { ctx(); t.end = Date.now() + (t.left ?? t.total); t.left = null; }
  save();
}
export function removeTimer(id) { list = list.filter((x) => x.id !== id); save(); }
export const timers = () => list;
export const onTimers = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

// ---- the page
const PRESETS = [1, 2, 3, 5, 8, 10, 12, 15, 20, 30, 45, 60];
const NAMES = () => [L('Tjestenina', 'Pasta'), L('Riža', 'Rice'), L('Jaja', 'Eggs'), L('Krumpir', 'Potatoes'), L('Pećnica', 'Oven'), L('Tijesto', 'Dough'), L('Juha', 'Soup'), L('Meso', 'Meat')];
const presetLabel = (m) => (m >= 60 ? [String(m / 60).replace('.', ','), 'h'] : [String(m), 'min']);
const RING = 2 * Math.PI * 27; // circumference of the progress ring
export function openTimers() {
  const name = h('input', { class: 'ed-input tm-name', type: 'text', maxlength: 30, placeholder: L('Naziv (nije obavezno)', 'Name (optional)'), 'aria-label': L('Naziv timera', 'Timer name') });
  const mins = h('input', { class: 'tm-mins', type: 'number', inputmode: 'numeric', min: 0, max: 600, placeholder: '00', 'aria-label': L('Minute', 'Minutes') });
  const secs = h('input', { class: 'tm-mins', type: 'number', inputmode: 'numeric', min: 0, max: 59, placeholder: '00', 'aria-label': L('Sekunde', 'Seconds') });
  const chipsEl = h('div', { class: 'tm-names' });
  const paintChips = () => chipsEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === name.value.trim())));
  chipsEl.append(...NAMES().map((n) => h('button', { class: 'tm-chip', type: 'button', onclick: () => { name.value = name.value.trim() === n ? '' : n; paintChips(); } }, n)));
  name.addEventListener('input', paintChips);
  const start = (ms) => {
    if (!(ms > 0)) { mins.focus(); return; }
    const t = addTimer(name.value, ms);
    name.value = ''; mins.value = ''; secs.value = ''; paintChips();
    toast(`${t.name}: ${fmt(ms)}`);
  };
  const ringEl = () => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64'); svg.setAttribute('class', 'tm-ring'); svg.setAttribute('aria-hidden', 'true');
    for (const cls of ['tm-ring-bg', 'tm-ring-fg']) {
      const c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('class', cls); c.setAttribute('cx', '32'); c.setAttribute('cy', '32'); c.setAttribute('r', '27');
      if (cls === 'tm-ring-fg') c.setAttribute('stroke-dasharray', RING.toFixed(2));
      svg.append(c);
    }
    return svg;
  };
  const listEl = h('div', { class: 'tm-list' });
  const listHead = h('h3', { class: 'tm-h' }, L('Uključeni', 'Running'));
  const paint = () => {
    const now = Date.now();
    const sorted = [...list].sort((a, b) => (a.done === b.done ? leftMs(a, now) - leftMs(b, now) : a.done ? -1 : 1));
    listHead.hidden = !sorted.length;
    if (!sorted.length) { listEl.dataset.ids = ''; listEl.replaceChildren(); return; }
    // only the numbers change each tick: rows are rebuilt when the list changes
    const ids = sorted.map((t) => `${t.id}:${!!t.end}:${t.done}:${t.quiet}`).join('|');
    if (listEl.dataset.ids !== ids) {
      listEl.dataset.ids = ids;
      listEl.replaceChildren(...sorted.map((t) => {
        const paused = !t.end && !t.done;
        const main = t.done
          ? h('button', { class: 'tm-ringbtn', type: 'button', disabled: t.quiet, 'aria-label': L('Utišaj', 'Silence'), onclick: () => { t.quiet = true; save(); } }, ringEl(), icon('bell'))
          : h('button', { class: 'tm-ringbtn', type: 'button', 'aria-label': t.end ? L(`Pauziraj ${t.name}`, `Pause ${t.name}`) : L(`Nastavi ${t.name}`, `Resume ${t.name}`), onclick: () => pauseTimer(t.id) }, ringEl(), icon(t.end ? 'pause' : 'play'));
        return h('div', { class: `tm-row${t.done ? ' is-done' : ''}${paused ? ' is-paused' : ''}`, 'data-id': t.id },
          main,
          h('div', { class: 'tm-info' },
            h('span', { class: 'tm-rname' }, t.name),
            h('span', { class: 'tm-left' }),
            h('span', { class: 'tm-of' }, t.done ? (t.quiet ? L('gotovo', 'done') : L('zvoni – dodirni zvonce', 'ringing – tap the bell')) : paused ? L(`pauza · od ${fmt(t.total)}`, `paused · of ${fmt(t.total)}`) : L(`od ${fmt(t.total)}`, `of ${fmt(t.total)}`))),
          h('div', { class: 'tm-acts' },
            t.done ? null : h('button', { class: 'tm-pill', type: 'button', onclick: () => addTime(t.id, 60_000) }, '+1'),
            t.done ? null : h('button', { class: 'tm-pill', type: 'button', onclick: () => addTime(t.id, 5 * 60_000) }, '+5'),
            h('button', { class: 'tm-pill tm-del', type: 'button', 'aria-label': L(`Ukloni ${t.name}`, `Remove ${t.name}`), onclick: () => removeTimer(t.id) }, icon(t.done ? 'check' : 'trash'))));
      }));
    }
    for (const row of listEl.querySelectorAll('.tm-row')) {
      const t = list.find((x) => x.id === row.dataset.id); if (!t) continue;
      const left = t.done ? 0 : leftMs(t, now);
      row.querySelector('.tm-left').textContent = t.done ? L('Gotovo!', 'Done!') : fmt(left);
      const part = t.done ? 0 : Math.min(1, Math.max(0, left / t.total)); // what is left, shrinking
      row.querySelector('.tm-ring-fg').style.strokeDashoffset = (RING * (1 - part)).toFixed(2);
    }
  };
  const off = onTimers(paint);
  const refresh = setInterval(paint, 1000); // a paused list also shows the right numbers
  const dlg = h('dialog', { class: 'sheet tm-dlg', 'aria-label': L('Timeri', 'Timers') },
    h('div', { class: 'sheet-head' }, h('h2', {}, L('Kuhinjski timeri', 'Kitchen timers')),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': L('Zatvori', 'Close'), onclick: () => dlg.close() }, icon('close'))),
    h('div', { class: 'sheet-body tm-body' },
      listHead, listEl,
      h('section', { class: 'tm-add' },
        h('h3', { class: 'tm-h' }, L('Novi timer', 'New timer')),
        name, chipsEl,
        h('div', { class: 'tm-presets' }, PRESETS.map((m) => {
          const [n, u] = presetLabel(m);
          return h('button', { class: 'tm-preset', type: 'button', 'aria-label': L(`Pokreni ${n} ${u}`, `Start ${n} ${u}`), onclick: () => start(m * 60_000) }, h('b', {}, n), h('small', {}, u));
        })),
        h('div', { class: 'tm-custom' },
          h('label', { class: 'tm-field' }, mins, h('small', {}, 'min')),
          h('span', { class: 'tm-colon' }, ':'),
          h('label', { class: 'tm-field' }, secs, h('small', {}, 's')),
          h('button', { class: 'if-btn is-primary tm-go', type: 'button', onclick: () => start((Number(mins.value) || 0) * 60_000 + (Number(secs.value) || 0) * 1000) }, icon('play'), L('Pokreni', 'Start')))),
      h('p', { class: 'tm-foot' }, icon('bell'), L('Zvoni na ovom uređaju – ostavi ga upaljenog, s uključenim zvukom.', 'Rings on this device – leave it on, with the sound up.'))));
  dlg.addEventListener('close', () => { off(); clearInterval(refresh); dlg.remove(); });
  document.body.append(dlg);
  paint();
  dlg.showModal();
  // on a phone the keyboard would cover the presets: only focus the name on bigger screens
  if (matchMedia('(min-width: 700px)').matches) setTimeout(() => name.focus({ preventScroll: true }), 50);
}

// ---- the header button: the next timer while any are on
export function timersButton() {
  const label = h('span', { class: 'dc-tmlabel' });
  const btn = h('button', { class: 'dc-hbtn dc-tmbtn', type: 'button', 'aria-label': L('Timeri', 'Timers'), onclick: () => openTimers() }, icon('timer'), label);
  const paint = () => {
    const now = Date.now();
    const on = list.filter((t) => !t.done || !t.quiet).sort((a, b) => (a.done ? -1 : b.done ? 1 : leftMs(a, now) - leftMs(b, now)));
    const t = on[0];
    label.textContent = !t ? '' : t.done ? L('gotovo!', 'done!') : `${fmt(leftMs(t, now))}${on.length > 1 ? ` +${on.length - 1}` : ''}`;
    btn.classList.toggle('is-on', !!t);
    btn.classList.toggle('is-ringing', !!t?.done);
  };
  onTimers(paint);
  setInterval(paint, 1000);
  paint();
  run(); // timers left running before a reload
  return btn;
}
