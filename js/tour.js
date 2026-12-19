// =====================================================================
// A short guided tour: it lights up one part of the app at a time with a
// few words about it. It opens by itself the first time, and from the
// "?" button in the header whenever wanted. Two of them: one for "Step by step"
// (dc_tour_wz) and one for the whole calculator, "Advanced" (dc_tour) – the "?"
// shows the one for the way the app is open in.
// =====================================================================
import { L, h, icon } from './base.js';

const SEEN_KEY = { advanced: 'dc_tour', wizard: 'dc_tour_wz' };
const seen = (k) => { try { return localStorage.getItem(SEEN_KEY[k]) === '1'; } catch { return true; } };
const markSeen = (k) => { try { localStorage.setItem(SEEN_KEY[k], '1'); } catch { /* no storage */ } };
const modeNow = () => (document.body.classList.contains('is-wizard') ? 'wizard' : 'advanced');

// the tour of "Step by step": it stays where it is, on whichever question is open
const WZ_STEPS = () => [
  { title: L('Dobro došli!', 'Welcome!'),
    text: L('Odgovori na nekoliko kratkih pitanja i dobit ćeš recept: koliko čega izvagati i kada što napraviti. Obilazak traje dvadesetak sekundi.',
      'Answer a few short questions and you get the recipe: how much of everything to weigh and when to do what. The tour takes about twenty seconds.') },
  { at: '.wz-top', title: L('Nekoliko kratkih koraka', 'A few short steps'),
    text: L('Vrsta tijesta, kakvo tijesto želiš, količina, brašna, vrijeme – i na kraju recept. Traka pokazuje gdje si.',
      'The kind of dough, what it should be like, how much, the flours, the time – and the recipe at the end. The bar shows where you are.') },
  { at: '.wz-body', title: L('Biraš dodirom', 'Pick with a tap'),
    text: L('Dodirni karticu ili pločicu koja ti odgovara – sve se odmah preračuna. Ne moraš ništa upisivati.',
      'Tap the card or tile that suits you – everything is worked out at once. Nothing to type.') },
  { at: '.wz-nav', title: L('Dalje i Natrag', 'Next and Back'),
    text: L('Kreći se kroz korake. Uvijek se možeš vratiti i promijeniti odgovor.', 'Move through the steps. You can always go back and change an answer.') },
  { at: '.dc-mode', title: L('Napredno', 'Advanced'),
    text: L('Cijeli kalkulator: voda, sol, ulje, dizanje i mješavina brašna – sve ručno. Oba načina mijenjaju isti recept, pa se možeš prebacivati kad god želiš.',
      'The whole calculator: water, salt, oil, the rise and the mix of flours – all by hand. Both ways change the same recipe, so switch whenever you like.') },
  { at: '.dc-tmbtn', title: L('Timeri', 'Timers'),
    text: L('Na kraju recepta odabereš „Kreni s pečenjem” – uz korake postupka pokrećeš timere, a ovdje ih uvijek vidiš.',
      'At the end of the recipe pick "Start baking" – the steps of the method start timers, and here they are always in view.') },
  { at: '.dc-help', title: L('To je to!', 'That’s it!'),
    text: L('Obilazak možeš ponoviti kad god želiš – dodirni ovaj upitnik. Sretno s tijestom!', 'Take the tour again any time with this question mark. Happy baking!') },
];

