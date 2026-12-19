// =====================================================================
// The small shared helpers: language, elements, icons, toasts, storage.
// =====================================================================

// Croatian or English – the toggle in the header keeps it on this device
export const LANG = (() => { try { const v = localStorage.getItem('dc_lang'); if (v === 'en' || v === 'hr') return v; } catch { /* no storage */ }
  return /^(hr|bs|sr|sh)\b/i.test(navigator.language || '') ? 'hr' : 'en'; })();
export const L = (hr, en) => (LANG === 'en' ? en : hr);
export const LOCALE = LANG === 'en' ? 'en-GB' : 'hr-HR';
document.documentElement.lang = LANG;
export function setLang(v) { try { localStorage.setItem('dc_lang', v); } catch { /* no storage */ } location.reload(); }

export const $ = (sel) => document.querySelector(sel);

// Create an element: h('div', { class: 'x', onclick: fn }, child1, 'text', …)
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

// line icons, 24 × 24, drawn with a stroke
export const ICONS = {
  alert: ['M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', 'M12 9v4', 'M12 17h.01'],
  basket: ['M5 10l2 10h10l2-10z', 'M3 10h18', 'M8 10l3-6', 'M16 10l-3-6', 'M10 14v3', 'M14 14v3'],
  bell: ['M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z', 'M10 20a2 2 0 0 0 4 0'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  close: ['M18 6L6 18', 'M6 6l12 12'],
  idea: ['M9 18h6', 'M10 22h4', 'M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z'],
  list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3.5 6h.01', 'M3.5 12h.01', 'M3.5 18h.01'],
  minus: ['M5 12h14'],
  play: ['M7 4.5v15l12-7.5z'],
  pause: ['M8 5v14', 'M16 5v14'],
  plus: ['M12 5v14', 'M5 12h14'],
  timer: ['M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M12 10v4l2.5 2', 'M9.5 2h5', 'M12 2v4'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13', 'M10 11v6', 'M14 11v6'],
  // the kinds of dough
  pizza: ['M12 21.5L3.6 6.8a17 17 0 0 1 16.8 0z', 'M5.2 9.6a13.5 13.5 0 0 1 13.6 0', 'M9 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0', 'M13 14a1 1 0 1 0 2 0 1 1 0 1 0-2 0', 'M11 17.2h.01'],
  focaccia: ['M3 11a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v4.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 15.5z', 'M3 14c0 .8 1 1.3 2.5 1.3h13c1.5 0 2.5-.5 2.5-1.3', 'M7 10.6h.01', 'M10.5 11.6h.01', 'M14 10.6h.01', 'M17.4 11.6h.01'],
  // a stalk of wheat: suggest a mix of flours
  wheat: ['M12 22V9', 'M12 9c-1.2-1.6-1.2-3.4 0-5 1.2 1.6 1.2 3.4 0 5z', 'M12 13c-2.5 0-4-1.5-4.5-3.5 2.5 0 4 1.5 4.5 3.5z', 'M12 13c2.5 0 4-1.5 4.5-3.5-2.5 0-4 1.5-4.5 3.5z',
    'M12 17c-2.5 0-4-1.5-4.5-3.5 2.5 0 4 1.5 4.5 3.5z', 'M12 17c2.5 0 4-1.5 4.5-3.5-2.5 0-4 1.5-4.5 3.5z'],
  // the tabs: a recipe card, a kitchen scale, an oven
  recipe: ['M6 3h11.5a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6z', 'M6 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2', 'M9.5 8h5.5', 'M9.5 12h5.5', 'M9.5 16h3'],
  scale: ['M5 7.5h14a7 3.5 0 0 1-14 0z', 'M12 11v2', 'M6.5 13h11l1.5 8h-14z', 'M12 16.2v1.6'],
  oven: ['M4 3.5h16v17H4z', 'M4 8.5h16', 'M7 6h.01', 'M10 6h.01', 'M7.5 12h9v5.5h-9z'],
  bread: ['M5 20v-8.5a7 5.5 0 0 1 14 0V20z', 'M9.5 9.5L8 12', 'M13 8.8L11.5 11.3', 'M16.4 10L15.2 12', 'M3 20h18'],
  brioche: ['M3 20h18', 'M4.5 20c0-4.2 3.4-7 7.5-7s7.5 2.8 7.5 7', 'M8.5 13.6a3.5 3.5 0 0 1 7 0', 'M12 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
  help: ['M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0', 'M9.2 9.2a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.4-2.8 4', 'M12 17.5h.01'],
  // what the bread bakes in: a cast-iron pot with a lid, a loaf tin, a tray
  pot: ['M4.5 11h15v6.5a2.5 2.5 0 0 1-2.5 2.5H7a2.5 2.5 0 0 1-2.5-2.5z', 'M3 11h18', 'M6.5 11a5.5 3 0 0 1 11 0', 'M11 6.5h2', 'M2 13h2.5', 'M19.5 13H22'],
  tin: ['M3 10h18l-2 9.5H5z', 'M6 10c0-3.2 2.8-4.5 6-4.5s6 1.3 6 4.5'],
  tray: ['M2 16h20', 'M3 16l1 3h16l1-3', 'M6 16c0-4.5 2.8-6.5 6-6.5s6 2 6 6.5'],
  // the doughs that don't rise: ribbons of pasta, a tart, a strudel
  pasta: ['M4 7c2.5 1.5 5 1.5 8 0s5.5-1.5 8 0', 'M4 11c2.5 1.5 5 1.5 8 0s5.5-1.5 8 0', 'M4 15c2.5 1.5 5 1.5 8 0s5.5-1.5 8 0', 'M4 19c2.5 1.5 5 1.5 8 0s5.5-1.5 8 0'],
  tart: ['M2.5 12h19l-2 6.5h-15z', 'M5 12l1.2-2.5', 'M9 12l.6-2.5', 'M15 12l-.6-2.5', 'M19 12l-1.2-2.5', 'M6.2 9.5h11.6'],
  strudel: ['M3 16c0-2 1.5-3.5 4-3.5h10c2.5 0 4 1.5 4 3.5s-1.5 3.5-4 3.5H7c-2.5 0-4-1.5-4-3.5z', 'M7 12.5c0 2 1.3 3.5 3 3.5', 'M11 12.5c0 2 1.3 3.5 3 3.5', 'M15 12.5c0 2 1.3 3.5 3 3.5', 'M5 9c3-3 11-3 14 0'],
  globe: ['M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0', 'M3 12h18', 'M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9s1.3-6.5 3.8-9z'],
  copy: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
  share: ['M12 3v12', 'M7 8l5-5 5 5', 'M5 13v7h14v-7'],
};

export const SVG_NS = 'http://www.w3.org/2000/svg';
export function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ICONS[name] ?? ICONS.alert) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

export const readJson = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
export const writeJson = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } };

