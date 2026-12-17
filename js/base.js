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
  sparkle: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z', 'M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z'],
  timer: ['M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M12 10v4l2.5 2', 'M9.5 2h5', 'M12 2v4'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13', 'M10 11v6', 'M14 11v6'],
  flame: ['M12 21a6 6 0 0 0 6-6c0-3-2-5-3.5-7 0 2-1 3-2.5 3.5C12 9 11.5 6 9 3c0 4-3 6-3 10a6 6 0 0 0 6 8z'],
  bread: ['M5 20v-8.5a7 5.5 0 0 1 14 0V20z', 'M9.5 9.5L8 12', 'M13 8.8L11.5 11.3', 'M16.4 10L15.2 12', 'M3 20h18'],
  // more lights (2.31)
  stringlights: ['M2 4c4 5.5 16 5.5 20 0', 'M6.5 6.9v1.6', 'M12 8.1v1.6', 'M17.5 6.9v1.6',
    'M5.3 11a1.2 1.2 0 0 0 2.4 0l-1.2-2.5z', 'M10.8 12.2a1.2 1.2 0 0 0 2.4 0L12 9.7z', 'M16.3 11a1.2 1.2 0 0 0 2.4 0l-1.2-2.5z',
    'M3 18h.01', 'M8 20h.01', 'M16 20h.01', 'M21 18h.01'],
  grill: ['M4 10h16a8 8 0 0 1-16 0z', 'M8 17.5L6 21', 'M16 17.5l2 3.5', 'M12 18v3', 'M9 3c-1 1 1 2 0 3.5', 'M12 3c-1 1 1 2 0 3.5', 'M15 3c-1 1 1 2 0 3.5'],
  brioche: ['M3 20h18', 'M4.5 20c0-4.2 3.4-7 7.5-7s7.5 2.8 7.5 7', 'M8.5 13.6a3.5 3.5 0 0 1 7 0', 'M12 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
  sun: ['M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z', 'M12 2v2', 'M12 20v2', 'M4.9 4.9l1.4 1.4', 'M17.7 17.7l1.4 1.4',
    'M2 12h2', 'M20 12h2', 'M4.9 19.1l1.4-1.4', 'M17.7 6.3l1.4-1.4'],
  moon: ['M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z'],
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
