/* Courses de Noël — logique de l'app.
   Tout l'état tient dans un seul objet S, sauvegardé dans localStorage.
   Chaque changement passe par act() : sauvegarde, réaffichage, annulation possible. */
'use strict';

const APP_VERSION = '1.6.3'; // à changer en même temps que VERSION dans sw.js
const KEY = 'courses-noel-v1';
const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const num = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const eur = n => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

const ICON = {
  check: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.500 7.500 14 15 4.500"/></svg>',
  dots: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 2M9.500 3h5"/></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
};

/* ——— État ——— */
const fresh = () => ({
  app: 'courses-noel', v: 2, guests: BASE_GUESTS,
  it: {},      // par produit : { st: 'got' | 'no', shop, from, name, qty, aisle, veg, note, price, del }
  add: [],     // produits ajoutés : { id, shop, aisle, name, veg }
  prep: {},    // tâches cochées
  timers: {},  // minuteurs : { [tâche]: { end, label, min, done } }
  ui: { view: 'courses', shop: 'i', todo: false, veg: false, promo: false, theme: 'auto' }
});
const normalize = d => {
  const f = fresh();
  if (!d || typeof d !== 'object') return f;
  const obj = (v, def) => (v && typeof v === 'object' && !Array.isArray(v) ? v : def);
  const S = { ...f, it: obj(d.it, {}), add: Array.isArray(d.add) ? d.add.filter(a => a && a.id && a.name) : [], prep: obj(d.prep, {}), timers: obj(d.timers, {}), ui: { ...f.ui, ...obj(d.ui, {}) } };
  S.guests = Math.min(30, Math.max(1, Math.round(+d.guests) || BASE_GUESTS));
  if (!SHOPS[S.ui.shop]) S.ui.shop = 'i';
  if (!['courses', 'menu', 'prep', 'more'].includes(S.ui.view)) S.ui.view = 'courses';
  return S;
};
let S = fresh();
let orderRev = 0; // dernière révision de la commande en ligne déjà cochée sur ce téléphone
try { const d = JSON.parse(localStorage.getItem(KEY)); S = normalize(d); orderRev = (d && d.orderRev) || 0; } catch (e) { /* première visite */ }
if (orderRev < ORDER_REV) ITEMS.filter(x => x.order).forEach(x => { if (!(S.it[x.id] || {}).st) S.it[x.id] = { ...S.it[x.id], st: 'got' }; });
if (orderRev && orderRev < 3) S.guests = BASE_GUESTS; // menu revu pour 8 le 23 décembre
if (orderRev && orderRev < 4 && S.it.faux) delete S.it.faux.st; // le faux foie gras sort du panier en ligne
if (orderRev && orderRev < 6) ['saumon', 'figue', 'oeufs', 'chapelure'].forEach(k => { if (S.it[k]) delete S.it[k].st; }); // manquants à la livraison
if (orderRev && orderRev < 7) ['shii', 'pleu'].forEach(k => { S.it[k] = { ...S.it[k], st: 'got' }; }); // achetés le 24
if (orderRev && orderRev < 8) ['saumon', 'figue', 'oeufs', 'laurier', 'chapelure', 'brie', 'jus', 'faux', 'fauxsaumon', 'giro'].forEach(k => { S.it[k] = { ...S.it[k], st: 'got' }; }); // tout trouvé le 24
S.orderRev = ORDER_REV;
let undoSnap = null, query = '', justId = null, toastTimer, installEvt = null, waitingSW = null;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Sauvegarde impossible sur ce téléphone'); } };

/* ——— Quantités recalculées selon le nombre de convives ——— */
function roundFor(v, unit) {
  if (unit === 'g') { const step = v < 300 ? 10 : 50; return Math.max(step, Math.round(v / step) * step); }
  if (unit === 'kg') return Math.max(.25, Math.round(v * 4) / 4);
  if (unit === 'cl') return Math.max(10, Math.round(v / 10) * 10);
  return Math.max(1, Math.ceil(v - 1e-9)); // ce qui se compte : on arrondit au-dessus
}
function withUnit(v, unit) {
  if (unit === 'g' && v >= 1000) return [num(v / 1000), 'kg'];
  if (unit === 'kg' && v < 1) return [num(v * 1000), 'g'];
  if (unit === 'g' || unit === 'kg' || unit === 'cl') return [num(v), unit];
  return [num(v), v === 1 ? unit.replace(/s$/, '') : unit]; // unité vide : juste le nombre
}
function qtyText(x) {
  if (x.qtyO) return x.qtyO;
  const q = x.q;
  if (!q) return '';
  if (!Array.isArray(q)) return q.t;
  const f = S.guests / BASE_GUESTS, a = roundFor(q[0] * f, q[2]), b = roundFor(q[1] * f, q[2]);
  const [na, ua] = withUnit(a, q[2]), [nb, ub] = withUnit(b, q[2]);
  const range = a === b ? `${na} ${ua}` : ua === ub ? `${na} à ${nb} ${ub}` : `${na} ${ua} à ${nb} ${ub}`;
  return (range.trim() + (q[3] ? ' ' + q[3] : ''));
}

