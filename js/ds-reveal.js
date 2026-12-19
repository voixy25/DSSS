// Pick the logo before the parser reaches the image, so the static mark never flashes first.
(function () {
  'use strict';

  var source = document.currentScript.previousElementSibling;
  if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

  try {
    if (localStorage.getItem('ds-reveal-seen')) return;
    localStorage.setItem('ds-reveal-seen', '1');
  } catch (error) {
    // When storage is unavailable, keep the static mark rather than replaying on every page load.
    return;
  }

  source.parentElement.addEventListener('error', function () {
    source.remove();
  }, { capture: true, once: true });
  source.removeAttribute('media');
})();