// tab: the part of the calculator to show first; at: what to light up (none = a card in the middle)
const STEPS = () => [
  { title: L('Dobro došli!', 'Welcome!'),
    text: L('Kalkulator sastavlja recept za tijesto: koliko čega izvagati, koliko kvasca treba za vrijeme koje imaš i kada što napraviti. Kratki obilazak traje pola minute.',
      'This calculator puts together a dough recipe: how much of everything to weigh, how much yeast for the time you have and when to do what. A short tour – half a minute.') },
  { at: '.dc-mode', title: L('Dva načina', 'Two ways'),
    text: L('„Korak po korak” vodi te kroz nekoliko pitanja do gotovog recepta. „Napredno” je cijeli kalkulator i njega ti upravo pokazujemo. Oba načina mijenjaju isti recept.',
      '"Step by step" takes you through a few questions to the recipe. "Advanced" is the whole calculator – shown now. Both change the same recipe.') },
  { tab: 'recipe', at: '.dg-kinds', title: L('1. Vrsta tijesta', '1. The kind of dough'),
    text: L('Pizza, kruh, focaccia ili brioš. Sve ostalo prilagođava se odabranoj vrsti.', 'Pizza, bread, focaccia or brioche. Everything below adapts to the kind you pick.') },
  { tab: 'recipe', at: '.dg-card:has(.dg-qty)', title: L('2. Koliko', '2. How much'),
    text: L('Broj i težina loptica, količina brašna ili posuda koju imaš (lonac, kalup ili pleh) – tada se brašno izračuna prema posudi.',
      'The number and weight of balls, the amount of flour or the pan you have – a pot, a tin or a tray – and the flour is worked out from it.') },
  { tab: 'recipe', at: '.dg-flourcard', title: L('3. Brašna', '3. Flours'),
    text: L('Označi brašna koja imaš kod kuće. Kalkulator predlaže mješavinu, a „Kakvo tijesto želiš?” prilagođava je tvojem cilju (prozračnije, hrskavije…). U vodiču kroz brašna pročitaj po čemu se razlikuju.',
      'Tick the flours you have at home. The calculator suggests a mix, and "What dough do you want?" tunes it (airier, crisper…). The flour guide explains the differences.') },
  { tab: 'recipe', at: '.dg-whencard', title: L('4. Kada', '4. When'),
    text: L('Počni odmah ili odaberi kada tijesto treba biti gotovo. Prema tome se računaju dizanje, hladnjak i količina kvasca.',
      'Start now or say when the dough should be ready. The rise, the fridge and the amount of yeast are worked out from that.') },
  { tab: 'recipe', at: '.dg-morecard', title: L('5. Za iskusnije', '5. For the experienced'),
    text: L('Voda, sol, ulje i ostalo već su dobro postavljeni, ali ovdje ih možeš promijeniti ručno.',
      'Water, salt, oil and the rest – all set well already, but it can be changed by hand here.') },
  { at: '.dg-tabs', title: L('6. Recept, Vaganje, Pečenje', '6. Recipe, Weigh, Bake'),
    text: L('Tri kartice na dnu ekrana: složi recept, izvaži sastojke i peci prema uputama.', 'Three steps at the bottom of the screen: make the recipe, weigh the ingredients, then bake by the steps.') },
  { tab: 'weigh', at: '.dg-weighcard', title: L('7. Vaganje', '7. Weigh'),
    text: L('Svi sastojci u gramima. Kvačicom označi ono što je već u posudi, da se ne izgubiš.', 'Every ingredient in grams. Tick what is already in the bowl so you don’t lose track.') },
  { tab: 'bake', at: '.dg-methodcard', title: L('8. Pečenje', '8. Bake'),
    text: L('Postupak korak po korak, s vremenima. Za korake koji traju možeš pokrenuti timer.', 'The method step by step, with times. Steps that take a while can start a timer.') },
  { at: '.dc-tmbtn', title: L('9. Timeri', '9. Timers'),
    text: L('Pokrenuti timeri nalaze se ovdje i uvijek su vidljivi, čak i nakon što zatvoriš aplikaciju.', 'Running timers are here and always in view, even after the app was closed.') },
  { at: '.dc-help', title: L('To je to!', 'That’s it!'),
    text: L('Obilazak možeš ponoviti kad god želiš – dodirni ovaj upitnik. Sretno s tijestom!', 'Take the tour again any time with this question mark. Happy baking!') },
];

let open = null;