/* ——— Produits : données de base + ajouts + modifications ——— */
function allItems() {
  return [...ITEMS, ...S.add.map(a => ({ ...a, custom: true }))].map(x => {
    const o = S.it[x.id] || {};
    return { ...x, shop: SHOPS[o.shop] ? o.shop : x.shop, aisle: o.aisle || x.aisle || 'Mes ajouts', name: o.name || x.name, veg: o.veg ?? !!x.veg,
      st: o.st || '', from: o.from, note: o.note || '', price: typeof o.price === 'number' ? o.price : null, qtyO: o.qty || '', del: !!o.del };
  }).filter(x => !x.del);
}
const patch = (id, p) => { S.it[id] = { ...S.it[id], ...p }; };

/* ——— Actions avec annulation ——— */
function act(msg, fn) {
  undoSnap = JSON.stringify(S);
  fn();
  render();
  if (msg) toast(msg, true);
}
function undo() {
  if (!undoSnap) return;
  S = { ...JSON.parse(undoSnap), ui: S.ui };
  undoSnap = null;
  render();
  toast('Action annulée');
}
function toast(msg, canUndo) {
  const t = $('#toast');
  t.firstElementChild.textContent = msg;
  t.lastElementChild.hidden = !canUndo;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, canUndo ? 6000 : 3500);
}

/* ——— Guirlande : les ampoules s'allument avec la progression ——— */
const BULBS = 13, BULB_COLORS = ['#ffd24a', '#ff8fa3', '#8fe0c2'];
function buildWire() {
  const svg = $('#wire');
  svg.innerHTML = '<path class="cord" d="M-10 6Q90 58 200 24T410 12"/>';
  const path = svg.firstChild, len = path.getTotalLength();
  let html = '';
  for (let i = 0; i < BULBS; i++) {
    const p = path.getPointAtLength(len * (i + 1.3) / (BULBS + 1.6)), x = p.x.toFixed(1), y = p.y;
    html += `<g class="bulb" style="--c:${BULB_COLORS[i % 3]};--i:${i}"><rect class="socket" x="${(p.x - 3.5).toFixed(1)}" y="${(y - 2).toFixed(1)}" width="7" height="8" rx="2"/>` +
      `<circle class="glow" cx="${x}" cy="${(y + 14).toFixed(1)}" r="15"/><circle class="lamp" cx="${x}" cy="${(y + 14).toFixed(1)}" r="8.500"/></g>`;
  }
  svg.insertAdjacentHTML('beforeend', html);
}
function lightWire(got, total) {
  const lit = !total ? 0 : got >= total ? BULBS : got ? Math.max(1, Math.floor(got / total * BULBS)) : 0;
  document.querySelectorAll('#wire .bulb').forEach((b, i) => b.classList.toggle('on', i < lit));
}

