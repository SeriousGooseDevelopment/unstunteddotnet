/* =====================================================================
   Shared Firebase Auth client — same project as unstuntedsfx.net, so an
   editor's existing account works here too. Loads the Firebase compat
   SDK itself (pages just need this one script tag), exposes a small
   promise-based API on window.USFXAuth, and gives pages an authFetch()
   helper that attaches a fresh ID token to same-origin /api/* calls.
   ===================================================================== */
(function (global) {
  'use strict';

  var FIREBASE_CONFIG = {
    apiKey: 'AIzaSyDsm_6T2RBP_WzRUt0QZIYtknhPWnc_fzo',
    authDomain: 'unstuntedsfx-82eb1.firebaseapp.com',
    projectId: 'unstuntedsfx-82eb1',
    appId: '1:10385263633:web:b8b81ec48d854be26335b0',
  };
  var SDK_VERSION = '10.12.0';

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.async = false;
      s.onload = resolve; s.onerror = function () { reject(new Error('Failed to load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function loadFirebase() {
    if (global.firebase && global.firebase.auth) return Promise.resolve();
    return loadScript('https://www.gstatic.com/firebasejs/' + SDK_VERSION + '/firebase-app-compat.js')
      .then(function () { return loadScript('https://www.gstatic.com/firebasejs/' + SDK_VERSION + '/firebase-auth-compat.js'); });
  }

  var currentUser = null;
  var readyResolve;
  var ready = new Promise(function (res) { readyResolve = res; });
  var changeListeners = [];

  var initPromise = loadFirebase().then(function () {
    if (!global.firebase.apps || !global.firebase.apps.length) global.firebase.initializeApp(FIREBASE_CONFIG);
    var auth = global.firebase.auth();
    auth.onAuthStateChanged(function (user) {
      currentUser = user || null;
      changeListeners.forEach(function (cb) { try { cb(currentUser); } catch (_) {} });
      readyResolve(currentUser);
    });
    return auth;
  });

  function onChange(cb) {
    changeListeners.push(cb);
    if (currentUser !== null) cb(currentUser); // fire immediately if we already know
    return function unsubscribe() { changeListeners = changeListeners.filter(function (x) { return x !== cb; }); };
  }

  function getIdToken(forceRefresh) {
    return initPromise.then(function (auth) {
      var user = (auth && auth.currentUser) || currentUser;
      return user ? user.getIdToken(!!forceRefresh) : null;
    });
  }

  function signInEmail(email, password) {
    return initPromise.then(function (auth) {
      return auth.signInWithEmailAndPassword(email, password).then(function (cred) {
        currentUser = cred && cred.user || auth.currentUser || currentUser;
        return cred;
      });
    });
  }
  function signUpEmail(email, password, name) {
    return initPromise.then(function (auth) {
      return auth.createUserWithEmailAndPassword(email, password).then(function (cred) {
        currentUser = cred && cred.user || auth.currentUser || currentUser;
        if (name && cred.user && cred.user.updateProfile) {
          return cred.user.updateProfile({ displayName: name }).then(function () { return cred; });
        }
        return cred;
      });
    });
  }
  function updateProfile(data) {
    return initPromise.then(function (auth) {
      var user = (auth && auth.currentUser) || currentUser;
      if (!user || !user.updateProfile) return null;
      return user.updateProfile(data || {});
    });
  }
  function signInGoogle() {
    return initPromise.then(function (auth) {
      return auth.signInWithPopup(new global.firebase.auth.GoogleAuthProvider()).then(function (cred) {
        currentUser = cred && cred.user || auth.currentUser || currentUser;
        return cred;
      });
    });
  }
  function sendPasswordReset(email) {
    return initPromise.then(function (auth) { return auth.sendPasswordResetEmail(email); });
  }
  function signOut() {
    return initPromise.then(function (auth) {
      return auth.signOut().then(function () { currentUser = null; });
    });
  }

  /** Redirects to login.html (preserving the current URL as ?next=) if,
   *  once auth state settles, there is no signed-in user. Resolves with
   *  the user if signed in; never resolves if it redirects away. */
  function requireAuth() {
    return ready.then(function (user) {
      if (user) return user;
      var next = encodeURIComponent(location.pathname.split('/').pop() + location.search);
      location.replace('login.html?next=' + next);
      return new Promise(function () {}); // hang — we're navigating away
    });
  }

  /** fetch() wrapper for same-origin /api/* calls: attaches a fresh
   *  Bearer token and JSON-encodes a plain-object body automatically. */
  function authFetch(path, opts) {
    opts = opts || {};
    return getIdToken().then(function (token) {
      var headers = Object.assign({}, opts.headers || {});
      if (token) headers.Authorization = 'Bearer ' + token;
      var body = opts.body;
      if (body && typeof body === 'object' && !(body instanceof Blob) && !(body instanceof ArrayBuffer) && !(body instanceof ReadableStream)) {
        body = JSON.stringify(body);
        if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
      }
      return fetch(path, { method: opts.method || 'GET', headers: headers, body: body });
    });
  }

  global.USFXAuth = {
    ready: ready,
    onChange: onChange,
    currentUser: function () { return currentUser; },
    getIdToken: getIdToken,
    signInEmail: signInEmail,
    signUpEmail: signUpEmail,
    updateProfile: updateProfile,
    signInGoogle: signInGoogle,
    sendPasswordReset: sendPasswordReset,
    signOut: signOut,
    requireAuth: requireAuth,
    authFetch: authFetch,
  };
})(window);
