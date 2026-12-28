/* Kunden- und Anbieterkonto: Menü und Reiter sind auf dem Handy wischbare Zeilen (sponti-konto-handy.css). */
(() => {
  'use strict';
  const phone = window.matchMedia('(max-width:600px)');
  const reduced = window.matchMedia('(prefers-reduced-motion:reduce)');
  document.querySelectorAll('.customer-board-nav,.board-nav,.customer-board-subnav,.board-subnav').forEach((bar) => {
    const hint = () => bar.classList.toggle('has-more', phone.matches && bar.scrollWidth - bar.clientWidth - bar.scrollLeft > 4);
    const center = (smooth) => {
      const active = bar.querySelector('button[aria-pressed="true"]');
      if (phone.matches && active && bar.clientWidth) {
        const offset = active.getBoundingClientRect().left - bar.getBoundingClientRect().left + bar.scrollLeft;
        bar.scrollTo({left: Math.max(0, offset - (bar.clientWidth - active.offsetWidth) / 2), behavior: smooth && !reduced.matches ? 'smooth' : 'auto'});
      }
      hint();
    };
    bar.addEventListener('scroll', hint, {passive: true});
    new MutationObserver(() => center(true)).observe(bar, {attributes: true, attributeFilter: ['aria-pressed'], subtree: true});
    // Meldet sich auch, wenn die Zeile erst später sichtbar wird.
    new ResizeObserver(() => center(false)).observe(bar);
  });
})();
