// FLOODLIGHT FIVE — decisions for every player the human is not steering:
// team shape, pressing, dribbling, passing, shooting, and goalkeeping.
(function (g) {
  'use strict';
  var FF = g.FF = g.FF || {};
  var C = FF.CONFIG;
  var P = C.PITCH;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function dist(ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }

  // Where the ball will be when this player can reach it, walking the ball's
  // friction curve forward in small steps.
  function interceptPoint(state, p) {
    var ball = state.ball;
    var x = ball.x, y = ball.y, vx = ball.vx, vy = ball.vy;
    var speed = C.PLAYER_SPEED * (p.team === 0 ? 1 : state.diff.aiSpeed);
    var step = 0.06;
    for (var t = 0; t < 2.4; t += step) {
      var sp = Math.sqrt(vx * vx + vy * vy);
      var ns = Math.max(0, sp - C.BALL_FRICTION * step);
      if (sp > 0) { vx *= ns / sp; vy *= ns / sp; }
      x += vx * step;
      y += vy * step;
      if (dist(p.x, p.y, x, y) <= speed * t + C.PICKUP_R + 4) return { x: x, y: y };
    }
    return { x: x, y: y };
  }

  function shapeAnchor(state, p) {
    var L = FF.Logic;
    var a = L.anchorFor(p.team, p.slot);
    var ball = state.ball;
    var dir = C.TEAMS[p.team].dir;
    var attacking = ball.owner >= 0 && state.players[ball.owner].team === p.team;
    var x = a.x + (ball.x - L.CX) * 0.2 + (attacking ? dir * 42 : 0);
    var y = a.y + (ball.y - L.CY) * 0.14;
    return { x: clamp(x, P.x + 16, P.x + P.w - 16), y: clamp(y, P.y + 16, P.y + P.h - 16) };
  }

  function nearestOpponentDist(state, p) {
    var best = Infinity;
    for (var i = 0; i < state.players.length; i++) {
      var o = state.players[i];
      if (o.team !== p.team) best = Math.min(best, dist(p.x, p.y, o.x, o.y));
    }
    return best;
  }

  function goalkeeper(state, p) {
    var L = FF.Logic;
    var ball = state.ball;
    var gx = L.ownGoalX(p.team);
    var dir = C.TEAMS[p.team].dir;
    p.pressing = false;
    if (ball.owner === p.index) {
      p.tx = gx + dir * 26;
      p.ty = L.CY;
      p.sprint = false;
      return; // logic calls distribute() when the hold expires
    }
    // A shot on its way: dive to where it crosses the line.
    if (ball.shot && ball.owner < 0) {
      var towardGoal = dir > 0 ? ball.vx < -40 : ball.vx > 40;
      if (towardGoal) {
        var t = (gx - ball.x) / ball.vx;
        if (t > 0 && t < 1.6) {
          var yPred = ball.y + ball.vy * t;
          p.tx = gx + dir * 9;
          p.ty = clamp(yPred, L.MOUTH_TOP - 6, L.MOUTH_BOT + 6);
          p.sprint = true;
          return;
        }
      }
    }
    // A loose ball close to goal: come and claim it.
    if (ball.owner < 0 && dist(p.x, p.y, ball.x, ball.y) < 120 && Math.abs(ball.x - gx) < 170) {
      var ip = interceptPoint(state, p);
      p.tx = ip.x; p.ty = ip.y; p.sprint = true;
      return;
    }
    // Otherwise guard the angle: stand on the line from ball to goal centre.
    var ty = L.CY + (ball.y - L.CY) * 0.55;
    p.tx = gx + dir * 22;
    p.ty = clamp(ty, L.MOUTH_TOP - 14, L.MOUTH_BOT + 14);
    p.sprint = dist(p.x, p.y, p.tx, p.ty) > 60;
  }

  function distribute(state, gk) {
    var L = FF.Logic;
    var target = L.bestPassTarget(state, gk, C.TEAMS[gk.team].dir, 0);
    if (target) L.passTo(state, gk, target);
    else L.kickBall(state, gk, L.CX, L.CY + state.rng.range(-80, 80), 520, false);
  }

  function carrierPlay(state, p) {
    var L = FF.Logic;
    var gx = L.goalX(p.team);
    var dir = C.TEAMS[p.team].dir;
    var distGoal = Math.abs(gx - p.x);
    var pressure = nearestOpponentDist(state, p);
    // Dribble: head for goal, veering away from the nearest opponent.
    var laneY = L.CY + clamp((p.y - L.CY) * 0.5, -60, 60);
    p.tx = gx - dir * 6;
    p.ty = laneY;
    p.sprint = pressure > 90;
    p.pressing = false;
    if (p.decideT > 0) return;
    p.decideT = state.diff.react * state.rng.range(0.8, 1.25);
    var inRange = distGoal < 320;
    var shootChance = inRange ? clamp(1.15 - distGoal / 320, 0.15, 0.9) : 0;
    if (distGoal < 190) shootChance = 0.92;
    if (state.rng.next() < shootChance) {
      var gk = state.players[(1 - p.team) * 5];
      var farSide = gk.y < L.CY ? L.MOUTH_BOT - 14 : L.MOUTH_TOP + 14;
      var aimY = farSide + state.rng.range(-state.diff.aimErr, state.diff.aimErr);
      aimY = clamp(aimY, L.MOUTH_TOP + 4, L.MOUTH_BOT - 4);
      var power = clamp(0.45 + (320 - distGoal) / 320 * 0.3 + state.rng.range(0, 0.25), 0.3, 1);
      L.shoot(state, p, aimY, power);
      return;
    }
    if (pressure < 58) {
      var target = L.bestPassTarget(state, p, dir, clamp((L.CY - p.y) / 200, -1, 1));
      if (target) { L.passTo(state, p, target); return; }
    }
    // Occasional switch of play keeps attacks from funnelling into one lane.
    if (state.rng.next() < 0.12) {
      var mate = L.bestPassTarget(state, p, dir * 0.4, p.y < L.CY ? 1 : -1);
      if (mate) L.passTo(state, p, mate);
    }
  }

  function decide(state, p, dt) {
    var L = FF.Logic;
    var ball = state.ball;
    if (p.decideT > 0) p.decideT -= dt;
    if (p.role === 'GK') { goalkeeper(state, p); return; }

    var carrier = ball.owner >= 0 ? state.players[ball.owner] : null;

    if (carrier && carrier.index === p.index) { carrierPlay(state, p); return; }

    if (carrier && carrier.team === p.team) {
      // Support the attack: shape pushed up, forward runs to the far post.
      p.pressing = false;
      if (p.role === 'FW') {
        var gx = L.goalX(p.team);
        var dir = C.TEAMS[p.team].dir;
        p.tx = gx - dir * 78;
        p.ty = L.CY + (ball.y < L.CY ? 52 : -52);
        p.sprint = dist(p.x, p.y, p.tx, p.ty) > 90;
      } else if (p.role === 'MF') {
        p.tx = carrier.x - C.TEAMS[p.team].dir * 70;
        p.ty = carrier.y + (p.y < carrier.y ? -46 : 46);
        p.sprint = false;
      } else {
        var a = shapeAnchor(state, p);
        p.tx = a.x; p.ty = a.y; p.sprint = false;
      }
      return;
    }

    if (carrier) {
      // Defend: nearest presses the carrier, next cuts the lane to goal,
      // the rest hold a goal-side shape.
      var mates = state.players.filter(function (q) { return q.team === p.team && q.role !== 'GK'; });
      mates.sort(function (u, v) { return dist(u.x, u.y, carrier.x, carrier.y) - dist(v.x, v.y, carrier.x, carrier.y); });
      var rank = mates.indexOf(p);
      if (rank === 0) {
        p.tx = carrier.x + carrier.vx * 0.12;
        p.ty = carrier.y + carrier.vy * 0.12;
        p.sprint = dist(p.x, p.y, carrier.x, carrier.y) > 40;
        p.pressing = true;
        // About to be beaten by a sprinting carrier: slide in front of
        // him, rarely and on a long cooldown — mistime it and it is a foul.
        var defDir = C.TEAMS[p.team].dir;
        var goalSide = (p.x - carrier.x) * defDir < 0;
        var carrierSpeed = -carrier.vx * defDir; // toward this defender's goal
        var gap = dist(p.x, p.y, carrier.x, carrier.y);
        if (goalSide && carrierSpeed > 60 && gap > 48 && gap < 100 && p.slideCd <= 0 && p.slideT <= 0) {
          if (L.slideTackle(state, p)) p.slideCd = 2.6;
        }
      } else if (rank === 1) {
        var ogx = L.ownGoalX(p.team);
        p.tx = (carrier.x + ogx) / 2;
        p.ty = (carrier.y + L.CY) / 2;
        p.sprint = false;
        p.pressing = false;
      } else {
        var a2 = shapeAnchor(state, p);
        var ogx2 = L.ownGoalX(p.team);
        p.tx = a2.x + (ogx2 - a2.x) * 0.12;
        p.ty = a2.y;
        p.sprint = false;
        p.pressing = false;
      }
      return;
    }

    // Loose ball: the intended receiver and each team's nearest man chase it.
    p.pressing = false;
    var myTeamNearest = null, bestD = Infinity;
    for (var i = 0; i < state.players.length; i++) {
      var q = state.players[i];
      if (q.team !== p.team || q.role === 'GK') continue;
      var d = dist(q.x, q.y, ball.x, ball.y);
      if (d < bestD) { bestD = d; myTeamNearest = q; }
    }
    if (ball.intended === p.index && ball.through) {
      // A through-ball is run onto: sprint to the lead point, not the ball.
      p.tx = ball.leadX; p.ty = ball.leadY;
      p.sprint = true;
    } else if (ball.intended === p.index || myTeamNearest === p) {
      var ip = interceptPoint(state, p);
      p.tx = ip.x; p.ty = ip.y;
      p.sprint = bestD > 70;
    } else {
      var a3 = shapeAnchor(state, p);
      p.tx = a3.x; p.ty = a3.y; p.sprint = false;
    }
  }

  FF.AI = {
    decide: decide,
    distribute: distribute,
    interceptPoint: interceptPoint,
    shapeAnchor: shapeAnchor
  };
})(typeof window !== 'undefined' ? window : globalThis);