// Copy to the clipboard; where the browser doesn't allow it (http), the text in a box, selected, to copy by hand
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast(L('Kopirano – zalijepi u poruku', 'Copied – paste it into a message')); return; } catch { /* below */ }
  const ta = h('textarea', { class: 'ed-input dc-copybox', readonly: true, rows: 14 });
  ta.value = text;
  const dlg = h('dialog', { class: 'sheet' },
    h('div', { class: 'sheet-head' }, h('h2', {}, L('Označi i kopiraj', 'Select and copy')),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': L('Zatvori', 'Close'), onclick: () => dlg.close() }, icon('close'))),
    h('div', { class: 'sheet-body' }, h('p', { class: 'dg-hint' }, L('Preglednik ovdje ne da kopirati sam: tekst je označen, kopiraj ga (dugi dodir → Kopiraj).', "The browser doesn't allow copying here by itself: the text is selected, copy it (long press → Copy).")), ta));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  ta.focus(); ta.select();
}

export function toast(message, kind = 'info', { action = null, onAction = null } = {}) {
  const el = h('div', { class: `toast${kind === 'error' ? ' is-error' : ''}${action ? ' has-action' : ''}` }, message,
    action ? h('button', { class: 'toast-act', type: 'button', onclick: () => { el.remove(); onAction?.(); } }, action) : null);
  let box = document.getElementById('toasts');
  if (!box) { box = h('div', { id: 'toasts', class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
  box.append(el);
  setTimeout(() => el.remove(), action ? 8000 : kind === 'error' ? 6000 : 3500);
}
