/* Home Garden Lot compost calculator: area × depth → cu ft, cu yd, litres and bags. */
(function () {
  'use strict';
  var root = document.getElementById('hgl-cc');
  if (!root) return;
  var f = root.querySelector('form');
  var out = document.getElementById('hgl-cc-results');
  var hint = root.querySelector('[data-hint]');
  var num = function (n, dp) { return Number(n.toFixed(dp)).toLocaleString('en-US'); };

  function labels() {
    var m = f.sys.value === 'm';
    root.querySelector('[data-l=len]').textContent = 'Length (' + (m ? 'm' : 'ft') + ')';
    root.querySelector('[data-l=wid]').textContent = 'Width (' + (m ? 'm' : 'ft') + ')';
    root.querySelector('[data-l=dep]').textContent = (f.use.value === 'raised' ? 'Bed soil depth' : 'Compost depth') + ' (' + (m ? 'cm' : 'in') + ')';
    hint.hidden = f.use.value !== 'raised';
  }
  function setDepth() {
    var d = Number(f.use.options[f.use.selectedIndex].getAttribute('data-d'));
    f.dep.value = f.sys.value === 'm' ? Math.round(d * 2.54 * 10) / 10 : d;
  }
  function calc() {
    var m = f.sys.value === 'm';
    var L = parseFloat(f.len.value), W = parseFloat(f.wid.value), D = parseFloat(f.dep.value);
    if (!(L > 0 && W > 0 && D > 0)) { out.innerHTML = '<p class="hgl-cc__err">Enter a length, width and depth above zero.</p>'; return; }
    var areaFt = m ? L * W * 10.7639 : L * W;
    var depthFt = m ? D / 30.48 : D / 12;
    var cuft = areaFt * depthFt * (f.use.value === 'raised' ? 1 / 3 : 1);
    var bag = parseFloat(f.bag.value);
    var bagName = f.bag.options[f.bag.selectedIndex].text;
    out.innerHTML =
      '<p class="hgl-cc__big"><span>Compost needed:</span> ' + (m ? num(cuft * 0.0283168, 2) + ' m³ (' + num(cuft * 28.3168, 0) + ' L)' : num(cuft, 1) + ' cu ft (' + num(cuft / 27, 2) + ' cu yd)') + '</p>' +
      '<p><span>Bags:</span> ' + Math.ceil(cuft / bag) + ' × ' + bagName + '</p>' +
      '<p><span>Also:</span> ' + (m ? num(cuft, 1) + ' cu ft · ' + num(cuft / 27, 2) + ' cu yd' : num(cuft * 28.3168, 0) + ' L · ' + num(cuft * 0.0283168, 2) + ' m³') + '</p>' +
      '<p><span>Area:</span> ' + (m ? num(L * W, 1) + ' m²' : num(areaFt, 0) + ' sq ft') + '</p>' +
      '<p class="hgl-cc__math">Math: ' + (m ? num(L * W, 2) + ' m² × ' + num(D / 100, 3) + ' m' : num(areaFt, 1) + ' sq ft × ' + D + ' in ÷ 12') + (f.use.value === 'raised' ? ' × ⅓' : '') + ' = ' + (m ? num(cuft * 0.0283168, 3) + ' m³' : num(cuft, 2) + ' cu ft') + '. Buy about 10% extra for settling.</p>';
  }
  f.addEventListener('input', calc);
  f.sys.addEventListener('change', function () {
    var toM = f.sys.value === 'm';
    ['len', 'wid'].forEach(function (k) { var v = parseFloat(f[k].value); if (v > 0) f[k].value = Math.round((toM ? v * 0.3048 : v / 0.3048) * 100) / 100; });
    var d = parseFloat(f.dep.value);
    if (d > 0) f.dep.value = Math.round((toM ? d * 2.54 : d / 2.54) * 10) / 10;
    labels(); calc();
  });
  f.use.addEventListener('change', function () { setDepth(); labels(); calc(); });
  // Start in the reader's chosen units (header toggle).
  if (document.documentElement.getAttribute('data-units') === 'metric') { f.sys.value = 'm'; f.len.value = 3; f.wid.value = 3; setDepth(); }
  labels(); calc();
})();
