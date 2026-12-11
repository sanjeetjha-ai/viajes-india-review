/* Viajes a India · GeTS Holidays (ES) — page behaviour. No dependencies. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var icon = function (id) { return '<svg class="ic" aria-hidden="true"><use href="#' + id + '"/></svg>'; };
  var track = function (event, data) {
    window.dataLayer = window.dataLayer || [];
    var o = { event: event };
    for (var k in data) o[k] = data[k];
    window.dataLayer.push(o);
  };
  var WA = '919958965448';

  /* ---------------------------------------------------------------- header */
  var topbar = $('#topbar');
  var onScroll = function () { topbar.classList.toggle('is-scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------------------------------------------------------- hero slider */
  (function () {
    var root = $('[data-slider]');
    if (!root) return;
    var slides = $$('.hero__slide', root);
    var dots = $$('.hero__dot', root);
    var i = 0, timer = null, paused = false, inView = true, want = 0;

    var hydrate = function (fig) {
      var img = $('img', fig);
      if (img && img.dataset.src) {
        img.srcset = img.dataset.srcset; img.src = img.dataset.src;
        delete img.dataset.src; delete img.dataset.srcset;
      }
    };
    // resolves once the slide's photo is loaded and decoded (or failed, or 8 s passed)
    var ready = function (fig) {
      var img = $('img', fig);
      hydrate(fig);
      if (!img || !window.Promise) return { then: function (f) { f(); } };
      var decode = function () { return img.decode ? img.decode().catch(function () {}) : null; };
      if (img.complete && img.naturalWidth) return Promise.resolve(decode());
      return new Promise(function (res) {
        var done = function () { img.removeEventListener('load', done); img.removeEventListener('error', done); res(); };
        img.addEventListener('load', done);
        img.addEventListener('error', done);
        setTimeout(done, 8000);
      }).then(decode);
    };
    var show = function (n) {
      if (n === i) return;
      var prev = slides[i];
      slides.forEach(function (s, k) {
        s.classList.toggle('is-active', k === n);
        s.classList.toggle('is-prev', s === prev);
        if (k === n) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
      });
      dots.forEach(function (d, k) { if (k === n) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      i = n;
      hydrate(slides[(n + 1) % slides.length]);   // fetch the next photo while this one is on screen
    };
    var go = function (n) {
      n = (n + slides.length) % slides.length;
      var token = ++want;   // only the latest request wins (fast taps on the dots)
      ready(slides[n]).then(function () { if (token === want) show(n); });
    };
    var tick = function () { if (!paused && inView && !document.hidden) go(i + 1); };
    var start = function () { if (!reduceMotion && !timer) timer = setInterval(tick, 6000); };
    var restart = function () { clearInterval(timer); timer = null; start(); };

    dots.forEach(function (d, k) { d.addEventListener('click', function () { go(k); restart(); }); });
    root.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') paused = true; });
    root.addEventListener('pointerleave', function () { paused = false; });
    root.addEventListener('focusin', function () { paused = true; });
    root.addEventListener('focusout', function () { paused = false; });

    var x0 = null;
    root.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) { go(dx < 0 ? i + 1 : i - 1); restart(); }
      x0 = null;
    }, { passive: true });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { inView = en[0].isIntersecting; }).observe(root);
    }
    window.addEventListener('load', function () { setTimeout(function () { hydrate(slides[1]); }, 600); start(); });
  })();

  /* ---------------------------------------------------------------- dialogs */
  var lockCount = 0;
  var lock = function (on) {
    lockCount = Math.max(0, lockCount + (on ? 1 : -1));
    document.documentElement.classList.toggle('is-locked', lockCount > 0);
  };
  var openDialog = function (dlg) {
    if (dlg.open) return;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    lock(true);
    document.dispatchEvent(new CustomEvent('dialogchange'));
  };
  var closeDialog = function (dlg) {
    if (!dlg.open) return;
    if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
    lock(false);
    document.dispatchEvent(new CustomEvent('dialogchange'));
  };

  /* contact sheet */
  var contact = $('#contact-sheet');
  $$('[data-contact]').forEach(function (b) {
    b.addEventListener('click', function () { openDialog(contact); track('contact_open', {}); });
  });
  contact.addEventListener('click', function (e) {
    if (e.target === contact || e.target.closest('[data-close]')) closeDialog(contact);
  });
  contact.addEventListener('cancel', function (e) { e.preventDefault(); closeDialog(contact); });

  /* ---------------------------------------------------------------- tour data (loaded on demand) */
  var dataPromise = null;
  var loadData = function () {
    if (window.GETS_TOURS) return Promise.resolve(window.GETS_TOURS);
    if (!dataPromise) {
      dataPromise = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        var me = document.querySelector('script[src*="main.js"]');
        s.src = 'assets/js/tours-data.js?v=' + ((me && me.src.split('v=')[1]) || '1');
        s.onload = function () { resolve(window.GETS_TOURS); };
        s.onerror = function () { dataPromise = null; reject(new Error('data')); };
        document.head.appendChild(s);
      });
    }
    return dataPromise;
  };
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 2500); };
  window.addEventListener('load', function () { idle(function () { loadData().catch(function () {}); }); });

  /* ---------------------------------------------------------------- itinerary sheet */
  var sheet = $('#tour-sheet');
  var sheetBody = $('[data-sheet-body]', sheet);
  var sheetPrice = $('[data-sheet-price]', sheet);
  var sheetMedia = $('[data-sheet-media]', sheet);
  // the banner photo sits behind the scroll area; move it with the content where CSS can't (no scroll-driven animations)
  if (!(window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()') && CSS.supports('timeline-scope: --a'))) {
    sheetBody.addEventListener('scroll', function () {
      var y = Math.min(sheetBody.scrollTop, 800);
      sheetMedia.style.transform = y ? 'translateY(' + -y + 'px)' : '';
    }, { passive: true });
  }
  var sheetWa = $('[data-sheet-wa]', sheet);
  var sheetEnquire = $('[data-sheet-enquire]', sheet);
  var currentCode = null;
  var pushed = false;

  var list = function (items, cls) {
    return '<ul class="checks' + (cls ? ' ' + cls : '') + '">' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
  };
  var renderTour = function (t) {
    var p = t.price;
    var num = function (s) { return parseInt(String(s).replace(/\D/g, ''), 10) || 0; };
    var save = p.was ? num(p.was) - num(p.sale) : 0;
    var tags = (p.discount ? '<span class="badge badge--deal">' + icon('i-tag') + '-' + p.discount + '% de descuento</span>' : '') +
               (t.start ? '<span class="badge badge--date">Salida ' + esc(t.start) + '</span>' : '') +
               '<span class="badge badge--days">' + icon('i-cal') + t.days + ' días' + (t.nights ? ' · ' + t.nights + ' noches' : '') + '</span>';
    // [icon, label, value (HTML), extra line (HTML), class]
    var facts = [
      ['i-cal', 'Duración', esc(t.days + ' días' + (t.nights ? ' / ' + t.nights + ' noches' : ''))],
      ['i-pin', 'Destinos', t.route.length + ' paradas'],
      ['i-tag', 'Precio desde', (p.was ? '<s>' + esc(p.was) + '</s> ' : '') + esc(p.sale),
        save > 0 && p.save ? '<span class="facts__save">Ahorre ' + esc(p.save) + ' por persona</span>' : '',
        save > 0 ? 'facts__deal' : '']
    ];
    if (p.hotel) facts.push(['i-bed', 'Alojamiento', esc(p.hotel)]);
    if (t.start) facts.push(['i-cal', 'Salida', esc(t.start)]);

    var days = t.itinerary.map(function (d, k) {
      return '<details class="day"' + (k === 0 ? ' open' : '') + '><summary>' +
        '<span class="day__n" aria-hidden="true">' + d.n + '</span>' +
        '<span class="day__label">Día ' + d.n + (d.date ? ' · ' + esc(d.date) : '') + '</span>' +
        '<span class="day__title">' + esc(d.title) + '</span>' +
        (d.meta ? '<span class="day__meta">' + esc(d.meta) + '</span>' : '') +
        '</summary><div class="day__body">' + d.html + '</div></details>';
    }).join('');

    var video = t.video ? '<section class="sheet__section"><h3>Vídeo</h3>' +
      '<button type="button" class="video" data-video="' + esc(t.video.id) + '" aria-label="Reproducir vídeo: ' + esc(t.video.title) + '">' +
      '<img src="assets/img/site/video-tamil-nadu-640.webp" alt="" loading="lazy"><span>' + icon('i-play') + '</span></button></section>' : '';

    // the photo sits behind the scroll area (edge to edge, under a see-through scrollbar); the header is a window onto it
    sheetMedia.innerHTML = '<img src="' + t.img.banner_src + '" srcset="' + t.img.banner + '" sizes="(min-width: 600px) 760px, 100vw" alt="" decoding="async">';
    sheetMedia.hidden = false;
    sheetBody.innerHTML =
      '<header class="sheet__hero">' +
        '<div class="sheet__heading"><div class="sheet__tags">' + tags + '</div><h2 id="sheet-title">' + esc(t.name) + '</h2></div>' +
      '</header>' +
      '<div class="sheet__content">' +
        '<ul class="facts">' + facts.map(function (f) {
          return '<li' + (f[4] ? ' class="' + f[4] + '"' : '') + '>' + icon(f[0]) + '<div><small>' + f[1] + '</small><strong>' + f[2] + '</strong>' + (f[3] || '') + '</div></li>';
        }).join('') + '</ul>' +
        '<ol class="route" aria-label="Ruta">' + t.route.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol>' +
        (t.highlights.length ? '<section class="sheet__section"><h3>Lo más destacado</h3>' + list(t.highlights) + '</section>' : '') +
        '<section class="sheet__section"><h3>Itinerario día a día <button type="button" data-expand>Abrir todos</button></h3><div class="days">' + days + '</div></section>' +
        '<section class="sheet__section"><h3>Qué incluye el precio</h3><div class="incl">' +
          '<div><h4>Incluye</h4>' + list(t.includes) + '</div>' +
          (t.excludes.length ? '<div><h4>No incluye</h4>' + list(t.excludes, 'checks--no') + '</div>' : '') +
        '</div></section>' +
        video +
        '<section class="sheet__section"><h3>Fotos</h3><div class="gallery">' + t.img.photos.map(function (src) {
          return '<img src="' + src + '" alt="" loading="lazy" decoding="async">';
        }).join('') + '</div></section>' +
        '<p class="sheet__note">' + icon('i-info') + '<span>Itinerario orientativo: lo adaptamos a sus fechas, su ritmo y su presupuesto. Precio por persona en habitación doble, sujeto a disponibilidad.</span></p>' +
      '</div>';

    sheetPrice.innerHTML = '<small>Desde, por persona</small>' + (p.was ? '<s>' + esc(p.was) + '</s>' : '') + '<strong>' + esc(p.sale) + '</strong>' +
      (p.discount ? '<span class="deal-pill">-' + p.discount + '%</span>' : '');
    sheetWa.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent('Hola, me interesa el viaje «' + t.name + '» (' + t.days + ' días). ¿Me pueden enviar información?');
    sheetEnquire.setAttribute('href', 'enquire.html?tour=' + encodeURIComponent(t.code));
    sheetBody.scrollTop = 0;
  };

  var showTour = function (code) {
    currentCode = code;
    openDialog(sheet);
    sheetBody.innerHTML = '<p class="sheet__loading">Cargando itinerario…</p>';
    sheetPrice.innerHTML = '';
    sheetMedia.hidden = true;
    sheetMedia.innerHTML = '';
    loadData().then(function (all) {
      var t = all && all[code];
      if (!t) { sheetBody.innerHTML = '<p class="sheet__loading">No encontramos este viaje.</p>'; return; }
      if (currentCode === code) renderTour(t);
      track('tour_view', { tour: code });
    }).catch(function () {
      sheetBody.innerHTML = '<p class="sheet__loading">No se pudo cargar el itinerario. Compruebe su conexión e inténtelo de nuevo.</p>';
    });
  };
  var hideTour = function (viaHistory) {
    if (!sheet.open) return;
    if (viaHistory !== false && pushed) { pushed = false; history.back(); return; }
    closeDialog(sheet);
    currentCode = null;
    if (/^#viaje\//.test(location.hash)) history.replaceState(null, '', '#viajes');
  };

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-open]');
    if (!a) return;
    e.preventDefault();
    var code = a.dataset.open;
    history.pushState({ sheet: code }, '', '#viaje/' + code);
    pushed = true;
    showTour(code);
  });
  window.addEventListener('popstate', function () {
    var m = location.hash.match(/^#viaje\/([\w-]+)/);
    if (m) { showTour(m[1]); }
    else if (sheet.open) { pushed = false; closeDialog(sheet); currentCode = null; }
  });
  sheet.addEventListener('click', function (e) {
    if (e.target === sheet || e.target.closest('[data-close]')) { hideTour(); return; }
    var ex = e.target.closest('[data-expand]');
    if (ex) {
      var all = $$('.day', sheet);
      var openAll = all.some(function (d) { return !d.open; });
      all.forEach(function (d) { d.open = openAll; });
      ex.textContent = openAll ? 'Cerrar todos' : 'Abrir todos';
      return;
    }
    var v = e.target.closest('[data-video]');
    if (v) {
      v.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v.dataset.video) +
        '?autoplay=1&rel=0" title="Vídeo" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
      v.removeAttribute('data-video');
    }
  });
  sheet.addEventListener('cancel', function (e) { e.preventDefault(); hideTour(); });
  var initial = location.hash.match(/^#viaje\/([\w-]+)/);
  if (initial) showTour(initial[1]);

  /* ---------------------------------------------------------------- in-page enquiry buttons
     "Consultar" (cards) and "Solicitar este viaje" (itinerary) are plain links to enquire.html?tour=…
     (see enquiry.js). The general buttons (header, hero, dock…) scroll to the form on this page. */
  var form = $('#enquiry');
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-enquire]');
    if (!a || !form) return;
    e.preventDefault();
    if (a.closest('#contact-sheet')) closeDialog(contact);
    $('#presupuesto').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    setTimeout(function () {
      var first = $$('select, input:not([type="hidden"])', form).filter(function (f) { return !f.value && !f.closest('.tel__cc') && f.offsetParent !== null; })[0];
      if (first) first.focus({ preventScroll: true });
    }, reduceMotion ? 0 : 650);
    track('enquire_click', { tour: a.dataset.enquire || 'general', from: 'page', place: a.dataset.place || '' });
  });

  /* ---------------------------------------------------------------- dock + floating contact buttons */
  (function () {
    var dock = $('#dock');
    var fabs = $('[data-fabs]');
    var hero = $('.hero');
    var formSec = form;
    var pastHero = false, atForm = false;
    var update = function () {
      var on = pastHero && !atForm && !sheet.open && !contact.open;
      dock.classList.toggle('is-visible', on);
    };
    // the floating email / call / WhatsApp buttons (from 900 px) stay on screen from the moment the page has loaded,
    // and the GeTS chatbot is loaded only after that, so it never slows the page down
    if (fabs) {
      var afterLoad = function () {
        fabs.classList.add('is-visible');
        (window.requestIdleCallback || function (f) { return setTimeout(f, 1); })(loadChatbot, { timeout: 2000 });
      };
      if (document.readyState === 'complete') afterLoad(); else window.addEventListener('load', afterLoad);
    }
    /* GeTS chatbot: its round button sits in the very corner (right 8 px, bottom 8 px, 68 px), so on desktop the
       WhatsApp / call / email buttons are stacked above it. Below 900 px it is raised above the bottom bar
       (data-footer-gap = the bar's height, data-footer-breakpoint = 899). While its panel is open the
       floating buttons step aside, because the panel covers that edge. */
    function loadChatbot() {
      if (window.__GETS_WIDGET_LOADED || document.querySelector('script[src*="gets-chatbot"]')) return;
      var s = document.createElement('script');
      s.src = 'https://gets-chatbot.proudpebble-af262241.eastus.azurecontainerapps.io/static/widget.js';
      s.async = true;
      s.setAttribute('data-footer-breakpoint', '899');
      s.setAttribute('data-footer-gap', String(Math.ceil((dock && dock.offsetHeight) || 64)));
      // below 900 px the widget's greeting bubble is a band about 400 px wide that takes every tap in it, and on a
      // phone it lay over the hero's "Solicitar presupuesto" button; the round chat button itself stays
      if (window.matchMedia && window.matchMedia('(max-width: 899.98px)').matches) s.setAttribute('data-teaser', 'off');
      document.body.appendChild(s);
    }
    window.addEventListener('gets-chat-state', function (e) {
      var open = !!(e.detail && e.detail.state === 'open');
      if (fabs) fabs.classList.toggle('is-chat-open', open);
      if (open) track('chat_open', {});
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { pastHero = !en[0].isIntersecting; update(); }, { rootMargin: '-60px 0px 0px 0px' }).observe(hero);
      if (formSec) new IntersectionObserver(function (en) { atForm = en[0].isIntersecting; update(); }).observe(formSec);
    } else { pastHero = true; update(); }
    document.addEventListener('dialogchange', update);
  })();

  /* ---------------------------------------------------------------- swipeable rows: progress bar, arrows, optional counter */
  var makeRail = function (list, nav) {
    var items = Array.prototype.slice.call(list.children);
    var fill = $('[data-rail-bar]', nav), out = $('[data-rail-n]', nav);
    var prev = $('[data-rail-prev]', nav), next = $('[data-rail-next]', nav);
    var stepW = function () { return items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : list.clientWidth; };
    // runs on every scroll event (the browser already sends at most one per frame), so the arrows are never stale
    var sync = function () {
      var x = list.scrollLeft, max = list.scrollWidth - list.clientWidth, end = x >= max - 4;
      if (out) out.textContent = end ? items.length : Math.round(x / stepW()) + 1;
      fill.style.transform = 'scaleX(' + Math.min(1, (x + list.clientWidth) / list.scrollWidth) + ')';
      prev.disabled = x <= 4;
      next.disabled = end;
      nav.classList.toggle('is-static', max <= 4);
    };
    // the arrows move one screenful. Forward: to the first card cut off on the right (with the photo it overlaps,
    // when that is still a step forward). Back: to the earliest card that fits in the screen before this one.
    // Works for rows whose cards differ in width.
    var go = function (dir) {
      var pad = parseFloat(getComputedStyle(list).paddingLeft) || 0;
      var x = list.scrollLeft, w = list.clientWidth, page = Math.max(w - 2 * pad, 80), to = null, i, j;
      var tol = 16;   // snapping can land a tilted card a few px early
      var at = function (k) { return items[k].offsetLeft - items[0].offsetLeft; };   // scroll position that puts card k first
      var overlaps = function (k) { return k > 0 && items[k].offsetLeft < items[k - 1].offsetLeft + items[k - 1].offsetWidth; };
      if (dir > 0) {
        for (i = 0; i < items.length; i++) {
          if (at(i) + pad + items[i].offsetWidth > x + w + 1) break;
        }
        if (i < items.length) {
          for (j = i; overlaps(j); j--);
          to = at(j) > x + tol ? at(j) : at(i);
        }
        if (to === null || to <= x + tol) to = x + page;
      } else {
        for (i = 0; i < items.length - 1 && at(i) < x - page - 1; i++);
        to = at(i) < x - tol ? at(i) : at(Math.max(0, i - 1));
        if (i <= 1) to = 0;
      }
      list.scrollTo({ left: to, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    list.addEventListener('scroll', sync, { passive: true });
    prev.addEventListener('click', function () { go(-1); });
    next.addEventListener('click', function () { go(1); });
    window.addEventListener('resize', sync);
    sync();
  };

  /* ---------------------------------------------------------------- why GeTS: count-up, reveal, card glow, phone rail */
  (function () {
    var sec = $('#por-que');
    if (!sec) return;
    var motion = 'IntersectionObserver' in window && !reduceMotion;

    // the figures count up from 0 the first time they come into view
    var nums = $$('[data-count]', sec);
    var put = function (el, n) {
      el.textContent = (el.dataset.pre || '') + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (el.dataset.post || '');
    };
    if (motion && nums.length) {
      nums.forEach(function (el) { put(el, 0); });
      var countIO = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting) return;
        countIO.disconnect();
        var t0 = null;
        var frame = function (t) {
          if (t0 === null) t0 = t;
          var p = Math.min(1, (t - t0) / 1600), e = 1 - Math.pow(1 - p, 3);
          nums.forEach(function (el) { put(el, Math.round(el.dataset.count * e)); });
          if (p < 1) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }, { threshold: 0.35 });
      countIO.observe($('.why__stats', sec));
    }

    // the heading underline draws in and the cards rise in as they come into view
    if (motion) {
      sec.classList.add('is-anim');
      var revealIO = new IntersectionObserver(function (en) {
        var k = 0;
        en.forEach(function (x) {
          if (!x.isIntersecting) return;
          x.target.style.setProperty('--d', Math.min(k++, 5) * 80 + 'ms');
          x.target.classList.add('is-in');
          revealIO.unobserve(x.target);
        });
      }, { rootMargin: '0px 0px -6% 0px' });
      $$('.scribble, .why-card', sec).forEach(function (el) { revealIO.observe(el); });
    }

    // a soft glow follows the pointer over a card
    if (window.matchMedia('(hover: hover)').matches) {
      sec.addEventListener('pointermove', function (e) {
        var c = e.target.closest && e.target.closest('.why-card');
        if (!c) return;
        var r = c.getBoundingClientRect();
        c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        c.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    }

    // phones: progress bar, counter and arrows for the swipeable row of cards
    var rail = $('[data-rail]', sec), nav = $('[data-rail-nav]', sec);
    if (!rail || !nav) return;
    makeRail(rail, nav);
    sec.classList.add('has-rail');
  })();

  /* ---------------------------------------------------------------- reviews: swipe rows, "Leer más", video player */
  (function () {
    var sec = $('#opiniones');
    if (!sec) return;
    $$('[data-rail-list]', sec).forEach(function (list) {
      var nav = $('[data-rail-nav="' + list.id + '"]', sec);
      if (nav) makeRail(list, nav);
    });
    sec.classList.add('has-rails');

    // the written reviews drop into place, and their highlight is drawn, when the wall comes into view
    var wall = $('.wall', sec);
    if (wall && 'IntersectionObserver' in window && !reduceMotion) {
      Array.prototype.forEach.call(wall.children, function (li, i) { li.style.setProperty('--d', Math.min(i, 5) * 90 + 'ms'); });
      wall.classList.add('is-anim');
      var seen = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        wall.classList.add('is-in');
        seen.disconnect();
      }, { rootMargin: '0px 0px -15% 0px' });
      seen.observe(wall);
    }

    // the wall shows its first reviews; "Ver todas las opiniones" opens the rest (on every screen size, whenever more than 120 px is hidden)
    var wrap = $('[data-wall]', sec), clip = wrap && $('.wall__clip', wrap), all = wrap && $('[data-wall-more]', wrap);
    if (wrap && wall && clip && all) {
      var label = $('[data-wall-label]', all), closedText = label.textContent;
      var fit = function () {
        if (wrap.classList.contains('is-open')) return;
        wrap.classList.add('is-clamped');
        var cut = wall.offsetHeight > clip.clientHeight + 120;
        wrap.classList.toggle('is-clamped', cut);
        all.hidden = !cut;
      };
      all.addEventListener('click', function () {
        var open = wrap.classList.toggle('is-open');
        label.textContent = open ? 'Ver menos' : closedText;
        all.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
          wrap.classList.remove('is-clamped');
          track('reviews_show_all', {});
        } else {
          fit();
          var top = wrap.getBoundingClientRect().top;
          if (top < 0) window.scrollTo({ top: top + window.pageYOffset - 120, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      });
      fit();
      window.addEventListener('resize', fit);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    }

    // written reviews: title and text are cut at 2 lines, with "Leer más" only on cards where something was cut
    var cards = $$('[data-card]', sec);
    var checkClamps = function () {
      cards.forEach(function (card) {
        var more = $('[data-more]', card);
        if (!more || card.classList.contains('is-open')) return;
        more.hidden = !$$('[data-clamp]', card).some(function (el) { return el.scrollHeight > el.clientHeight + 2; });
      });
    };
    checkClamps();
    window.addEventListener('resize', checkClamps);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(checkClamps);

    // video reviews play in a dialog: YouTube (data-yt) or a video file (data-src)
    var player = $('#review-player');
    var frame = player && $('[data-player-frame]', player), cap = player && $('[data-player-cap]', player);
    var hide = function () { closeDialog(player); frame.innerHTML = ''; };
    sec.addEventListener('click', function (e) {
      var more = e.target.closest('[data-more]');
      if (more) {
        var open = more.closest('[data-card]').classList.toggle('is-open');
        more.textContent = open ? 'Leer menos' : 'Leer más';
        more.setAttribute('aria-expanded', open ? 'true' : 'false');
        return;
      }
      var b = e.target.closest('[data-review-video]');
      if (!b || !player) return;
      var d = b.dataset;
      frame.className = 'player__frame player__frame--' + (d.orient || (d.yt ? 'landscape' : 'portrait'));
      frame.innerHTML = d.yt
        ? '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(d.yt) + '?autoplay=1&rel=0&playsinline=1" title="' + esc(d.caption) +
          '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>'
        : '<video src="' + esc(d.src) + '"' + (d.poster ? ' poster="' + esc(d.poster) + '"' : '') + ' controls autoplay playsinline preload="auto"></video>';
      cap.textContent = d.caption || '';
      openDialog(player);
      track('review_video_play', { review: d.name || '' });
    });
    if (player) {
      player.addEventListener('click', function (e) { if (e.target === player || e.target.closest('[data-close]')) hide(); });
      player.addEventListener('cancel', function (e) { e.preventDefault(); hide(); });
    }
  })();

  /* ---------------------------------------------------------------- tours: phones show 6, the button opens the rest */
  (function () {
    var grid = $('#tour-grid'), more = $('[data-tours-more]');
    if (!grid || !more || !window.matchMedia) return;
    var SHOW = 6, items = grid.children;
    if (items.length <= SHOW + 1) return;
    var mq = window.matchMedia('(max-width: 599.98px)');
    var label = $('[data-tours-label]', more), closedText = 'Ver los ' + items.length + ' viajes', open = false;
    var apply = function () {
      grid.classList.toggle('is-clamped', mq.matches && !open);
      more.hidden = !mq.matches;
      label.textContent = open ? 'Ver menos' : closedText;
      more.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    more.addEventListener('click', function () {
      open = !open;
      apply();
      if (open) track('tours_show_all', {});
      else more.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply);
    apply();
  })();

  /* ---------------------------------------------------------------- traveller photos */
  (function () {
    var sec = $('#viajeros');
    if (!sec) return;
    var wrap = $('[data-gal]', sec), gal = $('.gal', sec), clip = $('.gal__clip', sec), more = $('[data-gal-more]', sec);

    // closed, the grid shows its first rows; "Ver todas las fotos" opens the rest, "Ver menos" closes them
    if (wrap && gal && clip && more) {
      var label = $('[data-gal-label]', more), closedText = label.textContent;
      var fit = function () {
        if (wrap.classList.contains('is-open')) return;
        wrap.classList.add('is-clamped');
        var cut = gal.offsetHeight > clip.clientHeight + 80;
        wrap.classList.toggle('is-clamped', cut);
        more.hidden = !cut;
      };
      more.addEventListener('click', function () {
        var open = wrap.classList.toggle('is-open');
        label.textContent = open ? 'Ver menos' : closedText;
        more.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
          wrap.classList.remove('is-clamped');
          track('gallery_show_all', {});
        } else {
          fit();
          var top = wrap.getBoundingClientRect().top;
          if (top < 0) window.scrollTo({ top: top + window.pageYOffset - 120, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      });
      fit();
      window.addEventListener('resize', fit);
    }

  })();

  /* ---------------------------------------------------------------- misc */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-track]');
    if (a) track({ call: 'click_call', email: 'click_email' }[a.dataset.track] || 'click_whatsapp', { href: a.getAttribute('href') });
  });
  var y = $('[data-year]');
  if (y) y.textContent = new Date().getFullYear();
})();
