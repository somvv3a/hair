/* هاير - لوحة الإدارة (الصفحة الوحيدة) */
(function () {
  'use strict';

  var HS = window.HS;
  var M = window.Motion || null;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var EASE = [0.22, 0.61, 0.36, 1];

  /* كلمة السر محفوظة كهاش SHA-256، النص نفسه مش موجود في الكود */
  var PW_HASH = '275a2af518c78dd1811df30eedbfbaae98348b7f788ad677764ad379b1bbde66';
  var SESSION_KEY = 'hair_admin_ok';

  var data = HS.load();
  var weekOffset = 0;
  var selectedId = null;
  var detailRange = 'week';
  var lastTap = null;
  var firstPaint = true;
  var animateList = false;
  var justOpened = false;
  var lenis = null;

  function $(id) { return document.getElementById(id); }

  var els = {
    gate: $('gate'),
    panel: $('panel'),
    grand: $('grand'),
    lockBtn: $('lockBtn'),
    gateForm: $('gateForm'),
    pw: $('pw'),
    gateErr: $('gateErr'),
    list: $('peopleList'),
    empty: $('emptyState'),
    hint: $('listHint'),
    grandWeek: $('grandWeek'),
    grandMonth: $('grandMonth'),
    weekRange: $('weekRange'),
    weekNow: $('weekNow'),
    prev: $('prevWeek'),
    next: $('nextWeek'),
    defDay: $('defaultDay'),
    defSat: $('defaultSat'),
    toast: $('toast')
  };

  /* ---------- تمرير ناعم ---------- */
  (function initScroll() {
    if (!window.Lenis || reduceMotion) return;
    try {
      lenis = new window.Lenis({ duration: 0.9, smoothWheel: true, smoothTouch: false, touchMultiplier: 1.5 });
      var raf = function (time) { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    } catch (e) { lenis = null; }
  })();

  function scrollTop() {
    if (lenis) lenis.scrollTo(0);
    else window.scrollTo(0, 0);
  }

  /* ---------- أيقونات ---------- */
  function iconEl(name) {
    var i = document.createElement('i');
    i.setAttribute('data-lucide', name);
    i.setAttribute('aria-hidden', 'true');
    return i;
  }

  function refreshIcons() {
    if (window.lucide && window.lucide.createIcons) {
      try { window.lucide.createIcons(); } catch (e) {}
    }
  }

  /* ---------- حركة ---------- */
  function animateCards() {
    if (!M || reduceMotion) return;
    var cards = els.list.querySelectorAll('.person');
    if (!cards.length) return;
    try {
      M.animate(cards, { opacity: [0, 1], y: [12, 0] }, { duration: 0.34, delay: M.stagger(0.05), ease: EASE });
      setTimeout(function () {
        Array.prototype.forEach.call(cards, function (c) {
          c.style.opacity = '';
          c.style.transform = '';
        });
      }, 800);
    } catch (e) {}
  }

  function animatePanel() {
    if (!M || reduceMotion) return;
    var cards = els.panel.querySelectorAll('.card');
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

  function animateNumber(el, value, animateIt) {
    if (!el) return;
    var prev = Number(el.getAttribute('data-value') || 0);
    el.setAttribute('data-value', String(value));
    if (!animateIt || !M || reduceMotion || prev === value) {
      el.textContent = HS.money(value);
      return;
    }
    var state = { v: prev };
    try {
      M.animate(state, { v: value }, {
        duration: 0.55,
        ease: EASE,
        onUpdate: function () { el.textContent = HS.money(Math.round(state.v)); }
      });
    } catch (e) {
      el.textContent = HS.money(value);
    }
  }

  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { els.toast.hidden = true; }, 2200);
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

  function unlocked() {
    try { return sessionStorage.getItem(SESSION_KEY) === PW_HASH; } catch (e) { return false; }
  }

  function showGate() {
    els.gate.hidden = false;
    els.panel.hidden = true;
    els.grand.hidden = true;
    els.lockBtn.hidden = true;
    els.gateErr.hidden = true;
    els.pw.value = '';
    refreshIcons();
    setTimeout(function () { try { els.pw.focus(); } catch (e) {} }, 150);
  }

  function showPanel() {
    els.gate.hidden = true;
    els.panel.hidden = false;
    els.grand.hidden = false;
    els.lockBtn.hidden = false;
    renderSettings();
    render();
    refreshIcons();
    animatePanel();
  }

  els.gateForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var value = String(els.pw.value || '').trim();
    if (!value) { els.gateErr.textContent = 'اكتب كلمة السر'; els.gateErr.hidden = false; return; }
    sha(value).then(function (hash) {
      if (hash !== PW_HASH) {
        els.gateErr.textContent = 'كلمة السر غلط';
        els.gateErr.hidden = false;
        els.pw.value = '';
        try { els.pw.focus(); } catch (err) {}
        return;
      }
      try { sessionStorage.setItem(SESSION_KEY, PW_HASH); } catch (err) {}
      showPanel();
      toast('أهلاً بيك');
    });
  });

  els.lockBtn.addEventListener('click', function () {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    showGate();
  });

  /* ---------- حسابات ---------- */
  function cairoToday(now) {
    var parts = new Intl.DateTimeFormat('en', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric'
    }).formatToParts(now || new Date());
    var date = {};
    parts.forEach(function (part) {
      if (part.type !== 'literal') date[part.type] = Number(part.value);
    });
    return new Date(date.year, date.month - 1, date.day);
  }

  function viewStart() { return HS.addDays(HS.startOfWeek(cairoToday()), weekOffset * 7); }

  function daysWord(n) {
    if (n === 0) return 'مفيش أيام';
    if (n === 1) return 'يوم واحد';
    if (n === 2) return 'يومين';
    if (n <= 10) return n + ' أيام';
    return n + ' يوم';
  }

  function rateText(p, settings) {
    var day = p.dayRate === null ? settings.dayRate : p.dayRate;
    var sat = p.satRate === null ? settings.satRate : p.satRate;
    return 'اليوم ' + HS.money(day) + ' · السبت ' + HS.money(sat);
  }

  function dayIndex(d) { return (d.getDay() + 1) % 7; }

  function statusOf(p, d, today) {
    if (HS.isFriday(d)) return 'rest';
    if (HS.worked(p, d)) return 'on';
    if (HS.startOfDay(d) >= today) return 'future';
    return 'off';
  }

  /* ---------- كارت الشخص ---------- */
  function buildCard(p, week, month, settings, today) {
    var todayK = HS.key(today);
    var selected = selectedId === p.id;

    var card = document.createElement('article');
    card.className = 'person' + (selected ? ' is-selected' : '');
    card.setAttribute('data-id', p.id);

    var head = document.createElement('button');
    head.type = 'button';
    head.className = 'p-head';
    head.setAttribute('aria-expanded', selected ? 'true' : 'false');
    head.setAttribute('aria-label', (p.name || 'بدون اسم') + ' - اعرض الجدول والتعديل');

    var nameEl = document.createElement('div');
    nameEl.className = 'p-name';
    nameEl.textContent = p.name || 'بدون اسم';

    var moneyEl = document.createElement('div');
    moneyEl.className = 'p-money';
    var b = document.createElement('b');
    b.textContent = HS.money(HS.totalFor(p, week, settings));
    var unit = document.createElement('i');
    unit.textContent = 'ج';
    moneyEl.appendChild(b);
    moneyEl.appendChild(unit);

    var caret = document.createElement('span');
    caret.className = 'p-caret';
    caret.appendChild(iconEl('chevron-down'));

    head.appendChild(nameEl);
    head.appendChild(moneyEl);
    head.appendChild(caret);

    var meta = document.createElement('div');
    meta.className = 'p-meta';
    meta.textContent = daysWord(HS.countDays(p, week)) + ' · الشهر ' + HS.money(HS.totalFor(p, month, settings)) + ' ج · ' + rateText(p, settings);

    var grid = document.createElement('div');
    grid.className = 'days';

    week.forEach(function (d, idx) {
      var off = HS.isFriday(d);
      var on = !off && HS.worked(p, d);
      var k = HS.key(d);
      var el = document.createElement(off ? 'div' : 'button');

      el.className = 'day';
      if (off) el.className += ' is-off';
      if (on) el.className += ' is-on';
      if (HS.isSaturday(d)) el.className += ' is-sat';
      if (k === todayK) el.className += ' is-today';
      if (lastTap && lastTap.id === p.id && lastTap.date === k) el.className += ' pop';

      if (!off) {
        el.type = 'button';
        el.setAttribute('data-id', p.id);
        el.setAttribute('data-date', k);
        el.setAttribute('aria-pressed', on ? 'true' : 'false');
        el.setAttribute('aria-label', HS.DAY_NAMES[idx] + ' ' + HS.fmtDate(d) + (on ? ' - محسوب' : ' - مش محسوب'));
      } else {
        el.setAttribute('aria-label', HS.DAY_NAMES[idx] + ' راحة');
      }

      var dn = document.createElement('span');
      dn.className = 'd-name';
      dn.textContent = HS.DAY_LETTERS[idx];

      var num = document.createElement('span');
      num.className = 'd-num';
      num.textContent = String(d.getDate());

      el.appendChild(dn);
      el.appendChild(num);

      if (off) {
        var tag = document.createElement('span');
        tag.className = 'd-tag';
        tag.textContent = 'راحة';
        el.appendChild(tag);
      }

      grid.appendChild(el);
    });

    card.appendChild(head);
    card.appendChild(meta);
    card.appendChild(grid);

    if (selected) {
      card.appendChild(buildDetail(p, week, month, settings, today));
      card.appendChild(buildEdit(p));
    }

    return card;
  }

  /* ---------- جدول الحضور ---------- */
  function buildDetail(p, week, month, settings, today) {
    var wrap = document.createElement('div');
    wrap.className = 'detail';

    var seg = document.createElement('div');
    seg.className = 'seg';
    ['week', 'month'].forEach(function (range) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seg-btn' + (detailRange === range ? ' is-active' : '');
      btn.setAttribute('data-range', range);
      btn.textContent = range === 'week' ? 'الأسبوع' : 'الشهر';
      seg.appendChild(btn);
    });
    wrap.appendChild(seg);

    var dates = detailRange === 'week' ? week : month;
    var present = 0;
    var absent = 0;

    var scroll = document.createElement('div');
    scroll.className = 'table-scroll';
    scroll.setAttribute('data-lenis-prevent', '');

    var table = document.createElement('table');
    table.className = 'days-table';

    var thead = document.createElement('thead');
    var htr = document.createElement('tr');
    ['اليوم', 'التاريخ', 'الحالة', 'المبلغ'].forEach(function (label) {
      var th = document.createElement('th');
      th.textContent = label;
      htr.appendChild(th);
    });
    thead.appendChild(htr);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');
    var todayK = HS.key(today);

    dates.forEach(function (d) {
      var k = HS.key(d);
      var status = statusOf(p, d, today);
      var tr = document.createElement('tr');
      tr.setAttribute('data-id', p.id);
      tr.setAttribute('data-date', k);
      if (status === 'rest') tr.className = 'row-rest';
      if (k === todayK) tr.className += ' row-today';

      var cDay = document.createElement('td');
      cDay.className = 'c-day';
      cDay.textContent = HS.DAY_NAMES[dayIndex(d)];

      var cDate = document.createElement('td');
      cDate.className = 'c-date';
      cDate.textContent = HS.fmtDate(d);

      var cStatus = document.createElement('td');
      var badge = document.createElement('span');
      badge.className = 'badge ' + status;
      if (status === 'on') { badge.textContent = 'حاضر'; present++; }
      else if (status === 'off') { badge.textContent = 'غايب'; absent++; }
      else if (status === 'rest') { badge.textContent = 'راحة'; }
      else { badge.textContent = 'لسه'; }
      cStatus.appendChild(badge);

      var cMoney = document.createElement('td');
      cMoney.className = 'amt' + (status === 'on' ? '' : ' zero');
      cMoney.textContent = status === 'on' ? HS.money(HS.rateFor(p, d, settings)) + ' ج' : '—';

      tr.appendChild(cDay);
      tr.appendChild(cDate);
      tr.appendChild(cStatus);
      tr.appendChild(cMoney);
      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    scroll.appendChild(table);
    wrap.appendChild(scroll);

    var foot = document.createElement('div');
    foot.className = 'detail-foot';
    var left = document.createElement('span');
    left.textContent = 'حضر ' + daysWord(present) + ' · غاب ' + daysWord(absent);
    var right = document.createElement('span');
    right.innerHTML = 'الإجمالي <b>' + HS.money(HS.totalFor(p, dates, settings)) + ' ج</b>';
    foot.appendChild(left);
    foot.appendChild(right);
    wrap.appendChild(foot);

    var tip = document.createElement('p');
    tip.className = 'detail-tip';
    tip.textContent = 'دوس على أي يوم في الجدول تحوّله بين حاضر وغايب.';
    wrap.appendChild(tip);

    return wrap;
  }

  /* ---------- تعديل بيانات الشخص ---------- */
  function textField(label, value, cls) {
    var wrap = document.createElement('label');
    wrap.className = 'field';
    var span = document.createElement('span');
    span.textContent = label;
    var input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 40;
    input.className = cls;
    input.value = value === null || value === undefined ? '' : String(value);
    wrap.appendChild(span);
    wrap.appendChild(input);
    return wrap;
  }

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

  function buildEdit(p) {
    var wrap = document.createElement('div');
    wrap.className = 'edit';

    var h = document.createElement('h3');
    h.textContent = 'تعديل بيانات الشخص';
    wrap.appendChild(h);

    var grid = document.createElement('div');
    grid.className = 'edit-grid';
    grid.appendChild(textField('الاسم', p.name, 'js-name'));
    grid.appendChild(numField('يوم', p.dayRate, 'js-day', data.settings.dayRate));
    grid.appendChild(numField('سبت', p.satRate, 'js-sat', data.settings.satRate));
    wrap.appendChild(grid);

    var hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'سيب السعر فاضي لو هياخد السعر الافتراضي.';
    wrap.appendChild(hint);

    var actions = document.createElement('div');
    actions.className = 'edit-actions';
    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn-danger js-del';
    del.appendChild(iconEl('trash-2'));
    var delText = document.createElement('span');
    delText.textContent = 'احذف الشخص';
    del.appendChild(delText);
    actions.appendChild(del);
    wrap.appendChild(actions);

    return wrap;
  }

  /* ---------- الرسم ---------- */
  function render() {
    var start = viewStart();
    var week = HS.weekDates(start);
    var month = HS.monthDates(start);
    var settings = data.settings;
    var today = cairoToday();

    animateNumber(els.grandWeek, HS.grandTotal(data.people, week, settings), !firstPaint);
    animateNumber(els.grandMonth, HS.grandTotal(data.people, month, settings), !firstPaint);

    els.weekRange.textContent = HS.fmtDate(week[0]) + ' — ' + HS.fmtDate(week[6]) + ' · ' + HS.MONTHS[week[0].getMonth()];
    els.weekNow.hidden = weekOffset === 0;
    els.next.disabled = weekOffset >= 0;
    els.next.classList.toggle('is-dim', weekOffset >= 0);
    els.prev.disabled = weekOffset <= -52;

    els.defDay.textContent = HS.money(settings.dayRate);
    els.defSat.textContent = HS.money(settings.satRate);

    els.hint.hidden = data.people.length === 0;
    els.empty.hidden = data.people.length > 0;

    if (selectedId && !data.people.some(function (p) { return p.id === selectedId; })) selectedId = null;

    els.list.innerHTML = '';
    data.people.forEach(function (p) {
      els.list.appendChild(buildCard(p, week, month, settings, today));
    });

    refreshIcons();

    if (firstPaint || animateList) {
      animateCards();
      firstPaint = false;
      animateList = false;
    }

    if (justOpened) {
      var detail = els.list.querySelector('.person.is-selected .detail');
      if (detail) detail.classList.add('is-new');
      justOpened = false;
    }

    lastTap = null;
  }

  function renderSettings() {
    var d = $('setDay');
    var s = $('setSat');
    if (d) d.value = String(data.settings.dayRate);
    if (s) s.value = String(data.settings.satRate);
  }

  function findPerson(id) {
    var found = null;
    data.people.forEach(function (p) { if (p.id === id) found = p; });
    return found;
  }

  function toggleDay(id, dateKey) {
    var person = findPerson(id);
    if (!person) return;
    var d = HS.parseKey(dateKey);
    if (HS.isFriday(d)) return;

    if (person.days[dateKey]) delete person.days[dateKey];
    else person.days[dateKey] = 1;

    if (!HS.save(data)) { toast('المتصفح مش قادر يحفظ البيانات'); return; }

    lastTap = { id: id, date: dateKey };
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) {} }
    render();
  }

  /* ---------- أحداث القائمة ---------- */
  els.list.addEventListener('click', function (e) {
    var target = e.target;

    var del = target.closest ? target.closest('.js-del') : null;
    if (del) {
      var dcard = del.closest('.person');
      var dp = dcard ? findPerson(dcard.getAttribute('data-id')) : null;
      if (!dp) return;
      if (!confirm('تحذف ' + (dp.name || 'الشخص') + ' وكل أيامه؟ مفيش رجوع بعد كده.')) return;
      data.people = data.people.filter(function (p) { return p.id !== dp.id; });
      HS.save(data);
      render();
      toast('اتحذف');
      return;
    }

    var chip = target.closest ? target.closest('.day[data-id]') : null;
    if (chip) {
      toggleDay(chip.getAttribute('data-id'), chip.getAttribute('data-date'));
      return;
    }

    var row = target.closest ? target.closest('tr[data-id]') : null;
    if (row) {
      var rd = HS.parseKey(row.getAttribute('data-date'));
      if (!HS.isFriday(rd)) toggleDay(row.getAttribute('data-id'), row.getAttribute('data-date'));
      return;
    }

    var segBtn = target.closest ? target.closest('.seg-btn') : null;
    if (segBtn) {
      var range = segBtn.getAttribute('data-range');
      if (range && range !== detailRange) { detailRange = range; render(); }
      return;
    }

    var head = target.closest ? target.closest('.p-head') : null;
    if (head) {
      var card = head.closest('.person');
      var id = card ? card.getAttribute('data-id') : null;
      if (!id) return;
      selectedId = selectedId === id ? null : id;
      justOpened = selectedId !== null;
      render();
    }
  });

  function parseRate(raw) {
    var v = String(raw === null || raw === undefined ? '' : raw).trim();
    if (v === '') return null;
    var n = Number(v);
    if (!isFinite(n) || n < 0) return false;
    return Math.round(n);
  }

  els.list.addEventListener('change', function (e) {
    var card = e.target.closest ? e.target.closest('.person') : null;
    if (!card) return;
    var person = findPerson(card.getAttribute('data-id'));
    if (!person) return;

    if (e.target.classList.contains('js-name')) {
      var v = e.target.value.trim();
      if (!v) { e.target.value = person.name; toast('الاسم مينفعش يبقى فاضي'); return; }
      person.name = v;
      HS.save(data);
      render();
      toast('الاسم اتحدث');
      return;
    }

    if (e.target.classList.contains('js-day') || e.target.classList.contains('js-sat')) {
      var rate = parseRate(e.target.value);
      if (rate === false) { e.target.value = ''; toast('اكتب رقم صح'); return; }
      if (e.target.classList.contains('js-day')) person.dayRate = rate;
      else person.satRate = rate;
      HS.save(data);
      render();
      toast(rate === null ? 'رجع للسعر الافتراضي' : 'السعر اتحدث');
    }
  });

  /* ---------- إضافة شخص ---------- */
  $('addForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('newName').value.trim();
    if (!name) { toast('اكتب اسم الشخص'); return; }
    var day = parseRate($('newDay').value);
    var sat = parseRate($('newSat').value);
    if (day === false || sat === false) { toast('اكتب سعر صح أو سيبه فاضي'); return; }

    var newId = HS.uid();
    data.people.push({ id: newId, name: name, dayRate: day, satRate: sat, days: {} });
    HS.save(data);
    $('newName').value = '';
    $('newDay').value = '';
    $('newSat').value = '';
    render();
    toast('اتضاف: ' + name);
    var card = els.list.querySelector('.person[data-id="' + newId + '"]');
    if (card) {
      if (lenis) lenis.scrollTo(card, { offset: -90 });
      else if (card.scrollIntoView) card.scrollIntoView({ block: 'center' });
    }
    try { $('newName').focus(); } catch (err) {}
  });

  /* ---------- الأسعار الافتراضية ---------- */
  $('settingsForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var day = parseRate($('setDay').value);
    var sat = parseRate($('setSat').value);
    if (day === false || day === null || sat === false || sat === null) { toast('اكتب سعرين صح'); return; }
    data.settings.dayRate = day;
    data.settings.satRate = sat;
    HS.save(data);
    render();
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
      selectedId = null;
      renderSettings();
      render();
      toast('تم الاسترجاع');
    };
    reader.readAsText(file);
  });

  $('exportWeek').addEventListener('click', function () {
    var week = HS.weekDates(cairoToday());
    var rows = [];
    rows.push(['هاير - أسبوع من ' + HS.fmtDate(week[0]) + ' إلى ' + HS.fmtDate(week[6])]);
    var head = ['الاسم'];
    week.forEach(function (d, i) { head.push(HS.DAY_NAMES[i] + ' ' + HS.fmtDate(d)); });
    head.push('أيام الشغل');
    head.push('الإجمالي (ج)');
    rows.push(head);

    var today = cairoToday();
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
    var month = HS.monthDates(cairoToday());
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

  /* ---------- أسهم الأسبوع ---------- */
  els.prev.addEventListener('click', function () {
    if (weekOffset <= -52) return;
    weekOffset -= 1;
    animateList = true;
    render();
    scrollTop();
  });

  els.next.addEventListener('click', function () {
    if (weekOffset >= 0) return;
    weekOffset += 1;
    animateList = true;
    render();
    scrollTop();
  });

  els.weekNow.addEventListener('click', function () {
    weekOffset = 0;
    animateList = true;
    render();
  });

  /* لو البيانات اتغيرت في تابة تانية */
  window.addEventListener('storage', function (e) {
    if (e.key !== HS.KEY) return;
    data = HS.load();
    if (unlocked()) { renderSettings(); render(); }
  });

  /* ---------- بداية ---------- */
  if (unlocked()) showPanel();
  else showGate();
})();