export function startTour(which = modeNow()) {
  if (open) return;
  if (which === 'advanced' && modeNow() !== 'advanced') document.dispatchEvent(new CustomEvent('dc-mode', { detail: 'advanced', bubbles: false }));
  // a dough that doesn't rise is open: only what shows of the calculator
  const shown = (el) => !!el && (!!el.offsetParent || getComputedStyle(el).position === 'fixed');
  const plainOpen = !!document.querySelector('.dg.is-plain');
  const steps = (which === 'wizard' ? WZ_STEPS() : STEPS()).filter((s) => !s.at || (plainOpen ? !s.tab && shown(document.querySelector(s.at)) : document.querySelector(s.at)));
  const startTab = document.querySelector('.dg-tab[aria-selected="true"]')?.dataset.to;
  let i = 0;
  const hole = h('div', { class: 'tour-hole', 'aria-hidden': 'true' });
  const title = h('h2', { class: 'tour-title', id: 'tour-title' });
  const text = h('p', { class: 'tour-text' });
  const dots = h('div', { class: 'tour-dots', 'aria-hidden': 'true' }, ...steps.map(() => h('i')));
  const back = h('button', { type: 'button', class: 'tour-btn', onclick: () => go(i - 1) }, L('Natrag', 'Back'));
  const next = h('button', { type: 'button', class: 'tour-btn is-main', onclick: () => (i < steps.length - 1 ? go(i + 1) : dlg.close()) });
  const skip = h('button', { type: 'button', class: 'tour-skip', onclick: () => dlg.close() }, L('Preskoči', 'Skip'));
  const card = h('div', { class: 'tour-card', role: 'document', tabindex: '-1', autofocus: true },
    h('div', { class: 'tour-top' }, dots, skip), title, text, h('div', { class: 'tour-nav' }, back, next));
  const dlg = h('dialog', { class: 'tour', 'aria-labelledby': 'tour-title' }, hole, card);

  const target = () => (steps[i].at ? document.querySelector(steps[i].at) : null);
  // light up the target and put the card next to it (below, above, or over the bottom when neither fits)
  function place() {
    const el = target();
    const vw = innerWidth; const vh = innerHeight; const pad = 6; const gap = 12;
    if (!el || !el.offsetParent && getComputedStyle(el).position !== 'fixed') {
      hole.classList.add('is-none'); hole.removeAttribute('style'); card.className = 'tour-card is-middle'; card.style.top = ''; return;
    }
    hole.classList.remove('is-none');
    const r = el.getBoundingClientRect();
    const top = Math.max(r.top - pad, 4); const bottom = Math.min(r.bottom + pad, vh - 4);
    Object.assign(hole.style, { left: `${Math.max(r.left - pad, 4)}px`, top: `${top}px`, width: `${Math.min(r.right + pad, vw - 4) - Math.max(r.left - pad, 4)}px`, height: `${Math.max(bottom - top, 0)}px` });
    const ch = card.offsetHeight;
    card.className = 'tour-card';
    if (vh - bottom >= ch + gap * 2) card.style.top = `${bottom + gap}px`;
    else if (top >= ch + gap * 2) card.style.top = `${top - gap - ch}px`;
    else { card.style.top = ''; card.classList.add('is-bottom'); }
  }
  function go(n) {
    i = Math.max(0, Math.min(steps.length - 1, n));
    const s = steps[i];
    if (s.tab) document.querySelector(`.dg-tab[data-to="${s.tab}"]`)?.click();
    title.textContent = s.title; text.textContent = s.text;
    back.hidden = i === 0;
    next.textContent = i === 0 ? L('Kreni', 'Start') : i === steps.length - 1 ? L('Gotovo', 'Done') : L('Dalje', 'Next');
    [...dots.children].forEach((d, k) => d.classList.toggle('is-on', k === i));
    const el = target();
    if (el && getComputedStyle(el).position !== 'fixed' && !el.closest('.dc-head, .dg-tabs')) {
      // a tall card goes in from its top, under the header; a short one to the middle
      const r = el.getBoundingClientRect(); const head = document.querySelector('.dc-head')?.getBoundingClientRect().bottom ?? 0;
      const room = innerHeight - head - 200;
      const y = r.height > room ? r.top + scrollY - head - 10 : r.top + scrollY - head - Math.max((room - r.height) / 2, 10);
      scrollTo({ top: Math.max(y, 0), behavior: 'instant' });
    }
    place();
  }
  const onMove = () => requestAnimationFrame(place);
  addEventListener('resize', onMove); addEventListener('scroll', onMove, { passive: true });
  // Esc closes it here too (a browser may not, for a dialog that opened by itself)
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1); else if (e.key === 'Escape') { e.preventDefault(); dlg.close(); } });
  dlg.addEventListener('close', () => {
    removeEventListener('resize', onMove); removeEventListener('scroll', onMove);
    markSeen(which); dlg.remove(); open = null;
    // back where it was
    if (which === 'advanced' && startTab) document.querySelector(`.dg-tab[data-to="${startTab}"]`)?.click();
    scrollTo({ top: 0, behavior: 'instant' });
  });
  document.body.append(dlg);
  open = dlg;
  dlg.showModal();
  go(0);
}

// the "?" in the header
export function helpButton() {
  return h('button', { class: 'dc-hbtn dc-help', type: 'button', 'aria-label': L('Kako radi? (obilazak)', 'How it works (tour)'), title: L('Kako radi?', 'How it works'), onclick: () => startTour() }, icon('help'));
}

// the first time: once the page has settled
export function tourFirstTime(which = modeNow()) {
  if (!seen(which)) setTimeout(() => { if (!seen(which) && !document.querySelector('dialog[open]') && modeNow() === which) startTour(which); }, 500);
}
