/* Sign-in for the sermon library.
 *
 * Loaded before every other script. It wraps fetch() so the pages did not have
 * to change: sermon data addresses go to the API, API calls carry the signed
 * pass, and calls made before sign-in wait until the password is accepted.
 * The real check is on the server (sermon-library/api/auth.py).
 */
(function () {
  'use strict';
  var LIVE_API = 'https://sermon-search-api-8fok.onrender.com';
  var API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    ? 'http://' + location.hostname + ':8000' : LIVE_API;
  var KEY = 'fellowship-pass';
  var realFetch = window.fetch.bind(window);
  var memory = null;      // used when the browser blocks storage
  var signingIn = null;   // one promise shared by every waiting call

  function getPass() {
    var pass = memory;
    try { pass = JSON.parse(localStorage.getItem(KEY)) || pass; } catch (e) { /* use memory */ }
    return pass && pass.token && pass.expires * 1000 > Date.now() ? pass.token : null;
  }
  function setPass(pass) {
    memory = pass;
    try {
      if (pass) localStorage.setItem(KEY, JSON.stringify(pass));
      else localStorage.removeItem(KEY);
    } catch (e) { /* memory still works for this page */ }
  }

  // Returns the API address for a call that needs the pass, or null.
  function protectedUrl(url) {
    var u = new URL(url, location.href);
    if (u.origin === location.origin) {
      if (u.pathname === '/assets/data/sermons_catalog.json') return API + '/data/catalog';
      if (u.pathname === '/assets/data/bible/bible_stats.json') return API + '/data/bible/stats';
      var book = u.pathname.match(/^\/assets\/data\/bible\/books\/([^/]+)\.json$/);
      return book ? API + '/data/bible/books/' + book[1] : null;
    }
    if (u.origin !== LIVE_API && u.origin !== API) return null;
    return API + u.pathname + u.search;
  }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' || input instanceof URL ? protectedUrl(String(input)) : null;
    if (!url) return realFetch(input, init);
    if (url === API + '/') return realFetch(url, init);   // open status page

    function send(token) {
      var options = Object.assign({}, init);
      options.headers = new Headers(options.headers || {});
      options.headers.set('Authorization', 'Bearer ' + token);
      return realFetch(url, options);
    }
    function signInAndSend() { return signIn().then(send); }

    var token = getPass();
    if (!token) return signInAndSend();
    return send(token).then(function (response) {
      if (response.status !== 401 || !response.headers.get('WWW-Authenticate')) return response;
      if (getPass() === token) setPass(null);   // password changed or pass expired
      return signInAndSend();
    });
  };

  function signIn() {
    var token = getPass();
    if (token) return Promise.resolve(token);
    if (!signingIn) {
      signingIn = new Promise(showForm).then(function (t) { signingIn = null; return t; });
    }
    return signingIn;
  }

  function showForm(done) {
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', function () { showForm(done); });
      return;
    }
    var gate = document.createElement('div');
    gate.className = 'gate';
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');
    gate.setAttribute('aria-labelledby', 'gate-title');
    gate.innerHTML =
      '<form class="gate-card">' +
      '<h1 id="gate-title">Fellowship sermon library</h1>' +
      '<p>Enter the church password. This device will stay signed in for 90 days.</p>' +
      '<label for="gate-password">Password</label>' +
      '<input id="gate-password" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required maxlength="200">' +
      '<label class="gate-show"><input type="checkbox"> Show password</label>' +
      '<p class="gate-message" role="alert"></p>' +
      '<button type="submit">Sign in</button>' +
      '<p class="gate-help" hidden><strong>Need the password?</strong> We would love to hear from you. ' +
      '<a target="_blank" rel="noopener">Contact the church</a> and include your name.</p>' +
      '<a class="gate-home" href="/">Back to the home page</a>' +
      '</form>';
    var contact = contactUrl();
    if (contact) {
      gate.querySelector('.gate-help a').href = contact;
      gate.querySelector('.gate-help').hidden = false;
    }
    var page = document.querySelector('.main-container');
    if (page) page.inert = true;
    document.body.appendChild(gate);
    document.documentElement.classList.add('gate-open');

    var input = gate.querySelector('#gate-password');
    var message = gate.querySelector('.gate-message');
    var button = gate.querySelector('button');
    gate.querySelector('.gate-show input').addEventListener('change', function () {
      input.type = this.checked ? 'text' : 'password';
    });
    input.focus();

    gate.querySelector('form').addEventListener('submit', function (event) {
      event.preventDefault();
      button.disabled = true;
      message.textContent = '';
      var slow = setTimeout(function () {
        message.textContent = 'Waking the library up. This can take a minute.';
      }, 4000);
      realFetch(API + '/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: input.value })
      }).then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (body) {
          if (!response.ok || !body.token) {
            throw new Error(typeof body.detail === 'string' ? body.detail : 'Something went wrong. Please try again.');
          }
          return body;
        });
      }, function () {
        throw new Error('Could not reach the library. Please try again in a minute.');
      }).then(function (pass) {
        clearTimeout(slow);
        setPass(pass);
        gate.remove();
        document.documentElement.classList.remove('gate-open');
        if (page) page.inert = false;
        done(pass.token);
      }).catch(function (error) {
        clearTimeout(slow);
        message.textContent = error.message;
        button.disabled = false;
        input.select();
      });
    });
  }

  function contactUrl() {
    var tag = document.querySelector('meta[name="contact-url"]');
    return tag ? tag.content.trim() : '';
  }
  document.addEventListener('DOMContentLoaded', function () {
    var contact = contactUrl();
    if (!contact) return;
    document.querySelectorAll('.site-contact').forEach(function (line) {
      line.querySelector('a').href = contact;
      line.hidden = false;
    });
  });

  // Forget the pass and everything this site kept on the device.
  window.siteSignOut = function () {
    setPass(null);
    try {
      localStorage.removeItem('fellowship-chat-v1');
      sessionStorage.clear();
    } catch (e) { /* nothing stored */ }
    location.href = '/';
  };

  // The home page is only a welcome, so it stays open. Every other page asks at once.
  if (location.pathname !== '/' && location.pathname !== '/index.html') signIn();
})();
