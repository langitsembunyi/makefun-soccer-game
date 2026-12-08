// FLOODLIGHT FIVE — match state, ball physics, and the rules of the game.
// Pure simulation: no DOM, no audio. Fixed-step friendly and deterministic
// for a given seed and input stream, so the logic tests can replay matches.
(function (g) {
  'use strict';
  var FF = g.FF = g.FF || {};
  var C = FF.CONFIG;
  var P = C.PITCH;
  var CX = P.x + P.w / 2;
  var CY = P.y + P.h / 2;
  var MOUTH_TOP = CY - C.GOAL_H / 2;
  var MOUTH_BOT = CY + C.GOAL_H / 2;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function dist(ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }
  function len(x, y) { return Math.sqrt(x * x + y * y); }

  function goalX(team) { return team === 0 ? P.x + P.w : P.x; } // goal a team attacks
  function ownGoalX(team) { return team === 0 ? P.x : P.x + P.w; }

  function anchorFor(team, slot) {
    var f = C.FORMATION[slot];
    var fx = team === 0 ? f.x : 1 - f.x;
    return { x: P.x + fx * P.w, y: P.y + f.y * P.h };
  }

  function makePlayers() {
    var players = [];
    for (var t = 0; t < 2; t++) {
      for (var s = 0; s < 5; s++) {
        var info = C.TEAMS[t].players[s];
        var a = anchorFor(t, s);
        players.push({
          index: t * 5 + s, team: t, slot: s,
          role: info.role, name: info.name, num: info.num,
          x: a.x, y: a.y, vx: 0, vy: 0, face: t === 0 ? 0 : Math.PI,
          tx: a.x, ty: a.y, sprint: false,
          stamina: 1, stun: 0, tackleCd: 0, decideT: 0,
          stride: 0, homeX: a.x, homeY: a.y, celebrate: 0,
          skin: info.skin, hair: info.hair,
          slideT: 0, slideCd: 0, slideX: 1, slideY: 0, slideHit: false
        });
      }
    }
    return players;
  }

  function newMatch(seed, difficulty) {
    var state = {
      seed: seed,
      rng: FF.makeRng(seed),
      difficulty: difficulty,
      diff: C.DIFFICULTY[difficulty],
      phase: 'title',
      phaseT: 0,
      clock: 0,
      half: 1,
      score: [0, 0],
      ball: { x: CX, y: CY, vx: 0, vy: 0, owner: -1, lastTouch: 0, lastKicker: -1, shot: false, intended: -1, spin: 0, through: false, leadX: 0, leadY: 0, rise: 0 },
      players: makePlayers(),
      controlled: 3,
      charge: 0,
      charging: false,
      kickoffTeam: 0,
      restart: null,
      gkHold: 0,
      log: [],
      scorers: [],
      stats: { shots: [0, 0], poss: [0, 0] },
      banner: { title: '', sub: '', t: 0, dur: 0 },
      confetti: [],
      events: [],
      winner: -1,
      lastScorer: -1,
      conceded: 1
    };
    return state;
  }

  function formatClock(state) {
    var ds = Math.floor(state.clock * C.CLOCK_SCALE);
    var mm = Math.floor(ds / 60);
    var ss = ds % 60;
    return mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  function logEvent(state, text) {
    state.log.push({ t: formatClock(state), text: text });
    if (state.log.length > 40) state.log.shift();
  }

  function setBanner(state, title, sub, dur) {
    state.banner = { title: title, sub: sub || '', t: 0, dur: dur };
  }

  function emit(state, type, power) {
    state.events.push({ type: type, power: power || 0 });
  }

  function placeFormation(state, kickoffTeam) {
    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      var a = anchorFor(p.team, p.slot);
      p.x = a.x; p.y = a.y; p.vx = 0; p.vy = 0;
      p.tx = a.x; p.ty = a.y; p.sprint = false;
      p.face = p.team === 0 ? 0 : Math.PI;
      p.stun = 0; p.tackleCd = 0; p.celebrate = 0; p.slideT = 0; p.slideCd = 0; p.slideHit = false;
    }
    // Kicking team's forward and midfielder step to the centre spot.
    var fw = state.players[kickoffTeam * 5 + 4];
    var mf = state.players[kickoffTeam * 5 + 3];
    var dir = C.TEAMS[kickoffTeam].dir;
    fw.x = CX - dir * 14; fw.y = CY; fw.tx = fw.x; fw.ty = fw.y;
    mf.x = CX - dir * 60; mf.y = CY + 26; mf.tx = mf.x; mf.ty = mf.y;
    // The other team gives the kickoff room: nobody within 95px of the spot.
    for (var j = 0; j < state.players.length; j++) {
      var q = state.players[j];
      if (q.team === kickoffTeam) continue;
      var qd = dist(q.x, q.y, CX, CY);
      if (qd < 95 && qd > 0.01) {
        q.x = CX + (q.x - CX) / qd * 95;
        q.y = CY + (q.y - CY) / qd * 95;
        q.tx = q.x; q.ty = q.y;
      }
    }
    state.ball.x = CX; state.ball.y = CY;
    state.ball.vx = 0; state.ball.vy = 0;
    state.ball.owner = fw.index;
    state.ball.lastTouch = kickoffTeam;
    state.ball.shot = false;
    state.ball.intended = -1;
    state.charge = 0; state.charging = false;
    state.gkHold = 0;
  }

  function startKickoff(state, team) {
    state.kickoffTeam = team;
    placeFormation(state, team);
    state.phase = 'kickoff';
    state.phaseT = 0;
    setBanner(state, 'KICK OFF', C.TEAMS[team].full + ' to kick off', 1.1);
  }

  function startMatch(state) {
    state.score = [0, 0];
    state.clock = 0;
    state.half = 1;
    state.log = [];
    state.scorers = [];
    state.stats = { shots: [0, 0], poss: [0, 0] };
    state.winner = -1;
    state.confetti = [];
    for (var i = 0; i < state.players.length; i++) state.players[i].stamina = 1;
    logEvent(state, 'Kick off — Harbour City v Ember United');
    emit(state, 'whistle', 1);
    startKickoff(state, 0);
  }

  function spawnConfetti(state, team) {
    var gx = goalX(team);
    var dir = C.TEAMS[team].dir;
    for (var i = 0; i < 110; i++) {
      state.confetti.push({
        x: gx - dir * state.rng.range(0, 30),
        y: CY + state.rng.range(-70, 70),
        vx: -dir * state.rng.range(20, 190),
        vy: state.rng.range(-190, -30),
        t: 0,
        life: state.rng.range(1.4, 2.6),
        size: state.rng.range(3, 6),
        hue: state.rng.int(0, 5),
        rot: state.rng.range(0, 6.28)
      });
    }
  }

  function celebrate(state, team, scorer) {
    state.phase = 'goal';
    state.phaseT = 0;
    state.lastScorer = scorer ? scorer.index : -1;
    setBanner(state, 'GOAL!', scorer ? scorer.name + ' — ' + C.TEAMS[team].full : C.TEAMS[team].full, 2.6);
    spawnConfetti(state, team);
    for (var i = 0; i < state.players.length; i++) {
      if (state.players[i].team === team) state.players[i].celebrate = 2.2;
    }
    emit(state, 'goal', 1);
  }

  function goalScored(state, team) {
    state.score[team]++;
    state.conceded = 1 - team;
    var scorer = state.ball.lastKicker >= 0 ? state.players[state.ball.lastKicker] : null;
    if (scorer && scorer.team !== team) scorer = null; // own goal: no scorer credit
    state.scorers.push({ team: team, name: scorer ? scorer.name : 'Own goal', clock: formatClock(state) });
    logEvent(state, 'GOAL — ' + (scorer ? scorer.name : 'Own goal') + ' (' + C.TEAMS[team].name + ') ' + state.score[0] + '-' + state.score[1]);
    state.ball.owner = -1;
    state.ball.shot = false;
    celebrate(state, team, scorer);
  }

  function startRestart(state, kind, team, x, y) {
    state.restart = { kind: kind, team: team, x: x, y: y };
    state.phase = 'restart';
    state.phaseT = 0;
    state.ball.owner = -1;
    state.ball.shot = false;
    state.ball.intended = -1;
    state.ball.vx = 0; state.ball.vy = 0;
    state.ball.x = x; state.ball.y = y;
    state.charge = 0; state.charging = false;
    // Play is stopped: everyone resets for the restart.
    for (var ri = 0; ri < state.players.length; ri++) {
      state.players[ri].stun = 0;
      state.players[ri].slideT = 0;
    }
    if (kind === 'throw') {
      logEvent(state, 'Throw-in — ' + C.TEAMS[team].name);
    } else if (kind === 'corner') {
      logEvent(state, 'Corner — ' + C.TEAMS[team].name);
      setBanner(state, 'CORNER', C.TEAMS[team].full, 0.9);
    } else if (kind === 'goalkick') {
      logEvent(state, 'Goal kick — ' + C.TEAMS[team].name);
    } else if (kind === 'freekick') {
      logEvent(state, 'Free kick — ' + C.TEAMS[team].name);
      setBanner(state, 'FREE KICK', C.TEAMS[team].full, 1.1);
      emit(state, 'foul', 1);
    }
  }

  function nearestOutfielder(state, team, x, y, exclude) {
    var best = null, bestD = Infinity;
    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      if (p.team !== team || p.role === 'GK' || p.index === exclude) continue;
      var d = dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function kickBall(state, player, tx, ty, speed, isShot) {
    var dx = tx - state.ball.x, dy = ty - state.ball.y;
    var d = len(dx, dy) || 1;
    state.ball.vx = (dx / d) * speed;
    state.ball.vy = (dy / d) * speed;
    state.ball.owner = -1;
    state.ball.lastTouch = player.team;
    state.ball.lastKicker = player.index;
    state.ball.lockIndex = player.index;
    state.ball.lockT = 0.3;
    state.ball.shot = !!isShot;
    state.ball.rise = 0;
    state.ball.intended = -1;
    state.ball.through = false;
    player.face = Math.atan2(dy, dx);
    emit(state, 'kick', clamp(speed / C.SHOT_MAX, 0.15, 1));
  }

  function passTo(state, player, target) {
    var lead = dist(player.x, player.y, target.x, target.y) / C.PASS_SPEED;
    var tx = target.x + target.vx * lead * 0.8;
    var ty = target.y + target.vy * lead * 0.8;
    var d = dist(state.ball.x, state.ball.y, tx, ty);
    var speed = C.PASS_SPEED * clamp(0.8 + d / 1100, 0.8, 1.25);
    kickBall(state, player, tx, ty, speed, false);
    state.ball.intended = target.index;
  }

  function bestPassTarget(state, player, dirX, dirY) {
    var best = null, bestScore = -Infinity;
    for (var i = 0; i < state.players.length; i++) {
      var mate = state.players[i];
      if (mate.team !== player.team || mate.index === player.index) continue;
      var dx = mate.x - player.x, dy = mate.y - player.y;
      var d = len(dx, dy);
      if (d < 30) continue;
      var align = (dx * dirX + dy * dirY) / (d || 1);
      var open = Infinity;
      for (var j = 0; j < state.players.length; j++) {
        var opp = state.players[j];
        if (opp.team === player.team) continue;
        open = Math.min(open, dist(mate.x, mate.y, opp.x, opp.y));
      }
      var forward = (mate.x - player.x) * C.TEAMS[player.team].dir;
      var score = align * 120 + Math.min(open, 130) + forward * 0.25 - d * 0.08;
      if (mate.role === 'GK') score -= 90;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    return best;
  }

  // Through-ball: split the defence by playing the most-forward teammate
  // into space ahead of him, rather than to his feet. Falls back to a
  // normal pass when nobody is ahead of the carrier.
  function throughBall(state, player) {
    var dir = C.TEAMS[player.team].dir;
    var best = null, bestFwd = -Infinity;
    for (var i = 0; i < state.players.length; i++) {
      var mate = state.players[i];
      if (mate.team !== player.team || mate.index === player.index || mate.role === 'GK') continue;
      var fwd = (mate.x - player.x) * dir;
      if (fwd > bestFwd) { bestFwd = fwd; best = mate; }
    }
    if (!best || bestFwd < 10) {
      var fallback = bestPassTarget(state, player, dir, 0);
      if (fallback) { passTo(state, player, fallback); return true; }
      return false;
    }
    var leadX = clamp(best.x + dir * 90, P.x + 14, P.x + P.w - 14);
    var leadY = clamp(best.y + best.vy * 0.35, P.y + 14, P.y + P.h - 14);
    var d = dist(state.ball.x, state.ball.y, leadX, leadY);
    var speed = C.PASS_SPEED * clamp(0.95 + d / 900, 0.95, 1.4);
    kickBall(state, player, leadX, leadY, speed, false);
    state.ball.intended = best.index;
    state.ball.through = true;
    state.ball.leadX = leadX;
    state.ball.leadY = leadY;
    logEvent(state, 'Through ball — ' + player.name + ' finds ' + best.name);
    return true;
  }

  function shoot(state, player, aimY, power01) {
    var gx = goalX(player.team);
    var speed = C.SHOT_MIN + (C.SHOT_MAX - C.SHOT_MIN) * clamp(power01, 0, 1);
    kickBall(state, player, gx, aimY, speed, true);
    state.ball.rise = 0.35 + clamp(power01, 0, 1) * 0.65; // a struck shot climbs
    state.stats.shots[player.team]++;
  }

  // Slide tackle: a committed lunge along the ground. The boot reaching
  // the ball first wins it cleanly; body contact first is a foul and a
  // free kick. Costs stamina, ends with the tackler grounded in recovery.
  function slideTackle(state, p) {
    var ball = state.ball;
    if (p.slideT > 0 || p.slideCd > 0 || p.stun > 0) return false;
    if (ball.owner < 0) return false;
    var carrier = state.players[ball.owner];
    if (carrier.team === p.team) return false;
    var tx = carrier.x + carrier.vx * 0.15, ty = carrier.y + carrier.vy * 0.15;
    var d = dist(p.x, p.y, tx, ty) || 1;
    p.slideX = (tx - p.x) / d;
    p.slideY = (ty - p.y) / d;
    p.face = Math.atan2(p.slideY, p.slideX);
    p.slideT = C.SLIDE_TIME;
    p.slideCd = C.SLIDE_COOLDOWN;
    p.slideHit = false;
    p.stamina = Math.max(0, p.stamina - C.SLIDE_STAMINA);
    emit(state, 'slide', 0.4);
    return true;
  }

  function startFreeKick(state, team, x, y) {
    startRestart(state, 'freekick', team,
      clamp(x, P.x + 26, P.x + P.w - 26), clamp(y, P.y + 20, P.y + P.h - 20));
  }

  // Contact resolution while a slide is travelling: boot to ball wins it,
  // body to man first concedes the free kick.
  function resolveSlideContact(state, p) {
    var ball = state.ball;
    if (ball.owner < 0) return;
    var carrier = state.players[ball.owner];
    if (carrier.team === p.team) return;
    var footX = p.x + p.slideX * 16, footY = p.y + p.slideY * 16;
    var ballD = dist(footX, footY, ball.x, ball.y);
    var manD = dist(p.x, p.y, carrier.x, carrier.y);
    if (ballD <= C.SLIDE_REACH && ballD <= manD + 6) {
      ball.vx = p.slideX * 250 + carrier.vx * 0.2;
      ball.vy = p.slideY * 250 + carrier.vy * 0.2;
      ball.owner = -1;
      ball.shot = false;
      ball.intended = -1;
      ball.through = false;
      ball.lastTouch = p.team;
      carrier.stun = 0.45;
      p.slideHit = true;
      p.slideT = Math.min(p.slideT, 0.1);
      logEvent(state, 'Slide tackle — ' + p.name + ' wins it clean');
      emit(state, 'tackle', 0.7);
    } else if (manD <= C.SLIDE_MAN_R) {
      p.slideHit = true;
      p.slideT = 0;
      p.stun = 0.85;
      carrier.stun = 0.3;
      logEvent(state, 'Foul — ' + p.name + ' slides through ' + carrier.name);
      startFreeKick(state, carrier.team, carrier.x, carrier.y);
    }
  }

  function executeRestart(state) {
    var r = state.restart;
    state.phase = 'play';
    state.phaseT = 0;
    state.restart = null;
    if (r.kind === 'throw') {
      var taker = nearestOutfielder(state, r.team, r.x, r.y, -1);
      var mate = bestPassTarget(state, taker, C.TEAMS[r.team].dir, r.y < CY ? 0.6 : -0.6);
      taker.x = r.x; taker.y = r.y < CY ? P.y + 6 : P.y + P.h - 6;
      state.ball.x = taker.x; state.ball.y = taker.y;
      if (mate) passTo(state, taker, mate);
    } else if (r.kind === 'corner') {
      var taker2 = nearestOutfielder(state, r.team, r.x, r.y, -1);
      taker2.x = r.x; taker2.y = r.y;
      state.ball.x = r.x; state.ball.y = r.y;
      var gx = goalX(r.team);
      var dir = C.TEAMS[r.team].dir;
      var spotX = gx - dir * 105;
      var spotY = CY + state.rng.range(-46, 46);
      kickBall(state, taker2, spotX, spotY, 390, false);
      state.ball.intended = -1;
    } else if (r.kind === 'freekick') {
      var fkTaker = nearestOutfielder(state, r.team, r.x, r.y, -1);
      fkTaker.x = r.x; fkTaker.y = r.y;
      state.ball.x = r.x; state.ball.y = r.y;
      state.ball.owner = fkTaker.index;
      state.ball.lastTouch = r.team;
      var fkGoalX = goalX(r.team);
      if (Math.abs(fkGoalX - r.x) < 340) {
        var fkGk = state.players[(1 - r.team) * 5];
        var fkAim = clamp(CY + (fkGk.y < CY ? 34 : -34) + state.rng.range(-10, 10), MOUTH_TOP + 8, MOUTH_BOT - 8);
        shoot(state, fkTaker, fkAim, 0.72);
        logEvent(state, 'Free kick — ' + fkTaker.name + ' goes for goal');
      } else {
        var fkMate = bestPassTarget(state, fkTaker, C.TEAMS[r.team].dir, 0);
        if (fkMate) passTo(state, fkTaker, fkMate);
        logEvent(state, 'Free kick taken — ' + fkTaker.name);
      }
    } else if (r.kind === 'goalkick') {
      var gk = state.players[r.team * 5];
      state.ball.x = gk.x; state.ball.y = gk.y;
      state.ball.owner = gk.index;
      state.gkHold = 0.7;
    }
  }

  function endHalf(state) {
    state.phase = 'halftime';
    state.phaseT = 0;
    setBanner(state, 'HALF TIME', 'Harbour ' + state.score[0] + ' — ' + state.score[1] + ' Ember', 3);
    logEvent(state, 'Half time — Harbour ' + state.score[0] + '-' + state.score[1] + ' Ember');
    emit(state, 'whistle', 2);
  }

  function fullTime(state) {
    state.phase = 'fulltime';
    state.phaseT = 0;
    state.winner = state.score[0] > state.score[1] ? 0 : state.score[1] > state.score[0] ? 1 : -1;
    logEvent(state, 'Full time — Harbour ' + state.score[0] + '-' + state.score[1] + ' Ember');
    emit(state, 'whistle', 3);
    if (state.winner >= 0) spawnConfetti(state, state.winner);
  }

  function movePlayer(state, p, dt) {
    if (p.slideCd > 0) p.slideCd -= dt;
    if (p.slideT > 0) {
      // Sliding: momentum carries the lunge, steering is gone, and the
      // tackler ends grounded for the recovery beat.
      p.slideT -= dt;
      var slideSpeed = C.SLIDE_SPEED * (0.5 + 0.5 * Math.max(0, p.slideT) / C.SLIDE_TIME);
      p.vx = p.slideX * slideSpeed;
      p.vy = p.slideY * slideSpeed;
      p.x = clamp(p.x + p.vx * dt, P.x - 26, P.x + P.w + 26);
      p.y = clamp(p.y + p.vy * dt, P.y - 14, P.y + P.h + 14);
      p.stride += dt * slideSpeed * 0.05;
      if (!p.slideHit) resolveSlideContact(state, p);
      if (p.slideT <= 0 && state.phase === 'play') p.stun = Math.max(p.stun, C.SLIDE_RECOVERY);
      if (p.tackleCd > 0) p.tackleCd -= dt;
      if (p.celebrate > 0) p.celebrate -= dt;
      return;
    }
    var dx = p.tx - p.x, dy = p.ty - p.y;
    var d = len(dx, dy);
    var speed = C.PLAYER_SPEED;
    if (p.sprint && p.stamina > 0.02) {
      speed = C.SPRINT_SPEED;
      p.stamina = Math.max(0, p.stamina - dt * 0.32);
    } else {
      p.stamina = Math.min(1, p.stamina + dt * 0.14);
    }
    if (state.ball.owner === p.index) speed *= C.CARRIER_FACTOR;
    if (p.team !== 0 || p.index !== state.controlled) speed *= state.diff.aiSpeed;
    if (p.stun > 0) { speed = 0; p.stun -= dt; }
    var dvx = 0, dvy = 0;
    if (d > 3) {
      var s = Math.min(speed, d / Math.max(dt, 0.001));
      dvx = (dx / d) * s;
      dvy = (dy / d) * s;
    }
    var k = Math.min(1, dt * 11);
    p.vx += (dvx - p.vx) * k;
    p.vy += (dvy - p.vy) * k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, P.x - 26, P.x + P.w + 26);
    p.y = clamp(p.y, P.y - 14, P.y + P.h + 14);
    var sp = len(p.vx, p.vy);
    if (sp > 14) {
      p.face = Math.atan2(p.vy, p.vx);
      p.stride += dt * sp * 0.09;
    }
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.celebrate > 0) p.celebrate -= dt;
  }

  function separatePlayers(state) {
    var ps = state.players;
    for (var i = 0; i < ps.length; i++) {
      for (var j = i + 1; j < ps.length; j++) {
        var a = ps[i], b = ps[j];
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = len(dx, dy);
        var min = C.PLAYER_R * 2 - 2;
        if (d > 0.01 && d < min) {
          var push = (min - d) / 2;
          var ux = dx / d, uy = dy / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
        }
      }
    }
  }

  function tryTackle(state, tackler) {
    var ball = state.ball;
    if (ball.owner < 0 || tackler.tackleCd > 0 || tackler.stun > 0 || tackler.slideT > 0) return;
    var carrier = state.players[ball.owner];
    if (carrier.team === tackler.team) return;
    var d = dist(tackler.x, tackler.y, carrier.x, carrier.y);
    if (d > C.TACKLE_R + C.PLAYER_R) return;
    // Angle: tackling a carrier running at you is easier than from behind.
    var toTackler = Math.atan2(tackler.y - carrier.y, tackler.x - carrier.x);
    var facingDiff = Math.abs(((carrier.face - toTackler + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    var front = Math.cos(facingDiff); // 1 = carrier faces tackler
    var base = tackler.team === 0 && tackler.index === state.controlled ? 0.6 : state.diff.tackle;
    var prob = clamp(base + front * 0.16 - 0.04, 0.12, 0.85);
    tackler.tackleCd = 0.85;
    if (state.rng.next() < prob) {
      var ang = Math.atan2(ball.y - carrier.y, ball.x - carrier.x) + state.rng.range(-0.5, 0.5);
      ball.vx = Math.cos(ang) * state.rng.range(130, 210);
      ball.vy = Math.sin(ang) * state.rng.range(130, 210);
      ball.owner = -1;
      ball.shot = false;
      ball.intended = -1;
      ball.lastTouch = tackler.team;
      carrier.stun = 0.35;
      emit(state, 'tackle', 0.6);
    } else {
      tackler.stun = 0.28;
    }
  }

  function updateBall(state, dt) {
    var ball = state.ball;
    if (ball.owner >= 0) {
      var owner = state.players[ball.owner];
      var off = C.PLAYER_R + C.BALL_R - 1 + (owner.sprint ? 5 : 0);
      ball.rise = 0;
      ball.x = owner.x + Math.cos(owner.face) * off;
      ball.y = owner.y + Math.sin(owner.face) * off;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.spin += len(owner.vx, owner.vy) * dt * 0.04;
      state.stats.poss[owner.team] += dt;
      if (owner.role === 'GK') {
        state.gkHold -= dt;
        if (state.gkHold <= 0 && FF.AI) FF.AI.distribute(state, owner);
      }
      return;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.lockT > 0) ball.lockT -= dt;
    var speed = len(ball.vx, ball.vy);
    if (speed > 0) {
      var ns = Math.max(0, speed - C.BALL_FRICTION * dt);
      ball.vx *= ns / speed;
      ball.vy *= ns / speed;
      ball.spin += ns * dt * 0.05;
      if (ball.rise > 0) ball.rise = Math.max(0, ball.rise - dt * 1.15);
      if (ns < 160) ball.shot = false;
    }

    // Goal posts.
    var posts = [
      { x: P.x, y: MOUTH_TOP }, { x: P.x, y: MOUTH_BOT },
      { x: P.x + P.w, y: MOUTH_TOP }, { x: P.x + P.w, y: MOUTH_BOT }
    ];
    for (var i = 0; i < posts.length; i++) {
      var post = posts[i];
      var dx = ball.x - post.x, dy = ball.y - post.y;
      var d = len(dx, dy);
      var min = C.POST_R + C.BALL_R;
      if (d > 0.01 && d < min) {
        var ux = dx / d, uy = dy / d;
        ball.x = post.x + ux * min;
        ball.y = post.y + uy * min;
        var dot = ball.vx * ux + ball.vy * uy;
        if (dot < 0) {
          ball.vx -= 1.55 * dot * ux;
          ball.vy -= 1.55 * dot * uy;
          emit(state, 'post', 0.8);
        }
      }
    }

    // Goals and goal-line outs.
    if (ball.x > P.x + P.w + 3) {
      if (ball.y > MOUTH_TOP && ball.y < MOUTH_BOT) { goalScored(state, 0); return; }
      if (ball.lastTouch === 1) startRestart(state, 'corner', 0, P.x + P.w - 8, ball.y < CY ? P.y + 8 : P.y + P.h - 8);
      else startRestart(state, 'goalkick', 1, P.x + P.w - 30, CY);
      return;
    }
    if (ball.x < P.x - 3) {
      if (ball.y > MOUTH_TOP && ball.y < MOUTH_BOT) { goalScored(state, 1); return; }
      if (ball.lastTouch === 0) startRestart(state, 'corner', 1, P.x + 8, ball.y < CY ? P.y + 8 : P.y + P.h - 8);
      else startRestart(state, 'goalkick', 0, P.x + 30, CY);
      return;
    }
    // Touchline outs.
    if (ball.y < P.y - 3 || ball.y > P.y + P.h + 3) {
      var team = 1 - ball.lastTouch;
      startRestart(state, 'throw', team, clamp(ball.x, P.x + 24, P.x + P.w - 24), ball.y < CY ? P.y : P.y + P.h);
      return;
    }

    // Pickups and blocks.
    speed = len(ball.vx, ball.vy);
    for (var j = 0; j < state.players.length; j++) {
      var p = state.players[j];
      if (p.stun > 0.15) continue;
      if (p.index === ball.lockIndex && ball.lockT > 0) continue;
      var pd = dist(p.x, p.y, ball.x, ball.y);
      var reach = C.PICKUP_R + (p.role === 'GK' ? 7 : 0);
      if (pd >= reach) continue;
      var catchSpeed = p.role === 'GK' ? C.GK_CATCH_SPEED * state.diff.gk : C.PICKUP_MAX_SPEED;
      if (speed <= catchSpeed) {
        var wasShot = ball.shot;
        ball.owner = p.index;
        ball.lastTouch = p.team;
        ball.shot = false;
        ball.intended = -1;
        ball.through = false;
        ball.vx = 0; ball.vy = 0;
        if (p.role === 'GK') {
          state.gkHold = 1.1;
          if (wasShot) {
            logEvent(state, 'Save — ' + p.name);
            emit(state, 'save', 0.8);
          }
        }
        return;
      }
      // Block: the ball ricochets off the player.
      var bx = ball.x - p.x, by = ball.y - p.y;
      var bd = len(bx, by) || 1;
      var bux = bx / bd, buy = by / bd;
      var bdot = ball.vx * bux + ball.vy * buy;
      if (bdot < 0) {
        ball.vx -= 1.45 * bdot * bux;
        ball.vy -= 1.45 * bdot * buy;
        ball.vx += state.rng.range(-30, 30);
        ball.vy += state.rng.range(-30, 30);
        ball.lastTouch = p.team;
        ball.shot = false;
        ball.intended = -1;
        if (p.role === 'GK') {
          logEvent(state, 'Parried — ' + p.name);
          emit(state, 'save', 0.7);
        }
      }
      ball.x = p.x + bux * reach;
      ball.y = p.y + buy * reach;
      return;
    }
  }

  function updateControlled(state, input) {
    var ball = state.ball;
    var carrier = ball.owner >= 0 ? state.players[ball.owner] : null;
    var chosen;
    if (carrier && carrier.team === 0 && carrier.role !== 'GK') {
      chosen = carrier.index;
    } else {
      var bestD = Infinity;
      chosen = state.controlled;
      for (var i = 0; i < 5; i++) {
        var p = state.players[i];
        if (p.role === 'GK') continue;
        var d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bestD) { bestD = d; chosen = p.index; }
      }
      // Hysteresis: keep the current man unless another is clearly closer.
      var cur = state.players[state.controlled];
      if (cur && cur.role !== 'GK' && dist(cur.x, cur.y, ball.x, ball.y) < bestD + 20) chosen = state.controlled;
    }
    state.controlled = chosen;

    var me = state.players[chosen];
    var mx = input.mx || 0, my = input.my || 0;
    var m = len(mx, my);
    if (m > 0.01) {
      me.tx = me.x + (mx / m) * 120;
      me.ty = me.y + (my / m) * 120;
    } else {
      me.tx = me.x; me.ty = me.y;
    }
    me.sprint = !!input.sprint;

    if (ball.owner === chosen) {
      if (input.passPressed) {
        var dirX = m > 0.01 ? mx / m : Math.cos(me.face);
        var dirY = m > 0.01 ? my / m : Math.sin(me.face);
        var target = bestPassTarget(state, me, dirX, dirY);
        if (target) passTo(state, me, target);
      }
      if (input.throughPressed) throughBall(state, me);
      if (input.shootPressed) { state.charging = true; state.charge = 0; }
      if (state.charging) {
        state.charge = clamp(state.charge + (1 / 60) / C.CHARGE_SECONDS, 0, 1);
        if (input.shootReleased || state.charge >= 1) {
          var gk = state.players[5];
          var aimY = CY + (my * 46) + (gk.y < CY ? 30 : -30) * (m > 0.01 ? 0.4 : 1);
          aimY = clamp(aimY, MOUTH_TOP + 8, MOUTH_BOT - 8);
          shoot(state, me, aimY, 0.25 + state.charge * 0.75);
          state.charging = false;
          state.charge = 0;
        }
      }
    } else {
      state.charging = false;
      state.charge = 0;
      if (input.slidePressed) slideTackle(state, me);
      // Running into the carrier tackles him.
      if (me.slideT <= 0) tryTackle(state, me);
    }
  }

  function updateConfetti(state, dt) {
    for (var i = state.confetti.length - 1; i >= 0; i--) {
      var c = state.confetti[i];
      c.t += dt;
      c.vy += 260 * dt;
      c.vx *= (1 - dt * 1.4);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += dt * 5;
      if (c.t > c.life) state.confetti.splice(i, 1);
    }
  }

  function step(state, input, dt) {
    input = input || {};
    state.phaseT += dt;
    if (state.banner.t < state.banner.dur) state.banner.t += dt;
    updateConfetti(state, dt);

    var i, p;
    if (state.phase === 'title') {
      for (i = 0; i < state.players.length; i++) {
        p = state.players[i];
        p.tx = p.homeX; p.ty = p.homeY; p.sprint = false;
        movePlayer(state, p, dt);
      }
      return;
    }
    if (state.phase === 'kickoff') {
      for (i = 0; i < state.players.length; i++) movePlayer(state, state.players[i], dt);
      updateBall(state, dt);
      if (state.phaseT >= 1.1) {
        state.phase = 'play';
        state.phaseT = 0;
        // The kicking forward rolls it back to his midfielder.
        var fw = state.players[state.kickoffTeam * 5 + 4];
        var mf = state.players[state.kickoffTeam * 5 + 3];
        if (state.ball.owner === fw.index) passTo(state, fw, mf);
      }
      return;
    }
    if (state.phase === 'goal') {
      state.ball.vx *= (1 - dt * 3);
      state.ball.vy *= (1 - dt * 3);
      state.ball.x += state.ball.vx * dt;
      state.ball.y += state.ball.vy * dt;
      for (i = 0; i < state.players.length; i++) {
        p = state.players[i];
        if (p.celebrate > 0) { p.tx = p.x; p.ty = p.y; }
        else { p.tx = p.homeX; p.ty = p.homeY; }
        movePlayer(state, p, dt);
      }
      if (state.phaseT >= 2.6) {
        if (state.clock >= C.HALF_SECONDS * 2) { fullTime(state); return; }
        startKickoff(state, state.conceded);
      }
      return;
    }
    if (state.phase === 'restart') {
      var isFk = state.restart && state.restart.kind === 'freekick';
      var wall = [];
      var fkTakerP = null;
      if (isFk) {
        var fkTeam = state.restart.team;
        fkTakerP = nearestOutfielder(state, fkTeam, state.ball.x, state.ball.y, -1);
        var defenders = state.players.filter(function (q) { return q.team !== fkTeam && q.role !== 'GK'; });
        defenders.sort(function (u, v) { return dist(u.x, u.y, state.ball.x, state.ball.y) - dist(v.x, v.y, state.ball.x, state.ball.y); });
        wall = defenders.slice(0, 2);
      }
      for (i = 0; i < state.players.length; i++) {
        p = state.players[i];
        var a = anchorFor(p.team, p.slot);
        p.tx = a.x + (state.ball.x - CX) * 0.15;
        p.ty = a.y + (state.ball.y - CY) * 0.1;
        if (isFk && p === fkTakerP) {
          var fkDir = C.TEAMS[state.restart.team].dir;
          p.tx = state.ball.x - fkDir * 20;
          p.ty = state.ball.y;
          p.face = fkDir > 0 ? 0 : Math.PI;
        } else if (isFk && wall.indexOf(p) >= 0) {
          // A two-man wall stands between the ball and the goal it defends.
          var wGoalX = ownGoalX(p.team);
          var wdx = wGoalX - state.ball.x, wdy = CY - state.ball.y;
          var wd = len(wdx, wdy) || 1;
          var side = wall.indexOf(p) === 0 ? -15 : 15;
          p.tx = state.ball.x + (wdx / wd) * 58 + (-wdy / wd) * side;
          p.ty = state.ball.y + (wdy / wd) * 58 + (wdx / wd) * side;
          p.face = Math.atan2(state.ball.y - p.y, state.ball.x - p.x);
        }
        movePlayer(state, p, dt);
      }
      if (state.phaseT >= (isFk ? 1.15 : 0.9)) executeRestart(state);
      return;
    }
    if (state.phase === 'halftime') {
      for (i = 0; i < state.players.length; i++) {
        p = state.players[i];
        p.tx = p.homeX; p.ty = p.homeY;
        movePlayer(state, p, dt);
      }
      if (state.phaseT >= 3) {
        state.half = 2;
        startKickoff(state, 1);
      }
      return;
    }
    if (state.phase === 'fulltime') {
      for (i = 0; i < state.players.length; i++) {
        p = state.players[i];
        p.tx = p.x; p.ty = p.y;
        movePlayer(state, p, dt);
      }
      return;
    }

    // phase === 'play'
    state.clock += dt;
    updateControlled(state, input);
    if (FF.AI) {
      for (i = 0; i < state.players.length; i++) {
        p = state.players[i];
        if (p.index === state.controlled) continue;
        FF.AI.decide(state, p, dt);
      }
    }
    for (i = 0; i < state.players.length; i++) movePlayer(state, state.players[i], dt);
    separatePlayers(state);
    // AI tacklers close enough to the carrier try their luck.
    if (state.ball.owner >= 0) {
      for (i = 0; i < state.players.length; i++) {
        p = state.players[i];
        if (p.index !== state.controlled && p.pressing) tryTackle(state, p);
      }
    }
    updateBall(state, dt);
    if (state.phase !== 'play') return; // a goal or restart just began

    if (state.half === 1 && state.clock >= C.HALF_SECONDS) { endHalf(state); return; }
    if (state.clock >= C.HALF_SECONDS * 2) { fullTime(state); return; }
  }

  FF.Logic = {
    newMatch: newMatch,
    startMatch: startMatch,
    step: step,
    formatClock: formatClock,
    goalX: goalX,
    ownGoalX: ownGoalX,
    anchorFor: anchorFor,
    bestPassTarget: bestPassTarget,
    passTo: passTo,
    throughBall: throughBall,
    slideTackle: slideTackle,
    startFreeKick: startFreeKick,
    tryTackle: tryTackle,
    shoot: shoot,
    kickBall: kickBall,
    logEvent: logEvent,
    celebrate: celebrate,
    clamp: clamp,
    dist: dist,
    CX: CX, CY: CY, MOUTH_TOP: MOUTH_TOP, MOUTH_BOT: MOUTH_BOT
  };
})(typeof window !== 'undefined' ? window : globalThis);
