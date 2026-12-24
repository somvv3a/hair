/* هاير - الصفحة الرئيسية */
(function () {
  'use strict';

  var HS = window.HS;
  var M = window.Motion || null;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var EASE = [0.22, 0.61, 0.36, 1];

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
    list: $('peopleList'),
    empty: $('emptyState'),
    grandWeek: $('grandWeek'),
    grandMonth: $('grandMonth'),
    weekRange: $('weekRange'),
    weekNow: $('weekNow'),
    prev: $('prevWeek'),
    next: $('nextWeek'),
    defDay: $('defaultDay'),
    defSat: $('defaultSat'),
    toast: $('toast'),
    hint: $('listHint')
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
      /* أمان: لو الحركة اتقطعت لأي سبب، الكروت تفضل ظاهرة */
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

  /* ---------- حسابات ---------- */
  function viewStart() { return HS.addDays(HS.startOfWeek(new Date()), weekOffset * 7); }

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
    return HS.money(day) + ' / السبت ' + HS.money(sat);
  }

  function dayIndex(d) { return (d.getDay() + 1) % 7; }

  function statusOf(p, d, today) {
    if (HS.isFriday(d)) return 'rest';
    if (HS.worked(p, d)) return 'on';
    /* اليوم الحالي لسه ما خلصش، فمش بنحسبه غياب */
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
    head.setAttribute('aria-label', (p.name || 'بدون اسم') + ' - اعرض جدول الحضور');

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

    if (selected) card.appendChild(buildDetail(p, week, month, settings, today));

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

  /* ---------- الرسم ---------- */
  function render() {
    var start = viewStart();
    var week = HS.weekDates(start);
    var month = HS.monthDates(start);
    var settings = data.settings;
    var today = HS.startOfDay(new Date());

    animateNumber(els.grandWeek, HS.grandTotal(data.people, week, settings), !firstPaint);
    animateNumber(els.grandMonth, HS.grandTotal(data.people, month, settings), !firstPaint);

    var first = week[0];
    var last = week[6];
    els.weekRange.textContent = HS.fmtDate(first) + ' — ' + HS.fmtDate(last) + ' · ' + HS.MONTHS[first.getMonth()];

    els.weekNow.hidden = weekOffset === 0;
    els.next.disabled = weekOffset >= 0;
    els.next.classList.toggle('is-dim', weekOffset >= 0);
    els.prev.disabled = weekOffset <= -52;

    els.defDay.textContent = HS.money(settings.dayRate);
    els.defSat.textContent = HS.money(settings.satRate);

    if (els.hint) els.hint.hidden = data.people.length === 0;

    els.list.innerHTML = '';
    els.empty.hidden = data.people.length > 0;

    if (selectedId && !data.people.some(function (p) { return p.id === selectedId; })) selectedId = null;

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

  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { els.toast.hidden = true; }, 2200);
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

  els.list.addEventListener('click', function (e) {
    var target = e.target;

    var chip = target.closest ? target.closest('.day[data-id]') : null;
    if (chip) {
      toggleDay(chip.getAttribute('data-id'), chip.getAttribute('data-date'));
      return;
    }

    var row = target.closest ? target.closest('tr[data-id]') : null;
    if (row) {
      var d = HS.parseKey(row.getAttribute('data-date'));
      if (!HS.isFriday(d)) toggleDay(row.getAttribute('data-id'), row.getAttribute('data-date'));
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

  /* لو البيانات اتغيرت في تابة تانية (الأدمن مثلاً) */
  window.addEventListener('storage', function (e) {
    if (e.key !== HS.KEY) return;
    data = HS.load();
    render();
  });

  render();
})();
