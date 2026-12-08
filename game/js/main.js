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

  function pin(state, index, x, y, vx, vy, stride) {
    var p = state.players[index];
    p.x = x; p.y = y; p.tx = x; p.ty = y;
    p.vx = vx; p.vy = vy;
    if (vx || vy) p.face = Math.atan2(vy, vx);
    if (stride !== undefined) p.stride = stride;
  }

  function stageMatch() {
    // Cover frame: 89th minute, 2-2. Alda sprints through midfield-right
    // with the ball, Marek races into the top channel for the pass, Kova
    // slides in, and Lindt rushes out to close the angle.
    L.startMatch(state);
    state.phase = 'play';
    state.banner = { title: '', sub: '', t: 0, dur: 0 };
    state.score = [2, 2];
    state.clock = 178.6; // 89:18 on the match clock
    state.half = 2;
    state.stats.shots = [11, 9];
    state.stats.poss = [93.6, 85.0];
    state.scorers = [
      { team: 0, name: 'J. Marek', clock: '22:41' },
      { team: 1, name: 'N. Okafor', clock: '30:47' },
      { team: 0, name: 'T. Alda', clock: '71:58' },
      { team: 1, name: 'P. Sarr', clock: '85:12' }
    ];
    state.log = [
      { t: '85:12', text: 'GOAL — P. Sarr (Ember) 2-2' },
      { t: '87:40', text: 'Save — S. Ivers' },
      { t: '88:52', text: 'Through ball — J. Marek finds T. Alda' }
    ];
    place(state, 0, 95, 398, 0);            // Ivers, Harbour GK
    place(state, 1, 310, 255, 0.4);         // Costa holding the left
    place(state, 2, 390, 545, -0.4);        // Venn
    place(state, 3, 985, 238, -0.1);        // Marek sprinting into the top channel
    place(state, 4, 815, 438, 0.05);        // Alda, the carrier, midfield-right
    place(state, 5, 1095, 392, Math.PI);    // Lindt rushing out
    place(state, 6, 888, 492, 2.6);         // Kova sliding in
    place(state, 7, 1030, 555, -2.7);       // Brandt recovering
    place(state, 8, 700, 305, 0.5);         // Sarr chasing back
    place(state, 9, 520, 515, 0.9);         // Okafor
    state.players[4].stamina = 0.55;
    state.players[3].stamina = 0.62;
    state.players[6].stamina = 0.5;
    state.players[5].stamina = 0.8;
    state.players[7].stamina = 0.7;
    state.players[8].stamina = 0.66;
    state.players[9].stamina = 0.74;
    state.ball.owner = 4;
    state.ball.lastTouch = 0;
    state.ball.lastKicker = 3;
    state.ball.intended = 3; // the pass Alda is shaping, drawn as an aim line
    state.ball.shot = false;
    state.ball.through = false;
    state.controlled = 4;
    state.charging = false;
    state.charge = 0;
    settle(2);
    // Re-pin the frozen instant: full sprint strides, slide mid-lunge.
    pin(state, 4, 815, 438, 228, 12, 1.1);
    state.players[4].sprint = true;
    pin(state, 3, 985, 238, 215, -34, 2.2);
    state.players[3].sprint = true;
    pin(state, 6, 888, 492, -190, -120, 0.4);
    var kova = state.players[6];
    kova.slideT = 0.22;
    kova.slideCd = 1.1;
    kova.slideX = -0.85;
    kova.slideY = -0.53;
    kova.face = Math.atan2(kova.slideY, kova.slideX);
    pin(state, 5, 1095, 392, -165, -18, 0);
    state.players[5].sprint = true;
    pin(state, 8, 700, 305, 130, 55, 3.0);
    pin(state, 7, 1030, 555, -105, -70, 1.7);
    pin(state, 1, 310, 255, 40, 18, 0.8);
    pin(state, 2, 390, 545, 55, -22, 2.6);
    pin(state, 9, 520, 515, -70, -40, 1.4);
    state.ball.owner = 4;
    state.ball.intended = 3;
    state.ball.x = 815 + 26;
    state.ball.y = 438 + 3;
    state.ball.vx = 228;
    state.ball.vy = 12;
    state.ball.spin = 2.1;
    state.controlled = 4;
  }

  function stageBuildup() {
    // Possession build-up: Marek's through-ball is already in flight to
    // the lead point, Alda runs onto it, Sarr presses the passer.
    L.startMatch(state);
    state.phase = 'play';
    state.banner = { title: '', sub: '', t: 0, dur: 0 };
    state.score = [1, 1];
    state.clock = 127.4; // 63:42
    state.half = 2;
    state.stats.shots = [7, 6];
    state.stats.poss = [71.5, 55.9];
    state.scorers = [
      { team: 0, name: 'J. Marek', clock: '22:41' },
      { team: 1, name: 'N. Okafor', clock: '30:47' }
    ];
    state.log = [
      { t: '58:20', text: 'Corner — Harbour' },
      { t: '61:47', text: 'Save — F. Lindt' },
      { t: '63:38', text: 'Through ball — J. Marek finds T. Alda' }
    ];
    place(state, 0, 95, 398, 0);
    place(state, 1, 300, 250, 0.3);
    place(state, 2, 320, 545, -0.3);
    place(state, 3, 620, 440, -0.15);       // Marek, just played it
    place(state, 4, 855, 322, -0.2);        // Alda running onto it
    place(state, 5, 1168, 398, Math.PI);
    place(state, 6, 975, 300, 2.8);         // Kova stepping up
    place(state, 7, 1005, 500, -2.8);       // Brandt goal-side
    place(state, 8, 688, 402, 2.9);         // Sarr pressing Marek
    place(state, 9, 480, 300, 0.7);
    state.players[3].stamina = 0.7;
    state.players[4].stamina = 0.78;
    state.players[8].stamina = 0.64;
    state.players[6].stamina = 0.82;
    state.ball.owner = -1;
    state.ball.lastTouch = 0;
    state.ball.lastKicker = 3;
    state.ball.intended = 4;
    state.ball.through = true;
    state.ball.leadX = 935;
    state.ball.leadY = 298;
    state.ball.shot = false;
    state.ball.x = 762;
    state.ball.y = 368;
    state.ball.vx = 455;
    state.ball.vy = -105;
    state.controlled = 4;
    settle(2);
    pin(state, 3, 620, 440, 60, -14, 1.0);
    pin(state, 4, 855, 322, 205, -42, 2.4);
    state.players[4].sprint = true;
    pin(state, 8, 688, 402, -150, 30, 0.6);
    state.players[8].pressing = true;
    pin(state, 6, 975, 300, -60, 35, 1.8);
    pin(state, 7, 1005, 500, -45, -30, 2.9);
    pin(state, 1, 300, 250, 30, 12, 0.5);
    pin(state, 2, 320, 545, 38, -15, 2.1);
    pin(state, 9, 480, 300, -55, 25, 1.2);
    state.ball.owner = -1;
    state.ball.intended = 4;
    state.ball.through = true;
    state.ball.leadX = 935;
    state.ball.leadY = 298;
    state.ball.x = 762;
    state.ball.y = 368;
    state.ball.vx = 455;
    state.ball.vy = -105;
    state.ball.spin = 1.4;
    state.controlled = 4;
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
    place(state, 0, 95, 398, 0);
    place(state, 1, 430, 280, 0.3);
    place(state, 2, 450, 520, -0.3);
    place(state, 3, 905, 350, 0.2);
    place(state, 4, 995, 445, -0.1);        // Alda, the scorer, arms up
    place(state, 5, 1175, 465, Math.PI);
    place(state, 6, 1035, 330, 2.9);
    place(state, 7, 1050, 510, -2.9);
    place(state, 8, 740, 480, 0.4);
    place(state, 9, 545, 315, 0.8);
    state.ball.x = 1228; state.ball.y = 402;
    state.ball.vx = 22; state.ball.vy = 3;
    state.ball.lastTouch = 0;
    state.ball.lastKicker = 4;
    L.celebrate(state, 0, state.players[4]);
    settle(14); // net still rippling, confetti near its peak
    pin(state, 4, 995, 445, 0, 0, 0);
    state.players[4].celebrate = 2.0;
    state.players[4].face = -0.4;
    pin(state, 3, 905, 350, 30, 10, 1.0);
    state.players[3].celebrate = 1.8;
    state.players[5].vx = -95; state.players[5].vy = -150; // keeper still airborne
    state.ball.x = 1228; state.ball.y = 402;
    state.ball.vx = 22; state.ball.vy = 3;
  }

  function stageFulltime() {
    L.startMatch(state);
    state.phase = 'play';
    state.score = [3, 2];
    state.half = 2;
    state.stats.shots = [11, 8];
    state.stats.poss = [97.2, 82.8];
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
      { t: '89:12', text: 'Slide tackle — R. Costa wins it clean' }
    ];
    place(state, 0, 110, 398, 0);
    place(state, 1, 260, 250, 0.4);
    place(state, 2, 300, 540, -0.4);
    place(state, 3, 560, 320, 0.2);
    place(state, 4, 640, 470, -0.2);
    place(state, 5, 1170, 398, Math.PI);
    place(state, 6, 1020, 270, 2.8);
    place(state, 7, 1040, 525, -2.8);
    place(state, 8, 790, 400, 0.5);
    place(state, 9, 480, 520, 0.9);
    state.clock = 179.97;
    settle(3); // crosses full time through the real transition
    settle(26);
    pin(state, 4, 640, 470, 0, 0, 0);
    state.players[4].celebrate = 1.6;
    state.players[3].celebrate = 1.4;
  }

  function stageShot(name) {
    if (name === 'buildup') stageBuildup();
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
