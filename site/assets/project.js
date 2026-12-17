/* Home Garden Lot project list: "Save to My Project List" + "Embed this calculator" on tool pages,
   the frost-date reminder sign-up, and the /project-list/ page (review, print, CSV). Stored in localStorage only. */
(function () {
  'use strict';
  var d = document, KEY = 'hgl-project', MAX = 60;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); return true; } catch (e) { return false; } }
  function track(name, p) { if (window.gtag) window.gtag('event', name, p || {}); }
  function updateCount() {
    var n = load().length;
    d.querySelectorAll('[data-project-count]').forEach(function (el) { el.textContent = n ? String(n) : ''; el.hidden = !n; });
  }

  // ---------- Tool pages ----------
  var bar = d.querySelector('[data-hgl-toolbar]');
  if (bar) {
    var calc = bar.previousElementSibling && bar.previousElementSibling.matches('.hgt-card') ? bar.previousElementSibling : d.querySelector('main .hgt-card');
    var out = calc && calc.querySelector('[data-out], .hgt-frost__out');
    // Older calculators: the visible results box (id ending in "result(s)").
    var legacyOut = function () {
      var c = [].filter.call(d.querySelectorAll('#hgl-post-body [id$=results], #hgl-post-body [id$=result], #hgl-post-body [id$=Content]'), function (el) { return el.offsetParent && el.textContent.trim(); });
      return c[0] || null;
    };
    var saveBtn = bar.querySelector('[data-save]');
    var msg = bar.querySelector('[data-msg]');
    var title = (d.querySelector('h1') || {}).textContent || d.title;

    var snapshot = function () {
      if (!calc) out = legacyOut();
      if (!out || out.hidden || !out.offsetParent) return null;
      var lines = [];
      out.querySelectorAll('.hgt-stat').forEach(function (s) {
        var l = s.querySelector('.hgt-stat__label'), v = s.querySelector('.hgt-stat__value');
        if (!l || !v) return;
        var c = v.cloneNode(true);
        c.querySelectorAll('.hgl-u__live').forEach(function (x) { x.remove(); });
        lines.push([l.textContent.trim(), c.textContent.replace(/\s+/g, ' ').trim()]);
      });
      if (!lines.length) {
        (out.innerText || out.textContent).split(/\n+/).map(function (t) { return t.replace(/\s+/g, ' ').trim(); })
          .filter(function (t) { return t && t.length < 160 && /\d/.test(t); }).slice(0, 10)
          .forEach(function (t) { var m = t.match(/^([^:]{2,60}):\s*(.+)$/); lines.push(m ? [m[1], m[2]] : ['Result', t]); });
      }
      var form = calc ? calc.querySelector('form') : null;
      var inputs = [];
      if (form) form.querySelectorAll('input, select').forEach(function (f) {
        if (f.type === 'hidden' || f.type === 'checkbox' && !f.checked) return;
        var lab = f.closest('label');
        var lab2 = f.id && d.querySelector('label[for="' + f.id + '"]');
        var name = lab && lab.querySelector('span') ? lab.querySelector('span').textContent.trim() : lab2 ? lab2.textContent.trim() : f.name || f.placeholder || 'Input';
        var val = f.tagName === 'SELECT' ? f.options[f.selectedIndex].text : f.value;
        if (val !== '') inputs.push([name, val]);
      });
      return lines.length ? { id: Date.now(), tool: title.trim(), url: location.pathname, at: new Date().toISOString(), results: lines, inputs: inputs.slice(0, 12), note: '' } : null;
    };
    var flash = function (t, ok) {
      msg.innerHTML = t;
      msg.className = 'hgl-toolbar__msg' + (ok ? ' is-ok' : ' is-err');
    };
    if (saveBtn) saveBtn.addEventListener('click', function () {
      var snap = snapshot();
      if (!snap) { flash('Run the calculator first, then save the result.', false); return; }
      var list = load();
      list.unshift(snap);
      if (save(list)) {
        flash('Saved. <a href="/project-list/">View my project list (' + list.length + ')</a>', true);
        updateCount();
        track('project_save', { tool: snap.tool });
      } else flash('Your browser blocked saving (private mode?).', false);
    });

    var embedBtn = bar.querySelector('[data-embed]');
    var dlg = d.querySelector('[data-embed-dialog]');
    if (embedBtn && dlg) {
      var ta = dlg.querySelector('textarea');
      embedBtn.addEventListener('click', function () {
        if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
        ta.focus(); ta.select();
        track('embed_open', { tool: title.trim() });
      });
      dlg.querySelector('[data-copy]').addEventListener('click', function (e) {
        var b = e.currentTarget;
        var ok = function () { b.textContent = 'Copied!'; track('embed_copy', { tool: title.trim() }); };
        if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(ok, function () { ta.select(); d.execCommand('copy'); ok(); });
        else { ta.select(); d.execCommand('copy'); ok(); }
      });
      dlg.querySelector('[data-close]').addEventListener('click', function () { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); });
    }
  }

  // ---------- Frost / planting reminder sign-up ----------
  var rem = d.querySelector('[data-reminder]');
  if (rem) {
    var st = rem.querySelector('[data-status]');
    var zipIn = rem.querySelector('input[name=zip]');
    var pageZip = d.querySelector('#hgt-zip, main .hgt-card input[inputmode=numeric][maxlength="5"]');
    if (pageZip && pageZip !== zipIn) pageZip.addEventListener('change', function () { if (!zipIn.value) zipIn.value = pageZip.value; });
    rem.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!rem.reportValidity()) return;
      if (!rem.action || /#$/.test(rem.getAttribute('action') || '#')) { st.textContent = 'Reminders open soon. Bookmark this page and check back.'; return; }
      var b = rem.querySelector('button');
      b.disabled = true;
      fetch(rem.action, { method: 'POST', body: new FormData(rem), headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (j) {
          if (j && j.success === false) throw new Error();
          rem.innerHTML = '<p class="hgl-remind__done">You’re on the list. We’ll email you before your frost dates. Unsubscribe any time.</p>';
          track('reminder_signup', { page: location.pathname });
        })
        .catch(function () { st.textContent = 'Could not sign you up. Please try again.'; b.disabled = false; });
    });
  }

  // ---------- /project-list/ page ----------
  var page = d.querySelector('[data-project-page]');
  if (page) {
    var listEl = page.querySelector('[data-list]');
    var render = function () {
      var list = load();
      page.querySelector('[data-empty]').hidden = !!list.length;
      page.querySelector('[data-actions]').hidden = !list.length;
      listEl.innerHTML = list.map(function (it) {
        return '<li class="hgl-plist__item" data-id="' + it.id + '"><div class="hgl-plist__head"><a class="hgl-plist__tool" href="' + esc(it.url) + '">' + esc(it.tool) + '</a>' +
          '<time datetime="' + esc(it.at) + '">' + esc(new Date(it.at).toLocaleDateString()) + '</time></div>' +
          '<dl class="hgl-plist__res">' + it.results.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>' +
          (it.inputs && it.inputs.length ? '<p class="hgl-plist__in">' + it.inputs.map(function (r) { return esc(r[0]) + ': ' + esc(r[1]); }).join(' · ') + '</p>' : '') +
          '<label class="hgl-plist__note"><span class="hgl-sr">Note</span><input type="text" maxlength="120" placeholder="Add a note (store, colour, room…)" value="' + esc(it.note) + '" data-note></label>' +
          '<button type="button" class="hgl-plist__del" data-del>Remove</button></li>';
      }).join('');
      updateCount();
    };
    listEl.addEventListener('click', function (e) {
      if (!e.target.matches('[data-del]')) return;
      var id = Number(e.target.closest('[data-id]').getAttribute('data-id'));
      save(load().filter(function (x) { return x.id !== id; }));
      render();
    });
    listEl.addEventListener('change', function (e) {
      if (!e.target.matches('[data-note]')) return;
      var id = Number(e.target.closest('[data-id]').getAttribute('data-id'));
      var list = load();
      list.forEach(function (x) { if (x.id === id) x.note = e.target.value.slice(0, 120); });
      save(list);
    });
    page.querySelector('[data-print]').addEventListener('click', function () { track('project_print'); window.print(); });
    page.querySelector('[data-clear]').addEventListener('click', function () {
      if (window.confirm('Remove every saved item?')) { save([]); render(); }
    });
    page.querySelector('[data-csv]').addEventListener('click', function () {
      var q = function (s) { return '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; };
      var rows = [['Tool', 'Item', 'Amount', 'Inputs', 'Note', 'Saved', 'Page']];
      load().forEach(function (it) {
        it.results.forEach(function (r) {
          rows.push([it.tool, r[0], r[1], (it.inputs || []).map(function (x) { return x[0] + ': ' + x[1]; }).join('; '), it.note, it.at.slice(0, 10), location.origin + it.url]);
        });
      });
      var blob = new Blob(['\ufeff' + rows.map(function (r) { return r.map(q).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var a = d.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'home-garden-lot-shopping-list.csv';
      d.body.appendChild(a); a.click(); a.remove();
      track('project_csv');
    });
    render();
  }
  updateCount();
})();
