/* Viajes a India · GeTS Holidays (ES) — thank-you page. No dependencies.
   Shows the visitor what they sent (kept in sessionStorage by enquiry.js, never in the URL) and, if the
   enquiry page could not push the conversion before leaving, pushes it here once. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var track = function (event, data) {
    window.dataLayer = window.dataLayer || [];
    var o = { event: event };
    for (var k in data) o[k] = data[k];
    window.dataLayer.push(o);
  };
  var get = function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  var set = function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } };

  var preview = /[?&]vista-previa=1\b/.test(location.search);
  if (preview) $('[data-preview]').hidden = false;

  var lead = null;
  try { lead = JSON.parse(get('gets_lead') || 'null'); } catch (e) { lead = null; }

  if (lead) {
    var first = (lead.name || '').split(/\s+/)[0];
    if (first) $('[data-thanks-title]').textContent = '¡Gracias, ' + first + '!';

    var when = '';
    if (lead.date) {
      var p = lead.date.split('-');
      var d = new Date(+p[0], +p[1] - 1, +p[2]);
      try { when = d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); }
      catch (e) { when = p[2] + '/' + p[1] + '/' + p[0]; }
    }
    var rows = [
      ['Viaje', lead.tour],
      ['Fecha de viaje', when],
      ['Duración', lead.days ? lead.days + (lead.days === '1' ? ' día' : ' días') : ''],
      ['Personas', lead.guests],
      ['Hotel', lead.hotel],
      ['Email', lead.email],
      ['Teléfono', lead.phone],
      ['País', lead.country]
    ];
    var dl = $('[data-summary-list]');
    rows.forEach(function (r) {
      if (!r[1]) return;
      var dt = document.createElement('dt'); dt.textContent = r[0];
      var dd = document.createElement('dd'); dd.textContent = r[1];
      dl.appendChild(dt); dl.appendChild(dd);
    });
    if (dl.children.length) $('[data-summary]').hidden = false;

    // fallback: count the lead here only if the enquiry page did not get to it
    if (!preview && !get('gets_converted')) {
      track('lead_form_submit', { form_id: lead.form || '', conversion_point: 'thank_you_page' });
      set('gets_converted', '1');
    }
  }
  track('thank_you_view', { preview: preview, has_lead: !!lead });

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-track]');
    if (a) track(a.dataset.track === 'call' ? 'click_call' : 'click_whatsapp', { href: a.getAttribute('href'), page: 'thank-you' });
  });
  var y = $('[data-year]');
  if (y) y.textContent = new Date().getFullYear();
})();
