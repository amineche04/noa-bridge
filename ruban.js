/* NOA – moteur du ruban : onglets, volets, écran Fichier, recherche de commandes, annulation, enregistrement local.
 * Ce fichier ne connaît aucun module : tout ce qui est propre à un module est dans modules-ui.js. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), esc = svgText;
  const url = new URLSearchParams(location.search);
  const id = MODULES[url.get('m')] ? url.get('m') : 'handbag';
  const mod = MODULES[id], variant = mod.variant ? mod.variant(url.get('t')) : '';
  const code = url.get('code'), KEY = ['noa.ui', id, variant, code].filter(Boolean).join('.');
  const read = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return { ...d }; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

  /* A.d : données du document (annulables, enregistrées) – A.u : état de l'écran – A.h : en-tête de note commun à tous les modules */
  const A = window.A = {
    id, variant, name: code ? `${code} · ${url.get('name') || ''}` : mod.docName(variant),
    d: read(KEY, mod.data(variant)), u: { tab: 'accueil', zoom: 100, auto: true, nav: true, props: true, fold: false, ...mod.ui(variant) },
    h: read('noa.entete', { bureau: "NOVEC, Direction OA", redacteur: 'Mohamed Amine C.', verificateur: 'Y. Benali', indice: 'A', date: new Date().toLocaleDateString('fr-FR') }),
    o: read('noa.options', { reglement: 'Fascicule 61 Titre II · BPEL 91 rév. 99', unites: 'kN · m · MPa', format: 'A3' }),
  };
  if (code) { A.h.projet = A.name; write('noa.entete', A.h); } else if (!A.h.projet) A.h.projet = A.name; // l'étude ouverte est reprise par tous les modules
  let undo = [], redo = [], dirty = false, page = '';
  const inApp = () => !!(window.NOA && NOA.inApp);
  const SOON = 'Ouverture des études : bientôt disponible.';

  function toast(msg, level) {
    const t = document.createElement('div');
    t.className = 'toast ' + (level || ''); t.textContent = msg; $('#toasts').append(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3500);
  }
  /* Toute modification du document passe par change() : elle devient annulable */
  function change(fn, silent) {
    undo.push(JSON.stringify(A.d)); if (undo.length > 80) undo.shift();
    redo = []; fn(A.d); dirty = true;
    silent ? head() : render();
  }
  A.change = change; A.toast = toast; A.render = () => render();

  /* ---------- Commandes communes ---------- */
  const CMD = A.cmd = {
    tab: v => { A.u.tab = v; A.u.fold = false; },
    view: v => { const s = (mod.steps || []).find(x => x.v === v); A.u.view = v; if (s && s.tab && A.u.tab !== 'accueil') A.u.tab = s.tab; },
    step: v => { const s = mod.steps.find(x => x.v === v); A.u.view = v; if (s.tab) A.u.tab = s.tab; },
    ui: v => { A.u[v] = !A.u[v]; },
    set: v => { const i = v.indexOf('='); change(d => { d[v.slice(0, i)] = v.slice(i + 1); }); },
    flip: v => change(d => { const [a, b] = v.split('.'); d[a] = { ...d[a], [b]: !d[a][b] }; }),
    zoom: v => { if (v === 'fit') { A.u.auto = true; return; } A.u.auto = false; A.u.zoom = v === '+' ? Math.min(200, A.u.zoom + 10) : v === '-' ? Math.max(40, A.u.zoom - 10) : +v; },
    undo: () => { if (undo.length) { redo.push(JSON.stringify(A.d)); A.d = JSON.parse(undo.pop()); dirty = true; } },
    redo: () => { if (redo.length) { undo.push(JSON.stringify(A.d)); A.d = JSON.parse(redo.pop()); dirty = true; } },
    save: () => { const ok = write(KEY, A.d) && write('noa.entete', A.h); dirty = !ok; toast(ok ? 'Document enregistré sur ce poste' : "L'enregistrement local est indisponible", ok ? '' : 'error'); },
    file: v => { page = v || 'accueil'; },
    closefile: () => { page = ''; },
    close: () => { if (dirty) write(KEY, A.d); location.href = 'index.html'; },
    go: v => { if (dirty) write(KEY, A.d); location.href = v; },
    newstudy: () => { if (inApp()) $('#app-new').click(); else { $('#form-study').reset(); $('#study-err').textContent = ''; $('#dlg-study').showModal(); } },
    openstudy: () => { if (inApp()) $('#app-open').click(); else { page = 'ouvrir'; } },
    recent: v => { const s = recents[+v]; if (inApp()) NOA.request('study.openRecent', { path: s.path }).then(r => NOA.goStudy(r)).catch(e => toast(e.message, 'error')); else toast(SOON, 'warn'); },
    print: () => output('doc.print'),
    pdf: () => output('doc.exportPdf'),
    printview: v => { A.u.view = v; },
    help: () => { A.u.props = true; A.u.help = !A.u.help; },
    reset: () => change(d => { const f = mod.data(variant); Object.keys(d).forEach(k => delete d[k]); Object.assign(d, f); }),
    opt: v => { const i = v.indexOf('='); A.o[v.slice(0, i)] = v.slice(i + 1); write('noa.options', A.o); },
    todo: v => toast(`Maquette : « ${v} » sera relié lors de l'intégration.`, 'warn'),
    say: v => toast(v),
    ...mod.cmd,
  };
  function output(action) {
    page = ''; render();
    const p = (mod.prints || []).find(x => x[0] === A.u.view) || [0, 0, 'A4', 0];
    const go = () => {
      if (!inApp()) return window.print();
      NOA.request(action, { name: A.name, format: p[2], landscape: !!p[3] }).catch(e => toast(e.message, 'error'));
    };
    setTimeout(go, 60);
  }
  function run(str) {
    const i = str.indexOf(':'), k = i < 0 ? str : str.slice(0, i), v = i < 0 ? undefined : str.slice(i + 1);
    $('#menu').hidden = true;
    if (!CMD[k]) return;
    CMD[k](v); render();
  }
  A.run = run;

  /* ---------- Onglets communs ajoutés à chaque module ---------- */
  const tabs = () => [...mod.tabs(A),
    { id: 'affichage', l: 'Affichage', g: [
      G('Volets', B('Navigation', 'panl', 'ui:nav', { on: A.u.nav }), B('Propriétés', 'panr', 'ui:props', { on: A.u.props })),
      G('Zoom', B('Zoom', 'zin', 'zoom:+'), s('Réduire', 'zout', 'zoom:-'), s('100 %', 'doc', 'zoom:100'), s('Adapter à la fenêtre', 'wide', 'zoom:fit', { on: A.u.auto })),
      G('Ruban', B('Réduire le ruban', 'up', 'ui:fold'))] },
    { id: 'aide', l: 'Aide', g: [
      G('Apprendre', B('Guide du module', 'help', 'help', { on: A.u.help }), B('Formation', 'cap', 'go:module.html?m=formation'), B('Raccourcis clavier', 'key', 'file:guide')),
      G('Assistance', B('Contacter le support', 'headset', 'todo:Contacter le support'))] }];

  function btn(b) {
    const a = `${b.c ? `data-cmd="${esc(b.c)}"` : ''}${b.menu ? ` data-menu="${esc(JSON.stringify(b.menu))}" aria-haspopup="true"` : ''}${b.mod ? ` data-engine="${b.mod}"` : ''}${b.on !== undefined ? ` aria-pressed="${!!b.on}"` : ''}${b.off ? ' disabled' : ''} title="${esc(b.tip || b.l)}"`;
    return b.small ? `<button type="button" class="rs" ${a}>${ic(b.i)}${esc(b.l)}${b.menu ? ic('caret', 'car') : ''}</button>`
      : `<button type="button" class="rb${b.main ? ' main' : ''}" ${a}>${ic(b.i)}<span>${esc(b.l)}</span>${b.menu ? ic('caret', 'car') : ''}</button>`;
  }
  function group(g) {
    let h = '', col = [];
    const flush = () => { if (col.length) h += `<div class="col3">${col.join('')}</div>`; col = []; };
    g.it.forEach(b => {
      if (b.gal) { flush(); h += `<div class="gal">${b.gal.map(x => `<button type="button" data-cmd="${esc(x.c)}" aria-pressed="${!!x.on}" title="${esc(x.tip || x.l)}">${x.img ? `<img src="${x.img}" alt="">` : x.svg}${esc(x.l)}</button>`).join('')}</div>`; }
      else if (b.small) { col.push(btn(b)); if (col.length === 3) flush(); } else { flush(); h += btn(b); }
    });
    flush();
    return `<div class="grp"><div>${h}</div><span>${esc(g.t)}</span></div>`;
  }

  /* ---------- Écran Fichier ---------- */
  let recents = [
    { code: 'OA-07', name: 'Pont sur Oued Ouergha', type: 'VIPP 3 × 30 m', phase: 'APD · B' },
    { code: 'OH-12', name: 'Dalot double 2 × (3,00 × 2,50)', type: 'PICF', phase: 'EXE · A' },
    { code: 'PS-03', name: 'Passage supérieur échangeur', type: 'PSI-DP 2 × 18 m', phase: 'APS · A' }];
  try { recents = [...JSON.parse(localStorage.getItem('noa.etudes') || '[]'), ...recents]; } catch { /* études d'exemple seules */ }
  const recentTable = () => `<div class="list"><table class="tb"><thead><tr><th>Ouvrage</th><th>Type</th><th>Phase</th></tr></thead><tbody>${recents.map((r, i) => `<tr data-cmd="recent:${i}" tabindex="0"><td><b>${esc(r.code)}</b> · ${esc(r.name)}</td><td>${esc(r.type)}</td><td>${esc(r.phase)}</td></tr>`).join('') || '<tr><td colspan="3">Aucune étude récente. Créez une étude ou parcourez vos dossiers.</td></tr>'}</tbody></table></div>`;
  const tiles = l => `<div class="tiles">${l.map(t => `<button type="button" class="tile" data-cmd="${esc(t.c)}">${t.img ? `<img src="${t.img}" alt="">` : `<div class="ph">${ic(t.i)}</div>`}<span>${esc(t.l)}<small>${esc(t.s || '')}</small></span></button>`).join('')}</div>`;
  const prints = cmd => (mod.prints || []).map(p => `<button type="button" class="it ${A.u.view === p[0] ? 'on' : ''}" data-cmd="${cmd}:${p[0]}">${ic('doc')}${p[1]}<em>${p[2]}</em></button>`).join('') || `<p class="mut">La vue affichée sera utilisée.</p>`;
  const PAGES = {
    accueil: ['home', mod.title, () => `<h1>${esc(mod.title)}</h1><p>${esc(mod.sub)}</p>${tiles(mod.start(A))}<h2>Études récentes</h2>${recentTable()}`],
    nouveau: ['plus', 'Nouveau', () => `<h1>Nouveau</h1><p>Partez d'une étude vierge ou d'un modèle.</p>${tiles([{ l: 'Étude vierge', s: 'Code, désignation, phase', i: 'file', c: 'newstudy' }, { l: 'Ponts types', s: 'Catalogue VIPP, PSI, PICF, PIPO…', i: 'doc', c: 'go:ponts-types.html' }])}`],
    ouvrir: ['folder', 'Ouvrir', () => `<h1>Ouvrir</h1><p>Reprenez une étude récente ou parcourez vos dossiers.</p><div class="row" style="margin-bottom:20px"><button class="btn primary" data-cmd="${inApp() ? 'openstudy' : 'todo:Parcourir'}">${ic('folder')}Parcourir…</button></div>${recentTable()}`],
    save: ['save', 'Enregistrer', 'save'],
    infos: ['info', 'Informations', () => `<h1>${esc(A.name)}</h1><p>Document du module ${esc(mod.title)}</p><div style="max-width:520px">${[['Bureau', A.h.bureau], ['Projet', A.h.projet], ['Rédacteur', A.h.redacteur], ['Vérificateur', A.h.verificateur], ['Indice', A.h.indice], ['Règlement', A.o.reglement]].map(k => `<div class="kv"><span>${k[0]}</span><b>${esc(k[1])}</b></div>`).join('')}</div><div class="row" style="margin-top:22px"><button class="btn" data-cmd="header">${ic('pen')}Modifier l'en-tête</button><button class="btn" data-cmd="todo:Historique des versions">${ic('clock')}Versions</button><button class="btn" data-cmd="todo:Demander un visa">${ic('shield')}Demander un visa</button></div>`],
    imprimer: ['print', 'Imprimer', () => `<h1>Imprimer</h1><p>Choisissez la feuille, puis lancez l'impression.</p><div class="pv"><div><button class="btn primary" style="width:100%;height:46px;margin-bottom:22px" data-cmd="print">${ic('print')}Imprimer</button><h2 style="margin:0 0 6px">Feuille</h2>${prints('printview')}</div><div class="desk">${sheetHtml(72)}</div></div>`],
    exporter: ['export', 'Exporter', () => `<h1>Exporter</h1><p>Transformez le document en fichier à transmettre.</p><div class="pv"><div><h2 style="margin:0 0 6px">Feuille</h2>${prints('printview')}</div>${tiles([{ l: 'Document PDF', s: 'Pour envoyer et archiver', i: 'pdf', c: 'pdf' }, { l: 'Plan DXF', s: 'Export à relier plus tard', i: 'dxf', c: 'todo:Export DXF' }, { l: 'Document Word', s: "Avec cartouche d'entreprise", i: 'word', c: 'todo:Export Word' }, { l: 'Classeur Excel', s: 'Nomenclature des aciers', i: 'table', c: 'todo:Export Excel' }])}</div>`],
    partager: ['share', 'Partager', () => `<h1>Partager</h1><p>Donnez accès à l'étude ou demandez une vérification.</p><div style="max-width:520px"><div class="row" style="flex-wrap:nowrap;margin-bottom:16px"><input class="x" style="flex:1" aria-label="Personne à inviter" placeholder="Nom ou adresse e-mail"><button class="btn primary" data-cmd="todo:Inviter un collègue">Inviter</button></div>${[['Mohamed Amine C.', 'Propriétaire'], ['S. El Idrissi', 'Peut modifier'], ['Y. Benali', 'Vérificateur']].map(k => `<div class="kv"><b>${k[0]}</b><span>${k[1]}</span></div>`).join('')}</div>`],
    fermer: ['close', 'Fermer le module', 'close'],
    guide: ['help', 'Guide et raccourcis', () => `<h1>Guide : ${esc(mod.title)}</h1><p>${esc(mod.sub)}</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:48px;max-width:960px"><div><h2 style="margin-top:0">Pas à pas</h2>${guide()}</div><div><h2 style="margin-top:0">Raccourcis clavier</h2>${[['Rechercher une commande', 'Ctrl K'], ['Enregistrer', 'Ctrl S'], ['Imprimer', 'Ctrl P'], ['Annuler', 'Ctrl Z'], ['Rétablir', 'Ctrl Y'], ['Réduire le ruban', 'Ctrl F1'], ['Guide du module', 'F1']].map(k => `<div class="kv"><span>${k[0]}</span><kbd>${k[1]}</kbd></div>`).join('')}</div></div>`],
    options: ['sliders', 'Options', () => `<h1>Options</h1><p>Ces choix s'appliquent à tous les modules.</p><div class="hdr" style="max-width:640px">${[['reglement', 'Règlement par défaut', ['Fascicule 61 Titre II · BPEL 91 rév. 99', 'Fascicule 61 Titre II · BAEL 91 rév. 99', 'EN 1991-2 · EN 1992-2']], ['unites', 'Unités', ['kN · m · MPa', 'MN · m · MPa', 't · m · bar']]].map(o => `<label class="fld"><span>${o[1]}</span><select class="x" data-opt="${o[0]}" style="width:300px">${o[2].map(v => `<option${A.o[o[0]] === v ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`).join('')}</div>`],
  };
  const guide = () => (mod.guide || []).map((t, i) => `<div class="step" style="cursor:default"><i>${i + 1}</i><span style="font-weight:400">${esc(t)}</span></div>`).join('');
  CMD.header = () => { page = ''; A.u.view = 'entete'; };
  CMD.hdr = () => {};

  /* ---------- Affichage ---------- */
  const entete = () => `<div class="page doc" style="width:${A.u.zoom * 7.8}px;max-width:none"><h1>En-tête de note</h1><p>Saisi une seule fois : il est repris par la note de calcul et les feuilles HandBag.</p><div class="hdr" style="margin-top:24px">${[['bureau', "Bureau d'études"], ['projet', 'Projet'], ['redacteur', 'Rédacteur'], ['verificateur', 'Vérificateur'], ['indice', 'Indice'], ['date', 'Date']].map(f => `<label class="fld"><span>${f[1]}</span><input class="x" style="width:340px" data-h="${f[0]}" value="${esc(A.h[f[0]])}"></label>`).join('')}</div><div class="row" style="margin-top:24px"><button class="btn primary" data-cmd="save">${ic('save')}Enregistrer l'en-tête</button></div></div>`;
  const sheetHtml = z => { const k = A.u.zoom; A.u.zoom = z; const h = A.u.view === 'entete' ? entete() : mod.view(A); A.u.zoom = k; return h; };
  A.headTable = t => `<div class="hdrt">${[['Bureau', A.h.bureau], ['Projet', A.h.projet], ['Indice', A.h.indice], ['Rédacteur', A.h.redacteur], ['Document', t], ['Date', A.h.date]].map(k => `<div><small>${k[0]}</small><b>${esc(k[1])}</b></div>`).join('')}</div>`;

  function head() {
    $('#quick').innerHTML = [['save', 'Enregistrer (Ctrl S)', 'save', 1], ['undo', 'Annuler (Ctrl Z)', 'undo', undo.length], ['redo', 'Rétablir (Ctrl Y)', 'redo', redo.length], ['print', 'Imprimer (Ctrl P)', 'file:imprimer', 1]].map(q => `<button type="button" class="ib" data-cmd="${q[2]}" title="${q[1]}" aria-label="${q[1]}"${q[3] ? '' : ' disabled'}>${ic(q[0])}</button>`).join('');
    $('#crumbs').innerHTML = `<a href="index.html">Accueil</a><i>/</i><b>${esc(code ? A.name : mod.title)}</b><span class="saved${dirty ? ' no' : ''}">${ic(dirty ? 'pen' : 'check')}<span>${dirty ? 'Modifié' : 'Enregistré'}</span></span>`;
  }
  let lastTab, lastView;
  function render() {
    const T = tabs(); if (!T.some(t => t.id === A.u.tab)) A.u.tab = T[0].id;
    const cur = T.find(t => t.id === A.u.tab), rib = $('#rib'), main = $('#main'), keep = lastTab === A.u.tab ? rib.scrollLeft : 0, top = lastView === A.u.view ? [main.scrollTop, main.scrollLeft] : [0, 0];
    document.title = `NOA · ${A.name || mod.title}`;
    document.body.classList.toggle('folded', A.u.fold);
    head();
    $('#tabs').innerHTML = `<button type="button" class="file" data-cmd="file">Fichier</button>${T.map(t => `<button type="button" role="tab" class="${t.ctx ? 'ctx' : ''}" aria-selected="${t.id === cur.id}" data-cmd="tab:${t.id}">${esc(t.l)}</button>`).join('')}<button type="button" class="fold" data-cmd="ui:fold" title="Réduire ou afficher le ruban (Ctrl F1)" aria-label="Réduire ou afficher le ruban">${ic(A.u.fold ? 'caret' : 'up')}</button>`;
    rib.innerHTML = cur.g.map(group).join(''); rib.scrollLeft = keep;
    const steps = mod.steps ? `<h2>Étapes</h2>${mod.steps.map((p, i) => { const k = mod.steps.findIndex(x => x.v === A.u.view); return `<button type="button" class="step ${i === k ? 'on' : k > i ? 'done' : ''}" data-cmd="step:${p.v}"${i === k ? ' aria-current="step"' : ''}><i>${k > i ? ic('check') : i + 1}</i>${esc(p.l)}</button>`; }).join('')}` : '';
    $('#nav').hidden = !A.u.nav; $('#nav').innerHTML = steps + (mod.nav ? mod.nav(A) : '');
    $('#props').hidden = !A.u.props; $('#props').innerHTML = A.u.help ? `<h2>Guide du module</h2>${guide()}<button class="btn" style="margin-top:14px;width:100%" data-cmd="help">Fermer le guide</button>` : mod.props(A);
    const draw = () => { main.innerHTML = A.u.view === 'entete' ? entete() : mod.view(A); };
    if (A.u.auto) A.u.zoom = 100;
    draw();
    const pageEl = main.querySelector('.page'), room = main.clientWidth - 48;
    if (A.u.auto && pageEl && pageEl.offsetWidth > room) { A.u.zoom = Math.max(40, Math.floor(100 * room / pageEl.offsetWidth)); draw(); }
    [main.scrollTop, main.scrollLeft] = top; lastTab = A.u.tab; lastView = A.u.view;
    const bk = $('#back'); bk.hidden = !page;
    if (page) bk.innerHTML = `<nav aria-label="Fichier"><button type="button" data-cmd="closefile">${ic('left')}Revenir au document</button><hr>${Object.entries(PAGES).map(([k, p]) => `${k === 'infos' || k === 'fermer' || k === 'guide' ? '<hr>' : ''}<button type="button" data-cmd="${typeof p[2] === 'string' ? p[2] : 'file:' + k}"${k === page ? ' aria-current="page"' : ''}>${ic(p[0])}${esc(k === 'accueil' ? 'Accueil du module' : p[1])}</button>`).join('')}</nav><section>${PAGES[page][2]()}</section>`;
    $('#status').innerHTML = `<span><b>${esc(mod.title)}</b></span><span>${esc(mod.status ? mod.status(A) : '')}</span><span class="hs">Règlement : <b>${esc(A.o.reglement)}</b></span><span class="hs">Unités : <b>${esc(A.o.unites)}</b></span><span class="sp"></span><span class="hs">CPU <b id="st-cpu">—</b></span><span class="hs">RAM <b id="st-ram">—</b></span><span class="z"><button type="button" data-cmd="zoom:-" aria-label="Réduire">−</button><input type="range" min="40" max="200" step="10" value="${A.u.zoom}" id="zoom" aria-label="Zoom"><button type="button" data-cmd="zoom:+" aria-label="Agrandir">+</button><b style="width:44px;text-align:right">${A.u.zoom} %</b></span>`;
    if (mod.after) mod.after(A);
  }

  /* ---------- Événements ---------- */
  function openMenu(b) {
    const m = $('#menu'), list = JSON.parse(b.dataset.menu), r = b.getBoundingClientRect();
    m.innerHTML = list.map(x => `<button type="button" data-cmd="${esc(x[1])}">${x[2] ? ic(x[2]) : ''}${esc(x[0])}</button>`).join('');
    m.hidden = false; m.style.top = r.bottom + 4 + 'px'; m.style.left = Math.min(r.left, innerWidth - m.offsetWidth - 10) + 'px';
    m.querySelector('button').focus();
  }
  let last = {};
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-menu]'); if (b) { const m = $('#menu'), same = !m.hidden && m.dataset.for === b.title; m.hidden = true; m.dataset.for = b.title; if (!same) openMenu(b); return; }
    if (!e.target.closest('#menu')) $('#menu').hidden = true;
    if (!e.target.closest('.search')) $('#hits').hidden = true;
    const n = e.target.closest('[data-engine]');
    if (n) { if (inApp()) NOA.request('module.open', { id: n.dataset.engine }).then(m => toast(`${m.title} lancé`)).catch(x => toast(x.message, 'error')); else toast("Le moteur se lance depuis l'application NOA.", 'warn'); return; }
    const o = e.target.closest('.star') ? null : e.target.closest('[data-open]'); // double-clic : la ligne est redessinée entre les deux clics
    if (o) { const twice = last.k === o.dataset.open && e.timeStamp - last.t < 450; last = { k: o.dataset.open, t: e.timeStamp }; if (twice) return run(o.dataset.open); }
    const c = e.target.closest('[data-cmd]'); if (c && !c.disabled) { if (c.closest('#hits')) { $('#q').value = ''; $('#hits').hidden = true; } run(c.dataset.cmd); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('tr[data-cmd]')) run(e.target.dataset.open || e.target.dataset.cmd);
    const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey, typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    const go = (c) => { e.preventDefault(); run(c); };
    if (ctrl && k === 'k') { e.preventDefault(); $('#q').focus(); $('#q').select(); }
    else if (ctrl && k === 's') go('save'); else if (ctrl && k === 'p') go('file:imprimer'); else if (ctrl && k === 'o') go('file:ouvrir');
    else if (ctrl && k === 'z' && !typing) go('undo'); else if (ctrl && k === 'y' && !typing) go('redo');
    else if (ctrl && k === 'f1') go('ui:fold'); else if (k === 'f1') go('help');
    else if (k === 'escape') { if (!$('#menu').hidden || !$('#hits').hidden) { $('#menu').hidden = $('#hits').hidden = true; } else if (page) go('closefile'); else if (mod.escape) { mod.escape(A); render(); } }
  });
  $('#tabs').addEventListener('dblclick', e => { if (e.target.matches('[role=tab]')) run('ui:fold'); });
  /* Saisie : on met à jour les données sans redessiner, pour garder le curseur */
  document.addEventListener('input', e => {
    const t = e.target, v = t.type === 'checkbox' ? t.checked : t.value;
    if (t.id === 'zoom') { A.u.auto = false; A.u.zoom = +v; render(); const z = $('#zoom'); if (z) z.focus(); }
    else if (t.id === 'q') search(v);
    else if (t.dataset.h) { A.h[t.dataset.h] = v; dirty = true; head(); }
    else if (t.dataset.f) change(d => { const [a, b] = t.dataset.f.split('.'); if (b) d[a] = { ...d[a], [b]: v }; else d[a] = v; }, t.type !== 'checkbox');
    else if (t.dataset.live) { A.u[t.dataset.live] = v; const p = t.selectionStart; render(); const n = document.querySelector(`[data-live="${t.dataset.live}"]`); if (n) { n.focus(); n.setSelectionRange(p, p); } }
  });
  document.addEventListener('change', e => { if (e.target.dataset.opt) { run(`opt:${e.target.dataset.opt}=${e.target.value}`); toast('Option enregistrée'); } });

  $('#rib').addEventListener('wheel', e => { const r = $('#rib'); if (r.scrollWidth > r.clientWidth) { e.preventDefault(); r.scrollLeft += e.deltaY || e.deltaX; } }, { passive: false });

  /* Recherche de commandes, sur tous les onglets du module */
  function search(v) {
    const all = tabs().flatMap(t => t.g.flatMap(g => g.it.flatMap(b => b.gal ? b.gal.map(x => ({ l: x.tip || x.l, c: x.c, i: 'doc', t: t.l })) : b.menu ? b.menu.map(x => ({ l: x[0], c: x[1], i: b.i, t: t.l })) : [{ l: b.l, c: b.c, e: b.mod, i: b.i, t: t.l }])))
      .concat(Object.entries(PAGES).map(([k, p]) => ({ l: p[1], c: typeof p[2] === 'string' ? p[2] : 'file:' + k, i: p[0], t: 'Fichier' })), SIDE.map(m => ({ l: m[2].replace('-<br>', '').replace(/<img[^>]*alt="([^"]*)"[^>]*>/g, '$1 ').replace(/<[^>]+>/g, ''), c: 'go:' + m[1], i: m[3], t: 'Module' })));
    const n = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), seen = new Set();
    const r = v.trim() ? all.filter(x => n(x.l).includes(n(v.trim())) && !seen.has(x.l) && seen.add(x.l)).slice(0, 9) : [], box = $('#hits');
    box.hidden = !v.trim();
    box.innerHTML = r.map((x, i) => `<button type="button" class="${i ? '' : 'cur'}" ${x.e ? `data-engine="${x.e}"` : `data-cmd="${esc(x.c)}"`}>${ic(x.i)}${esc(x.l)}<em>${esc(x.t)}</em></button>`).join('') || '<small>Aucune commande trouvée. Essayez « imprimer » ou « charges ».</small>';
  }
  $('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const f = $('#hits button'); if (f) { f.click(); e.target.blur(); } } });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (A.u.auto && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) render(); }, 120); });
  addEventListener('beforeunload', () => { if (dirty) write(KEY, A.d); });

  /* Dialogue « Nouvelle étude » quand la page est ouverte dans un navigateur (dans l'application, bridge.js s'en charge) */
  if (!(window.qt && qt.webChannelTransport)) {
    $('#study-cancel').addEventListener('click', () => $('#dlg-study').close());
    $('#form-study').addEventListener('submit', e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); if (!d.code.trim() || !d.name.trim()) { $('#study-err').textContent = 'Renseignez le code et la désignation.'; return; } $('#dlg-study').close(); toast('Étude enregistrée. ' + SOON, 'warn'); });
  }

  /* ---------- Coque : menu latéral (volet du menu hamburger, voir navigation.js), fenêtre, logo animé ---------- */
  const link = m => `<a class="nav${m[0] === id ? ' active' : ''}" href="${m[1]}"${m[0] === id ? ' aria-current="page"' : ''}>${ic(m[3])}<span>${m[2]}</span></a>`;
  $('#side').innerHTML = `<nav aria-label="Modules">${SIDE.map(link).join('')}</nav><nav aria-label="Système"><button type="button" class="nav" data-cmd="file:options">${ic('sliders')}<span>Réglages</span></button><button type="button" class="nav" data-cmd="file:guide">${ic('help')}<span>Aide</span></button></nav>`;
  $('#top-actions').innerHTML = `<button type="button" class="ib" data-cmd="file:partager" title="Partager" aria-label="Partager">${ic('share')}</button><button type="button" class="ib" data-cmd="help" title="Guide du module (F1)" aria-label="Guide du module">${ic('help')}</button><span class="avatar" title="Mohamed Amine C.">MC</span><div class="win"><button title="Réduire" aria-label="Réduire" data-action="window.minimize">${ic('min')}</button><button title="Agrandir" aria-label="Agrandir" data-action="window.toggleMaximize" id="btn-max">${ic('max')}</button><button class="x" title="Fermer" aria-label="Fermer" data-action="window.close">${ic('close')}</button></div>`;

  const layers = [...document.querySelectorAll('.logo .a')]; let cur = 0, z = 1;
  if (layers.length) setInterval(() => { const prev = cur; cur = (cur + 1) % 3; layers[cur].style.zIndex = ++z; layers[cur].classList.add('on'); setTimeout(() => layers[prev].classList.remove('on'), 950); }, 5000);

  if (url.get('file') && PAGES[url.get('file')]) page = url.get('file');
  render();
  if (/^(step|feuille|lire|choisir):[\w-]+$/.test(url.get('do') || '')) run(url.get('do')); // ouverture directe depuis la recherche de l'accueil
  /* Dans l'application : remplace les études d'exemple par les vraies */
  addEventListener('load', () => { if (inApp()) NOA.request('study.list').then(l => { recents = l; if (page) render(); }).catch(() => { recents = []; }); });
})();
