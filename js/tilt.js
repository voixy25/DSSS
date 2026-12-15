/* Project screenshots tilt toward the pointer with a moving glare.
   Fine pointers only; off when the visitor prefers reduced motion or
   has paused motion with the site's toggle. */
(function () {
  'use strict';

  var MAX_TILT_DEG = 7;
  var GRID_SELECTOR = '#projects-grid';
  var CARD_SELECTOR = '.project-card';
  var THUMB_SELECTOR = '.project-thumb';

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function tiltAllowed() {
    return finePointer.matches && !reducedMotion.matches &&
      !document.body.classList.contains('motion-paused');
  }

  function setVars(thumb, values) {
    Object.keys(values).forEach(function (name) {
      thumb.style.setProperty(name, values[name]);
    });
  }

  // The thumb's box grows and shifts once tilted, so hit-test and map the
  // pointer against the box measured before the tilt started.
  var restBox = null;

  function boxOf(thumb) {
    if (!restBox || restBox.thumb !== thumb) {
      restBox = { thumb: thumb, rect: thumb.getBoundingClientRect() };
    }
    return restBox.rect;
  }

  function reset(thumb) {
    if (restBox && restBox.thumb === thumb) restBox = null;
    thumb.classList.remove('is-tilting');
    setVars(thumb, { '--rx': '0deg', '--ry': '0deg', '--gx': '50%', '--gy': '50%' });
  }

  function isOver(thumb, event) {
    var box = boxOf(thumb);
    return event.clientX >= box.left && event.clientX <= box.right &&
      event.clientY >= box.top && event.clientY <= box.bottom;
  }

  function tiltFromPointer(thumb, event) {
    var box = boxOf(thumb);
    if (!box.width || !box.height) return;
    var x = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1);
    var y = Math.min(Math.max((event.clientY - box.top) / box.height, 0), 1);
    thumb.classList.add('is-tilting');
    setVars(thumb, {
      '--rx': ((0.5 - y) * 2 * MAX_TILT_DEG).toFixed(2) + 'deg',
      '--ry': ((x - 0.5) * 2 * MAX_TILT_DEG).toFixed(2) + 'deg',
      '--gx': (x * 100).toFixed(1) + '%',
      '--gy': (y * 100).toFixed(1) + '%'
    });
  }

  function init() {
    var grid = document.querySelector(GRID_SELECTOR);
    if (!grid) return;
    var pending = null;
    var frame = 0;

    // The card's "more" button stretches an ::after over the whole card,
    // so events land on the card, not the thumb: hit-test the thumb's box.
    grid.addEventListener('pointermove', function (event) {
      if (!tiltAllowed()) return;
      var card = event.target.closest(CARD_SELECTOR);
      // In the projects carousel only the card in front tilts.
      if (card && grid.closest('.is-carousel') && !card.classList.contains('is-active')) return;
      var thumb = card && card.querySelector(THUMB_SELECTOR);
      if (!thumb) return;
      pending = { thumb: thumb, event: event };
      if (frame) return;
      frame = window.requestAnimationFrame(function () {
        frame = 0;
        if (!pending) return;
        if (!tiltAllowed()) { reset(pending.thumb); return; }
        if (isOver(pending.thumb, pending.event)) tiltFromPointer(pending.thumb, pending.event);
        else reset(pending.thumb);
      });
    });

    grid.addEventListener('pointerout', function (event) {
      var card = event.target.closest(CARD_SELECTOR);
      if (!card || card.contains(event.relatedTarget)) return;
      var thumb = card.querySelector(THUMB_SELECTOR);
      pending = null;
      if (thumb) reset(thumb);
    });

    function resetAll() {
      pending = null;
      Array.prototype.slice.call(grid.querySelectorAll(THUMB_SELECTOR)).forEach(reset);
    }

    document.addEventListener('dsss:motionchange', resetAll);
    // Re-measure once the stack has finished moving (transition is 550ms).
    var CAROUSEL_SETTLE_MS = 600;
    document.addEventListener('dsss:carouselchange', function () {
      resetAll();
      window.setTimeout(function () { restBox = null; }, CAROUSEL_SETTLE_MS);
    });
    window.addEventListener('scroll', function () { restBox = null; }, { passive: true });
    [finePointer, reducedMotion].forEach(function (query) {
      if (query.addEventListener) query.addEventListener('change', resetAll);
      else if (query.addListener) query.addListener(resetAll);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
