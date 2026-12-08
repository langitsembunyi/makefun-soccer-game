// FLOODLIGHT FIVE — boot, the fixed-step game loop, screen flow, and the
// deterministic staging used for the entry's screenshots (?shot=...&seed=...).
(function (g) {
  'use strict';
  var FF = g.FF = g.FF || {};
  var C = FF.CONFIG;
  var L = FF.Logic;
  var STEP = 1 / 60;

  var params = new URLSearchParams(window.location.search);
  var seed = parseInt(params.get('seed') || '7', 10);
  var shotName = params.get('shot');

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var state = L.newMatch(seed, 1);
  var paused = false;
  var frozen = false;
  var matchCount = 0;
  var uiTime = 0;

  FF.Input.attach(canvas);
  window.addEventListener('keydown', function () { FF.Audio.ensure(); });
  canvas.addEventListener('mousedown', function () { FF.Audio.ensure(); });
  window.addEventListener('blur', function () {
    if (state.phase === 'play' || state.phase === 'kickoff') paused = true;
  });

  function setDifficulty(i) {
    state.difficulty = i;
    state.diff = C.DIFFICULTY[i];
  }

  function freshMatch(startNow) {
    matchCount++;
    state = L.newMatch(seed + matchCount * 131, state.difficulty);
    paused = false;
    if (startNow) L.startMatch(state);
  }

  function pointInRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function handleUi() {
    var ui = FF.Input.takeUiEdges();
    if (ui.mute) FF.Audio.toggleMute();
    if (state.phase === 'title') {
      if (ui.digit >= 0) setDifficulty(ui.digit);
      var buttons = FF.Render.titleButtons();
      for (var i = 0; i < ui.clicks.length; i++) {
        var c = ui.clicks[i];
        for (var d = 0; d < 3; d++) {
          if (pointInRect(c.x, c.y, buttons.diff[d])) setDifficulty(d);
        }
        if (pointInRect(c.x, c.y, buttons.kickoff)) L.startMatch(state);
      }
      if (ui.confirm) L.startMatch(state);
      return;
    }
    if (ui.pause && state.phase !== 'fulltime') paused = !paused;
    if (ui.title) { freshMatch(false); return; }
    if (state.phase === 'fulltime' && ui.confirm) freshMatch(true);
  }

  function drainEvents() {
    for (var i = 0; i < state.events.length; i++) {
      FF.Audio.play(state.events[i].type, state.events[i].power);
    }
    state.events.length = 0;
  }

  // ---- Screenshot staging: build a real match state, settle it, freeze. ----

  function place(state, index, x, y, face) {
    var p = state.players[index];
    p.x = x; p.y = y; p.tx = x; p.ty = y; p.vx = 0; p.vy = 0;
    if (face !== undefined) p.face = face;
  }

  function settle(ticks) {
    for (var i = 0; i < ticks; i++) L.step(state, {}, STEP);
  }

  function stageKickoff() {
    L.startMatch(state);
    settle(24);
  }

  function stageMatch() {
    // Cover frame: a late Harbour attack, the shot already flying toward
    // the top corner and the Ember keeper at full stretch.
    L.startMatch(state);
    state.phase = 'play';
    state.banner = { title: '', sub: '', t: 0, dur: 0 };
    state.score = [2, 1];
    state.clock = 168.4; // 84:12 on the match clock
    state.half = 2;
    state.stats.shots = [9, 6];
    state.stats.poss = [88.4, 79.6];
    state.scorers = [
      { team: 0, name: 'J. Marek', clock: '22:41' },
      { team: 1, name: 'N. Okafor', clock: '30:47' },
      { team: 0, name: 'T. Alda', clock: '78:41' }
    ];
    state.log = [
      { t: '78:41', text: 'GOAL — T. Alda (Harbour) 2-1' },
      { t: '81:05', text: 'Save — F. Lindt' },
      { t: '83:37', text: 'Shot blocked — D. Kova' }
    ];
    place(state, 0, 92, 398, 0);            // Ivers, Harbour GK
    place(state, 1, 330, 300, 0.4);         // Costa
    place(state, 2, 350, 500, -0.4);        // Venn
    place(state, 3, 930, 380, 0.1);         // Marek arriving late
    place(state, 4, 1015, 452, -0.18);      // Alda, just struck it
    place(state, 5, 1168, 420, Math.PI);    // Lindt, Ember GK
    place(state, 6, 1040, 372, 2.8);        // Kova lunging across
    place(state, 7, 1085, 500, -2.7);       // Brandt recovering
    place(state, 8, 760, 470, 0.4);         // Sarr
    place(state, 9, 540, 330, 0.8);         // Okafor
    state.players[4].stamina = 0.58;
    state.players[6].stamina = 0.64;
    state.players[3].stamina = 0.72;
    state.players[7].stamina = 0.81;
    state.players[8].stamina = 0.77;
    state.ball.owner = -1;
    state.ball.lastTouch = 0;
    state.ball.lastKicker = 4;
    state.ball.intended = -1;
    state.ball.shot = true;
    state.ball.x = 1085; state.ball.y = 433;
    state.ball.vx = 680; state.ball.vy = -300;
    state.controlled = 4;
    state.charging = false;
    state.charge = 0;
    settle(2);
    // Re-pin the frozen instant: ball in flight, keeper diving, legs running.
    state.ball.x = 1085; state.ball.y = 433;
    state.ball.vx = 680; state.ball.vy = -300;
    state.ball.shot = true;
    state.ball.owner = -1;
    state.players[5].x = 1168; state.players[5].y = 420;
    state.players[5].vx = -90; state.players[5].vy = -140;
    state.players[4].vx = 150; state.players[4].vy = 20;
    state.players[4].stride = 1.2;
    state.players[6].vx = -120; state.players[6].vy = 60;
    state.players[6].stride = 2.4;
    state.players[3].vx = 110; state.players[3].vy = -30;
    state.players[3].stride = 0.6;
  }

  function stageGoal() {
    L.startMatch(state);
    state.score = [3, 1];
    state.clock = 138.2;
    state.half = 2;
    state.stats.shots = [8, 5];
    state.stats.poss = [74.0, 64.2];
    state.scorers = [
      { team: 0, name: 'J. Marek', clock: '22:41' },
      { team: 1, name: 'N. Okafor', clock: '30:47' },
      { team: 0, name: 'T. Alda', clock: '57:58' },
      { team: 0, name: 'T. Alda', clock: '68:52' }
    ];
    state.log = [
      { t: '61:37', text: 'Corner — Ember' },
      { t: '64:10', text: 'Save — F. Lindt' },
      { t: '69:06', text: 'GOAL — T. Alda (Harbour) 3-1' }
    ];
    place(state, 0, 92, 398, 0);
    place(state, 1, 430, 300, 0.3);
    place(state, 2, 450, 500, -0.3);
    place(state, 3, 902, 378, 0.2);
    place(state, 4, 986, 432, -0.1);
    place(state, 5, 1188, 452, Math.PI);
    place(state, 6, 1020, 360, 2.9);
    place(state, 7, 1036, 486, -2.9);
    place(state, 8, 760, 470, 0.4);
    place(state, 9, 560, 330, 0.8);
    state.ball.x = 1226; state.ball.y = 424;
    state.ball.vx = 26; state.ball.vy = 4;
    state.ball.lastTouch = 0;
    state.ball.lastKicker = 4;
    L.celebrate(state, 0, state.players[4]);
    settle(16); // net still rippling, confetti near its peak
    state.players[5].vx = -80; state.players[5].vy = -130; // keeper still airborne
  }

  function stageFulltime() {
    L.startMatch(state);
    state.phase = 'play';
    state.score = [3, 2];
    state.half = 2;
    state.stats.shots = [9, 7];
    state.stats.poss = [96.4, 83.6];
    state.scorers = [
      { team: 0, name: 'J. Marek', clock: '22:41' },
      { team: 1, name: 'N. Okafor', clock: '30:47' },
      { team: 0, name: 'T. Alda', clock: '57:58' },
      { team: 0, name: 'T. Alda', clock: '68:52' },
      { team: 1, name: 'P. Sarr', clock: '76:19' }
    ];
    state.log = [
      { t: '76:19', text: 'GOAL — P. Sarr (Ember) 3-2' },
      { t: '84:03', text: 'Save — S. Ivers' },
      { t: '89:12', text: 'Throw-in — Harbour' }
    ];
    state.clock = 179.97;
    settle(3); // crosses full time through the real transition
    settle(26);
  }

  function stageShot(name) {
    if (name === 'kickoff') stageKickoff();
    else if (name === 'match') stageMatch();
    else if (name === 'goal') stageGoal();
    else if (name === 'fulltime') stageFulltime();
    else return false;
    frozen = true;
    return true;
  }

  if (shotName) stageShot(shotName);

  // ---- Main loop ----

  var last = performance.now();
  var acc = 0;
  var ready = false;

  function frame(now) {
    var dtReal = Math.min(0.1, (now - last) / 1000);
    last = now;
    uiTime += dtReal;

    if (!frozen) {
      handleUi();
      if (!paused) {
        acc += dtReal;
        var steps = 0;
        while (acc >= STEP && steps < 5) {
          var input = FF.Input.snapshot();
          L.step(state, input, STEP);
          FF.Input.consumeEdges();
          acc -= STEP;
          steps++;
        }
        if (steps === 5) acc = 0;
        drainEvents();
      }
    }

    FF.Render.draw(ctx, state, { time: uiTime, paused: paused, muted: FF.Audio.isMuted() });
    if (!ready) {
      ready = true;
      window.__FF_READY = true;
    }
    window.__FF_STATE = state;
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})(typeof window !== 'undefined' ? window : globalThis);
