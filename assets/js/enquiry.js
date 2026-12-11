/* Viajes a India · GeTS Holidays (ES) — enquiry form, used on index.html (#presupuesto) and enquire.html.
   Field names of the former v4 Unbounce form; it posts to lead.asp on the same server (reCAPTCHA v3 check,
   Sembark, getscrm.in, sales e-mail). Google's reCAPTCHA script loads only once someone starts the form,
   and only on getsholidays.com. No other dependencies.

   Phone prefix: guessed from the visitor's time zone / browser language, then detected from the number itself
   when it is typed or pasted with an international prefix (+52…, 0052…, or a long number that starts with one).
   The country field follows the prefix until the visitor picks a country themselves. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var track = function (event, data) {
    window.dataLayer = window.dataLayer || [];
    var o = { event: event };
    for (var k in data) o[k] = data[k];
    window.dataLayer.push(o);
  };
  var store = {
    get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } },
    del: function (k) { try { sessionStorage.removeItem(k); } catch (e) { /* private mode */ } }
  };
  var page = document.body.dataset.page;

  /* ---------------------------------------------------------------- attribution (gclid / UTM)
     Same keys as the v4 page's script, so a visitor who lands on an ad URL keeps its source all the way
     to the form, even after browsing the itineraries. */
  var ATTR = ['gclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term'];
  var params = new URLSearchParams(location.search);
  var attr = {};
  ATTR.forEach(function (k) {
    var v = params.get(k);
    if (v) store.set('gt_' + k, v); else v = store.get('gt_' + k);
    if (v) attr[k] = v;
  });
  // links to the enquiry page carry them in the URL too
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href*="enquire.html"]');
    if (!a) return;
    try {
      var u = new URL(a.getAttribute('href'), location.href);
      Object.keys(attr).forEach(function (k) { if (!u.searchParams.has(k)) u.searchParams.set(k, attr[k]); });
      a.setAttribute('href', u.pathname.split('/').pop() + u.search + u.hash);
      track('enquire_click', { tour: u.searchParams.get('tour') || 'general', from: a.hasAttribute('data-sheet-enquire') ? 'itinerary' : 'card' });
    } catch (err) { /* old browser: the plain link still works */ }
  }, true);

  // sub-pages have no main.js: call/WhatsApp clicks and the footer year are handled here
  if (page !== 'home') {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-track]');
      if (a) track({ call: 'click_call', email: 'click_email' }[a.dataset.track] || 'click_whatsapp', { href: a.getAttribute('href') });
    });
    var y = $('[data-year]');
    if (y) y.textContent = new Date().getFullYear();
  }

  /* ---------------------------------------------------------------- form */
  var form = $('#enquiry');
  if (!form) return;
  form.setAttribute('novalidate', '');
  var formId = form.dataset.form;
  var el = function (name) { return form.elements[name]; };
  var cc = $('[data-cc]', form);
  var phone = $('#q-phone', form);
  var full = $('[data-phone-full]', form);
  var country = $('#q-country', form);
  var date = $('#q-date', form);
  var hotel = $('#q-hotel', form);
  var hint = $('[data-cc-hint]', form);
  var hintDefault = hint.textContent;
  var status = $('[data-status]', form);
  var btn = $('button[type="submit"]', form);
  var NANP = {};
  try { NANP = JSON.parse(form.dataset.nanp || '{}'); } catch (e) { /* keep US default for +1 */ }

  ATTR.forEach(function (k) { if (el(k)) el(k).value = attr[k] || ''; });

  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var now = new Date();
  date.min = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());

  /* ---------- prefix tables, read from the <option>s the build wrote */
  var DIAL = {}, NAME = {}, BY_DIAL = {};
  $$('option', cc).forEach(function (o) {
    var iso = o.value, d = o.dataset.dial;
    if (DIAL[iso]) return;                     // the "Más frecuentes" group repeats a few countries
    DIAL[iso] = d; NAME[iso] = o.dataset.name;
    (BY_DIAL[d] = BY_DIAL[d] || []).push(iso);
  });
  // national number lengths we can be sure about (digits after the prefix, without a leading 0)
  var LEN = { ES: [9, 9], PT: [9, 9], FR: [9, 9], MX: [10, 10], CO: [10, 10], CL: [9, 9], PE: [8, 9], AR: [10, 11], IN: [10, 10] };
  var lenOf = function (iso) {
    if (LEN[iso]) return LEN[iso];
    if (DIAL[iso] === '1') return [10, 10];
    return [5, 15 - DIAL[iso].length];        // E.164: 15 digits at most, prefix included
  };
  // longest national number expected; anything longer that starts with a prefix is read as international
  var NAT_MAX = { AT: 13, BR: 11, CN: 11, DE: 11, FI: 12, ID: 12, IT: 11 };
  var KEEP_ZERO = ['IT', 'SM', 'CI'];          // where the leading 0 is part of the number
  var EXAMPLE = { ES: '612 345 678', MX: '55 1234 5678', AR: '11 2345 6789', CO: '321 123 4567', CL: '9 6123 4567',
                  PE: '912 345 678', US: '201 555 0123', IN: '98765 43210', PT: '912 345 678', FR: '6 12 34 56 78' };
  var TZ = {
    'Europe/Madrid': 'ES', 'Atlantic/Canary': 'ES', 'Africa/Ceuta': 'ES', 'Europe/Andorra': 'AD', 'Europe/Lisbon': 'PT',
    'Atlantic/Madeira': 'PT', 'Atlantic/Azores': 'PT', 'Europe/Paris': 'FR', 'Europe/Rome': 'IT', 'Europe/Berlin': 'DE',
    'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Brussels': 'BE', 'Europe/Amsterdam': 'NL', 'Europe/Zurich': 'CH',
    'America/Mexico_City': 'MX', 'America/Cancun': 'MX', 'America/Merida': 'MX', 'America/Monterrey': 'MX',
    'America/Matamoros': 'MX', 'America/Chihuahua': 'MX', 'America/Ojinaga': 'MX', 'America/Mazatlan': 'MX',
    'America/Bahia_Banderas': 'MX', 'America/Hermosillo': 'MX', 'America/Tijuana': 'MX', 'America/Ciudad_Juarez': 'MX',
    'America/Bogota': 'CO', 'America/Lima': 'PE', 'America/Santiago': 'CL', 'America/Punta_Arenas': 'CL', 'Pacific/Easter': 'CL',
    'America/Caracas': 'VE', 'America/Guayaquil': 'EC', 'Pacific/Galapagos': 'EC', 'America/La_Paz': 'BO',
    'America/Asuncion': 'PY', 'America/Montevideo': 'UY', 'America/Costa_Rica': 'CR', 'America/Panama': 'PA',
    'America/Guatemala': 'GT', 'America/El_Salvador': 'SV', 'America/Tegucigalpa': 'HN', 'America/Managua': 'NI',
    'America/Santo_Domingo': 'DO', 'America/Havana': 'CU', 'America/Sao_Paulo': 'BR',
    'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US',
    'America/Phoenix': 'US', 'America/Anchorage': 'US', 'Pacific/Honolulu': 'US', 'America/Detroit': 'US',
    'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA',
    'America/Halifax': 'CA', 'America/St_Johns': 'CA', 'America/Regina': 'CA',
    'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN'
  };

  var cur = null;            // ISO code shown in the prefix box
  var how = 'guess';         // guess | typed | picked | country
  var countryPicked = false; // the visitor chose a country themselves: stop following the phone

  var showHint = function () {
    if (how === 'typed') {
      hint.textContent = 'Prefijo detectado: ' + NAME[cur] + ' (+' + DIAL[cur] + ')';
      hint.classList.add('is-auto');
    } else {
      hint.textContent = hintDefault;
      hint.classList.remove('is-auto');
    }
  };
  var setCountryFrom = function (iso) {
    if (countryPicked) return;
    var o = $('option[data-iso="' + iso + '"]', country);
    if (o && country.value !== o.value) {
      country.value = o.value;
      if (country.closest('.has-error')) check(country);
    }
  };
  var view = $('.tel__cc-view', form);
  var setCC = function (iso, why) {
    if (!DIAL[iso]) return;
    if (why === 'typed' && iso !== cur) {      // brief highlight so the visitor sees the prefix change
      view.classList.remove('is-flash');
      void view.offsetWidth;
      view.classList.add('is-flash');
    }
    cur = iso;
    if (why) how = why;
    cc.value = iso;
    $('[data-cc-iso]', form).textContent = iso;
    $('[data-cc-dial]', form).textContent = '+' + DIAL[iso];
    phone.placeholder = EXAMPLE[iso] || '';
    showHint();
    setCountryFrom(iso);
  };

  // country codes are prefix-free, so the first match is the only one
  var matchDial = function (digits) {
    for (var l = 1; l <= 4 && l <= digits.length; l++) if (BY_DIAL[digits.slice(0, l)]) return digits.slice(0, l);
    return null;
  };
  var pickIso = function (dial, rest) {
    var list = BY_DIAL[dial];
    if (dial === '1') {                        // US, Canada and the Caribbean share +1: the area code decides
      var area = rest.slice(0, 3);
      if (area.length < 3) return list.indexOf(cur) > -1 ? cur : 'US';
      for (var iso in NANP) if (NANP[iso].indexOf(area) > -1) return iso;
      return 'US';
    }
    if (dial === '7') {                        // Russia and Kazakhstan share +7
      if (rest) return /^[67]/.test(rest) ? 'KZ' : 'RU';
      return list.indexOf(cur) > -1 ? cur : 'RU';
    }
    return list.indexOf(cur) > -1 ? cur : list[0];
  };
  // drop the first n digits (the prefix, and "00" if used) plus the separators after them
  var dropDigits = function (raw, n) {
    var i = 0, seen = 0;
    while (i < raw.length && seen < n) { if (/\d/.test(raw.charAt(i))) seen++; i++; }
    return raw.slice(i).replace(/^[\s().\-\/]+/, '');
  };
  var setPhone = function (v) {
    phone.value = v;
    try { phone.setSelectionRange(v.length, v.length); } catch (e) { /* not focused */ }
  };

  var onPhone = function () {
    if (/^\s/.test(phone.value)) setPhone(phone.value.replace(/^\s+/, ''));  // "+52 " → the space stays behind
    var t = phone.value;
    var digits = t.replace(/\D/g, '');
    var lead = t.charAt(0) === '+' ? 0 : /^0\s*0/.test(t) ? 2 : -1;
    var dial, rest;
    if (lead >= 0) {                           // +52… or 0052…
      var d = digits.slice(lead);
      dial = matchDial(d);
      if (dial) {
        rest = d.slice(dial.length);
        setCC(pickIso(dial, rest), 'typed');
        setPhone(dropDigits(t, lead + dial.length));
      }
      return;
    }
    var max = DIAL[cur] === '1' ? 10 : (NAT_MAX[cur] || 10);
    if (digits.length > max && digits.charAt(0) !== '0') {   // 5215512345678 without the +
      dial = matchDial(digits);
      rest = dial ? digits.slice(dial.length) : '';
      if (dial && rest.length >= 6) {
        setCC(pickIso(dial, rest), 'typed');
        setPhone(dropDigits(t, dial.length));
        return;
      }
    }
    if (DIAL[cur] === '1' || DIAL[cur] === '7') {           // refine +1 / +7 from the area code
      var iso = pickIso(DIAL[cur], digits);
      if (iso !== cur) setCC(iso, how === 'typed' ? 'typed' : null);
    }
  };
  phone.addEventListener('input', onPhone);
  phone.addEventListener('change', onPhone);   // browser autofill

  cc.addEventListener('change', function () {
    setCC(cc.value, 'picked');
    if (phone.closest('.has-error') && phone.value) check(phone);
  });
  country.addEventListener('change', function () {
    var o = country.options[country.selectedIndex];
    countryPicked = !!country.value;
    // the prefix follows the country, unless the visitor typed a different prefix in the number
    if (o && o.dataset.iso && how !== 'typed' && how !== 'picked') setCC(o.dataset.iso, 'country');
  });

  var guess = function () {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* no Intl */ }
    if (TZ[tz]) return TZ[tz];
    if (/^America\/Argentina\//.test(tz)) return 'AR';
    var langs = navigator.languages || [navigator.language || ''];
    for (var i = 0; i < langs.length; i++) {
      var m = /-([a-z]{2})$/i.exec(langs[i] || '');
      if (m && DIAL[m[1].toUpperCase()]) return m[1].toUpperCase();
    }
    return 'ES';
  };
  setCC(guess(), 'guess');

  /* ---------- validation (messages under each field) */
  var EMAIL = new RegExp($('[name="email"]', form).getAttribute('pattern'));
  var national = function () {
    var nat = phone.value.replace(/\D/g, '');
    if (nat.charAt(0) === '0' && KEEP_ZERO.indexOf(cur) < 0) nat = nat.replace(/^0+/, '');
    return nat;
  };
  var setError = function (field, msg) {
    var box = field.closest('.field');
    var err = $('.field__error', box);
    var base = field.dataset.describedby;
    if (base === undefined) base = field.dataset.describedby = field.getAttribute('aria-describedby') || '';
    if (msg) {
      box.classList.add('has-error');
      if (!err) { err = document.createElement('span'); err.className = 'field__error'; err.id = field.id + '-err'; box.appendChild(err); }
      err.textContent = msg;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', (base + ' ' + err.id).trim());
    } else {
      box.classList.remove('has-error');
      if (err) err.remove();
      field.removeAttribute('aria-invalid');
      if (base) field.setAttribute('aria-describedby', base); else field.removeAttribute('aria-describedby');
    }
  };
  var check = function (field) {
    var v = (field.value || '').trim();
    var msg = '';
    if (field === phone) {
      var nat = national(), r = lenOf(cur), where = NAME[cur] + ' (+' + DIAL[cur] + ')';
      if (!nat) msg = field.dataset.error;
      else if (/[a-z]/i.test(v)) msg = 'Escriba solo números.';
      else if (nat.length < r[0] || nat.length > r[1]) {
        msg = (r[0] === r[1] ? 'Para ' + where + ' el número tiene ' + r[0] + ' dígitos.'
                             : 'El número parece demasiado ' + (nat.length < r[0] ? 'corto' : 'largo') + ' para ' + where + '.') +
              ' Si es de otro país, escríbalo con su prefijo (+…).';
      }
      full.value = msg ? '' : '+' + DIAL[cur] + ' ' + nat;
    } else if (field.type === 'number') {       // the +/− steppers
      var n = Number(v);
      if (!v || n % 1 || n < +field.min || n > +field.max) msg = field.dataset.error;
    } else if (field.required && !v) {
      msg = field.dataset.error;
    } else if (field.name === 'email' && !EMAIL.test(v)) {
      msg = field.dataset.error;
    } else if (field === date && v < date.min) {
      msg = 'Elija una fecha a partir de hoy.';
    }
    setError(field, msg);
    return !msg;
  };
  // one entry per question: the prefix picker is part of the phone
  var fields = $$('input:not([type="hidden"]), select, textarea', form).filter(function (f) { return f !== cc; });
  fields.forEach(function (f) {
    var ev = f.tagName === 'SELECT' || f.type === 'date' ? 'change' : 'input';
    f.addEventListener(ev, function () { if (f.closest('.has-error')) check(f); });
    if (f === phone || f.type === 'email') f.addEventListener('blur', function () { if (f.value.trim()) check(f); });
  });

  /* ---------- +/− steppers (days, people) */
  $$('.stepper', form).forEach(function (box) {
    var input = $('input', box);
    var unit = $('[data-unit]', box);
    var forms = unit.dataset.unit.split('|');
    var dec = $('[data-dec]', box), inc = $('[data-inc]', box);
    var sync = function () {
      var n = Number(input.value);
      unit.textContent = n === 1 ? forms[0] : forms[1];
      dec.disabled = !(n > +input.min);
      inc.disabled = n >= +input.max;
    };
    var bump = function (d) {
      var n = Math.round(Number(input.value) || 0) + d;
      input.value = String(Math.min(+input.max, Math.max(+input.min, n)));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    dec.addEventListener('click', function () { bump(-1); });
    inc.addEventListener('click', function () { bump(1); });
    input.addEventListener('input', sync);
    input.addEventListener('blur', function () {   // typed "0" or "35": snap back into range
      if (input.value !== '') { var n = Number(input.value); if (n < +input.min || n > +input.max) bump(0); }
    });
    input.addEventListener('focus', function () { input.select(); });
    box.sync = sync;
    sync();
  });
  var syncSteppers = function () { $$('.stepper', form).forEach(function (b) { b.sync(); }); };

  /* ---------- the tour the visitor came from (enquire.html?tour=…) */
  var tour = null;
  var pick = $('[data-pick]', form);
  if (pick) {
    var mini = {};
    try { mini = JSON.parse(($('#tours-mini') || {}).textContent || '{}'); } catch (e) { /* no card */ }
    var code = params.get('tour');
    tour = code && mini[code] ? mini[code] : null;
    if (tour) {
      tour.code = code;
      $('[data-pick-img]', pick).src = tour.img;
      $('[data-pick-name]', pick).textContent = tour.name;
      $('[data-pick-meta]', pick).textContent = tour.days + ' días · desde ' + tour.price;
      pick.hidden = false;
      el('duration_of_trip').value = String(Math.min(20, Math.max(1, tour.days)));   // start from the tour's length
      syncSteppers();
      $('[data-pick-remove]', pick).addEventListener('click', function () {
        tour = null;
        pick.hidden = true;
        history.replaceState(null, '', location.pathname + location.search.replace(/([?&])tour=[^&]*&?/, '$1').replace(/[?&]$/, ''));
        el('nome').focus();
      });
    }
  }

  /* ---------- steps: contact details → trip, hotel and message (without JS both show at once) */
  var steps = $$('[data-step]', form);
  var stepped = steps.length > 1;
  var at = 0;
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var bars = $$('.progress__bar li', form);
  var backBtn = $('[data-back]', form);
  var stepNote = $('[data-progress-note]', form);
  var stepOf = function (f) { for (var i = 0; i < steps.length; i++) if (steps[i].contains(f)) return i; return at; };
  // after Continuar the next question starts at the progress bar, below the sticky header
  var bringIntoView = function () {
    var bar = $('[data-progress]', form);
    var head = $('.topbar');
    var off = (head ? head.offsetHeight : 0) + 12;
    var top = bar.getBoundingClientRect().top;
    if (top < off || top > innerHeight * 0.45) window.scrollTo({ top: scrollY + top - off, behavior: reduce ? 'auto' : 'smooth' });
  };
  // what the visitor picked ("3 estrellas"), which can differ from the v4 value sent ("Hoteles económicos")
  var hotelTitle = function () {
    var o = hotel.options[hotel.selectedIndex];
    return o && o.value ? o.dataset.title || o.text : '';
  };
  var show = function (i, focus) {
    at = i;
    steps.forEach(function (s, k) { s.classList.toggle('is-current', k === i); });
    bars.forEach(function (b, k) { b.classList.toggle('is-on', k <= i); });
    form.classList.toggle('is-first', i === 0);
    form.classList.toggle('is-last', i === steps.length - 1);
    $('[data-progress-n]', form).textContent = i + 1;
    $('[data-progress-name]', form).textContent = steps[i].dataset.name;
    stepNote.hidden = i !== 0;
    backBtn.hidden = i === 0;
    if (focus) {
      steps[i].focus({ preventScroll: true });
      bringIntoView();
    }
  };
  var stepOk = function (i) {
    var bad = null;
    fields.forEach(function (f) { if (steps[i].contains(f) && !check(f) && !bad) bad = f; });
    if (bad) {
      bad.focus();
      track('lead_form_error', { form_id: formId, field: bad.name || bad.id, step: i + 1 });
    }
    return !bad;
  };
  var next = function () {
    if (!stepOk(at)) return;
    show(at + 1, true);
    track('lead_form_step', { form_id: formId, step: at + 1, step_name: steps[at].dataset.name });
  };
  if (stepped) {
    form.classList.add('is-stepped');
    show(0, false);
    $('[data-next]', form).addEventListener('click', next);
    backBtn.addEventListener('click', function () { show(at - 1, true); });
  }

  /* ---------- send */
  var live = function () {
    var d = form.dataset.liveDomain;
    var h = location.hostname;
    return !!d && (h === d || h.slice(-(d.length + 1)) === '.' + d);
  };
  var thanks = function (qs) { location.href = form.dataset.thanks + (qs || ''); };

  /* reCAPTCHA v3: Google's script loads on the first touch of the form (not with the page, which stays fast);
     a fresh token is made on "send", since a token is only valid for 2 minutes. If Google can't be reached,
     the lead is still sent, without a token: lead.asp then flags it for sales to check instead of losing it. */
  var RC_KEY = form.dataset.recaptcha || '';
  var rcLoad = null;
  var loadRecaptcha = function () {
    if (!rcLoad) rcLoad = new Promise(function (ok, fail) {
      var sc = document.createElement('script');
      sc.src = 'https://www.google.com/recaptcha/api.js?render=' + encodeURIComponent(RC_KEY) + '&hl=es';
      sc.async = true;
      sc.onload = function () { window.grecaptcha.ready(ok); };
      sc.onerror = fail;
      document.head.appendChild(sc);
    });
    return rcLoad;
  };
  var rcToken = function () {
    if (!RC_KEY) return Promise.resolve('');
    var work = loadRecaptcha().then(function () {
      return window.grecaptcha.execute(RC_KEY, { action: 'enquiry' });
    });
    var wait = new Promise(function (ok) { setTimeout(function () { ok(''); }, 8000); });
    return Promise.race([work, wait]).then(function (t) { return t || ''; }, function () { return ''; });
  };
  if (RC_KEY && live()) {
    var warm = function () {
      form.removeEventListener('focusin', warm);
      form.removeEventListener('pointerdown', warm);
      loadRecaptcha().catch(function () { /* retried on send */ rcLoad = null; });
    };
    form.addEventListener('focusin', warm);
    form.addEventListener('pointerdown', warm);
  }

  var failed = function (html) {
    status.className = 'form-status is-error';
    status.innerHTML = html || ('No hemos podido enviar su solicitud. Compruebe su conexión e inténtelo de nuevo, ' +
      'llámenos gratis al <a href="tel:900948777">900 948 777</a> o escríbanos por ' +
      '<a href="https://wa.me/919958965448" target="_blank" rel="noopener">WhatsApp</a>.');
  };

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (stepped && at < steps.length - 1) { next(); return; }   // Enter in an early step = Continuar
    if (btn.disabled) return;                                    // already sending
    status.textContent = ''; status.className = 'form-status';
    var bad = null;
    fields.forEach(function (f) { if (!check(f) && !bad) bad = f; });
    if (bad) {
      if (stepped) show(stepOf(bad), false);
      bad.focus();
      track('lead_form_error', { form_id: formId, field: bad.name || bad.id });
      return;
    }
    var fd = new FormData(form);
    if (tour) {                                 // also in the message, so it shows wherever the message is read
      var note = 'Viaje de interés: ' + tour.name + ' (' + tour.days + ' días)';
      var msg = String(fd.get('por_favor_dganos_sus_necesidades') || '').trim();
      fd.set('por_favor_dganos_sus_necesidades', msg ? msg + '\n\n' + note : note);
      fd.set('tour', tour.name);
      fd.set('tour_code', tour.code);
    }
    fd.set('hotel_title', hotelTitle());
    fd.set('country_name', country.selectedIndex > 0 ? country.options[country.selectedIndex].text : '');
    fd.set('form_id', formId);
    fd.set('page_url', location.origin + location.pathname + location.search);
    fd.set('referrer', document.referrer || '');
    store.set('gets_lead', JSON.stringify({
      name: el('nome').value.trim(), email: el('email').value.trim(), phone: full.value,
      country: country.options[country.selectedIndex].text, date: date.value,
      days: el('duration_of_trip').value, guests: el('guests').value,
      hotel: hotelTitle(), tour: tour ? tour.name : '', form: formId
    }));
    store.del('gets_converted');
    var info = { form_id: formId, tour: tour ? tour.code : '', country: country.value, phone_prefix: '+' + DIAL[cur], phone_prefix_source: how };

    if (!live()) {                              // local preview / review copy: never send a real lead
      track('lead_form_submit', Object.assign({ preview: true }, info));
      thanks('?vista-previa=1');
      return;
    }
    btn.disabled = true;
    var label = btn.innerHTML;
    btn.textContent = 'Enviando…';
    var again = function () { btn.disabled = false; btn.innerHTML = label; };
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 60000);

    rcToken().then(function (token) {
      fd.set('recaptcha_token', token);
      return fetch(form.action, {
        method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' },
        body: new URLSearchParams(fd), signal: ctl ? ctl.signal : undefined
      });
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'http ' + r.status }; });
    }).then(function (res) {
      clearTimeout(timer);
      if (res && res.ok) {
        track('lead_form_submit', info);
        store.set('gets_converted', '1');
        setTimeout(thanks, 800);                // give GA4 / Ads time to send the conversion before leaving
        return;
      }
      again();
      track('lead_form_error', { form_id: formId, field: 'server', error: (res && res.error) || 'unknown' });
      var wrong = res && res.error === 'invalid' && res.fields && res.fields.length && form.elements[res.fields[0]];
      if (wrong && wrong.type !== 'hidden') {   // the server disagreed with the browser's checks
        if (stepped) show(stepOf(wrong), false);
        wrong.focus();
        failed('Revise este dato e inténtelo de nuevo.');
      } else if (res && res.error === 'invalid' && res.fields && res.fields.indexOf('phone') > -1) {
        if (stepped) show(stepOf(phone), false);
        phone.focus();
        failed('Revise el número de teléfono e inténtelo de nuevo.');
      } else {
        failed();
      }
    }).catch(function () {
      clearTimeout(timer);
      again();
      track('lead_form_error', { form_id: formId, field: 'network' });
      failed();
    });
  });
})();
