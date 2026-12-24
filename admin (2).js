/* هاير - صفحة الأدمن */
(function () {
  'use strict';

  var HS = window.HS;
  var M = window.Motion || null;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var EASE = [0.22, 0.61, 0.36, 1];
  var data = HS.load();
  var SESSION = 'hair_admin_session';

  function $(id) { return document.getElementById(id); }

  /* ---------- تمرير ناعم ---------- */
  (function initScroll() {
    if (!window.Lenis || reduceMotion) return;
    try {
      var lenis = new window.Lenis({ duration: 0.9, smoothWheel: true, smoothTouch: false, touchMultiplier: 1.5 });
      var raf = function (time) { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    } catch (e) {}
  })();

  function refreshIcons() {
    if (window.lucide && window.lucide.createIcons) {
      try { window.lucide.createIcons(); } catch (e) {}
    }
  }

  function animatePanel() {
    if (!M || reduceMotion) return;
    var cards = document.querySelectorAll('.admin-main .card');
    if (!cards.length) return;
    try {
      M.animate(cards, { opacity: [0, 1], y: [12, 0] }, { duration: 0.32, delay: M.stagger(0.04), ease: EASE });
      setTimeout(function () {
        Array.prototype.forEach.call(cards, function (c) {
          c.style.opacity = '';
          c.style.transform = '';
        });
      }, 800);
    } catch (e) {}
  }

  var els = {
    gate: $('gate'),
    panel: $('panel'),
    gateTitle: $('gateTitle'),
    gateHint: $('gateHint'),
    gateForm: $('gateForm'),
    gateErr: $('gateErr'),
    gateBtn: $('gateBtn'),
    pw1: $('pw1'),
    pw2: $('pw2'),
    pw2field: $('pw2field'),
    toast: $('toast')
  };

  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { els.toast.hidden = true; }, 2400);
  }

  function gateErr(msg) {
    els.gateErr.textContent = msg;
    els.gateErr.hidden = !msg;
  }

  /* ---------- كلمة السر ---------- */
  function sha(text) {
    var bytes = new TextEncoder().encode('hair::' + text);
    if (window.crypto && window.crypto.subtle && window.crypto.subtle.digest) {
      return window.crypto.subtle.digest('SHA-256', bytes).then(function (buf) {
        var arr = new Uint8Array(buf);
        var out = '';
        for (var i = 0; i < arr.length; i++) out += ('0' + arr[i].toString(16)).slice(-2);
        return out;
      });
    }
    var h = 5381;
    for (var j = 0; j < bytes.length; j++) h = ((h * 33) ^ bytes[j]) >>> 0;
    return Promise.resolve('fb' + h.toString(16));
  }

  function hasPassword() { return !!(data.admin && data.admin.hash); }

  function setSession(hash) {
    try { sessionStorage.setItem(SESSION, hash); } catch (e) {}
  }
  function getSession() {
    try { return sessionStorage.getItem(SESSION); } catch (e) { return null; }
  }

  function showGate() {
    els.gate.hidden = false;
    els.panel.hidden = true;
    var has = hasPassword();
    $('gateTitleText').textContent = has ? 'كلمة السر' : 'اختار كلمة سر للأدمن';
    els.gateHint.textContent = has
      ? 'اكتب كلمة السر عشان تدخل صفحة الأدمن.'
      : 'أول مرة تدخل، اختار كلمة سر للأدمن (4 حروف أو أرقام على الأقل). احفظها في مكان آمن.';
    els.pw2field.hidden = has;
    $('gateBtnText').textContent = has ? 'دخول' : 'حفظ ودخول';
    gateErr('');
    els.pw1.value = '';
    els.pw2.value = '';
  }

  function showPanel() {
    els.gate.hidden = true;
    els.panel.hidden = false;
    renderSettings();
    renderPeople();
    refreshIcons();
    animatePanel();
  }

  els.gateForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var p1 = els.pw1.value.trim();
    if (p1.length < 4) { gateErr('كلمة السر لازم 4 حروف أو أرقام على الأقل'); return; }

    if (!hasPassword()) {
      var p2 = els.pw2.value.trim();
      if (p1 !== p2) { gateErr('كلمتين السر مش زي بعض'); return; }
      sha(p1).then(function (hash) {
        data.admin = { hash: hash };
        HS.save(data);
        setSession(hash);
        showPanel();
        toast('كلمة السر اتحفظت');
      });
      return;
    }

    sha(p1).then(function (hash) {
      if (hash !== data.admin.hash) { gateErr('كلمة السر غلط'); return; }
      setSession(hash);
      showPanel();
    });
  });

  /* ---------- إضافة شخص ---------- */
  function parseRate(raw) {
    var v = String(raw || '').trim();
    if (v === '') return null;
    var n = Number(v);
    if (!isFinite(n) || n < 0) return false;
    return Math.round(n);
  }

  $('addForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('newName').value.trim();
    if (!name) { toast('اكتب اسم الشخص'); return; }
    var day = parseRate($('newDay').value);
    var sat = parseRate($('newSat').value);
    if (day === false || sat === false) { toast('اكتب سعر صح أو سيبه فاضي'); return; }

    data.people.push({ id: HS.uid(), name: name, dayRate: day, satRate: sat, days: {} });
    HS.save(data);
    $('newName').value = '';
    $('newDay').value = '';
    $('newSat').value = '';
    renderPeople();
    toast('اتضاف: ' + name);
    $('newName').focus();
  });

  /* ---------- قائمة الأشخاص ---------- */
  function numField(label, value, cls, placeholder) {
    var wrap = document.createElement('label');
    wrap.className = 'field';
    var span = document.createElement('span');
    span.textContent = label;
    var input = document.createElement('input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.min = '0';
    input.step = '5';
    input.className = cls;
    input.value = value === null || value === undefined ? '' : String(value);
    input.placeholder = placeholder === null || placeholder === undefined ? '' : String(placeholder);
    wrap.appendChild(span);
    wrap.appendChild(input);
    return wrap;
  }

  function renderPeople() {
    var box = $('peopleAdmin');
    box.innerHTML = '';

    if (!data.people.length) {
      var empty = document.createElement('p');
      empty.className = 'hint';
      empty.textContent = 'مفيش حد متسجل. ضيف أول شخص من الفورم اللي فوق.';
      box.appendChild(empty);
      refreshIcons();
      return;
    }

    data.people.forEach(function (person) {
      var row = document.createElement('div');
      row.className = 'prow';
      row.setAttribute('data-id', person.id);

      var nameField = document.createElement('label');
      nameField.className = 'field prow-name';
      var nameSpan = document.createElement('span');
      nameSpan.textContent = 'الاسم';
      var nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.maxLength = 40;
      nameInput.className = 'js-name';
      nameInput.value = person.name;
      nameField.appendChild(nameSpan);
      nameField.appendChild(nameInput);

      var rates = document.createElement('div');
      rates.className = 'prow-rates';
      rates.appendChild(numField('يوم', person.dayRate, 'js-day', data.settings.dayRate));
      rates.appendChild(numField('سبت', person.satRate, 'js-sat', data.settings.satRate));

      var actions = document.createElement('div');
      actions.className = 'prow-actions';
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn-danger js-del';
      var delIcon = document.createElement('i');
      delIcon.setAttribute('data-lucide', 'trash-2');
      delIcon.setAttribute('aria-hidden', 'true');
      var delText = document.createElement('span');
      delText.textContent = 'حذف';
      del.appendChild(delIcon);
      del.appendChild(delText);
      actions.appendChild(del);

      row.appendChild(nameField);
      row.appendChild(rates);
      row.appendChild(actions);
      box.appendChild(row);
    });

    refreshIcons();
  }

  function findPerson(id) {
    var found = null;
    data.people.forEach(function (p) { if (p.id === id) found = p; });
    return found;
  }

  $('peopleAdmin').addEventListener('change', function (e) {
    var row = e.target.closest ? e.target.closest('.prow') : null;
    if (!row) return;
    var person = findPerson(row.getAttribute('data-id'));
    if (!person) return;

    if (e.target.classList.contains('js-name')) {
      var v = e.target.value.trim();
      if (!v) { e.target.value = person.name; toast('الاسم مينفعش يبقى فاضي'); return; }
      person.name = v;
      HS.save(data);
      toast('الاسم اتحدث');
      return;
    }

    if (e.target.classList.contains('js-day') || e.target.classList.contains('js-sat')) {
      var rate = parseRate(e.target.value);
      if (rate === false) { e.target.value = ''; toast('اكتب رقم صح'); return; }
      if (e.target.classList.contains('js-day')) person.dayRate = rate;
      else person.satRate = rate;
      HS.save(data);
      e.target.placeholder = rate === null
        ? String(e.target.classList.contains('js-day') ? data.settings.dayRate : data.settings.satRate)
        : '';
      toast(rate === null ? 'رجع للسعر الافتراضي' : 'السعر اتحدث');
    }
  });

  $('peopleAdmin').addEventListener('click', function (e) {
    var del = e.target.closest ? e.target.closest('.js-del') : null;
    if (!del) return;
    var row = del.closest('.prow');
    var person = findPerson(row.getAttribute('data-id'));
    if (!person) return;
    if (!confirm('تحذف ' + (person.name || 'الشخص') + ' وكل أيامه؟ مفيش رجوع بعد كده.')) return;
    data.people = data.people.filter(function (p) { return p.id !== person.id; });
    HS.save(data);
    renderPeople();
    toast('اتحذف');
  });

  /* ---------- الأسعار الافتراضية ---------- */
  function renderSettings() {
    $('setDay').value = String(data.settings.dayRate);
    $('setSat').value = String(data.settings.satRate);
  }

  $('settingsForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var day = parseRate($('setDay').value);
    var sat = parseRate($('setSat').value);
    if (day === false || day === null || sat === false || sat === null) { toast('اكتب سعرين صح'); return; }
    data.settings.dayRate = day;
    data.settings.satRate = sat;
    HS.save(data);
    renderPeople();
    toast('الأسعار الافتراضية اتحدثت');
  });

  /* ---------- تصدير واستيراد ---------- */
  function download(filename, text, mime, withBom) {
    var blob = new Blob([(withBom ? '\ufeff' : '') + text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  function csvCell(v) {
    return '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"';
  }
  function toCsv(rows) {
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  }

  $('exportJson').addEventListener('click', function () {
    var payload = {
      app: 'hair',
      v: 1,
      exported_at: new Date().toISOString(),
      settings: data.settings,
      admin: data.admin ? { hash: data.admin.hash } : null,
      people: data.people
    };
    download('hair-backup-' + HS.key(new Date()) + '.json', JSON.stringify(payload, null, 2), 'application/json', false);
    toast('النسخة نزلت');
  });

  $('importBtn').addEventListener('click', function () { $('importFile').click(); });

  $('importFile').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = null;
      try { parsed = JSON.parse(String(reader.result)); } catch (err) { parsed = null; }
      e.target.value = '';
      if (!parsed || !Array.isArray(parsed.people)) { toast('الملف مش نسخة صالحة'); return; }
      var incoming = HS.normalize(parsed);
      var msg = 'هيتم استبدال البيانات الحالية بـ ' + incoming.people.length + ' شخص من النسخة. تكمل؟';
      if (!confirm(msg)) return;
      data = incoming;
      HS.save(data);
      renderSettings();
      renderPeople();
      if (data.admin && data.admin.hash) setSession(data.admin.hash);
      toast('تم الاسترجاع');
    };
    reader.readAsText(file);
  });

  $('exportWeek').addEventListener('click', function () {
    var week = HS.weekDates(new Date());
    var rows = [];
    rows.push(['هاير - أسبوع من ' + HS.fmtDate(week[0]) + ' إلى ' + HS.fmtDate(week[6])]);
    var head = ['الاسم'];
    week.forEach(function (d, i) { head.push(HS.DAY_NAMES[i] + ' ' + HS.fmtDate(d)); });
    head.push('أيام الشغل');
    head.push('الإجمالي (ج)');
    rows.push(head);

    var today = HS.startOfDay(new Date());
    data.people.forEach(function (p) {
      var r = [p.name];
      week.forEach(function (d) {
        if (HS.isFriday(d)) r.push('راحة');
        else if (HS.worked(p, d)) r.push('حاضر');
        else if (HS.startOfDay(d) >= today) r.push('لسه');
        else r.push('غايب');
      });
      r.push(HS.countDays(p, week));
      r.push(HS.totalFor(p, week, data.settings));
      rows.push(r);
    });

    var totalRow = ['الإجمالي'];
    week.forEach(function () { totalRow.push(''); });
    totalRow.push('');
    totalRow.push(HS.grandTotal(data.people, week, data.settings));
    rows.push(totalRow);

    download('hair-week-' + HS.key(week[0]) + '.csv', toCsv(rows), 'text/csv;charset=utf-8', true);
    toast('CSV الأسبوع نزل');
  });

  $('exportMonth').addEventListener('click', function () {
    var month = HS.monthDates(new Date());
    var label = HS.MONTHS[month[0].getMonth()] + ' ' + month[0].getFullYear();
    var rows = [];
    rows.push(['هاير - شهر ' + label]);
    rows.push(['الاسم', 'أيام عادية', 'أيام سبت', 'إجمالي الأيام', 'الإجمالي (ج)']);

    data.people.forEach(function (p) {
      var normal = 0;
      var sat = 0;
      var total = 0;
      month.forEach(function (d) {
        if (HS.isFriday(d) || !HS.worked(p, d)) return;
        if (HS.isSaturday(d)) sat++; else normal++;
        total += HS.rateFor(p, d, data.settings);
      });
      rows.push([p.name, normal, sat, normal + sat, total]);
    });

    var sumNormal = 0, sumSat = 0, sumTotal = 0;
    data.people.forEach(function (p) {
      month.forEach(function (d) {
        if (HS.isFriday(d) || !HS.worked(p, d)) return;
        if (HS.isSaturday(d)) sumSat++; else sumNormal++;
        sumTotal += HS.rateFor(p, d, data.settings);
      });
    });
    rows.push(['الإجمالي', sumNormal, sumSat, sumNormal + sumSat, sumTotal]);

    download('hair-month-' + HS.key(month[0]).slice(0, 7) + '.csv', toCsv(rows), 'text/csv;charset=utf-8', true);
    toast('CSV الشهر نزل');
  });

  /* ---------- تغيير كلمة السر ---------- */
  $('pwForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var oldPw = $('pwOld').value.trim();
    var newPw = $('pwNew').value.trim();
    var newPw2 = $('pwNew2').value.trim();
    var errEl = $('pwErr');
    errEl.hidden = true;

    if (newPw.length < 4) { errEl.textContent = 'كلمة السر الجديدة لازم 4 حروف على الأقل'; errEl.hidden = false; return; }
    if (newPw !== newPw2) { errEl.textContent = 'كلمتين السر الجديدة مش زي بعض'; errEl.hidden = false; return; }

    sha(oldPw).then(function (oldHash) {
      if (oldHash !== data.admin.hash) {
        errEl.textContent = 'كلمة السر الحالية غلط';
        errEl.hidden = false;
        return;
      }
      return sha(newPw).then(function (hash) {
        data.admin = { hash: hash };
        HS.save(data);
        setSession(hash);
        $('pwOld').value = '';
        $('pwNew').value = '';
        $('pwNew2').value = '';
        toast('كلمة السر اتغيرت');
      });
    });
  });

  /* ---------- بداية ---------- */
  if (hasPassword() && getSession() === data.admin.hash) showPanel();
  else { showGate(); refreshIcons(); }
})();
