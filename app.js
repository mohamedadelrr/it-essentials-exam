/* IT Essentials — exam committee lookup
   No student data lives in this page: a search asks the department endpoint
   for that one student and renders the card it returns. */

(function () {
  'use strict';

  /* ------------------------------------------------------------------
     CONFIG — the only thing that needs filling in.
     endpoint: the Apps Script web-app URL; called as ?api=student&acn=<academic number>
     transport: 'fetch' (normal) or 'jsonp' (if the endpoint cannot send
                CORS headers). fetch falls back to jsonp by itself.
     ------------------------------------------------------------------ */
  var CONFIG = {
    endpoint: 'https://script.google.com/macros/s/AKfycbygAyvBpuR8ENlW-lwzWCy2Ab5gUlkwcccrz88SYykomUK49ATlouMS0eQ6Mp2ZYaCKgQ/exec',
    transport: 'fetch',
    timeoutMs: 12000
  };

  /* ------------------------------------------------------------------ */

  var form = document.getElementById('form');
  var input = document.getElementById('academic');
  var field = document.getElementById('field');
  var hint = document.getElementById('hint');
  var stage = document.getElementById('stage');
  var actions = document.getElementById('actions');
  var emptyPanel = document.getElementById('empty');
  var tplCard = document.getElementById('tpl-card');
  var tplMissing = document.getElementById('tpl-missing');
  var tplLoading = document.getElementById('tpl-loading');
  var tplError = document.getElementById('tpl-error');
  var HINT_DEFAULT = hint.textContent;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var cache = new Map();
  var inFlight = null;

  /* The QR library truncates non-Latin characters by default; force UTF-8 so
     Arabic committee names ("واحة 1") survive into the QR payload. */
  if (window.qrcode && window.qrcode.stringToBytesFuncs &&
      window.qrcode.stringToBytesFuncs['UTF-8']) {
    window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
  }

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
    if (reduced || !window.requestAnimationFrame || target < 10) {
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

  /* ---------- talking to the department endpoint ---------- */

  function endpointUrl(id) {
    var params = new URLSearchParams(window.location.search);
    var base = params.get('endpoint') || CONFIG.endpoint;
    if (!base) return '';
    var u = new URL(base, window.location.href);
    u.searchParams.set('api', 'student');
    u.searchParams.set('acn', id);
    return u.toString();
  }

  function fetchJson(url, ms) {
    return new Promise(function (resolve, reject) {
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (ctrl) ctrl.abort();
        reject(new Error('timeout'));
      }, ms || CONFIG.timeoutMs);

      fetch(url, { method: 'GET', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
        .then(function (res) {
          if (!res.ok) throw new Error('http ' + res.status);
          return res.text();
        })
        .then(function (text) {
          clearTimeout(timer);
          var json;
          try { json = JSON.parse(text); }
          catch (e) { throw new Error('not-json'); }
          resolve(json);
        })
        .catch(function (err) {
          clearTimeout(timer);
          reject(err);
        });
    });
  }

  function jsonp(url, ms) {
    return new Promise(function (resolve, reject) {
      var cbName = '__examCb' + Math.floor(Math.random() * 1e9);
      var script = document.createElement('script');
      var timer = setTimeout(function () { cleanup(); reject(new Error('timeout')); }, ms || CONFIG.timeoutMs);

      function cleanup() {
        clearTimeout(timer);
        delete window[cbName];
        if (script.parentNode) script.parentNode.removeChild(script);
      }

      window[cbName] = function (data) { cleanup(); resolve(data); };
      script.onerror = function () { cleanup(); reject(new Error('network')); };
      script.src = url + (url.indexOf('?') === -1 ? '?' : '&') + 'callback=' + cbName;
      document.head.appendChild(script);
    });
  }

  function requestStudent(id) {
    var url = endpointUrl(id);
    if (!url) return Promise.reject(new Error('no-endpoint'));

    if (CONFIG.transport === 'jsonp') return jsonp(url);

    return fetchJson(url).catch(function (err) {
      /* A CORS or transport failure can be worked around with JSONP when the
         endpoint answers a callback parameter. */
      if (err && (err.name === 'AbortError' || err.message === 'timeout')) throw err;
      return jsonp(url);
    });
  }

  /* Accepts the few shapes a sheet-backed endpoint tends to return. */
  function pickStudent(json, id) {
    if (!json) return null;
    if (json.found === false || json.ok === false || json.success === false) return null;

    var cand = json;
    if (Array.isArray(json)) cand = json[0];
    else if (json.student) cand = json.student;
    else if (json.data) cand = Array.isArray(json.data) ? json.data[0] : json.data;
    else if (json.result) cand = Array.isArray(json.result) ? json.result[0] : json.result;
    else if (json.rows) cand = json.rows[0];

    if (!cand || typeof cand !== 'object') return null;

    var name = cand.name || cand.Name || cand.student_name || cand.studentName || cand['الاسم'];
    if (!name) return null;

    var committee = cand.committee || cand.Committee || cand.committee_name || cand['اللجنة'] || '';
    var hall = cand.hall || cand.Hall || cand.hall_name || cand['القاعة'] || committee;
    var seat = cand.seat || cand.Seat || cand.seat_no || cand['المقعد'] || 0;
    var sid = cand.acn || cand.id || cand.academic_id || cand.academicNumber || cand['الرقم الأكاديمي'] || id;

    return {
      id: String(sid),
      name: String(name),
      committee: String(committee),
      hall: String(hall),
      seat: Number(seat) || 0
    };
  }

  /* ---------- rendering ---------- */

  function renderCard(rec) {
    var node = tplCard.content.firstElementChild.cloneNode(true);
    var payload = rec.id + '|' + rec.committee;

    node.querySelector('[data-f="name"]').textContent = rec.name;
    node.querySelector('[data-f="id"]').textContent = rec.id;
    node.querySelector('[data-f="committee"]').textContent = rec.committee;
    node.querySelector('[data-f="hall"]').textContent = rec.hall;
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

    countUp(seatEl, rec.seat);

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

  function renderError(kind) {
    var node = tplError.content.firstElementChild.cloneNode(true);
    var text = node.querySelector('[data-f="text"]');
    if (kind === 'no-endpoint') {
      text.textContent = 'خدمة البحث غير متاحة حاليًا. تواصل مع القسم.';
    } else if (kind === 'timeout') {
      text.textContent = 'الخدمة لم تستجب في الوقت المتوقع. جرّب مرة أخرى.';
    } else {
      text.textContent = 'تعذّر الوصول إلى خدمة البحث. تأكد من الاتصال بالإنترنت ثم حاول مرة أخرى.';
    }
    var retry = node.querySelector('[data-f="retry"]');
    retry.addEventListener('click', function () { run(); });
    stage.replaceChildren(node);
    actions.hidden = true;
  }

  function renderLoading() {
    var node = tplLoading.content.firstElementChild.cloneNode(true);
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
    setQuery(value);

    if (cache.has(value)) {
      var hit = cache.get(value);
      if (hit) renderCard(hit); else renderMissing(value);
      return;
    }

    renderLoading();

    var token = {};
    inFlight = token;

    requestStudent(value)
      .then(function (json) {
        if (inFlight !== token) return;
        inFlight = null;
        var rec = pickStudent(json, value);
        cache.set(value, rec);
        if (rec) renderCard(rec); else renderMissing(value);
      })
      .catch(function (err) {
        if (inFlight !== token) return;
        inFlight = null;
        var kind = err && err.message === 'timeout' ? 'timeout'
          : err && err.message === 'no-endpoint' ? 'no-endpoint'
          : 'network';
        renderError(kind);
      });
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
