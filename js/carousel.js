/* Selected projects as a 3D card stack: one project in focus, the rest
   wait behind it in depth. Arrows, counter, keyboard arrows and swipe;
   no autoplay. Without JS the cards stay a plain vertical list. */
(function () {
  'use strict';

  var ROOT_SELECTOR = '#projekti .carousel';
  var TRACK_SELECTOR = '#projects-grid';
  var CARD_SELECTOR = '.project-card';
  var SWIPE_MIN_PX = 48;
  var MAX_DEPTH = 3;

  function pad(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function setFocusable(container, enabled) {
    Array.prototype.slice.call(container.querySelectorAll('a, button')).forEach(function (el) {
      if (enabled) el.removeAttribute('tabindex');
      else el.setAttribute('tabindex', '-1');
    });
  }

  function init() {
    var root = document.querySelector(ROOT_SELECTOR);
    var track = root && root.querySelector(TRACK_SELECTOR);
    if (!track) return;

    var controls = root.querySelector('.carousel-controls');
    var prevBtn = root.querySelector('[data-carousel-prev]');
    var nextBtn = root.querySelector('[data-carousel-next]');
    var currentEl = root.querySelector('[data-carousel-current]');
    var totalEl = root.querySelector('[data-carousel-total]');
    var active = 0;

    function cards() {
      return Array.prototype.slice.call(track.querySelectorAll(CARD_SELECTOR));
    }

    function render() {
      var list = cards();
      var total = list.length;
      var enabled = total > 1;
      root.classList.toggle('is-carousel', enabled);
      if (controls) controls.hidden = !enabled;
      if (!enabled) return;
      if (active >= total) active = 0;
      root.setAttribute('role', 'region');
      root.setAttribute('aria-roledescription', 'carousel');
      root.setAttribute('aria-label', 'Izbrani projekti');
      track.style.setProperty('--stack-depth', String(Math.min(total - 1, MAX_DEPTH)));

      // Never hide a card that still holds focus: park focus on the region first.
      var focused = document.activeElement;
      if (focused && track.contains(focused)) {
        root.setAttribute('tabindex', '-1');
        root.focus({ preventScroll: true });
      }

      list.forEach(function (card, i) {
        // Depth counts forward from the active card and wraps around.
        var depth = (i - active + total) % total;
        var isActive = depth === 0;
        var body = card.querySelector('.project-body');
        card.style.setProperty('--depth', String(Math.min(depth, MAX_DEPTH)));
        card.style.zIndex = String(total - depth);
        card.classList.toggle('is-active', isActive);
        card.setAttribute('aria-roledescription', 'slide');
        card.setAttribute('aria-label', (i + 1) + ' od ' + total);
        card.removeAttribute('aria-hidden');
        if (body) body.setAttribute('aria-hidden', isActive ? 'false' : 'true');
        setFocusable(card, isActive);
      });

      if (currentEl) currentEl.textContent = pad(active + 1);
      if (totalEl) totalEl.textContent = pad(total);
      document.dispatchEvent(new CustomEvent('dsss:carouselchange'));
    }

    function go(step) {
      var total = cards().length;
      if (total < 2) return;
      active = (active + step + total) % total;
      render();
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { go(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { go(1); });

    root.addEventListener('keydown', function (e) {
      if (e.target.closest('input, textarea, select')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    });

    var swiped = false;

    // A click on a card waiting behind brings it to the front; a click that
    // ends a swipe is swallowed so it cannot open the project modal.
    track.addEventListener('click', function (e) {
      if (swiped) {
        swiped = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      var card = e.target.closest(CARD_SELECTOR);
      if (!card || card.classList.contains('is-active') || !root.classList.contains('is-carousel')) return;
      e.preventDefault();
      e.stopPropagation();
      active = cards().indexOf(card);
      render();
    }, true);

    var start = null;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || start) return;
      start = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    track.addEventListener('pointerup', function (e) {
      if (!start || e.pointerId !== start.id) return;
      var dx = e.clientX - start.x;
      var dy = e.clientY - start.y;
      start = null;
      if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy)) return;
      swiped = true;
      // Clear the flag if no click follows (some browsers skip it after a move).
      window.setTimeout(function () { swiped = false; }, 400);
      go(dx < 0 ? 1 : -1);
    });
    track.addEventListener('pointercancel', function () { start = null; });

    // Cards added later from data/projects.json join the stack.
    if (typeof MutationObserver === 'function') {
      new MutationObserver(render).observe(track, { childList: true });
    }

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
