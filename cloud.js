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
        var a = Array.prototype.slice.call(arguments);
        rpc(String(k), a).then(function (r) { if (ok) ok(r); }, function (e) { if (bad) bad(e); else console.error(e); });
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
    '#cfAuth button.t{background:none;border:0;color:#cfe;font-size:14px;margin-top:12px;font-family:inherit;text-decoration:underline}#cfAuth .err{color:#ffb4b4;min-height:20px;margin-top:10px;font-size:13.5px}#cfAuth .ok{color:#b5f5cf}';
  function ui() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var d = document.createElement('div'); d.id = 'cfAuth';
    d.innerHTML = '<div class="c"><img src="cfs-emerald-512.png" alt=""><h1>Class Fees</h1><p id="cfaSub"></p>' +
      '<input id="cfaEmail" type="email" inputmode="email" autocomplete="username" placeholder="Email">' +
      '<input id="cfaPass" type="password" autocomplete="current-password" placeholder="Password">' +
      '<input id="cfaCode" type="text" inputmode="numeric" maxlength="6" placeholder="Code from the email" style="display:none">' +
      '<div class="err" id="cfaErr"></div><button class="b" id="cfaGo"></button>' +
      '<button class="t" id="cfaSwitch"></button><br><button class="t" id="cfaForgot">Forgot password?</button></div>';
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
  window.cfLogout = function () { post('/auth/logout', {}, tok()).then(function () {}, function () {}); setTok(''); location.reload(); };
  window.cfExport = function () {
    rpc('exportAll', []).then(function (r) {
      r.sheets.forEach(function (s, i) {
        var csv = s.rows.map(function (row) { return row.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
        setTimeout(function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'class-fees-' + s.name.replace(/[^A-Za-z0-9]+/g, '-') + '.csv'; document.body.appendChild(a); a.click(); a.remove(); }, i * 400);
      });
    }, function (e) { alert(e.message || e); });
  };
  if ('serviceWorker' in navigator && /^https:/.test(location.protocol)) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
})();
