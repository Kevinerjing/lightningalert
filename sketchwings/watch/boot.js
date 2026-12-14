(function () {
  'use strict';
  var status = document.getElementById('bootStatus');
  var canvas = document.getElementById('sky');
  var failed = false;
  function fail(message) { failed = true; if (status) status.textContent = message; }
  try {
    if (!canvas.getContext || !canvas.getContext('2d', { alpha: false })) {
      fail('This viewer cannot draw the game. Open this link on your iPhone.');
      return;
    }
    if (!window.requestAnimationFrame || !window.Promise) {
      fail('This viewer cannot animate the game. Open this link on your iPhone.');
      return;
    }
    var moduleScript = document.createElement('script');
    if (!('noModule' in moduleScript)) {
      fail('This viewer cannot load the game. Try Safari on your iPhone.');
      return;
    }
    moduleScript.type = 'module';
    moduleScript.src = 'app.js?v=6bc950b73f';
    moduleScript.onerror = function () { fail('The game could not load. Reopen this link when connected.'); };
    document.body.appendChild(moduleScript);
    window.setTimeout(function () {
      if (!failed && document.getElementById('app').getAttribute('data-phase') === 'boot') {
        status.textContent = 'Still loading the game… Keep this page open.';
      }
    }, 8000);
  } catch (error) {
    fail('This webpage viewer cannot start the game. Try Safari on your iPhone.');
  }
}());
