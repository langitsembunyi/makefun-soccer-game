// FLOODLIGHT FIVE — keyboard and mouse input. Movement keys are held
// state; pass/shoot/pause expose one-frame edges the loop consumes.
(function (g) {
  'use strict';
  var FF = g.FF = g.FF || {};

  var keys = {};
  var edges = { pass: false, through: false, slide: false, shootPressed: false, shootReleased: false, pause: false, mute: false, confirm: false, title: false, digit: -1 };
  var clicks = [];

  function isDown(code) { return !!keys[code]; }

  function onKeyDown(e) {
    var code = e.code;
    if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Space') {
      e.preventDefault();
    }
    if (!keys[code]) {
      if (code === 'KeyX' || code === 'KeyJ') edges.pass = true;
      if (code === 'KeyC' || code === 'KeyL') edges.through = true;
      if (code === 'KeyV' || code === 'KeySemicolon') edges.slide = true;
      if (code === 'Space' || code === 'KeyK') edges.shootPressed = true;
      if (code === 'KeyP' || code === 'Escape') edges.pause = true;
      if (code === 'KeyM') edges.mute = true;
      if (code === 'Enter') edges.confirm = true;
      if (code === 'KeyT') edges.title = true;
      if (code === 'Digit1') edges.digit = 0;
      if (code === 'Digit2') edges.digit = 1;
      if (code === 'Digit3') edges.digit = 2;
    }
    keys[code] = true;
  }

  function onKeyUp(e) {
    if ((e.code === 'Space' || e.code === 'KeyK') && keys[e.code]) edges.shootReleased = true;
    keys[e.code] = false;
  }

  function attach(canvas) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', function (e) {
      var rect = canvas.getBoundingClientRect();
      var x = (e.clientX - rect.left) * (canvas.width / rect.width);
      var y = (e.clientY - rect.top) * (canvas.height / rect.height);
      clicks.push({ x: x, y: y });
    });
    window.addEventListener('blur', function () { keys = {}; });
  }

  // Snapshot for one simulation step. Edges are consumed by the caller via
  // consumeEdges() after the step so a press is never applied twice.
  function snapshot() {
    var mx = 0, my = 0;
    if (isDown('ArrowLeft') || isDown('KeyA')) mx -= 1;
    if (isDown('ArrowRight') || isDown('KeyD')) mx += 1;
    if (isDown('ArrowUp') || isDown('KeyW')) my -= 1;
    if (isDown('ArrowDown') || isDown('KeyS')) my += 1;
    return {
      mx: mx,
      my: my,
      sprint: isDown('ShiftLeft') || isDown('ShiftRight'),
      passPressed: edges.pass,
      throughPressed: edges.through,
      slidePressed: edges.slide,
      shootPressed: edges.shootPressed,
      shootReleased: edges.shootReleased,
      shootHeld: isDown('Space') || isDown('KeyK')
    };
  }

  function consumeEdges() {
    edges.pass = false;
    edges.through = false;
    edges.slide = false;
    edges.shootPressed = false;
    edges.shootReleased = false;
  }

  function takeUiEdges() {
    var out = {
      pause: edges.pause,
      mute: edges.mute,
      confirm: edges.confirm,
      title: edges.title,
      digit: edges.digit,
      clicks: clicks
    };
    edges.pause = false;
    edges.mute = false;
    edges.confirm = false;
    edges.title = false;
    edges.digit = -1;
    clicks = [];
    return out;
  }

  FF.Input = {
    attach: attach,
    snapshot: snapshot,
    consumeEdges: consumeEdges,
    takeUiEdges: takeUiEdges
  };
})(typeof window !== 'undefined' ? window : globalThis);
