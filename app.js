/* IT Essentials — exam committees lookup
   Plain JS, no dependencies beyond the vendored QR generator. */
(function () {
  'use strict';

  var DATA = window.__EXAM__;
  if (!DATA || !DATA.students) return;

  var byId = new Map();
  var hallOf = new Map();

  DATA.committees.forEach(function (c) { hallOf.set(c[0], c[1]); });
  DATA.students.forEach(function (r) {
    byId.set(r[0], { id: r[0], name: r[1], committee: r[2], seat: r[3] });
  });

  var form = document.getElementById('form');
  var input = document.getElementById('academic');
  var field = document.getElementById('field');
  var hint = document.getElementById('hint');
  var stage = document.getElementById('stage');
  var actions = document.getElementById('actions');
  var emptyPanel = document.getElementById('empty');
  var tplCard = document.getElementById('tpl-card');
  var tplMissing = document.getElementById('tpl-missing');
  var HINT_DEFAULT = hint.textContent;

  /* The QR library truncates non-Latin characters by default; force UTF-8 so
     Arabic committee names ("واحة 1") survive into the QR payload. */
  if (window.qrcode && window.qrcode.stringToBytesFuncs &&
      window.qrcode.stringToBytesFuncs['UTF-8']) {
    window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
  }
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- helpers ---------- */

  function normalize(raw) {
    if (!raw) return '';
    var s = String(raw)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
    return s.replace(/\D/g, '');
  }

  function setError(msg) {
    field.classList.add('is-error');
    hint.classList.add('is-error');
    hint.textContent = msg;
  }

  function clearError() {
    field.classList.remove('is-error');
    hint.classList.remove('is-error');
    hint.textContent = HINT_DEFAULT;
  }

  function setQuery(value) {
    try {
      var url = new URL(window.location.href);
      if (value) { url.searchParams.set('id', value); }
      else { url.searchParams.delete('id'); }
      url.hash = '';
      window.history.replaceState(null, '', url.toString());
    } catch (e) { /* file:// and older browsers */ }
  }

  function showEmpty() {
    stage.replaceChildren(emptyPanel);
    actions.hidden = true;
  }

  function countUp(el, target) {
    if (reduced || !window.requestAnimationFrame || target < 2) {
      el.textContent = String(target);
      return;
    }
    var start = 0;
    var dur = 520;
    requestAnimationFrame(function step(now) {
      if (!start) start = now;
      var p = Math.min(1, (now - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(step);
    });
  }

  function qrSvg(text, label) {
    try {
      var qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      return qr.createSvgTag({
        cellSize: 3,
        margin: 4,
        scalable: true,
        alt: { text: 'رمز حضور ' + label }
      });
    } catch (e) {
      return '';
    }
  }

  /* ---------- rendering ---------- */

  function renderCard(rec) {
    var node = tplCard.content.firstElementChild.cloneNode(true);
    var hall = hallOf.get(rec.committee) || rec.committee;
    var payload = rec.id + '|' + rec.committee;

    node.querySelector('[data-f="name"]').textContent = rec.name;
    node.querySelector('[data-f="id"]').textContent = rec.id;
    node.querySelector('[data-f="committee"]').textContent = rec.committee;
    node.querySelector('[data-f="hall"]').textContent = hall;
    node.querySelector('[data-f="payload"]').textContent = payload;

    var seatEl = node.querySelector('[data-f="seat"]');
    seatEl.textContent = '0';

    stage.replaceChildren(node);
    actions.hidden = false;

    var qrBox = node.querySelector('.qr');
    var sweep = qrBox.querySelector('.qr-sweep');
    var svg = qrSvg(payload, rec.name);
    if (svg) {
      qrBox.insertAdjacentHTML('beforeend', svg);
      if (sweep) qrBox.appendChild(sweep);
    } else if (sweep) {
      sweep.remove();
    }

    var seat = Number(rec.seat) || 0;
    if (seat >= 10) countUp(seatEl, seat);
    else seatEl.textContent = String(seat);

    var box = node.getBoundingClientRect();
    if (box.top > window.innerHeight - 140 || box.top < 0) {
      try {
        node.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      } catch (e) {
        node.scrollIntoView();
      }
    }
  }

  function renderMissing(query) {
    var node = tplMissing.content.firstElementChild.cloneNode(true);
    node.querySelector('[data-f="query"]').textContent = query;
    stage.replaceChildren(node);
    actions.hidden = true;
  }

  /* ---------- actions ---------- */

  function run() {
    var value = normalize(input.value);

    if (!value) {
      setError('اكتب الرقم الأكاديمي أولًا.');
      input.focus();
      return;
    }
    if (value.length < 5) {
      setError('الرقم قصير جدًا. راجع الرقم الأكاديمي وحاول مرة أخرى.');
      input.focus();
      return;
    }

    clearError();
    var rec = byId.get(value);

    if (rec) {
      renderCard(rec);
      setQuery(value);
    } else {
      renderMissing(value);
      setQuery(value);
    }
  }

  function reset() {
    input.value = '';
    clearError();
    showEmpty();
    setQuery('');
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    if (window.matchMedia('(min-width: 900px)').matches) input.focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    run();
  });

  input.addEventListener('input', function () {
    if (field.classList.contains('is-error')) clearError();
  });

  input.addEventListener('focus', function () { field.classList.add('is-focus'); });
  input.addEventListener('blur', function () { field.classList.remove('is-focus'); });

  document.getElementById('reset').addEventListener('click', reset);
  document.getElementById('print').addEventListener('click', function () { window.print(); });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !actions.hidden) reset();
  });

  /* ---------- boot ---------- */

  document.getElementById('stat-students').textContent =
    DATA.students.length.toLocaleString('en-US');
  document.getElementById('stat-committees').textContent = String(DATA.committees.length);

  var initial = '';
  try {
    var params = new URLSearchParams(window.location.search);
    initial = normalize(params.get('id') || '');
    if (!initial) initial = normalize((window.location.hash || '').replace(/^#/, ''));
  } catch (e) { /* noop */ }

  if (initial) {
    input.value = initial;
    run();
  } else if (window.matchMedia('(min-width: 900px)').matches) {
    input.focus();
  }
})();
