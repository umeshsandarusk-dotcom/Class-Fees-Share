/* Class Fees - Cloudflare connection.
   Makes the app talk to the Cloudflare server in the same way it used to talk to Apps Script (google.script.run),
   and adds the sign-in screen. Nothing else in the app is changed. */
(function () {
  var API = String(window.CF_CLOUD || '').replace(/\/+$/, '');
  var TK = 'cf_cloud_token', waiting = null;
  function tok() { try { return localStorage.getItem(TK) || ''; } catch (e) { return ''; } }
  function setTok(t) { try { if (t) localStorage.setItem(TK, t); else localStorage.removeItem(TK); } catch (e) {} }
  function post(path, body, token) {
    return fetch(API + path, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}), body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json(); });
  }
  function rpc(fn, args) {
    if (!API) return Promise.reject(new Error('The server link is missing. Open config.js and put the Cloudflare link in it.'));
    function go() {
      return post('/rpc', { fn: fn, args: args }, tok()).then(function (j) {
        if (j.ok) return j.result;
        if (j.auth) { setTok(''); return needLogin().then(go); }
        var e = new Error(j.error || 'Error'); e.server = true; throw e;
      }, function (e) { var er = new Error('NetworkError: ' + (e && e.message ? e.message : 'no connection')); throw er; });
    }
    if (!tok()) return needLogin().then(go);
    return go();
  }
  // same shape as google.script.run
  function makeRun(ok, bad) {
    return new Proxy({}, { get: function (t, k) {
      if (k === 'withSuccessHandler') return function (f) { return makeRun(f, bad); };
      if (k === 'withFailureHandler') return function (f) { return makeRun(ok, f); };
      if (k === 'withUserObject') return function () { return makeRun(ok, bad); };
      return function () {
        var a = Array.prototype.slice.call(arguments), fn = String(k), quiet = /^(markNoteSeen|logProblem|touch)/.test(fn);
        var read = /^(get|load|read|list|verify|check|ping|status)/i.test(fn);
        var msg = /^(add|create|new|submit|register|import)/i.test(fn) ? 'Created' : /^(delete|remove)/i.test(fn) ? 'Deleted' : 'Saved';
        var mine = false, tm = setTimeout(function () {
          try { if (!quiet && typeof showLoader === 'function' && !document.getElementById('loader').classList.contains('show')) { mine = true; showLoader(read ? 'Loading…' : 'Saving…'); } } catch (e) {}
        }, 250);
        function fin() { clearTimeout(tm); if (mine) { mine = false; try { hideLoader(); } catch (e) {} } }
        function tshow(t, kind) { setTimeout(function () { try { var el = document.getElementById('toast'); if (!quiet && typeof toast === 'function' && !(el && el.classList.contains('show'))) toast(t, kind); } catch (e) {} }, 80); }
        rpc(fn, a).then(function (r) { fin(); if (ok) ok(r); if (!read) tshow('✔ ' + msg, 'ok'); },
                        function (e) { fin(); if (bad) bad(e); else console.error(e); if (!read && !(e && e.auth)) tshow('✗ Could not save. Try again.', 'bad'); });
      };
    } });
  }
  window.google = { script: { run: makeRun(null, null) } };

  /* ---------- sign-in screen ---------- */
  var css = '#cfAuth{position:fixed;inset:0;z-index:900;display:none;align-items:center;justify-content:center;padding:22px;overflow:auto;background:radial-gradient(circle at 30% 15%,#1f6b4f,#07241b 70%);font-family:-apple-system,"SF Pro Display","Segoe UI",Roboto,sans-serif;color:#fff}' +
    '#cfAuth.show{display:flex}#cfAuth .c{width:100%;max-width:370px;text-align:center}#cfAuth img{width:96px;height:96px;border-radius:24px;box-shadow:0 14px 40px rgba(0,0,0,.35)}' +
    '#cfAuth h1{margin:14px 0 2px;font-size:28px}#cfAuth p{margin:0 0 16px;opacity:.85;font-size:14px;line-height:1.5}' +
    '#cfAuth input{width:100%;padding:14px;margin-top:10px;border-radius:14px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.28);color:#fff;font-size:16px;font-family:inherit}' +
    '#cfAuth input::placeholder{color:rgba(255,255,255,.55)}#cfAuth button.b{width:100%;margin-top:14px;padding:15px;border:0;border-radius:14px;background:#fff;color:#0a5a3a;font-weight:800;font-size:16px;font-family:inherit}' +
    '#cfAuth button.t{background:none;border:0;color:#cfe;font-size:14px;margin-top:12px;font-family:inherit;text-decoration:underline}#cfAuth .hs{margin-top:22px;padding:14px;border-radius:16px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);text-align:left}#cfAuth .hh{font-weight:800;font-size:14px;margin-bottom:8px}#cfAuth .hr{display:flex;gap:11px;align-items:center;font-size:13.5px;line-height:1.4;margin-top:8px;opacity:.95}#cfAuth .hr svg{width:24px;height:24px;flex:none}#cfAuth .hr i{font-style:normal}#cfAuth .err{color:#ffb4b4;min-height:20px;margin-top:10px;font-size:13.5px}#cfAuth .ok{color:#b5f5cf}';
  var APPLE = '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>';
  var DROID = '<svg viewBox="0 0 24 24" fill="#fff"><path d="M5.6 8a6.4 6.4 0 0 1 12.8 0z"/><path d="M6 9.2h12V17a1 1 0 0 1-1 1h-1v3a1.2 1.2 0 0 1-2.4 0v-3h-3.2v3a1.2 1.2 0 0 1-2.4 0v-3H7a1 1 0 0 1-1-1z"/><rect x="2.5" y="9.2" width="2.2" height="6.4" rx="1.1"/><rect x="19.3" y="9.2" width="2.2" height="6.4" rx="1.1"/><path d="M8.2 2.2 9.5 4.4M15.8 2.2 14.5 4.4" stroke="#fff" stroke-width="1" stroke-linecap="round" fill="none"/><circle cx="9.4" cy="5.3" r=".75" fill="#0a2e22"/><circle cx="14.6" cy="5.3" r=".75" fill="#0a2e22"/></svg>';
  function addHelp() {
    try { if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return ''; } catch (e) {}
    return '<div class="hs"><div class="hh">📲 Add to Home Screen</div>' +
      '<div class="hr">' + APPLE + '<span><b>iPhone</b> · Safari → Share <i>⬆︎</i> → Add to Home Screen</span></div>' +
      '<div class="hr">' + DROID + '<span><b>Android</b> · Chrome ⋮ → Add to Home screen</span></div></div>';
  }
  function ui() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var d = document.createElement('div'); d.id = 'cfAuth';
    d.innerHTML = '<div class="c"><img src="cfs-emerald-512.png" alt=""><h1>Class Fees</h1><p id="cfaSub"></p>' +
      '<input id="cfaEmail" type="email" inputmode="email" autocomplete="username" placeholder="Email">' +
      '<input id="cfaPass" type="password" autocomplete="current-password" placeholder="Password">' +
      '<input id="cfaCode" type="text" inputmode="numeric" maxlength="6" placeholder="Code from the email" style="display:none">' +
      '<div class="err" id="cfaErr"></div><button class="b" id="cfaGo"></button>' +
      '<button class="t" id="cfaSwitch"></button><br><button class="t" id="cfaForgot">Forgot password?</button>' + addHelp() + '</div>';
    document.body.appendChild(d);
  }
  var mode = 'in', after = null;
  function $(i) { return document.getElementById(i); }
  function paint() {
    var t = { in: ['Sign in to continue', 'Sign in', 'New here? Create an account'], up: ['Create your account. Then the owner will approve you.', 'Create account', 'I already have an account'],
              rs: ['Type the code that was emailed to you and choose a new password.', 'Save new password', 'Back to sign in'] }[mode];
    $('cfaSub').textContent = t[0]; $('cfaGo').textContent = t[1]; $('cfaSwitch').textContent = t[2];
    $('cfaCode').style.display = mode === 'rs' ? '' : 'none';
    $('cfaPass').placeholder = mode === 'rs' ? 'New password (6 or more)' : (mode === 'up' ? 'Password (6 or more)' : 'Password');
    $('cfaPass').autocomplete = mode === 'in' ? 'current-password' : 'new-password';
    $('cfaForgot').style.display = mode === 'in' ? '' : 'none';
    $('cfaErr').textContent = ''; $('cfaErr').className = 'err';
  }
  function msg(t, good) { $('cfaErr').textContent = t; $('cfaErr').className = 'err' + (good ? ' ok' : ''); }
  function done(j) { setTok(j.token); $('cfAuth').classList.remove('show'); var f = after; after = null; waiting = null; if (f) f(); }
  function needLogin() {
    if (waiting) return waiting;
    waiting = new Promise(function (res) {
      after = res;
      if (!$('cfAuth')) { ui(); wire(); }
      mode = 'in'; paint(); try { var s = document.getElementById('splash'); if (s) s.style.display = 'none'; } catch (e) {}
      $('cfAuth').classList.add('show');
    });
    return waiting;
  }
  function wire() {
    $('cfaSwitch').onclick = function () { mode = mode === 'in' ? 'up' : 'in'; paint(); };
    $('cfaForgot').onclick = function () {
      var e = $('cfaEmail').value.trim(); if (!e) { msg('Type your email first.'); return; }
      post('/auth/reset-request', { email: e }).then(function (j) { if (j.ok === false) msg(j.error); else { mode = 'rs'; paint(); msg('If this email is registered, a code was sent.', true); } }, function () { msg('No connection.'); });
    };
    $('cfaGo').onclick = function () {
      var e = $('cfaEmail').value.trim(), p = $('cfaPass').value;
      if (!e || !p) { msg('Type your email and password.'); return; }
      var path = mode === 'in' ? '/auth/login' : mode === 'up' ? '/auth/register' : '/auth/reset-confirm';
      $('cfaGo').disabled = true;
      post(path, { email: e, password: p, code: $('cfaCode').value }).then(function (j) { $('cfaGo').disabled = false; if (j.ok && j.token) done(j); else msg(j.error || 'Something went wrong.'); },
        function () { $('cfaGo').disabled = false; msg('No connection. Please try again.'); });
    };
  }
  /* ---------- first-time tour (4 short steps, shown once) ---------- */
  var TOUR = [['📚', 'Dashboard', 'ළමයි add කරලා මාසෙන් මාස ගෙවීම් එක බැල්මකින් බලන්න.'], ['💰', 'Collect', 'ගෙවපු ගමන් ළමයා තෝරලා ගෙවීම සටහන් කරන්න.'], ['✅', 'Attend', 'පන්තිය තියෙන දවසේ ආපු අය tick කරන්න.'], ['📊', 'Analysis', 'ගෙවන්නේ නැති අය බලලා WhatsApp reminder එක යවන්න.']];
  var ti = 0;
  function tourBox() {
    var ov = document.getElementById('cfTour');
    if (!ov) {
      var st = document.createElement('style');
      st.textContent = '#cfTour{position:fixed;inset:0;z-index:850;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.6)}#cfTour .b{width:100%;max-width:340px;background:var(--surface,#0c3226);color:var(--text,#fff);border:1px solid var(--border,#1f5a43);border-radius:22px;padding:24px 20px;text-align:center;font-family:inherit}#cfTour .e{font-size:44px}#cfTour h3{margin:8px 0 6px;font-size:20px}#cfTour p{margin:0 0 16px;line-height:1.55;font-size:15px;opacity:.9}#cfTour .d{display:flex;justify-content:center;gap:6px;margin-bottom:14px}#cfTour .d i{width:7px;height:7px;border-radius:50%;background:rgba(128,128,128,.4)}#cfTour .d i.on{background:var(--accent,#4fe0a0)}#cfTour button{width:100%;padding:13px;border:0;border-radius:13px;font-weight:800;font-size:15px;font-family:inherit;background:var(--accent,#4fe0a0);color:#06231a}#cfTour button.s{background:none;color:var(--muted,#9ab);font-weight:500;margin-top:6px;padding:8px}';
      document.head.appendChild(st);
      ov = document.createElement('div'); ov.id = 'cfTour'; document.body.appendChild(ov);
    }
    return ov;
  }
  function tourShow() {
    var ov = tourBox(), t = TOUR[ti], last = ti === TOUR.length - 1;
    ov.innerHTML = '<div class="b"><div class="e">' + t[0] + '</div><h3>' + t[1] + '</h3><p>' + t[2] + '</p><div class="d">' + TOUR.map(function (x, i) { return '<i' + (i === ti ? ' class="on"' : '') + '></i>'; }).join('') + '</div><button id="cfTn">' + (last ? 'ඇරඹෙමු 🚀' : 'ඊළඟට') + '</button>' + (last ? '' : '<button class="s" id="cfTs">Skip</button>') + '</div>';
    document.getElementById('cfTn').onclick = function () { if (last) tourEnd(); else { ti++; tourShow(); } };
    var sk = document.getElementById('cfTs'); if (sk) sk.onclick = tourEnd;
  }
  function tourEnd() { try { localStorage.setItem('cf_tour_done', '1'); } catch (e) {} var ov = document.getElementById('cfTour'); if (ov) ov.remove(); }
  window.cfTour = function () { ti = 0; tourShow(); };
  (function wait() {
    var done = false; try { done = !!localStorage.getItem('cf_tour_done'); } catch (e) {}
    if (done) return;
    var n = 0, iv = setInterval(function () {
      if (++n > 400) { clearInterval(iv); return; }
      var lock = document.getElementById('lock'), sp = document.getElementById('splash'), reg = document.getElementById('reg'), gate = document.getElementById('gate'), au = document.getElementById('cfAuth');
      var ready = tok() && lock && lock.classList.contains('hidden') && (!sp || sp.classList.contains('gone') || sp.style.display === 'none') &&
        !(reg && reg.classList.contains('show')) && !(gate && gate.classList.contains('show')) && !(au && au.classList.contains('show')) && document.getElementById('tbl');
      if (ready) { clearInterval(iv); window.cfTour(); }
    }, 900);
  })();
  window.cfLogout = function () { post('/auth/logout', {}, tok()).then(function () {}, function () {}); setTok(''); location.reload(); };
  /* ---------- my data: view like a spreadsheet, download Excel, save as PDF ---------- */
  var BK = null, BKI = 0;
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function cell(v) { if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)) return v.slice(0, 10); return v == null ? '' : v; }
  function clean(rows) {
    var R = rows.map(function (r) { return r.map(cell); }), w = 0;
    R.forEach(function (r) { for (var i = r.length; i > 0; i--) if (String(r[i - 1]) !== '') { if (i > w) w = i; break; } });
    R = R.map(function (r) { return r.slice(0, w); });
    while (R.length && R[R.length - 1].every(function (x) { return String(x) === ''; })) R.pop();
    return R;
  }
  function tbl(rows) {
    if (!rows.length) return '<div style="padding:18px;opacity:.7">Empty</div>';
    var h = '<table><thead><tr><th class="rn"></th>' + rows[0].map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
    for (var i = 1; i < rows.length; i++) h += '<tr><td class="rn">' + i + '</td>' + rows[i].map(function (x) { return '<td' + (typeof x === 'number' ? ' class="n"' : '') + '>' + esc(x) + '</td>'; }).join('') + '</tr>';
    return h + '</tbody></table>';
  }
  function bkCss() {
    if (document.getElementById('cfBkCss')) return;
    var st = document.createElement('style'); st.id = 'cfBkCss';
    st.textContent = '#cfBk{position:fixed;inset:0;z-index:880;display:flex;flex-direction:column;background:var(--bg,#06231a);color:var(--text,#fff);font-family:inherit}' +
      '#cfBk .top{display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 12px 8px}#cfBk .top b{flex:1;font-size:17px}' +
      '#cfBk .bt{padding:9px 12px;border-radius:11px;border:1px solid var(--border,#1f5a43);background:var(--surface,#0c3226);color:var(--text,#fff);font-weight:700;font-size:13.5px;font-family:inherit}#cfBk .bt.p{background:var(--accent,#4fe0a0);color:#06231a;border-color:transparent}' +
      '#cfBk .tabs{display:flex;gap:6px;padding:0 12px 8px;overflow-x:auto}#cfBk .tabs button{white-space:nowrap;padding:8px 13px;border-radius:10px;border:1px solid var(--border,#1f5a43);background:var(--surface,#0c3226);color:var(--muted,#9ab);font-weight:700;font-size:13px;font-family:inherit}#cfBk .tabs button.on{background:var(--accent,#4fe0a0);color:#06231a;border-color:transparent}' +
      '#cfBk .sc{flex:1;overflow:auto;margin:0 12px calc(12px + env(safe-area-inset-bottom));border:1px solid var(--border,#1f5a43);border-radius:12px;background:var(--surface,#0c3226)}' +
      '#cfBk table{border-collapse:collapse;font-size:13px;min-width:100%}#cfBk th,#cfBk td{border:1px solid var(--border,#1f5a43);padding:6px 9px;white-space:nowrap;text-align:left}#cfBk th{position:sticky;top:0;background:var(--surface-2,#124033);font-weight:800;z-index:1}#cfBk td.n{text-align:right}#cfBk .rn{position:sticky;left:0;background:var(--surface-2,#124033);color:var(--muted,#9ab);text-align:center;min-width:32px;font-size:11px}#cfBk th.rn{z-index:2}' +
      '#cfBk .pr{display:none}@media print{body>*:not(#cfBk){display:none!important}#cfBk{position:static!important;display:block!important;background:#fff!important;color:#000!important}#cfBk .top,#cfBk .tabs,#cfBk .sc{display:none!important}#cfBk .pr{display:block}#cfBk .pr h2{font:700 15px sans-serif;margin:14px 0 6px;color:#000}#cfBk .pr table{font-size:10px;color:#000;page-break-after:always;width:100%}#cfBk .pr th,#cfBk .pr td{border:1px solid #999;padding:3px 5px;background:#fff!important;color:#000!important;position:static!important}#cfBk .pr th{background:#eee!important}}@page{size:landscape;margin:10mm}';
    document.head.appendChild(st);
  }
  function bkPaint() {
    var ov = document.getElementById('cfBk'); if (!ov || !BK) return;
    ov.querySelector('.tabs').innerHTML = BK.map(function (x, i) { return '<button class="' + (i === BKI ? 'on' : '') + '" data-i="' + i + '">' + esc(x.name) + ' · ' + Math.max(0, x.rows.length - 1) + '</button>'; }).join('');
    ov.querySelector('.sc').innerHTML = tbl(BK[BKI].rows);
    ov.querySelectorAll('.tabs button').forEach(function (b) { b.onclick = function () { BKI = +b.getAttribute('data-i'); bkPaint(); }; });
  }
  function csvOf(rows) { return rows.map(function (row) { return row.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(','); }).join('\n'); }
  function dl(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  function bkExcel() {
    function go() {
      try {
        var wb = XLSX.utils.book_new();
        BK.forEach(function (x) { XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(x.rows), x.name.replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31) || 'Sheet'); });
        XLSX.writeFile(wb, 'Class-Fees-' + new Date().toISOString().slice(0, 10) + '.xlsx');
        if (typeof toast === 'function') toast('✔ Excel file saved', 'ok');
      } catch (e) { csv(); }
    }
    function csv() { BK.forEach(function (x, i) { setTimeout(function () { dl(new Blob(['\ufeff' + csvOf(x.rows)], { type: 'text/csv' }), 'class-fees-' + x.name.replace(/[^A-Za-z0-9]+/g, '-') + '.csv'); }, i * 400); }); if (typeof toast === 'function') toast('✔ Saved as CSV (opens in Excel)', 'ok'); }
    if (window.XLSX) return go();
    var sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; sc.onload = go; sc.onerror = csv; document.head.appendChild(sc);
  }
  window.cfExport = function () {
    if (typeof showLoader === 'function') showLoader('Loading…');
    rpc('exportAll', []).then(function (r) {
      if (typeof hideLoader === 'function') hideLoader();
      BK = r.map(function (s) { return { name: s.name === 'Sheet1' ? 'Students' : s.name, rows: clean(s.rows) }; }).filter(function (s) { return s.rows.length; }); BKI = 0;
      if (!BK.length) { alert('No data yet.'); return; }
      bkCss(); var ov = document.getElementById('cfBk'); if (ov) ov.remove();
      ov = document.createElement('div'); ov.id = 'cfBk';
      ov.innerHTML = '<div class="top"><b>📊 My data</b><button class="bt p" id="bkX">⬇ Excel</button><button class="bt" id="bkP">📄 PDF</button><button class="bt" id="bkC">✕</button></div><div class="tabs"></div><div class="sc"></div><div class="pr">' +
        BK.map(function (x) { return '<h2>Class Fees · ' + esc(x.name) + ' · ' + new Date().toISOString().slice(0, 10) + '</h2>' + tbl(x.rows); }).join('') + '</div>';
      document.body.appendChild(ov); bkPaint();
      document.getElementById('bkC').onclick = function () { ov.remove(); };
      document.getElementById('bkX').onclick = bkExcel;
      document.getElementById('bkP').onclick = function () { if (typeof toast === 'function') toast('Choose "Save as PDF" / Print', 'ok'); setTimeout(function () { window.print(); }, 400); };
    }, function (e) { if (typeof hideLoader === 'function') hideLoader(); alert(e.message || e); });
  };
  if ('serviceWorker' in navigator && /^https:/.test(location.protocol)) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
})();
