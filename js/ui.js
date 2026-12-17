/*
 * DSSS: interactive UI controller.
 * Handles mobile drawer, 3D motion preferences, project presentation & JSON sync,
 * case-study & privacy dialogs, service pre-fill, email copy,
 * and AJAX contact form with anti-spam.
 */
(function () {
  'use strict';

  var CONTACT_EMAIL = 'info@skomina.si';
  var FORMSUBMIT_ENDPOINT = 'https://formsubmit.co/ajax/42d51ea038188ae0320032b465d14834';
  var MIN_SUBMIT_MS = 2000;
  var formLoadedAt = Date.now();

  var DEFAULT_PROJECTS = {
    'vina-skomina': {
      id: 'vina-skomina',
      title: 'Vina Skomina',
      kicker: 'Vinarstvo',
      year: '2026',
      domain: 'vina.skomina.si',
      url: 'https://vina.skomina.si',
      github: 'https://github.com/Voixy25/VinaSkomina',
      image: 'media/vina.jpg?v=20261216a',
      imageWebp: 'media/vina.webp?v=20261216a',
      imageAlt: 'Predogled konceptne spletne strani Vina Skomina z zemljevidom vinogradov in degustacijami',
      summary: 'Konceptna spletna stran za družinsko tradicijo pridelave vina z zemljevidom vinogradov in povpraševanjem za degustacijo v treh jezikih.',
      tech: ['HTML5 / CSS3', 'Vanilla JS', 'Leaflet', 'Blog + llms.txt', 'SL / EN / IT', 'Schema.org'],
      challenge: 'Družinska vinska tradicija je potrebovala pregledno konceptno stran v treh jezikih z zemljevidom vinogradov in preprostim obrazcem za povpraševanje, brez zapletenih rezervacijskih sistemov ali težkih predlog.',
      solution: 'Stran je oblikovana kot vinska etiketa: celoten prvi zaslon je uokvirjen z opisom obeh obiskov, trajanjem in velikostjo skupine. Zgrajena je brez ogrodij z ločenimi SL, EN in IT stranmi (hreflang), lokalnimi pisavami, zemljevidom Leaflet na klik in koledarjem povpraševanj z e-poštnim nadomestilom.',
      result: 'Hitra statična stran z WebP slikami, strukturiranimi podatki Schema.org (Winery, FAQPage), blogom in datoteko llms.txt. Obiskovalci pošljejo povpraševanje za degustacijo neposredno brez zalednega strežnika.',
      deliverables: [
        'Oblika vinske etikete in ločene SL / EN / IT strani s hreflang',
        'Strukturirani podatki (Winery, FAQPage), blog in llms.txt',
        'Koledar in obrazec za povpraševanja za degustacije z e-poštnim nadomestilom',
        'Lokalne pisave in zemljevid Leaflet, ki se naloži ob kliku'
      ]
    },
    'skomina-hub': {
      id: 'skomina-hub',
      title: 'Moja osebna stran',
      kicker: 'Osebna stran',
      year: '2026',
      domain: 'skomina.si',
      url: 'https://skomina.si',
      github: 'https://github.com/Voixy25/skomina-hub',
      image: 'media/hub.jpg?v=20261214d',
      imageWebp: 'media/hub.webp?v=20261214d',
      imageAlt: 'Predogled osebne spletne strani skomina.si z interaktivno 3D stekleno prizmo in lomom svetlobe',
      summary: 'Na svoji domači strani sem s stekleno prizmo ponazoril lom svetlobe. Obiskovalci s premikom kazalca spreminjajo pot svetlobnih žarkov.',
      tech: ['WebGL2', 'GLSL Shaders', '2D Optics', 'SL / EN', 'ES moduli'],
      challenge: 'Pripraviti osebno spletno stran z realističnim lomom svetlobe skozi 3D prizmo, ki teče gladko brez težkih 3D knjižnic in dela tudi v brskalnikih brez podpore za WebGL2.',
      solution: 'Grafiko poganjata dva sklopa v čistih ES modulih, v osnovi povzeta po odprtokodni kodi vercel-labs/vgpu (MIT): 2D spektralno sledenje žarkov čez 72 valovnih dolžin s Cauchyjevo disperzijo in WebGL2 senčilnik steklene prizme. Če WebGL2 ni na voljo, stran samodejno preklopi na Canvas 2D, animacija se ustavi izven zaslona, vmesnik pa je v slovenščini in angleščini.',
      result: 'Stran nima zunanjih JS odvisnosti, pot žarkov pa obiskovalci upravljajo s kazalcem ali sledilno ploščico.',
      deliverables: [
        'Izris z WebGL2 / GLSL in rezervnim Canvas 2D brez zunanjih JS knjižnic',
        '2D spektralno sledenje žarkov čez 72 valovnih dolžin s Cauchyjevo disperzijo',
        'Samodejni preklop na Canvas 2D in ustavitev animacije izven zaslona',
        'Slovenski in angleški vmesnik (SL / EN)'
      ]
    }
  };

  var projectsById = Object.create(null);
  Object.keys(DEFAULT_PROJECTS).forEach(function (key) {
    projectsById[key] = DEFAULT_PROJECTS[key];
  });

  function track(eventName, props) {
    if (window.DSSS && window.DSSS.analytics && typeof window.DSSS.analytics.track === 'function') {
      window.DSSS.analytics.track(eventName, props);
    }
  }

  function slugify(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  /* ------------------------------------------------------------------
   * Mobile Navigation Drawer
   * ------------------------------------------------------------------ */
  function initMobileNav() {
    var toggle = document.getElementById('nav-toggle');
    var drawer = document.getElementById('mobile-nav');
    var header = document.getElementById('site-header');
    if (!toggle || !drawer) return;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Zapri navigacijski meni' : 'Odpri navigacijski meni');
      if (open) {
        drawer.removeAttribute('hidden');
      } else {
        drawer.setAttribute('hidden', '');
      }
    }

    toggle.addEventListener('click', function () {
      var isOpen = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!isOpen);
    });

    drawer.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    function closeOutsideHeader(e) {
      if (toggle.getAttribute('aria-expanded') === 'true' && header && !header.contains(e.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('click', closeOutsideHeader);
    document.addEventListener('focusin', closeOutsideHeader);

    var desktopQuery = window.matchMedia('(min-width: 901px)');
    function onDesktop(e) {
      if (e.matches) setOpen(false);
    }
    if (desktopQuery.addEventListener) desktopQuery.addEventListener('change', onDesktop);
    else if (desktopQuery.addListener) desktopQuery.addListener(onDesktop);
  }

  /* ------------------------------------------------------------------
   * 3D Background Motion Toggle
   * ------------------------------------------------------------------ */
  function initMotionToggle() {
    var btn = document.getElementById('motion-toggle');
    if (!btn) return;
    var reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    var motionEnabled = !reducedQuery.matches;

    function setMotion(enabled) {
      motionEnabled = enabled;
      document.body.classList.toggle('motion-paused', !enabled);
      btn.setAttribute('aria-pressed', String(enabled));
      btn.title = enabled ? 'Ustavi animacijo' : 'Predvajaj animacijo';
      document.dispatchEvent(new CustomEvent('dsss:motionchange', { detail: { enabled: enabled } }));
    }

    btn.setAttribute('aria-label', 'Animacija 3D vozla');
    setMotion(motionEnabled);
    btn.addEventListener('click', function () {
      setMotion(!motionEnabled);
      track('motion_toggle', { enabled: motionEnabled });
    });

    function onReducedChange(e) {
      setMotion(!e.matches);
    }
    if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', onReducedChange);
    else if (reducedQuery.addListener) reducedQuery.addListener(onReducedChange);
  }

  /* ------------------------------------------------------------------
   * Image Fallback Handlers (CSP-safe, no inline onerror)
   * ------------------------------------------------------------------ */
  function bindImageFallback(img) {
    if (!img || img.dataset.fallbackBound === '1') return;
    img.dataset.fallbackBound = '1';

    img.addEventListener('error', function () {
      img.classList.add('is-fallback');
    });

    img.addEventListener('load', function () {
      img.classList.remove('is-fallback');
    });

    if (img.complete && img.naturalWidth === 0) {
      img.classList.add('is-fallback');
    }
  }

  /* ------------------------------------------------------------------
   * Projects: Static Previews, Dynamic JSON Sync & Safe Rendering
   * ------------------------------------------------------------------ */
  function normalizeProject(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var id = raw.id || raw.slug || slugify(raw.title || raw.name || raw.domain);
    if (!id) return null;

    var existing = projectsById[id] || {};
    var cs = raw.caseStudy && typeof raw.caseStudy === 'object' ? raw.caseStudy : {};
    var rawKicker = raw.kicker || raw.category || existing.kicker || 'Projekt';

    return {
      id: id,
      title: raw.title || raw.name || existing.title || id,
      kicker: String(rawKicker),
      year: raw.year || existing.year || '2026',
      summary: raw.summary || raw.description || existing.summary || '',
      domain: raw.domain || existing.domain || '',
      url: raw.url || raw.liveUrl || existing.url || '#',
      github: raw.github || raw.repo || raw.repoUrl || raw.githubUrl || existing.github || '',
      image: raw.image || raw.imageFallback || raw.poster || existing.image || '',
      imageWebp: raw.imageWebp || raw.webp || existing.imageWebp || '',
      imageAlt: raw.imageAlt || raw.alt || existing.imageAlt || ('Predogled projekta ' + (raw.title || existing.title || id)),
      tech: Array.isArray(raw.tech) ? raw.tech : (Array.isArray(raw.stack) ? raw.stack : (existing.tech || [])),
      challenge: cs.challenge || raw.challenge || raw.izziv || existing.challenge || '',
      solution: cs.solution || raw.solution || raw.resitev || existing.solution || '',
      result: cs.result || raw.result || raw.rezultat || existing.result || '',
      deliverables: Array.isArray(raw.deliverables) ? raw.deliverables : (existing.deliverables || [])
    };
  }

  function createProjectCardElement(project) {
    var article = document.createElement('article');
    article.className = 'project-card';
    article.setAttribute('data-project-id', project.id);

    var thumb = document.createElement('div');
    thumb.className = 'project-thumb';

    var fallback = document.createElement('div');
    fallback.className = 'thumb-fallback';
    fallback.setAttribute('aria-hidden', 'true');
    var fallbackDomain = document.createElement('span');
    fallbackDomain.textContent = project.domain || project.title;
    var fallbackSub = document.createElement('small');
    fallbackSub.textContent = project.kicker || 'Projekt';
    fallback.appendChild(fallbackDomain);
    fallback.appendChild(fallbackSub);
    thumb.appendChild(fallback);

    if (project.image || project.imageWebp) {
      var picture = document.createElement('picture');
      if (project.imageWebp) {
        var source = document.createElement('source');
        source.type = 'image/webp';
        source.srcset = project.imageWebp;
        picture.appendChild(source);
      }
      var img = document.createElement('img');
      img.src = project.image || project.imageWebp;
      img.width = 1200;
      img.height = 750;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = project.imageAlt || ('Predogled projekta ' + project.title);
      bindImageFallback(img);
      picture.appendChild(img);
      thumb.appendChild(picture);
    }

    var body = document.createElement('div');
    body.className = 'project-body';

    var metaText = [project.year].concat(project.tech || []).filter(Boolean).join(' · ');
    if (metaText) {
      var meta = document.createElement('p');
      meta.className = 'project-meta';
      meta.textContent = metaText;
      body.appendChild(meta);
    }

    var title = document.createElement('h3');
    title.className = 'project-title';
    title.textContent = project.title;

    var summary = document.createElement('p');
    summary.textContent = project.summary || project.solution;

    var actions = document.createElement('div');
    actions.className = 'project-actions';

    var liveLink = document.createElement('a');
    liveLink.className = 'btn btn-secondary btn-sm';
    liveLink.href = project.url || '#';
    liveLink.target = '_blank';
    liveLink.rel = 'noopener noreferrer';
    liveLink.setAttribute('data-track-project', project.id);
    liveLink.textContent = 'Ogled ' + (project.domain || project.title) + ' ';
    var arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    liveLink.appendChild(arrow);

    var modalBtn = document.createElement('button');
    modalBtn.type = 'button';
    modalBtn.className = 'btn btn-ghost btn-sm';
    modalBtn.setAttribute('data-project-modal', project.id);
    modalBtn.textContent = 'Več o projektu';
    modalBtn.setAttribute('aria-label', 'Več o projektu ' + project.title);
    liveLink.setAttribute('aria-label', 'Ogled projekta ' + project.title);

    actions.appendChild(liveLink);
    actions.appendChild(modalBtn);

    body.appendChild(title);
    body.appendChild(summary);
    body.appendChild(actions);

    article.appendChild(thumb);
    article.appendChild(body);
    return article;
  }

  function syncExistingCardMedia(card, project) {
    var metaEl = card.querySelector('.project-meta');
    var metaText = [project.year].concat(project.tech || []).filter(Boolean).join(' · ');
    if (metaEl && metaText && metaEl.textContent !== metaText) {
      metaEl.textContent = metaText;
    }
    var titleEl = card.querySelector('.project-title');
    if (titleEl && project.title && titleEl.textContent !== project.title) {
      titleEl.textContent = project.title;
    }
    var summaryEl = card.querySelector('.project-title + p');
    if (summaryEl && project.summary && summaryEl.textContent !== project.summary) {
      summaryEl.textContent = project.summary;
    }
    var img = card.querySelector('.project-thumb img');
    var source = card.querySelector('.project-thumb source[type="image/webp"]');
    if (source && project.imageWebp && source.getAttribute('srcset') !== project.imageWebp) {
      source.setAttribute('srcset', project.imageWebp);
    }
    if (img && project.image && img.getAttribute('src') !== project.image) {
      img.classList.remove('is-fallback');
      img.setAttribute('src', project.image);
    }
    if (img && project.imageAlt && img.getAttribute('alt') !== project.imageAlt) {
      img.setAttribute('alt', project.imageAlt);
    }
    var liveLink = card.querySelector('.project-actions a[data-track-project]');
    if (liveLink && project.url && liveLink.getAttribute('href') !== project.url) {
      liveLink.setAttribute('href', project.url);
    }
  }

  function loadProjectsJson() {
    if (typeof window.fetch !== 'function') return;

    fetch('data/projects.json?v=20261217b', { headers: { Accept: 'application/json' } })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (payload) {
        var list = Array.isArray(payload)
          ? payload
          : (payload && Array.isArray(payload.projects) ? payload.projects : []);
        if (!list.length) return;

        var grid = document.getElementById('projects-grid');

        list.forEach(function (raw) {
          var normalized = normalizeProject(raw);
          if (!normalized) return;
          projectsById[normalized.id] = normalized;

          if (!grid) return;
          var existingCard = grid.querySelector('[data-project-id="' + normalized.id + '"]');
          if (existingCard) {
            syncExistingCardMedia(existingCard, normalized);
          } else {
            grid.appendChild(createProjectCardElement(normalized));
          }
        });
        scheduleStepUpdate();
      })
      .catch(function () {
        // Pre-rendered HTML cards and embedded project data stay active if JSON is absent.
      });
  }

  /* ------------------------------------------------------------------
   * Floating section stepper: one click scrolls to the next section
   * or project; at the end it flips to "back to top".
   * ------------------------------------------------------------------ */
  var STEP_SECTIONS = [
    ['znanja', 'Znanja'],
    ['o-meni', 'O meni'],
    ['pogosta-vprasanja', 'Pogosta vprašanja'],
    ['kontakt', 'Kontakt']
  ];
  var STEP_MIN_ADVANCE = 8;

  function headerHeight() {
    var header = document.getElementById('site-header');
    return header ? header.getBoundingClientRect().height : 0;
  }

  function collectStops() {
    var stops = [];
    var projects = document.querySelector('#projekti .project-screen');
    if (projects) stops.push({ el: projects, label: 'Izbrani projekti' });
    STEP_SECTIONS.forEach(function (entry) {
      var el = document.getElementById(entry[0]);
      if (el) stops.push({ el: el, label: entry[1] });
    });
    // Page end: skipped automatically when the last section already reaches it.
    var footer = document.querySelector('.footer-inner');
    if (footer) stops.push({ el: footer, label: 'Konec strani' });
    return stops;
  }

  function stopScrollTop(stop, headerH) {
    // Align the stop's top edge under the header, past its divider line.
    var rect = stop.el.getBoundingClientRect();
    var border = stop.el.clientTop;
    var maxTop = document.documentElement.scrollHeight - window.innerHeight;
    return Math.min(maxTop, Math.max(0, Math.round(window.scrollY + rect.top - headerH + border)));
  }

  function syncFooterHeight() {
    var footer = document.querySelector('.footer-inner');
    if (!footer) return;
    var value = footer.offsetHeight + 'px';
    var root = document.documentElement;
    if (root.style.getPropertyValue('--footer-h') !== value) root.style.setProperty('--footer-h', value);
  }

  function nextStop(fromY) {
    var headerH = headerHeight();
    var stops = collectStops();
    for (var i = 0; i < stops.length; i++) {
      var top = stopScrollTop(stops[i], headerH);
      if (top > fromY + STEP_MIN_ADVANCE) return { stop: stops[i], top: top };
    }
    return null;
  }

  var scheduleStepUpdate = function () {};

  function initSectionStepper() {
    var btn = document.getElementById('scroll-step');
    if (!btn) return;
    var pending = false;
    // While a smooth scroll runs, steps continue from its destination, not from scrollY.
    var travelTop = null;
    var travelTimer = 0;
    var TRAVEL_TIMEOUT = 1200;

    function fromY() {
      return travelTop === null ? window.scrollY : travelTop;
    }

    function endTravel() {
      travelTop = null;
      window.clearTimeout(travelTimer);
      scheduleStepUpdate();
    }

    function update() {
      pending = false;
      var scrollable = document.documentElement.scrollHeight > window.innerHeight + STEP_MIN_ADVANCE;
      var next = nextStop(fromY());
      var atTop = fromY() < STEP_MIN_ADVANCE;
      var label = next ? 'Naprej: ' + next.stop.label : 'Na vrh';
      btn.hidden = !scrollable || (!next && atTop);
      btn.classList.toggle('is-up', !next);
      btn.setAttribute('aria-label', label);
      btn.title = label;
    }

    scheduleStepUpdate = function () {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(update);
    };

    btn.addEventListener('click', function (e) {
      var next = nextStop(fromY());
      var top = next ? next.top : 0;
      var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      travelTop = reduced ? null : top;
      window.clearTimeout(travelTimer);
      if (!reduced) travelTimer = window.setTimeout(endTravel, TRAVEL_TIMEOUT);
      window.scrollTo({ top: top, behavior: reduced ? 'auto' : 'smooth' });
      scheduleStepUpdate();
      // Keyboard activation (detail 0): hand focus to the section so Tab continues there.
      var target = next ? next.stop.el : document.getElementById('main-content');
      if (e.detail === 0 && target) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }
    });
    window.addEventListener('scroll', scheduleStepUpdate, { passive: true });
    window.addEventListener('scrollend', endTravel);
    function relayout() {
      syncFooterHeight();
      scheduleStepUpdate();
    }
    window.addEventListener('resize', relayout);
    window.addEventListener('load', relayout);
    document.addEventListener('toggle', scheduleStepUpdate, true);
    document.addEventListener('transitionend', function (e) {
      if (e.propertyName === 'block-size') scheduleStepUpdate();
    }, true);
    syncFooterHeight();
    update();
  }

  /* ------------------------------------------------------------------
   * Accessible Modals (<dialog>)
   * ------------------------------------------------------------------ */
  function initModals() {
    var projectModal = document.getElementById('project-modal');
    var privacyModal = document.getElementById('privacy-modal');
    var lastTrigger = null;

    function openDialog(dialog, trigger) {
      if (!dialog) return;
      lastTrigger = trigger || document.activeElement;
      document.body.classList.add('modal-open');
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      dialog.scrollTop = 0;
    }

    function closeDialog(dialog) {
      if (!dialog) return;
      document.body.classList.remove('modal-open');
      if (typeof dialog.close === 'function' && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
      lastTrigger = null;
    }

    [projectModal, privacyModal].forEach(function (dialog) {
      if (!dialog) return;

      dialog.addEventListener('click', function (e) {
        if (e.target.closest('[data-close-modal]')) {
          closeDialog(dialog);
          return;
        }
        if (e.target === dialog && (e.clientX || e.clientY)) {
          var rect = dialog.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          ) {
            closeDialog(dialog);
          }
        }
      });

      dialog.addEventListener('cancel', function () {
        document.body.classList.remove('modal-open');
      });

      dialog.addEventListener('close', function () {
        document.body.classList.remove('modal-open');
        if (lastTrigger && typeof lastTrigger.focus === 'function') {
          lastTrigger.focus();
        }
        lastTrigger = null;
      });
    });

    function openProjectModal(projectId, trigger) {
      var project = projectsById[projectId];
      if (!project || !projectModal) return;

      var kickerEl = document.getElementById('project-modal-kicker');
      var titleEl = document.getElementById('project-modal-title');
      var domainFallbackEl = document.getElementById('project-modal-fallback-domain');
      var webpEl = document.getElementById('project-modal-webp');
      var imgEl = document.getElementById('project-modal-img');
      var techEl = document.getElementById('project-modal-tech');
      var challengeEl = document.getElementById('project-modal-challenge');
      var solutionEl = document.getElementById('project-modal-solution');
      var resultEl = document.getElementById('project-modal-result');
      var deliverablesEl = document.getElementById('project-modal-deliverables');
      var liveEl = document.getElementById('project-modal-live');
      var githubEl = document.getElementById('project-modal-github');

      if (kickerEl) kickerEl.textContent = project.kicker + (project.domain ? ' · ' + project.domain : '');
      if (titleEl) titleEl.textContent = project.title;
      if (domainFallbackEl) domainFallbackEl.textContent = project.domain || project.title;

      if (webpEl) {
        if (project.imageWebp) {
          webpEl.srcset = project.imageWebp;
        } else {
          webpEl.removeAttribute('srcset');
        }
      }

      if (imgEl) {
        bindImageFallback(imgEl);
        imgEl.classList.remove('is-fallback');
        imgEl.src = project.imageFallback || project.image || project.imageWebp || '';
        imgEl.alt = project.imageAlt || ('Predogled projekta ' + project.title);
        if (!imgEl.getAttribute('src')) {
          imgEl.classList.add('is-fallback');
        }
      }

      if (techEl) {
        techEl.textContent = '';
        (project.tech || []).forEach(function (item) {
          var li = document.createElement('li');
          li.textContent = item;
          techEl.appendChild(li);
        });
      }

      if (challengeEl) challengeEl.textContent = project.challenge || '';
      if (solutionEl) solutionEl.textContent = project.solution || '';
      if (resultEl) resultEl.textContent = project.result || '';

      if (deliverablesEl) {
        deliverablesEl.textContent = '';
        (project.deliverables || []).forEach(function (item) {
          var li = document.createElement('li');
          li.textContent = item;
          deliverablesEl.appendChild(li);
        });
      }

      var previewEl = document.getElementById('project-modal-preview');
      if (previewEl) {
        if (project.url) {
          previewEl.href = project.url;
          previewEl.removeAttribute('aria-disabled');
          previewEl.removeAttribute('tabindex');
          previewEl.setAttribute('aria-label', 'Odpri spletno stran ' + project.title + ' v novem zavihku');
          previewEl.setAttribute('data-track-project', project.id);
        } else {
          previewEl.removeAttribute('href');
          previewEl.setAttribute('aria-disabled', 'true');
          previewEl.setAttribute('tabindex', '-1');
          previewEl.removeAttribute('aria-label');
          previewEl.removeAttribute('data-track-project');
        }
      }

      if (liveEl) {
        liveEl.href = project.url || '#';
        liveEl.setAttribute('data-track-project', project.id);
        liveEl.setAttribute('aria-label', 'Obiščite spletno stran ' + project.title);
        liveEl.textContent = 'Obiščite ' + (project.domain || project.title) + ' ';
        var liveArrow = document.createElement('span');
        liveArrow.setAttribute('aria-hidden', 'true');
        liveArrow.textContent = '↗';
        liveEl.appendChild(liveArrow);
      }

      if (githubEl) {
        if (project.github) {
          githubEl.href = project.github;
          githubEl.removeAttribute('hidden');
        } else {
          githubEl.setAttribute('hidden', '');
        }
      }

      track('project_details', { project: project.id });
      openDialog(projectModal, trigger);
    }

    document.addEventListener('click', function (e) {
      var modalTrigger = e.target.closest('[data-project-modal]');
      if (modalTrigger) {
        openProjectModal(modalTrigger.getAttribute('data-project-modal'), modalTrigger);
        return;
      }

      var privacyTrigger = e.target.closest('[data-open-privacy]');
      if (privacyTrigger) {
        openDialog(privacyModal, privacyTrigger);
      }
    });
  }

  /* ------------------------------------------------------------------
   * Service Prefill, CTA Tracking & Email Copy
   * ------------------------------------------------------------------ */
  function initInteractions() {
    var projectTypeSelect = document.getElementById('contact-type');
    var copyBtn = document.getElementById('copy-email-btn');
    var copyStatus = document.getElementById('copy-email-status');
    var copyTimer = null;

    document.addEventListener('click', function (e) {
      var serviceCta = e.target.closest('[data-prefill-service]');
      if (serviceCta && projectTypeSelect) {
        var desired = serviceCta.getAttribute('data-prefill-service');
        for (var i = 0; i < projectTypeSelect.options.length; i++) {
          if (projectTypeSelect.options[i].value === desired) {
            projectTypeSelect.selectedIndex = i;
            break;
          }
        }
      }

      var ctaEl = e.target.closest('[data-track-cta]');
      if (ctaEl) {
        track('cta_click', { cta: ctaEl.getAttribute('data-track-cta') });
      }

      var projLink = e.target.closest('[data-track-project]');
      if (projLink) {
        track('project_visit', { project: projLink.getAttribute('data-track-project') });
      }

      var mailLink = e.target.closest('a[href^="mailto:"]');
      if (mailLink) {
        track('email_click', { email: CONTACT_EMAIL });
      }
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var email = copyBtn.getAttribute('data-email') || CONTACT_EMAIL;

        function showCopied() {
          if (copyStatus) {
            copyStatus.textContent = 'E-pošta kopirana: ' + email;
          }
          track('email_copy', { email: email });
          if (copyTimer) window.clearTimeout(copyTimer);
          copyBtn.classList.add('is-copied');
          copyTimer = window.setTimeout(function () {
            if (copyStatus) copyStatus.textContent = '';
            copyBtn.classList.remove('is-copied');
          }, 3000);
        }

        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(email).then(showCopied).catch(function () {
            fallbackCopy(email, showCopied);
          });
        } else {
          fallbackCopy(email, showCopied);
        }
      });
    }

    function fallbackCopy(text, onDone) {
      var temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', '');
      temp.className = 'sr-honeypot';
      document.body.appendChild(temp);
      temp.select();
      try {
        document.execCommand('copy');
        onDone();
      } catch (e) {
        if (copyStatus) {
          copyStatus.textContent = 'Kopiranje ni na voljo. Pišite na ' + text;
        }
      }
      document.body.removeChild(temp);
    }
  }

  /* ------------------------------------------------------------------
   * Cloudflare Turnstile Widget (Explicit Render + Lifecycle Reset)
   * ------------------------------------------------------------------ */
  var turnstileWidgetId = null;
  var turnstileToken = '';
  var turnstileLoadFailed = false;
  var turnstileInitiated = false;

  function resetTurnstile() {
    turnstileToken = '';
    if (!window.turnstile || typeof window.turnstile.reset !== 'function') return;
    try {
      if (turnstileWidgetId != null) {
        window.turnstile.reset(turnstileWidgetId);
      } else {
        window.turnstile.reset();
      }
    } catch (err) {
      // Ignore Turnstile reset errors
    }
  }

  function initTurnstileIfConfigured() {
    var slot = document.getElementById('turnstile-widget');
    if (!slot) return;
    var sitekey = (slot.getAttribute('data-turnstile-sitekey') || '').trim();
    if (!sitekey) return;
    var action = (slot.getAttribute('data-turnstile-action') || 'contact').trim();

    function renderWidget() {
      if (turnstileWidgetId != null) return;
      if (!window.turnstile || typeof window.turnstile.render !== 'function') return;
      var renderedId = window.turnstile.render(slot, {
        sitekey: sitekey,
        action: action,
        theme: 'light',
        size: slot.parentElement.clientWidth < 300 ? 'compact' : 'flexible',
        callback: function (token) {
          turnstileToken = token || '';
        },
        'expired-callback': function () {
          turnstileToken = '';
        },
        'error-callback': function () {
          turnstileToken = '';
        }
      });
      if (renderedId != null) {
        turnstileWidgetId = renderedId;
      }
    }

    if (window.turnstile && typeof window.turnstile.render === 'function') {
      turnstileInitiated = true;
      renderWidget();
      return;
    }

    if (turnstileInitiated) return;
    turnstileInitiated = true;

    var script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.addEventListener('load', renderWidget);
    script.addEventListener('error', function () {
      turnstileLoadFailed = true;
    });
    document.head.appendChild(script);
  }

  function initLazyTurnstile() {
    var slot = document.getElementById('turnstile-widget');
    if (!slot) return;
    var sitekey = (slot.getAttribute('data-turnstile-sitekey') || '').trim();
    if (!sitekey) return;

    var kontakt = document.getElementById('kontakt');
    var form = document.getElementById('contact-form');
    var observer = null;

    function triggerLoad() {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (form) {
        form.removeEventListener('focusin', triggerLoad);
        form.removeEventListener('pointerdown', triggerLoad);
      }
      initTurnstileIfConfigured();
    }

    if (form) {
      form.addEventListener('focusin', triggerLoad, { once: true });
      form.addEventListener('pointerdown', triggerLoad, { once: true });
    }

    if (kontakt && typeof window.IntersectionObserver === 'function') {
      observer = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            triggerLoad();
            break;
          }
        }
      }, { rootMargin: '200px' });
      observer.observe(kontakt);
    } else {
      triggerLoad();
    }
  }

  function initContactForm() {
    var form = document.getElementById('contact-form');
    if (!form) return;

    var nameInput = document.getElementById('contact-name');
    var emailInput = document.getElementById('contact-email');
    var typeInput = document.getElementById('contact-type');
    var messageInput = document.getElementById('contact-message');
    var honeyInput = document.getElementById('contact-honey');
    var submitBtn = document.getElementById('contact-submit');
    var statusEl = document.getElementById('form-status');
    var turnstileSlot = document.getElementById('turnstile-widget');

    var errorEls = {
      name: document.getElementById('error-name'),
      email: document.getElementById('error-email'),
      message: document.getElementById('error-message')
    };

    var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function validateName(value) {
      return value.length < 2 ? 'Prosimo, vnesite svoje ime ali naziv podjetja.' : '';
    }

    function validateEmail(value) {
      return EMAIL_RE.test(value) ? '' : 'Prosimo, vnesite veljaven e-poštni naslov.';
    }

    function validateMessage(value) {
      return value.length < 10 ? 'Prosimo, napišite kratko sporočilo (najmanj 10 znakov).' : '';
    }

    function setFieldError(input, errorEl, msg) {
      if (errorEl && errorEl.textContent !== (msg || '')) errorEl.textContent = msg || '';
      if (input) {
        if (msg) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
      }
    }

    function clearStatus() {
      if (!statusEl) return;
      statusEl.className = 'form-status';
      statusEl.textContent = '';
    }

    function showSuccess(text) {
      if (!statusEl) return;
      statusEl.className = 'form-status is-success';
      statusEl.textContent = text;
    }

    function showError(text) {
      if (!statusEl) return;
      statusEl.className = 'form-status is-error';
      statusEl.textContent = text;
    }

    function showFallbackError(nameVal, emailVal, typeVal, msgVal) {
      if (!statusEl) return;
      statusEl.className = 'form-status is-error';
      statusEl.textContent = 'Pošiljanje preko obrazca trenutno ni uspelo. Sporočilo lahko takoj pošljete neposredno na ';

      var subject = encodeURIComponent('Sporočilo s portfolia: ' + (typeVal || 'Sodelovanje'));
      var body = encodeURIComponent(
        'Ime: ' + nameVal + '\n' +
        'E-pošta: ' + emailVal + '\n' +
        'Področje sodelovanja: ' + typeVal + '\n\n' +
        msgVal
      );

      var link = document.createElement('a');
      link.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + subject + '&body=' + body;
      link.textContent = CONTACT_EMAIL;
      statusEl.appendChild(link);
      statusEl.appendChild(document.createTextNode('.'));
    }

    // Punish late: validate a field when the visitor leaves it, then re-check
    // live on input only while it is flagged, so the error clears as soon as it is fixed.
    // Postel's law: trim stray whitespace silently instead of rejecting it.
    [
      [nameInput, errorEls.name, validateName],
      [emailInput, errorEls.email, validateEmail],
      [messageInput, errorEls.message, validateMessage]
    ].forEach(function (group) {
      var input = group[0];
      var errorEl = group[1];
      var validate = group[2];
      if (!input) return;
      input.addEventListener('blur', function () {
        if (!document.hasFocus()) return;
        var trimmed = input.value.trim();
        if (trimmed !== input.value) input.value = trimmed;
        if (trimmed === '' && !input.hasAttribute('aria-invalid')) return;
        setFieldError(input, errorEl, validate(trimmed));
      });
      input.addEventListener('input', function () {
        if (input.getAttribute('aria-invalid') === 'true') {
          setFieldError(input, errorEl, validate(input.value.trim()));
        }
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearStatus();

      var nameVal = nameInput ? nameInput.value.trim() : '';
      var emailVal = emailInput ? emailInput.value.trim() : '';
      var typeVal = typeInput ? typeInput.value : 'Spletna stran ali trgovina';
      var msgVal = messageInput ? messageInput.value.trim() : '';
      var honeyVal = honeyInput ? honeyInput.value.trim() : '';

      // Silently ignore spam bots filling the honeypot.
      if (honeyVal) {
        form.reset();
        showSuccess('Hvala! Sporočilo je zabeleženo.');
        return;
      }

      var firstInvalid = null;

      [
        [nameInput, errorEls.name, validateName(nameVal)],
        [emailInput, errorEls.email, validateEmail(emailVal)],
        [messageInput, errorEls.message, validateMessage(msgVal)]
      ].forEach(function (check) {
        setFieldError(check[0], check[1], check[2]);
        if (check[2]) firstInvalid = firstInvalid || check[0];
      });

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      if (Date.now() - formLoadedAt < MIN_SUBMIT_MS) {
        showError('Prosimo, počakajte trenutek in poskusite znova.');
        return;
      }

      var payload = {
        name: nameVal,
        email: emailVal,
        project_type: typeVal,
        message: msgVal,
        _subject: 'Novo sporočilo s portfolia: ' + typeVal,
        _template: 'table'
      };

      var turnstileKey = turnstileSlot ? (turnstileSlot.getAttribute('data-turnstile-sitekey') || '').trim() : '';
      if (turnstileKey) {
        if (!turnstileInitiated) {
          initTurnstileIfConfigured();
        }
        if (turnstileLoadFailed) {
          showFallbackError(nameVal, emailVal, typeVal, msgVal);
          return;
        }
        var tokenField = form.querySelector('[name="cf-turnstile-response"]');
        var token = turnstileWidgetId != null ? turnstileToken : (turnstileToken || (tokenField ? tokenField.value : ''));
        if (!token) {
          showError('Prosimo, dokončajte varnostno potrditev pred pošiljanjem.');
          return;
        }
        payload['cf-turnstile-response'] = token;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Pošiljam sporočilo …';
      }

      fetch(FORMSUBMIT_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function (data) {
          if (data && (data.success === false || data.success === 'false')) {
            throw new Error('FormSubmit rejected submission');
          }
          form.reset();
          track('form_submit', { status: 'success', project_type: typeVal });
          showSuccess('Hvala za sporočilo! Odgovorim vam neposredno na vaš e-naslov.');
        })
        .catch(function () {
          track('form_submit', { status: 'error', project_type: typeVal });
          showFallbackError(nameVal, emailVal, typeVal, msgVal);
        })
        .finally(function () {
          if (turnstileKey) {
            resetTurnstile();
          }
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Pošljite sporočilo';
          }
        });
    });
  }

  /* ------------------------------------------------------------------
   * Bootstrap
   * ------------------------------------------------------------------ */
  function initLocalClock() {
    const clock = document.getElementById('local-time');
    if (clock) {
      const format = new Intl.DateTimeFormat('sl-SI', {
        timeZone: 'Europe/Ljubljana', hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
      const updateClock = () => { clock.textContent = format.format(new Date()); };
      updateClock();
      setInterval(updateClock, 1000);
    }
  }

  function init() {
    initLocalClock();
    Array.prototype.slice.call(document.querySelectorAll('.project-thumb img')).forEach(bindImageFallback);
    initMobileNav();
    initMotionToggle();
    initModals();
    initSectionStepper();
    initInteractions();
    initLazyTurnstile();
    initContactForm();
    loadProjectsJson();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
