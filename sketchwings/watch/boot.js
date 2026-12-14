(function () {
  'use strict';
  var status = document.getElementById('bootStatus');
  var canvas = document.getElementById('sky');
  function fail(message) { if (status) status.textContent = message; }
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
    moduleScript.src = 'app.js?v=a1178af932';
    moduleScript.onerror = function () { fail('The game could not load. Reopen this link when connected.'); };
    document.body.appendChild(moduleScript);
    window.setTimeout(function () {
      if (document.getElementById('app').getAttribute('data-phase') === 'boot') {
        fail('The game did not start in this viewer. Try Safari on your iPhone.');
      }
    }, 8000);
  } catch (error) {
    fail('This webpage viewer cannot start the game. Try Safari on your iPhone.');
  }
}());
