/* NOA – link between index.html and the Python engine (QWebChannel object "noa").
 *
 * Opened in a normal browser, this file does nothing: the page keeps its demo content.
 * Inside the desktop app (python main.py) it:
 *   - exposes NOA.request(action, payload) -> Promise and NOA.on(event, fn)
 *   - wires [data-action] / [data-module] elements to Python actions
 *   - drives the frameless window (drag, double-click, edge resize)
 *   - renders the real recent studies and live CPU / RAM
 */
(() => {
  'use strict';
  if (!(window.qt && window.qt.webChannelTransport)) return; // plain browser: demo mode

  const $ = (sel, root = document) => root.querySelector(sel);
  const studiesBody = $('#studies-body'); // home page only
  const listeners = {};
  const pending = new Map();
  let seq = 0;
  let py = null;
  const queue = [];

  const NOA = window.NOA = {
    inApp: true,
    request(action, payload = {}) {
      return new Promise((resolve, reject) => {
        const id = String(++seq);
        pending.set(id, { resolve, reject });
        const send = () => py.call(id, action, JSON.stringify(payload));
        py ? send() : queue.push(send);
      });
    },
    on(name, fn) { (listeners[name] ||= []).push(fn); },
    toast,
    goStudy, // opening a study: notice only for now
  };

  function goStudy() {
    toast('Ouverture des études : bientôt disponible.', 'warn'); // the study workspace (former 'ponts' page) was removed
  }


  /* ---------- Toasts ---------- */
  function toast(message, level = 'info') {
    if (window.NOA_toast) return window.NOA_toast(message, level); // accueil.js: one implementation, no stacking
    const box = $('#toasts');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast ' + (level === 'error' ? 'error' : level === 'warn' ? 'warn' : '');
    t.textContent = message;
    box.append(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, level === 'error' ? 6500 : 3500);
  }
  const fail = err => toast(err.message || String(err), 'error');
  NOA.on('notify', d => toast(d.message, d.level));

  /* ---------- Channel ---------- */
  const script = document.createElement('script');
  script.src = 'qrc:///qtwebchannel/qwebchannel.js';
  script.onload = () => new QWebChannel(qt.webChannelTransport, channel => {
    py = channel.objects.noa;
    py.reply.connect((id, ok, json) => {
      const p = pending.get(id);
      if (!p) return;
      pending.delete(id);
      const data = json ? JSON.parse(json) : null;
      ok ? p.resolve(data) : p.reject(new Error((data && data.message) || 'Erreur'));
    });
    py.event.connect((name, json) => {
      const data = json ? JSON.parse(json) : null;
      (listeners[name] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } });
    });
    queue.splice(0).forEach(send => send());
    NOA.request('ui.ready').catch(() => {}); // closes the start-up screen
    NOA.request('window.state').then(d => setMaximized(d.maximized)).catch(() => {});
    NOA.request('app.info').then(d => { const v = $('#st-ver'); if (v && d && d.version) v.textContent = d.version; }).catch(() => {});
    if (studiesBody) loadStudies();
  });
  script.onerror = () => console.error('qwebchannel.js could not be loaded');
  document.head.append(script);

  /* ---------- Frameless window: drag, maximise, resize ---------- */
  const top = $('.top');
  const interactive = 'button,a,input,label,select,kbd,.avatar';
  top.addEventListener('mousedown', e => {
    if (e.button === 0 && !e.target.closest(interactive)) NOA.request('window.startMove').catch(() => {});
  });
  top.addEventListener('dblclick', e => {
    if (!e.target.closest(interactive)) NOA.request('window.toggleMaximize');
  });

  const EDGE = 5;
  let maximized = false;
  const edgesAt = e => {
    if (maximized) return '';
    const v = e.clientY < EDGE ? 'top' : e.clientY > innerHeight - EDGE ? 'bottom' : '';
    const h = e.clientX < EDGE ? 'left' : e.clientX > innerWidth - EDGE ? 'right' : '';
    return [v, h].filter(Boolean).join('-');
  };
  const CURSORS = { top: 'ns-resize', bottom: 'ns-resize', left: 'ew-resize', right: 'ew-resize',
    'top-left': 'nwse-resize', 'bottom-right': 'nwse-resize', 'top-right': 'nesw-resize', 'bottom-left': 'nesw-resize' };
  document.addEventListener('mousemove', e => {
    document.documentElement.style.cursor = CURSORS[edgesAt(e)] || '';
  });
  document.addEventListener('mousedown', e => {
    const edges = edgesAt(e);
    if (e.button === 0 && edges) { e.preventDefault(); e.stopPropagation(); NOA.request('window.startResize', { edges }); }
  }, true);
  function setMaximized(value) {
    maximized = value;
    const b = $('#btn-max');
    if (b) b.title = maximized ? 'Restaurer' : 'Agrandir';
  }
  NOA.on('window.state', d => setMaximized(d.maximized));

  /* ---------- Buttons ---------- */
  const actions = {
    'study.new': openStudyDialog,
    'study.open': () => NOA.request('study.open').then(s => s && !s.cancelled && goStudy(s)).catch(fail),
    'ui.refresh': () => studiesBody && loadStudies().then(() => toast('Liste des études actualisée')),
  };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action],[data-module]');
    if (!el) return;
    const action = el.dataset.action;
    if (el.dataset.module) {
      NOA.request('module.open', { id: el.dataset.module }).then(m => toast(`${m.title} lancé`)).catch(fail);
    } else if (actions[action]) {
      actions[action]();
    } else {
      NOA.request(action).catch(fail);
    }
  });

  /* ---------- New study dialog ---------- */
  const dlg = $('#dlg-study');
  const form = $('#form-study');
  const err = $('#study-err');
  function openStudyDialog() {
    if (!dlg) return;
    form.reset();
    err.textContent = '';
    dlg.showModal();
    form.code.focus();
  }
  if (dlg) $('#study-cancel').addEventListener('click', () => dlg.close());
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!data.code.trim() || !data.name.trim()) { err.textContent = 'Renseignez le code et la désignation.'; return; }
    NOA.request('study.create', data).then(s => {
      if (s.cancelled) return;
      dlg.close();
      goStudy(s);
      if (studiesBody) loadStudies();
    }).catch(e2 => { err.textContent = e2.message; });
  });

  /* ---------- Recent studies table ---------- */
  function render(studies) {
    const body = studiesBody;
    if (!studies.length && body.dataset.demo != null && body.rows.length) return; // garder les études de démonstration
    if (!studies.length) {
      body.innerHTML = `<tr class="empty"><td colspan="5"><b>Aucune étude récente</b>
        Créez une nouvelle étude ou ouvrez un projet existant (.noa).</td></tr>`;
      return;
    }
    delete body.dataset.demo;
    body.innerHTML = studies.map(s => window.NOA_studyRow(s)).join('');
    const active = $('.seg .on');
    if (active && active.dataset.f === 'shared') active.click();
  }
  function loadStudies() {
    return NOA.request('study.list').then(render).catch(fail);
  }
  NOA.on('studies.changed', () => { if (studiesBody) loadStudies(); });
  if (studiesBody) studiesBody.addEventListener('click', e => {
    const row = e.target.closest('tr[data-path]');
    if (row) NOA.request('study.openRecent', { path: row.dataset.path }).then(goStudy).catch(fail);
  });
  if (studiesBody) studiesBody.addEventListener('contextmenu', e => {
    const row = e.target.closest('tr[data-path]');
    if (row) { e.preventDefault(); NOA.request('study.reveal', { path: row.dataset.path }).catch(fail); }
  });

  /* ---------- Status bar ---------- */
  NOA.on('system.stats', d => {
    const cpu = $('#st-cpu'), ram = $('#st-ram');
    const c = d.cpu == null ? '—' : `${d.cpu}\u00a0%`, r = d.ram_mb == null ? '—' : `${d.ram_mb} Mo`;
    if (cpu && cpu.textContent !== c) { cpu.textContent = c; cpu.title = ''; } // write only on change: no needless repaint
    if (ram && ram.textContent !== r) { ram.textContent = r; ram.title = ''; }
  });
})();
