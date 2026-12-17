/* Home Garden Lot units: US ⇄ UK/Metric toggle.
   Guides ship metric equivalents pre-rendered (hidden unless html[data-units=metric]), so switching never shifts layout.
   Calculator results are rendered by the tool scripts after input; this adds metric equivalents to them live. */
(function () {
  'use strict';
  var d = document, root = d.documentElement, KEY = 'hgl-units', OUT = '[data-out],.hgt-frost__out';

  function get() { return root.getAttribute('data-units') === 'metric' ? 'metric' : 'us'; }
  function set(u) {
    root.setAttribute('data-units', u);
    try { localStorage.setItem(KEY, u); } catch (e) {}
    d.querySelectorAll('[data-units-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', u === 'metric' ? 'true' : 'false');
      b.querySelector('[data-units-label]').textContent = u === 'metric' ? 'Metric' : 'US';
    });
    convertOutputs();
    d.dispatchEvent(new CustomEvent('hgl:units', { detail: u }));
  }

  d.querySelectorAll('[data-units-toggle]').forEach(function (b) {
    b.addEventListener('click', function () { set(get() === 'metric' ? 'us' : 'metric'); });
  });

  // value → [factor, metric unit]; cubic feet switch to litres below 35 cu ft (about 1 m³).
  var UNITS = [
    [/^(cu\.?\s?yd|cubic\s+yards?|yd³|yards?³)$/i, 0.764555, 'm³'],
    [/^(cu\.?\s?ft|cubic\s+(feet|foot)|ft³)$/i, 0.0283168, 'm³', 28.3168, 'L', 35],
    [/^(sq\.?\s?ft|square\s+(feet|foot)|ft²)$/i, 0.092903, 'm²'],
    [/^(sq\.?\s?yd|square\s+yards?|yd²)$/i, 0.836127, 'm²'],
    [/^(gal|gallons?)$/i, 3.78541, 'L'],
    [/^(lbs?|pounds?)$/i, 0.453592, 'kg'],
    [/^(tons?)$/i, 0.907185, 't'],
    [/^(acres?)$/i, 0.404686, 'ha'],
    [/^(in|inch|inches|")$/i, 2.54, 'cm'],
    [/^(ft|feet|foot|')$/i, 0.3048, 'm'],
    [/^(yd|yards?)$/i, 0.9144, 'm'],
    [/^°F$/i, 'F', '°C']
  ];
  var RE = /(\d[\d,]*(?:\.\d+)?)(?:\s?(?:–|-|to)\s?(\d[\d,]*(?:\.\d+)?))?\s?(cu\.?\s?yd|cubic\s+yards?|yd³|cu\.?\s?ft|cubic\s+(?:feet|foot)|ft³|sq\.?\s?ft|square\s+(?:feet|foot)|ft²|sq\.?\s?yd|square\s+yards?|gallons?|gal|pounds?|lbs?|tons?|acres?|inches|inch|in\b|feet|foot|ft\b|yards?|yd\b|°F)/gi;

  function round(n) {
    var a = Math.abs(n);
    var dp = a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3;
    return Number(n.toFixed(dp)).toLocaleString('en-GB');
  }
  function conv(v, unit) {
    for (var i = 0; i < UNITS.length; i++) {
      var u = UNITS[i];
      if (!u[0].test(unit)) continue;
      if (u[1] === 'F') return [round((v - 32) * 5 / 9), u[2]];
      if (u[5] && v < u[5]) return [round(v * u[3]), u[4]];
      return [round(v * u[1]), u[2]];
    }
    return null;
  }
  function metricText(text) {
    var out = [];
    text.replace(RE, function (m, a, b, unit) {
      var x = conv(parseFloat(a.replace(/,/g, '')), unit.trim());
      if (!x) return m;
      var y = b ? conv(parseFloat(b.replace(/,/g, '')), unit.trim()) : null;
      out.push((y ? x[0] + '–' + y[0] : x[0]) + ' ' + x[1]);
      return m;
    });
    return out.join(' · ');
  }

  // Calculator outputs (.hgt-stat__value and the math lines) get a metric line when Metric is on.
  function convertOutputs() {
    var metric = get() === 'metric';
    d.querySelectorAll(OUT.split(',').map(function (o) { return o + ' .hgt-stat__value'; }).join(',')).forEach(function (el) {
      var tag = el.querySelector('.hgl-u__live');
      if (!metric) { if (tag) tag.remove(); return; }
      if (tag) return;
      var t = metricText(el.textContent);
      if (!t) return;
      var s = d.createElement('span');
      s.className = 'hgl-u__live';
      s.textContent = '≈ ' + t;
      el.appendChild(s);
    });
  }
  var outs = d.querySelectorAll(OUT);
  if (outs.length && 'MutationObserver' in window) {
    var busy = false;
    var mo = new MutationObserver(function () {
      if (busy) return;
      busy = true;
      requestAnimationFrame(function () { convertOutputs(); busy = false; });
    });
    outs.forEach(function (o) { mo.observe(o, { childList: true, subtree: true }); });
  }
  set(get());
  window.hglUnits = { get: get, set: set, metricText: metricText };
})();