/* ——— Affichage : courses ——— */
function itemHTML(x) {
  const q = qtyText(x), tags = (x.veg ? '<span class="tag veg">végé</span>' : '') + (x.opt ? '<span class="tag">facultatif</span>' : '') + (x.order ? '<span class="tag veg">commandé</span>' : '') + (x.promo ? '<span class="tag moved">promo</span>' : '') +
    (x.from && SHOPS[x.from] ? `<span class="tag moved">reporté de ${esc(SHOPS[x.from].name)}</span>` : '');
  const sub = [q && esc(q), x.price != null && `<em>${eur(x.price)}</em>`].filter(Boolean).join(' · ');
  let info = '';
  if (x.st !== 'got') {
    if (x.order) info += `<p><strong>Commande en ligne :</strong> ${esc(x.order)}</p>`;
    if (x.brands) info += `<p><strong>Marques :</strong> ${esc(x.brands)}</p>`;
    if (x.look) info += `<p><strong>À chercher :</strong> ${esc(x.look)}</p>`;
    if (x.info) info += `<p>${esc(x.info)}</p>`;
    if (x.promo) info += `<p class="promo"><strong>Promo prospectus :</strong> ${esc(x.promo)}</p>`;
    if (x.web) info += `<p class="web"><strong>Vu sur le site le 22 déc. :</strong> ${esc(x.web)}</p>`;
    if (x.trap) info += `<p class="trap"><strong>Piège :</strong> ${esc(x.trap)}</p>`;
    if (x.note) info += `<p class="note">${esc(x.note)}</p>`;
    if (x.st === 'no') {
      const others = MOVE_TO.filter(k => k !== x.shop);
      info += `<div class="else"><p>Introuvable ici. Le reporter vers :</p><div>` +
        others.map(k => `<button data-act="move" data-id="${x.id}" data-to="${k}" data-key="mv-${x.id}-${k}">${esc(SHOPS[k].name)}</button>`).join('') +
        `<button class="plain" data-act="miss" data-id="${x.id}" data-key="miss-${x.id}">Remettre à prendre</button></div></div>`;
    } else {
      info += `<button class="miss" data-act="miss" data-id="${x.id}" data-key="miss-${x.id}">Introuvable</button>`;
    }
  } else info = (x.order ? `<p><strong>Commande en ligne :</strong> ${esc(x.order)}</p>` : '') + (x.note ? `<p class="note">${esc(x.note)}</p>` : '');
  return `<li class="item ${x.st}${x.id === justId ? ' just' : ''}"><div class="row">` +
    `<button class="pick" data-act="got" data-id="${x.id}" data-key="got-${x.id}" aria-pressed="${x.st === 'got'}"><span class="box">${ICON.check}</span>` +
    `<span class="txt"><b>${esc(x.name)}</b>${tags}${sub ? `<span class="q">${sub}</span>` : ''}</span></button>` +
    `<button class="dots" data-act="edit" data-id="${x.id}" data-key="edit-${x.id}" aria-label="Modifier ${esc(x.name)}">${ICON.dots}</button></div>` +
    (info ? `<div class="info">${info}</div>` : '') + '</li>';
}
function groupsHTML(list) {
  const aisles = [...new Set(list.map(x => x.aisle))];
  return aisles.map(a => `<h3 class="aisle">${esc(a)}</h3><ul class="card">${list.filter(x => x.aisle === a).map(itemHTML).join('')}</ul>`).join('');
}
function shopHeadHTML(k, items) {
  const got = items.filter(x => x.st === 'got').length, no = items.filter(x => x.st === 'no').length;
  const priced = items.filter(x => x.price != null), sum = priced.reduce((s, x) => s + x.price, 0);
  return `<div class="shop-head"><h2>${esc(SHOPS[k].full)}</h2><p>${esc(SHOPS[k].note)}</p>` +
    `<div class="meter"><span class="track"><i style="width:${items.length ? got / items.length * 100 : 0}%"></i></span>` +
    `<span>${got}/${items.length}${no ? ` · ${no} introuvable${no > 1 ? 's' : ''}` : ''}${priced.length ? ` · ${eur(sum)}` : ''}</span></div></div>`;
}
function renderCourses(A) {
  $('#shops').firstElementChild.innerHTML = Object.keys(SHOPS).filter(k => k === S.ui.shop || A.some(x => x.shop === k)).map(k => {
    const T = A.filter(x => x.shop === k), left = T.filter(x => x.st !== 'got').length, pct = T.length ? (T.length - left) / T.length * 100 : 0;
    return `<button class="shop-tab${T.length && !left ? ' done' : ''}" data-act="shop" data-shop="${k}" data-key="shop-${k}" aria-pressed="${k === S.ui.shop && !query}">` +
      `${esc(SHOPS[k].name)}<span class="n" aria-label="${left} à prendre">${left || '✓'}</span><i style="width:${pct}%"></i></button>`;
  }).join('');
  document.querySelector('[data-act="f-todo"]').setAttribute('aria-pressed', S.ui.todo);
  document.querySelector('[data-act="f-veg"]').setAttribute('aria-pressed', S.ui.veg);
  document.querySelector('[data-act="f-promo"]').setAttribute('aria-pressed', S.ui.promo);
  $('#undoBtn').disabled = !undoSnap;

  const keep = x => !(S.ui.todo && x.st === 'got') && !(S.ui.veg && !x.veg) && !(S.ui.promo && !x.promo);
  let html = '';
  if (query) {
    const hit = A.filter(x => plain([x.name, x.brands, x.look, x.aisle, x.note, x.promo, x.web, x.order].join(' ')).includes(plain(query)) && keep(x));
    html = Object.keys(SHOPS).map(k => { const L = hit.filter(x => x.shop === k); return L.length ? `<div class="shop-head"><h2>${esc(SHOPS[k].full)}</h2></div>` + groupsHTML(L) : ''; }).join('') ||
      `<div class="empty"><b>Rien trouvé</b>Aucun produit ne correspond à « ${esc(query)} ».</div>`;
  } else {
    const T = A.filter(x => x.shop === S.ui.shop), L = T.filter(keep);
    html = shopHeadHTML(S.ui.shop, T) + (groupsHTML(L) || `<div class="empty"><b>${T.length ? 'Rien à afficher ici' : 'Liste vide'}</b>${T.length && S.ui.todo && !T.some(x => x.st !== 'got') ? 'Tout est pris dans ce magasin.' : T.length ? 'Aucun produit avec ces filtres.' : 'Ajoute un produit avec le bouton ci-dessous.'}</div>`);
  }
  $('#list').innerHTML = html;
}

