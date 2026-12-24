/* هاير - البيانات والحسابات */
(function (global) {
  'use strict';

  var KEY = 'hair_v1';

  var DAY_NAMES = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  var DAY_LETTERS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function key(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  function parseKey(k) {
    var p = String(k).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  function addDays(d, n) {
    var x = startOfDay(d);
    x.setDate(x.getDate() + n);
    return x;
  }

  function isFriday(d) { return d.getDay() === 5; }
  function isSaturday(d) { return d.getDay() === 6; }

  /* الأسبوع يبدأ السبت */
  function startOfWeek(d) {
    var x = startOfDay(d);
    var back = (x.getDay() + 1) % 7;
    return addDays(x, -back);
  }

  function weekDates(d) {
    var s = startOfWeek(d);
    var out = [];
    for (var i = 0; i < 7; i++) out.push(addDays(s, i));
    return out;
  }

  function monthDates(d) {
    var cur = new Date(d.getFullYear(), d.getMonth(), 1);
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    var out = [];
    while (cur <= last) { out.push(new Date(cur.getFullYear(), cur.getMonth(), cur.getDate())); cur = addDays(cur, 1); }
    return out;
  }

  function fmtDate(d) { return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1); }
  function fmtDateLong(d) { return d.getDate() + ' ' + MONTHS[d.getMonth()]; }

  function blank() {
    return { v: 1, admin: null, settings: { dayRate: 250, satRate: 350 }, people: [] };
  }

  function numOr(v, fallback) {
    return (typeof v === 'number' && isFinite(v) && v >= 0) ? v : fallback;
  }

  function load() {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { data = null; }
    return normalize(data);
  }

  /* يظبط أي شكل بيانات جاي من التخزين أو من ملف نسخة احتياطية */
  function normalize(input) {
    var data = input;
    if (!data || typeof data !== 'object' || Array.isArray(data)) data = blank();
    if (!data.settings || typeof data.settings !== 'object') data.settings = { dayRate: 250, satRate: 350 };
    data.settings.dayRate = numOr(data.settings.dayRate, 250);
    data.settings.satRate = numOr(data.settings.satRate, 350);
    if (!Array.isArray(data.people)) data.people = [];
    data.people = data.people.filter(function (p) { return p && typeof p === 'object'; });
    data.people.forEach(function (p) {
      if (!p.id) p.id = uid();
      if (typeof p.name !== 'string') p.name = '';
      if (!p.days || typeof p.days !== 'object' || Array.isArray(p.days)) p.days = {};
      p.dayRate = (p.dayRate === null || p.dayRate === undefined) ? null : numOr(p.dayRate, null);
      p.satRate = (p.satRate === null || p.satRate === undefined) ? null : numOr(p.satRate, null);
    });
    if (!data.admin || typeof data.admin !== 'object' || !data.admin.hash) data.admin = null;
    data.v = 1;
    return data;
  }

  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { return false; }
  }

  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* سعر اليوم لشخص معين: الجمعة صفر، السبت سعره، والباقي سعر اليوم */
  function rateFor(person, d, settings) {
    if (isFriday(d)) return 0;
    if (isSaturday(d)) return numOr(person.satRate, settings.satRate);
    return numOr(person.dayRate, settings.dayRate);
  }

  function worked(person, d) { return !!person.days[key(d)]; }

  function totalFor(person, dates, settings) {
    var total = 0;
    dates.forEach(function (d) {
      if (!isFriday(d) && worked(person, d)) total += rateFor(person, d, settings);
    });
    return total;
  }

  function countDays(person, dates) {
    var n = 0;
    dates.forEach(function (d) { if (!isFriday(d) && worked(person, d)) n++; });
    return n;
  }

  function grandTotal(people, dates, settings) {
    return people.reduce(function (sum, p) { return sum + totalFor(p, dates, settings); }, 0);
  }

  function money(n) { return Number(n || 0).toLocaleString('en-US'); }

  global.HS = {
    KEY: KEY,
    DAY_NAMES: DAY_NAMES,
    DAY_LETTERS: DAY_LETTERS,
    MONTHS: MONTHS,
    key: key,
    parseKey: parseKey,
    startOfDay: startOfDay,
    addDays: addDays,
    isFriday: isFriday,
    isSaturday: isSaturday,
    startOfWeek: startOfWeek,
    weekDates: weekDates,
    monthDates: monthDates,
    fmtDate: fmtDate,
    fmtDateLong: fmtDateLong,
    blank: blank,
    load: load,
    normalize: normalize,
    save: save,
    uid: uid,
    rateFor: rateFor,
    worked: worked,
    totalFor: totalFor,
    countDays: countDays,
    grandTotal: grandTotal,
    money: money
  };
})(typeof window !== 'undefined' ? window : globalThis);
