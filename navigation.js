/* NOA – menu hamburger commun à toutes les pages.
 * Le bouton #burger ouvre et referme le volet .side ; un clic en dehors du volet ou la touche Échap le referme.
 * Les liens du volet gardent leurs destinations : ce fichier ne fait qu'afficher ou masquer le volet. */
(() => {
  'use strict';
  const btn = document.getElementById('burger');
  const side = document.getElementById('side') || document.querySelector('.side');
  if (!btn || !side) return;
  if (!side.id) side.id = 'side';
  btn.setAttribute('aria-controls', side.id);

  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  document.body.append(scrim);

  const isOpen = () => document.body.classList.contains('menu-open');
  function setOpen(open, focusButton) {
    document.body.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.title = open ? 'Fermer le menu' : 'Menu';
    btn.setAttribute('aria-label', btn.title);
    if (open) { const first = side.querySelector('.nav.active') || side.querySelector('.nav'); if (first) first.focus({ preventScroll: true }); }
    else if (focusButton) btn.focus({ preventScroll: true });
  }
  setOpen(false);

  btn.addEventListener('click', () => setOpen(!isOpen()));
  // Clic en dehors du volet (voile, barre du haut, page) : on referme. Un clic sur un élément du menu le referme aussi.
  document.addEventListener('click', e => {
    if (!isOpen() || e.target.closest('#burger')) return;
    if (!side.contains(e.target) || e.target.closest('.nav')) setOpen(false);
  });
  // Échap referme d'abord le menu, avant les autres raccourcis de la page
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen()) { e.preventDefault(); e.stopPropagation(); setOpen(false, true); }
  }, true);
})();

/* Bouton « Retour à l'accueil » dans la barre du haut de chaque page de module (pas sur l'accueil lui-même). */
(() => {
  'use strict';
  const top = document.querySelector('header.top, .top');
  if (!top || /(^|\/)(index\.html)?$/.test(location.pathname) || document.getElementById('home-back')) return;
  const a = document.createElement('a');
  a.id = 'home-back';
  a.className = 'home-back';
  a.href = 'index.html';
  a.title = "Retour à l'accueil";
  a.setAttribute('aria-label', "Retour à l'accueil");
  a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 19H5V10.5L12 4.5l7 6V19h-3"/><path d="M16 15h-6m0 0 2.5-2.5M10 15l2.5 2.5"/></svg><span>Accueil</span>';
  const crumbs = top.querySelector('.quick') || top.querySelector('.crumbs'); // right after the logo
  const brand = top.querySelector('.brand');
  if (crumbs) crumbs.before(a); else if (brand) brand.after(a); else top.prepend(a);
})();