/* ——— Affichage : menu ——— */
function renderMenu() {
  const course = (c, i) => `<div class="card block"><h2><span class="num">${i + 1}</span>${esc(c.title)}${c.badge ? `<span class="tag veg">${esc(c.badge)}</span>` : ''}</h2>` +
    (c.time ? `<p class="when">${esc(c.time)}</p>` : '') + `<p>${esc(c.text)}</p>` +
    (c.drink ? `<p class="drink"><strong>À boire :</strong> ${esc(c.drink)}</p>` : '') +
    (c.serve ? `<h3>Préparer et présenter</h3><ol class="steps">${c.serve.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : '') +
    (c.veg ? `<p class="vegline">Végé : ${esc(c.veg)}</p>` : '') +
    (c.recipes || []).map(r => `<details class="recipe"><summary>Recette : ${esc(r.name)}</summary>` +
      (r.note ? `<p class="when">${esc(r.note)}</p>` : '') +
      `<h3>Ingrédients</h3><ul class="bullets">${r.ing.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` +
      `<h3>Étapes</h3><ol class="steps">${r.steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol></details>`).join('') + '</div>';
  $('#menu').innerHTML = `<h2 class="lead">Le repas, dans l’ordre</h2><p>Écrit pour ${BASE_GUESTS} convives. La personne végé ne mange ni viande ni poisson ; œufs et produits laitiers lui vont.</p>` +
    MENU.map(course).join('') +
    `<div class="card block"><h2>Les boissons en un coup d’œil</h2><ul class="bullets">${DRINKS.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` +
    `<div class="card block gold"><h2>À confirmer</h2><ul class="bullets">${TO_CONFIRM.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` +
    `<div class="card block"><h2>Lire une étiquette</h2><ul class="bullets">${LABELS.map(l => `<li><b>${esc(l[0])}</b> : ${esc(l[1])}</li>`).join('')}</ul></div>`;
}

/* ——— Affichage : préparation et minuteurs ——— */
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function renderPrep() {
  $('#prep').innerHTML = '<h2 class="lead">La préparation</h2><p>Les minuteurs sonnent tant que l’app reste ouverte à l’écran.</p>' + PREP.map(d => {
    const done = d.tasks.filter(t => S.prep[t.id]).length;
    return `<div class="day-head"><h2>${esc(d.title)}</h2><span>${done}/${d.tasks.length}</span></div><ul class="card">` + d.tasks.map(t => {
      const tm = S.timers[t.id];
      const timers = !t.timers ? '' : `<div class="timers">` + (tm
        ? `<span class="run" data-timer="${t.id}">${tm.done ? 'Terminé' : mmss(tm.end - Date.now())}</span><button class="stop" data-act="timer-stop" data-id="${t.id}" data-key="ts-${t.id}">${tm.done ? 'OK' : 'Arrêter'}</button>`
        : t.timers.map(m => `<button data-act="timer" data-id="${t.id}" data-min="${m[0]}" data-key="t-${t.id}-${m[0]}" aria-label="Lancer un minuteur de ${m[0]} minutes">${ICON.clock}${m[0]} min</button>`).join('')) + '</div>';
      return `<li class="item task ${S.prep[t.id] ? 'got' : ''}"><button class="pick" data-act="prep" data-id="${t.id}" data-key="p-${t.id}" aria-pressed="${!!S.prep[t.id]}"><span class="box">${ICON.check}</span><span class="txt">${esc(t.t)}</span></button>${timers}</li>`;
    }).join('') + '</ul>';
  }).join('');
}
let audio = null, tickId = null, ringCount = 0;
function beep() {
  try {
    if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
    if (!audio) return;
    [0, .35, .7].forEach(d => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(.25, audio.currentTime + d); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + d + .28);
      o.start(audio.currentTime + d); o.stop(audio.currentTime + d + .3);
    });
  } catch (e) { /* pas de son sur cet appareil */ }
}
function tick() {
  const ids = Object.keys(S.timers), now = Date.now();
  if (!ids.length) { clearInterval(tickId); tickId = null; $('#timerPill').hidden = true; return; }
  let changed = false;
  ids.forEach(id => { const t = S.timers[id]; if (!t.done && t.end <= now) { t.done = true; changed = true; ringCount = 0; } });
  if (changed) { save(); renderPrep(); toast('Minuteur terminé'); }
  const done = ids.map(id => S.timers[id]).find(t => t.done);
  if (done && ringCount < 6 && Math.floor(now / 1000) % 8 === 0) { ringCount++; beep(); }
  if (changed) beep();
  ids.forEach(id => { const el = document.querySelector(`[data-timer="${id}"]`); if (el && !S.timers[id].done) el.textContent = mmss(S.timers[id].end - now); });
  const next = done || ids.map(id => S.timers[id]).sort((a, b) => a.end - b.end)[0], pill = $('#timerPill');
  pill.hidden = false;
  pill.classList.toggle('done', !!next.done);
  pill.innerHTML = ICON.clock + esc(next.label) + ' · ' + (next.done ? 'c’est prêt !' : mmss(next.end - now));
}
function startTicking() { if (!tickId && Object.keys(S.timers).length) { tickId = setInterval(tick, 1000); tick(); } }
function startTimer(id, min) {
  const task = PREP.flatMap(d => d.tasks).find(t => t.id === id), label = (task.timers.find(m => m[0] === min) || [])[1] || 'Minuteur';
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { audio = null; }
  S.timers[id] = { end: Date.now() + min * 60000, label, min };
  save(); renderPrep(); startTicking();
  toast(`Minuteur lancé : ${min} min`);
}

/* ——— Affichage : réglages ——— */
function renderMore(A) {
  const priced = A.filter(x => x.price != null);
  const rows = Object.keys(SHOPS).map(k => { const L = priced.filter(x => x.shop === k); return L.length ? `<li><span>${esc(SHOPS[k].full)}</span><span>${eur(L.reduce((s, x) => s + x.price, 0))}</span></li>` : ''; }).join('');
  $('#more').innerHTML = `<h2 class="lead">Réglages</h2>
    <div class="card set"><h2>Convives</h2><p>Les quantités de la liste sont recalculées. Le menu et les conseils restent écrits pour ${BASE_GUESTS}.</p>
      <div class="stepper"><button data-act="g-less" data-key="g-less" aria-label="Un convive de moins">${ICON.minus}</button><output>${S.guests}</output><button data-act="g-more" data-key="g-more" aria-label="Un convive de plus">${ICON.plus}</button></div></div>
    <div class="card set"><h2>Budget</h2>${priced.length
      ? `<ul class="rows">${rows}<li><span>Total saisi (${priced.length} prix)</span><span>${eur(priced.reduce((s, x) => s + x.price, 0))}</span></li></ul>`
      : '<p>Aucun prix saisi. Touche les trois points d’un produit pour noter son prix : le total s’affichera ici.</p>'}</div>
    <div class="card set"><h2>Apparence</h2><div class="seg">${[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(t => `<button data-act="theme" data-theme="${t[0]}" data-key="th-${t[0]}" aria-pressed="${S.ui.theme === t[0]}">${t[1]}</button>`).join('')}</div></div>
    <div class="card set"><h2>Ce qui manque</h2><p>Envoie la liste de ce qui reste à prendre à quelqu’un.</p>
      <div class="stack"><button class="btn" data-act="share">Partager ce qui manque</button><button class="btn" data-act="copy">Copier dans le presse-papiers</button></div></div>
    <div class="card set"><h2>Sauvegarde</h2><p>Tes données restent sur ce téléphone. Exporte un fichier pour les garder ou les passer sur un autre appareil.</p>
      <div class="stack"><button class="btn" data-act="export">Exporter mes données</button><button class="btn" data-act="import">Importer un fichier</button><button class="btn btn-danger" data-act="reset">Tout remettre à zéro</button></div></div>
    <div class="card set"><h2>Installer l’app</h2>${installEvt ? '<div class="stack"><button class="btn btn-main" data-act="install">Installer sur cet appareil</button></div>' : ''}
      <h3>iPhone</h3><ol class="steps"><li>Ouvre cette page dans Safari.</li><li>Touche Partager.</li><li>Choisis « Sur l’écran d’accueil ».</li></ol>
      <h3>Android</h3><ol class="steps"><li>Ouvre cette page dans Chrome.</li><li>Touche le menu ⋮.</li><li>Choisis « Installer l’application ».</li></ol></div>
    <div class="card set"><h2>À propos</h2><p>Version ${APP_VERSION}. Fonctionne hors ligne après la première visite. Stocks des magasins non vérifiés. Les promos viennent des prospectus Intermarché (15 au 24 et 22 au 31 décembre 2026) . Les prix « vus sur le site » ont été relevés sur intermarche.com le 22 décembre 2026 pour le magasin Express Paris. Les produits marqués « commandé » sont dans la commande en ligne Intermarché du 22 décembre : décoche-les si elle n’est pas passée. Tout est à confirmer en rayon.</p>
      <div class="stack"><button class="btn" data-act="check-update">Chercher une mise à jour</button></div></div>`;
}

/* ——— Affichage général ——— */
function render() {
  const active = document.activeElement, key = active && active.dataset ? active.dataset.key : null;
  const A = allItems(), got = A.filter(x => x.st === 'got').length, no = A.filter(x => x.st === 'no').length;
  $('#sum').textContent = !A.length ? 'Liste vide' : got === A.length ? 'Tout est dans le sac, bravo !' : `${got} sur ${A.length} dans le sac` + (no ? ` · ${no} introuvable${no > 1 ? 's' : ''}` : '');
  $('#guestsN').textContent = S.guests;
  lightWire(got, A.length);
  renderCourses(A); renderMenu(); renderPrep(); renderMore(A);
  for (const v of ['courses', 'menu', 'prep', 'more']) $('#v-' + v).hidden = v !== S.ui.view;
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === S.ui.view));
  document.documentElement.dataset.theme = S.ui.theme;
  const dark = S.ui.theme === 'dark' || (S.ui.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]').content = dark ? '#5e0819' : '#8e0f2c';
  if (key) { const el = document.querySelector(`[data-key="${key}"]`); if (el) el.focus({ preventScroll: true }); }
  justId = null;
  save();
}

/* ——— Fenêtre du bas ——— */
const sheet = $('#sheet');
function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
function closeSheet() { if (sheet.open) sheet.close(); }
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); }); // clic sur le fond

function openEdit(id) {
  const x = id ? allItems().find(i => i.id === id) : null;
  const calc = x && !x.custom ? qtyText({ ...x, qtyO: '' }) : '';
  const shop = x ? x.shop : S.ui.shop;
  openSheet(`<form class="sheet" id="editForm" data-id="${x ? x.id : ''}" novalidate>
    <h2>${x ? 'Modifier le produit' : 'Ajouter un produit'}</h2>
    <label class="field">Nom<input name="name" maxlength="80" required value="${esc(x ? x.name : '')}" placeholder="Ex. serviettes en papier" autocomplete="off"></label>
    <div class="two">
      <label class="field">Quantité<input name="qty" maxlength="60" value="${esc(x ? x.qtyO : '')}" placeholder="${esc(calc || 'Ex. 2 paquets')}" autocomplete="off"></label>
      <label class="field">Prix payé (€)<input name="price" inputmode="decimal" maxlength="9" value="${x && x.price != null ? num(x.price) : ''}" placeholder="Ex. 4,50" autocomplete="off"></label>
    </div>
    ${calc ? `<p><small>Quantité calculée pour ${S.guests} : ${esc(calc)}. Laisse vide pour la garder.</small></p>` : ''}
    <div class="two">
      <label class="field">Magasin<select name="shop">${Object.keys(SHOPS).map(k => `<option value="${k}"${k === shop ? ' selected' : ''}>${esc(SHOPS[k].full)}</option>`).join('')}</select></label>
      <label class="field">Rayon<input name="aisle" maxlength="40" value="${esc(x ? x.aisle : '')}" placeholder="Mes ajouts" autocomplete="off"></label>
    </div>
    <label class="field">Note<textarea name="note" maxlength="300" placeholder="Ex. pris en promo, marque choisie…">${esc(x ? x.note : '')}</textarea></label>
    <label class="check"><input type="checkbox" name="veg"${x && x.veg ? ' checked' : ''}> Convient à la personne végé</label>
    <div class="sheet-actions">
      <button type="button" class="btn" data-act="close">Annuler</button>
      <button class="btn btn-main">Enregistrer</button>
      ${x ? '<button type="button" class="btn btn-danger full" data-act="delete" data-id="' + x.id + '">Supprimer ce produit</button>' : ''}
    </div></form>`);
  if (!x) sheet.querySelector('[name=name]').focus();
}
function saveEdit(form) {
  const f = new FormData(form), id = form.dataset.id, name = f.get('name').trim();
  if (!name) { form.elements.name.focus(); return; }
  const p = parseFloat(String(f.get('price')).replace(/\s/g, '').replace(',', '.'));
  const fields = { qty: f.get('qty').trim(), note: f.get('note').trim(), price: Number.isFinite(p) && p >= 0 ? Math.round(p * 100) / 100 : null };
  const shop = f.get('shop'), aisle = f.get('aisle').trim(), veg = !!f.get('veg');
  closeSheet();
  if (!id) {
    act('Produit ajouté', () => {
      const nid = 'x' + Date.now().toString(36);
      S.add.push({ id: nid, shop, aisle: aisle || 'Mes ajouts', name, veg });
      patch(nid, fields);
      if (!query) S.ui.shop = shop;
    });
  } else {
    act('Produit modifié', () => {
      const custom = S.add.find(a => a.id === id), base = custom || ITEMS.find(i => i.id === id), cur = allItems().find(i => i.id === id);
      patch(id, { ...fields, name: name === base.name ? undefined : name, aisle: !aisle || aisle === base.aisle ? undefined : aisle, veg: veg === !!base.veg ? undefined : veg });
      if (cur && shop !== cur.shop) patch(id, { shop, from: undefined, st: cur.st === 'no' ? '' : cur.st });
    });
  }
}
function openGuests() {
  openSheet(`<div class="sheet"><h2>Combien de convives ?</h2><p>Les quantités de la liste sont recalculées.</p>
    <div class="stepper"><button data-act="g-less" aria-label="Un convive de moins">${ICON.minus}</button><output id="gOut">${S.guests}</output><button data-act="g-more" aria-label="Un convive de plus">${ICON.plus}</button></div>
    <button class="btn btn-main" data-act="close">OK</button></div>`);
}
function setGuests(n) {
  n = Math.min(30, Math.max(1, n));
  if (n === S.guests) return;
  S.guests = n; render();
  const out = $('#gOut'); if (out) out.textContent = n;
}
function confirmSheet(title, text, yes, actName) {
  openSheet(`<div class="sheet"><h2>${title}</h2><p>${text}</p><div class="sheet-actions"><button class="btn" data-act="close">Annuler</button><button class="btn btn-main" data-act="${actName}">${yes}</button></div></div>`);
}

/* ——— Partage, copie, export, import ——— */
function missingText() {
  const A = allItems().filter(x => x.st !== 'got');
  if (!A.length) return 'Courses de Noël : tout est pris !';
  return `Courses de Noël — reste à prendre (${S.guests} convives)\n\n` + Object.keys(SHOPS).map(k => {
    const L = A.filter(x => x.shop === k);
    return L.length ? SHOPS[k].full.toUpperCase() + '\n' + L.map(x => { const q = qtyText(x); return '- ' + x.name + (q ? ' : ' + q : '') + (x.st === 'no' ? ' (introuvable)' : ''); }).join('\n') : '';
  }).filter(Boolean).join('\n\n');
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {
    const t = document.createElement('textarea');
    t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) return toast('Copie impossible sur ce navigateur');
  }
  toast('Liste copiée');
}
async function shareMissing() {
  const text = missingText();
  if (navigator.share) { try { await navigator.share({ title: 'Courses de Noël', text }); } catch (e) { /* partage annulé */ } }
  else copyText(text);
}
function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'courses-noel', exported: new Date().toISOString(), data: S }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'courses-noel-sauvegarde.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Sauvegarde exportée');
}
$('#importFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'courses-noel' || !d.data) throw new Error('format');
    act('Données importées', () => { S = { ...normalize(d.data), orderRev: ORDER_REV, ui: { ...S.ui, theme: S.ui.theme } }; });
  } catch (err) { toast('Ce fichier n’est pas une sauvegarde de l’app'); }
});

/* ——— Clics ——— */
const ACTIONS = {
  view: d => { S.ui.view = d.view; render(); scrollTo(0, 0); },
  shop: d => { S.ui.shop = d.shop; query = ''; $('#q').value = ''; render(); const top = $('#shops').offsetTop; if (scrollY > top) scrollTo(0, top); },
  'f-todo': () => { S.ui.todo = !S.ui.todo; render(); },
  'f-veg': () => { S.ui.veg = !S.ui.veg; render(); },
  'f-promo': () => { S.ui.promo = !S.ui.promo; render(); },
  undo,
  got: d => { const on = (S.it[d.id] || {}).st === 'got'; if (!on) justId = d.id; act(on ? 'Remis à prendre' : 'Dans le sac', () => patch(d.id, { st: on ? '' : 'got' })); },
  miss: d => { const on = (S.it[d.id] || {}).st === 'no'; act(on ? 'Remis à prendre' : 'Noté introuvable', () => patch(d.id, { st: on ? '' : 'no' })); },
  move: d => { const x = allItems().find(i => i.id === d.id); act('Reporté vers ' + SHOPS[d.to].name, () => patch(d.id, { shop: d.to, st: '', from: x.from || x.shop })); },
  edit: d => openEdit(d.id),
  add: () => openEdit(null),
  delete: d => { closeSheet(); act('Produit supprimé', () => { if (S.add.some(a => a.id === d.id)) { S.add = S.add.filter(a => a.id !== d.id); delete S.it[d.id]; } else patch(d.id, { del: true }); }); },
  close: closeSheet,
  guests: openGuests,
  'g-less': () => setGuests(S.guests - 1),
  'g-more': () => setGuests(S.guests + 1),
  theme: d => { S.ui.theme = d.theme; render(); },
  prep: d => act(S.prep[d.id] ? 'Tâche décochée' : 'Tâche faite', () => { if (S.prep[d.id]) delete S.prep[d.id]; else S.prep[d.id] = true; }),
  timer: d => startTimer(d.id, +d.min),
  'timer-stop': d => { delete S.timers[d.id]; save(); renderPrep(); tick(); },
  'timer-pill': () => { S.ui.view = 'prep'; render(); const el = document.querySelector('[data-timer]'); if (el) el.scrollIntoView({ block: 'center' }); },
  share: shareMissing,
  copy: () => copyText(missingText()),
  export: exportData,
  import: () => $('#importFile').click(),
  reset: () => confirmSheet('Tout remettre à zéro ?', 'Coches, ajouts, notes et prix seront effacés. Tu pourras annuler juste après.', 'Oui, effacer', 'reset-yes'),
  'reset-yes': () => { closeSheet(); act('Tout est remis à zéro', () => { S = { ...fresh(), orderRev: ORDER_REV, ui: S.ui }; }); tick(); },
  install: async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; render(); },
  update: () => { if (waitingSW) waitingSW.postMessage('SKIP_WAITING'); else location.reload(); },
  'check-update': async () => {
    if (!('serviceWorker' in navigator)) return toast('Mises à jour indisponibles sur ce navigateur');
    try { const reg = await navigator.serviceWorker.getRegistration(); await reg.update(); if (!reg.installing && !reg.waiting) toast('L’app est à jour'); }
    catch (e) { toast('Impossible de vérifier (hors ligne ?)'); }
  }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && ACTIONS[b.dataset.act]) ACTIONS[b.dataset.act](b.dataset);
});
document.addEventListener('submit', e => { if (e.target.id === 'editForm') { e.preventDefault(); saveEdit(e.target); } });
$('#q').addEventListener('input', e => { query = e.target.value.trim(); renderCourses(allItems()); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderMore(allItems()); });
window.addEventListener('appinstalled', () => { installEvt = null; renderMore(allItems()); toast('App installée'); });

/* ——— Hors ligne et mises à jour ———
   Le service worker garde l'app en cache. Quand une nouvelle version est prête,
   un bandeau propose de l'activer ; les données (localStorage) ne sont pas touchées. */
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  const offer = sw => { waitingSW = sw; $('#updateBar').hidden = false; };
  navigator.serviceWorker.register('./sw.js').then(reg => {
    if (reg.waiting && hadController) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing;
      if (sw) sw.addEventListener('statechange', () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) offer(sw); });
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => { /* ouvert en fichier local : pas de mode hors ligne */ });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
}

buildWire();
render();
startTicking();
