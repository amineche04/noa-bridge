/* NOA – barre du haut commune aux pages : recherche générale de l'accueil, notifications, compte, aide, filtre des études.
 * Dans un navigateur (sans Python), remplace aussi bridge.js : nouvelle étude, ouvrir, boutons de fenêtre. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const home = $('#studies-body'), inModule = !!$('#tabs'), desktop = !!(window.qt && qt.webChannelTransport);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SOON = 'Ouverture des études : bientôt disponible.';
  /* ---------- Ligne « Études récentes » (partagée avec bridge.js : window.NOA_studyRow) ----------
   * s = { code, name, module:'M1|M2|M3', geom, route, type, phase:'APS|APD|EXE', progress, modified (ISO/ms),
   *       author ('' = vous), thumb (url image), status, access, shared, missing, path }. Donnée absente → « — ». */
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const quand = v => {
    const d = new Date(v);
    if (v == null || v === '' || isNaN(d)) return '—';
    const min = Math.round((Date.now() - d) / 60000), now = new Date(), hier = new Date(now);
    hier.setDate(now.getDate() - 1);
    if (min < 1) return "à l'instant";
    if (min < 60) return `il y a ${min} min`;
    if (d.toDateString() === now.toDateString()) return `il y a ${Math.round(min / 60)} h`;
    if (d.toDateString() === hier.toDateString()) return 'hier';
    return `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
  };
  const ICONE = t => /PICF|PIPO|dalot|cadre/i.test(t || '') ? 'i-box' : /PSI|dalle/i.test(t || '') ? 'i-layers' : 'i-bridge';
  const studyRow = s => {
    const v = x => (x == null || String(x).trim() === '') ? '—' : esc(x);
    const mod = /^M[123]$/.test(s.module || '') ? s.module : '';
    const ph = /^(APS|APD|EXE)$/i.test(s.phase || '') ? s.phase.toUpperCase() : '';
    const pc = Math.max(0, Math.min(100, Math.round(+s.progress || 0)));
    const titre = [s.code, s.name].filter(x => x && String(x).trim()).map(esc).join(' – ') || '—';
    const tip = s.missing ? `Fichier introuvable : ${s.path || ''}`
      : [s.status && `Statut : ${s.status}`, s.access && `Accès : ${s.access}`, s.path].filter(Boolean).join(' · ');
    const img = s.thumb && !s.missing
      ? `<img src="${esc(s.thumb)}" alt="" loading="lazy" decoding="async" width="520" height="292">`
      : `<svg class="i"><use href="#${ICONE(s.type)}"/></svg>`;
    const t = new Date(s.modified).getTime();
    return `<tr class="${s.missing ? 'gone' : ''}" tabindex="0" data-s="${s.shared ? (s.author ? 'shared' : 'mine shared') : 'mine'}"${s.missing ? ` data-soon="Fichier introuvable : déplacé ou supprimé."` : s.path ? ` data-path="${esc(s.path)}"` : ` data-soon="${SOON}"`}
      data-label="${esc(s.code)} · ${esc(s.name)}" data-status="${esc(s.status || '')}"${isNaN(t) ? '' : ` data-t="${t}"`} data-progress="${pc}" title="${esc(tip)}">
      <td class="c-th"><span class="thumb${s.thumb && !s.missing ? '' : ' ph0'}">${img}${mod ? `<em class="mb ${mod.toLowerCase()}">${mod}</em>` : ''}</span></td>
      <td class="c-ow"><span class="ot"><b>${titre}</b><small>${v(s.geom)}</small><small>${v(s.route)}</small></span></td>
      <td><span class="tp">${v(s.type)}</span></td>
      <td><div class="pha">${ph ? `<span class="ph ${ph.toLowerCase()}">${ph}</span><span class="prog"><i style="width:${pc}%"></i></span><span class="pct">${pc}&nbsp;%</span>` : '<span class="muted">—</span>'}</div></td>
      <td class="c-md">${s.missing ? '<span class="md"><b>Fichier introuvable</b><small>—</small></span>'
        : `<span class="md"><b class="t-rel">${quand(s.modified)}</b><small>par ${s.author ? esc(s.author) : 'vous'}</small></span>`}</td>
    </tr>`;
  };
  window.NOA_studyRow = studyRow;
  /* Études de démonstration (temporaires) : remplacées par la vraie liste dès que l'application en fournit une */
  const H = 3600e3, DEMO = [
    { code: 'OA3', name: 'Viaduc oued Tensift', module: 'M1', geom: '9 × 20,00 m · L = 180 m · larg. 10,50 m', route: 'RN8 · BAEL 91 · Fasc. 61 T.II',
      type: 'Poutres BA', phase: 'APD', progress: 64, modified: Date.now() - 2 * H, thumb: 'img/etudes/oa3-viaduc.svg', status: 'En calcul', access: 'Moi' },
    { code: 'OH-12', name: 'Dalot double 2 × (3,00 × 2,50)', module: 'M2', geom: '2 × 3,00 m · H = 2,50 m · L = 14,20 m', route: 'RR501 · BAEL 91 · Fasc. 61 T.II',
      type: 'PICF', phase: 'EXE', progress: 100, modified: Date.now() - 26 * H, author: 'Y. Benali', thumb: 'img/etudes/oh12-dalot.svg', status: 'Validé', access: 'Partagée avec moi', shared: true },
    { code: 'PS-03', name: 'Passage supérieur échangeur', module: 'M3', geom: '2 × 18,00 m · L = 36 m · larg. 9,00 m', route: 'A7 · Eurocodes · LM1',
      type: 'Dalle BA', phase: 'APS', progress: 45, modified: new Date(2026, 11, 12, 10), thumb: 'img/etudes/ps03-psi.svg', status: 'À vérifier', access: 'Moi · partagée', shared: true },
  ];
  if (home && home.dataset.demo != null) home.innerHTML = DEMO.map(studyRow).join('');
  const flat = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } };
  /* Toasts (shared with bridge.js): the same message clicked twice restarts its timer instead of stacking */
  const toast = (msg, level) => {
    const box = $('#toasts');
    if (!box) return;
    let t = [...box.children].find(x => x.textContent === msg && !x.classList.contains('out'));
    if (!t) {
      t = document.createElement('div');
      t.className = 'toast ' + (level === 'error' || level === 'warn' ? level : '');
      t.setAttribute('role', level === 'error' ? 'alert' : 'status');
      t.textContent = msg; box.append(t);
    }
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, level === 'error' ? 6500 : 3500);
  };
  window.NOA_toast = toast;

  const css = document.createElement('style');
  css.textContent = `.np{position:fixed;z-index:70;width:300px;max-height:min(520px,80vh);overflow:auto;padding:6px;background:#fff;border:1px solid var(--line);border-radius:10px;box-shadow:0 16px 40px rgba(16,40,26,.16);font-size:13px;color:var(--ink)}
.np small{display:block;padding:8px 10px 4px;font-size:11.5px;color:#66726c}.np p{margin:0;padding:8px 10px;line-height:1.45}.np p small{padding:2px 0 0}
.np button,.np a{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border:0;border-radius:7px;background:none;font:inherit;text-align:left;color:inherit;text-decoration:none;cursor:pointer}
.np button:hover,.np a:hover,.np .cur,.np :focus-visible{background:var(--g50);outline:0}.np em{margin-left:auto;font-style:normal;font-size:11.5px;color:#66726c;white-space:nowrap}
.np [aria-checked=true]{font-weight:700;color:var(--g6)}.np hr{height:1px;margin:6px 4px;border:0;background:var(--line)}.avatar{cursor:pointer}.f-off{display:none!important}.ib.lu::after{display:none}`;
  document.head.append(css);

  /* ---------- Menus ouverts sous un bouton ---------- */
  let pop = null, owner = null;
  const close = () => { if (pop) pop.remove(); if (owner) owner.setAttribute('aria-expanded', 'false'); pop = owner = null; };
  function open(el, html, width) {
    const again = owner === el; close();
    if (again) return;
    owner = el; el.setAttribute('aria-expanded', 'true');
    pop = document.createElement('div'); pop.className = 'np'; pop.innerHTML = html;
    if (width) pop.style.width = width + 'px';
    document.body.append(pop);
    const r = el.getBoundingClientRect(), h = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px';
    pop.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  }

  const NOTES = [['Y. Benali a validé la note de calcul de OH-12', '11:05', ''],
    ['S. El Idrissi a commenté le plan de ferraillage PS-03', '09:42', '']];
  const bell = $('.ib[title="Notifications"]');
  if (bell && get('noa.lu', 0)) bell.classList.add('lu');
  const MENUS = {
    Notifications: el => { open(el, '<small>Aujourd\'hui</small>' + NOTES.map(n => n[2] ? `<a href="${esc(n[2])}">${esc(n[0])}<em>${n[1]}</em></a>` : `<button data-say="${SOON}">${esc(n[0])}<em>${n[1]}</em></button>`).join(''), 360); el.classList.add('lu'); set('noa.lu', 1); },
    Assistance: el => open(el, `<a href="module.html?m=handbag&file=guide">Guide et raccourcis</a><a href="module.html?m=formation">Espace formation</a><button data-say="Maquette : le contact du support sera relié lors de l'intégration.">Contacter le support</button>`),
    Aide: () => { location.href = 'module.html?m=handbag&file=guide'; },
  };
  const compte = () => `<p><b>Mohamed Amine C.</b><small>NOVEC, Direction OA</small></p><hr><a href="module.html?m=handbag&file=options">Options</a><a href="module.html?m=handbag&file=infos">En-tête de note</a><hr><button data-clear>Remettre la maquette à zéro</button><button data-say="Maquette : la connexion sera reliée lors de l'intégration.">Se déconnecter</button>`;
  $$('.avatar').forEach(a => { a.tabIndex = 0; a.setAttribute('role', 'button'); a.setAttribute('aria-label', 'Mon compte'); a.setAttribute('aria-haspopup', 'true');
    a.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.click(); } }); });

  /* ---------- Filtre des études (accueil) ---------- */
  let statut = 'Tous';
  const filtrer = () => [...home.rows].forEach(r => { r.classList.toggle('f-off', r.dataset.status != null && statut !== 'Tous' && r.dataset.status !== statut); });
  const btnF = home && $('.studies .btn.sm');
  if (home) new MutationObserver(filtrer).observe(home, { childList: true });

  document.addEventListener('click', e => {
    const b = e.target.closest('.ib[title],.avatar,.np [data-say],.np [data-statut],.np [data-clear],.studies .btn.sm');
    if (!b) { if (!e.target.closest('.np')) close(); return; }
    if (b.matches('.avatar')) open(b, compte());
    else if (b === btnF) open(b, ['Tous', 'En calcul', 'Validé', 'À vérifier'].map(s => `<button role="menuitemradio" aria-checked="${s === statut}" data-statut="${s}">${s === 'Tous' ? 'Tous les statuts' : s}</button>`).join(''), 200);
    else if (b.dataset.statut) { statut = b.dataset.statut; filtrer(); btnF.lastChild.textContent = statut === 'Tous' ? 'Filtrer' : statut; close(); }
    else if (b.dataset.say) { toast(b.dataset.say, 'warn'); close(); }
    else if ('clear' in b.dataset) { try { Object.keys(localStorage).filter(k => k.startsWith('noa.')).forEach(k => localStorage.removeItem(k)); } catch { /* rien à effacer */ } location.href = 'index.html'; }
    else if (!inModule && MENUS[b.title]) MENUS[b.title](b);
    else close();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-soon]'); if (b && !b.closest('.np')) { e.preventDefault(); toast(b.dataset.soon, 'warn'); } });

  /* ---------- Données vivantes de l'accueil : dates relatives, études en cours, dernière modification ---------- */
  const live = () => {
    if (!home) return;
    const rows = [...home.rows].filter(r => r.dataset.s && !r.classList.contains('gone'));
    rows.forEach(r => { const b = $('.t-rel', r); if (b && r.dataset.t) { const v = quand(+r.dataset.t); if (b.textContent !== v) b.textContent = v; } });
    const n = rows.filter(r => +r.dataset.progress < 100).length, count = $('#hero-count');
    if (count) count.textContent = n ? `${n} étude${n > 1 ? 's' : ''} en cours` : 'Aucune étude en cours';
    const last = Math.max(0, ...rows.map(r => +r.dataset.t || 0)), saved = $('#st-saved');
    if (saved) { saved.hidden = !last; if (last) saved.lastChild.textContent = 'Dernière modification ' + quand(last); }
  };
  window.NOA_refreshHome = live;
  if (home) {
    new MutationObserver(live).observe(home, { childList: true });
    live();
    setInterval(() => { if (!document.hidden) live(); }, 60e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) live(); });
    // keyboard: Enter / Space on a focused study does what a click does
    home.addEventListener('keydown', e => {
      const r = e.target.closest('tr[data-s]');
      if (r && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); }
    });
  }

  /* ---------- Recherche générale (accueil) ---------- */
  const q = $('#q');
  if (home && q) {
    const list = [];
    const add = (type, label, href, more) => list.push({ type, label, href, k: flat(label + ' ' + (more || '')) });
    Object.entries(MODULES).forEach(([id, m]) => {
      add('Module', m.title, 'module.html?m=' + id, m.sub);
      (m.steps || []).forEach(s => add(m.title, s.l || s.t || s.v, `module.html?m=${id}&do=step:${s.v}`));
    });
    TYPES.forEach(t => add('Pont type', t.nom, 'ponts-types.html', t.sous));
    FEUILLES.forEach((f, i) => add('Feuille de calcul', f[0], 'module.html?m=handbag&do=feuille:' + i, f[1] + ' ' + f[2]));
    DOCS.forEach((d, i) => add('Document', d[0], 'module.html?m=bibliotheque&do=lire:' + i, d[1] + ' ' + d[2] + ' ' + d[4]));
    LIENS.forEach((l, i) => add('Lien', l[0], 'module.html?m=liens&do=choisir:' + i, l[1] + ' ' + l[3]));
    COURS.forEach((c, i) => add('Formation', c[0], 'module.html?m=formation'));
    [['Options', 'options', 'handbag'], ['Guide et raccourcis', 'guide', 'handbag'], ['Ouvrir une étude', 'ouvrir', 'handbag'], ['Nouvelle étude', 'nouveau', 'handbag']].forEach(c => add('Commande', c[0], `module.html?m=${c[2]}&file=${c[1]}`));
    let cur = 0;
    const box = $('.search');
    const search = () => {
      const t = flat(q.value.trim()); close();
      if (!t) return;
      const rows = [...home.querySelectorAll('tr[data-label],tr[data-path]')].map(r => ({ type: 'Étude', label: r.dataset.label || $('.ot b', r).textContent.trim(), row: r, k: flat(r.textContent) }));
      const hits = [...rows, ...list].filter(x => x.k.includes(t)).sort((a, b) => flat(b.label).startsWith(t) - flat(a.label).startsWith(t)).slice(0, 10);
      open(box, hits.map(h => h.row ? `<button data-row="${h.row.sectionRowIndex}">${esc(h.label)}<em>${h.type}</em></button>` : `<a href="${esc(h.href)}">${esc(h.label)}<em>${esc(h.type)}</em></a>`).join('') || `<p>Aucun résultat pour « ${esc(q.value.trim())} ».</p>`, box.offsetWidth);
      cur = 0; mark();
      pop.addEventListener('click', e => { const r = e.target.closest('[data-row]'); if (r) home.rows[+r.dataset.row].click(); });
    };
    const items = () => pop ? [...pop.querySelectorAll('a,button')] : [];
    const mark = () => items().forEach((x, i) => { x.classList.toggle('cur', i === cur); if (i === cur) x.scrollIntoView({ block: 'nearest' }); });
    q.addEventListener('input', search);
    q.addEventListener('keydown', e => {
      const n = items().length; if (!n) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); items()[cur].click(); }
    });
  }

  if (desktop) return; // la suite est assurée par bridge.js dans l'application

  /* ---------- Navigateur : études gardées sur ce poste ---------- */
  const ligne = s => studyRow({ ...s, modified: s.le, progress: 0 });
  if (home) home.insertAdjacentHTML('afterbegin', get('noa.etudes', []).map(ligne).join(''));
  const dlg = $('#dlg-study'), form = $('#form-study'), err = $('#study-err');
  form.addEventListener('submit', e => {
    const d = Object.fromEntries(new FormData(form));
    if (d.code.trim() && d.name.trim()) set('noa.etudes', [{ ...d, le: Date.now() }, ...get('noa.etudes', []).filter(x => x.code !== d.code)].slice(0, 20));
    if (inModule) return; // ruban.js ouvre l'étude
    e.preventDefault();
    if (!d.code.trim() || !d.name.trim()) { err.textContent = 'Renseignez le code et la désignation.'; return; }
    dlg.close();
    if (home) home.insertAdjacentHTML('afterbegin', ligne({ ...d, le: Date.now() }));
    toast('Étude enregistrée. ' + SOON, 'warn');
  }, true);
  if (!inModule) $('#study-cancel').addEventListener('click', () => dlg.close());
  const ACT = {
    'study.new': () => { form.reset(); err.textContent = ''; dlg.showModal(); },
    'study.open': () => { location.href = 'module.html?m=handbag&file=ouvrir'; },
    'ui.refresh': () => { live(); toast('Liste des études actualisée'); },
    'window.toggleMaximize': () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('Plein écran indisponible', 'warn')),
    'window.minimize': () => toast("Ce bouton agit dans l'application NOA (LANCER NOA.bat).", 'warn'),
    'window.close': () => toast("Ce bouton agit dans l'application NOA (LANCER NOA.bat).", 'warn'),
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-action]'); if (b && ACT[b.dataset.action]) ACT[b.dataset.action](); });
})();
