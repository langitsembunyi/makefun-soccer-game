// FLOODLIGHT FIVE — canvas rendering: the night ground, the pitch, the
// players, the scoreboard, and every screen the match shows.
(function (g) {
  'use strict';
  var FF = g.FF = g.FF || {};
  var C = FF.CONFIG;
  var P = C.PITCH;
  var L = FF.Logic;

  var FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
  var CONFETTI_COLORS = ['#ffd76d', '#6db3ff', '#ff8a7a', '#7de08a', '#ffffff', '#c792ff'];
  var BOARD_TEXTS = ['NORTH PIER COLA', 'KESTREL BOOTS', 'TIDE & TIMBER', 'HARBOUR CITY', 'EMBER UNITED', 'FLOODLIGHT FIVE'];

  // Crowd dots for the two stands behind the goals (visual only).
  var crowd = [];
  (function buildCrowd() {
    var rng = FF.makeRng(99);
    var tones = ['#d9e2f2', '#b8c7e2', '#8fa5c9', '#e8d9b0', '#c9a0a0', '#a8c9a8'];
    for (var side = 0; side < 2; side++) {
      var x0 = side === 0 ? 6 : 1226;
      for (var y = 96; y < 700; y += 9) {
        for (var x = x0; x < x0 + 48; x += 8) {
          crowd.push({ x: x + rng.range(-2, 2), y: y + rng.range(-2, 2), c: tones[rng.int(0, tones.length - 1)], ph: rng.range(0, 6.28) });
        }
      }
    }
  })();

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function drawSurround(ctx, time) {
    ctx.fillStyle = '#0b1226';
    ctx.fillRect(0, 0, C.WIDTH, C.HEIGHT);
    // Stand backdrops behind the goals so the crowd reads as two ends.
    ctx.fillStyle = 'rgba(16,28,56,0.85)';
    ctx.fillRect(2, 90, 60, 616);
    ctx.fillRect(1218, 90, 60, 616);
    ctx.fillStyle = 'rgba(47,127,224,0.20)';
    ctx.fillRect(2, 90, 60, 10);
    ctx.fillStyle = 'rgba(224,69,58,0.20)';
    ctx.fillRect(1218, 90, 60, 10);
    for (var i = 0; i < crowd.length; i++) {
      var d = crowd[i];
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 2.4 + d.ph);
      ctx.fillStyle = d.c;
      ctx.fillRect(d.x, d.y, 3.4, 3.4);
    }
    ctx.globalAlpha = 1;
    // Floodlight masts at the four corners, beams raking onto the pitch.
    var masts = [{ x: 30, y: 112 }, { x: 1250, y: 112 }, { x: 30, y: 684 }, { x: 1250, y: 684 }];
    for (var b = 0; b < masts.length; b++) {
      var bx = masts[b].x, by = masts[b].y;
      var aimX = bx < L.CX ? L.CX - 210 : L.CX + 210;
      var aimY = by < L.CY ? L.CY - 130 : L.CY + 130;
      var beam = ctx.createLinearGradient(bx, by, aimX, aimY);
      beam.addColorStop(0, 'rgba(255,244,190,0.13)');
      beam.addColorStop(1, 'rgba(255,244,190,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(aimX - 120, aimY);
      ctx.lineTo(aimX + 120, aimY);
      ctx.closePath();
      ctx.fill();
    }
    for (var m = 0; m < masts.length; m++) {
      var mx = masts[m].x, my = masts[m].y;
      var glow = ctx.createRadialGradient(mx, my, 2, mx, my, 190);
      glow.addColorStop(0, 'rgba(255,244,190,0.30)');
      glow.addColorStop(1, 'rgba(255,244,190,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(mx - 190, my - 190, 380, 380);
      ctx.strokeStyle = '#5a6a8a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mx, my + 26);
      ctx.lineTo(mx, my - 8);
      ctx.stroke();
      ctx.fillStyle = '#fff3c4';
      for (var k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.arc(mx + k * 8, my - 12, 3.4, 0, 6.29);
        ctx.fill();
      }
    }
    // Vertical end banners naming the two clubs.
    ctx.save();
    ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(32, L.CY);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(109,179,255,0.85)';
    ctx.fillText('H A R B O U R   C I T Y', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(1248, L.CY);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = 'rgba(255,138,122,0.85)';
    ctx.fillText('E M B E R   U N I T E D', 0, 0);
    ctx.restore();
  }

  function drawBoards(ctx) {
    var x0 = P.x - 12, x1 = P.x + P.w + 12;
    ctx.fillStyle = '#10203f';
    ctx.fillRect(x0, P.y - 12, x1 - x0, 12);
    ctx.fillRect(x0, P.y + P.h, x1 - x0, 12);
    ctx.font = 'bold 9px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var segW = (x1 - x0) / BOARD_TEXTS.length;
    for (var i = 0; i < BOARD_TEXTS.length; i++) {
      var cx = x0 + segW * i + segW / 2;
      ctx.fillStyle = i % 2 ? '#ffd76d' : '#dbe7ff';
      ctx.fillText(BOARD_TEXTS[i], cx, P.y - 6);
      ctx.fillStyle = i % 2 ? '#dbe7ff' : '#ffd76d';
      ctx.fillText(BOARD_TEXTS[(i + 3) % BOARD_TEXTS.length], cx, P.y + P.h + 6);
    }
  }

  function drawPitch(ctx, state) {
    // Grass apron, then checker mowing inside the lines.
    ctx.fillStyle = '#175c2e';
    ctx.fillRect(P.x - 12, P.y - 12, P.w + 24, P.h + 24);
    var stripes = 12;
    var sw = P.w / stripes;
    for (var i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? '#1f7d3c' : '#1b7036';
      ctx.fillRect(P.x + i * sw, P.y, sw + 1, P.h);
    }
    var bands = 8;
    var bh = P.h / bands;
    for (var j = 0; j < bands; j++) {
      ctx.fillStyle = j % 2 ? 'rgba(255,255,240,0.035)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(P.x, P.y + j * bh, P.w, bh + 1);
    }
    // Worn turf where the keepers patrol and at the centre spot.
    ctx.fillStyle = 'rgba(196,172,104,0.16)';
    ctx.beginPath(); ctx.ellipse(P.x + 26, L.CY, 30, 78, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(P.x + P.w - 26, L.CY, 30, 78, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(196,172,104,0.10)';
    ctx.beginPath(); ctx.ellipse(L.CX, L.CY, 26, 18, 0, 0, 6.29); ctx.fill();
    var pool = ctx.createRadialGradient(L.CX, L.CY, 60, L.CX, L.CY, 640);
    pool.addColorStop(0, 'rgba(255,255,230,0.10)');
    pool.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = pool;
    ctx.fillRect(P.x, P.y, P.w, P.h);

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    ctx.beginPath();
    ctx.moveTo(L.CX, P.y);
    ctx.lineTo(L.CX, P.y + P.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(L.CX, L.CY, 70, 0, 6.29);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(L.CX, L.CY, 3.4, 0, 6.29);
    ctx.fill();
    // Boxes at both ends.
    for (var e = 0; e < 2; e++) {
      var gx = e === 0 ? P.x : P.x + P.w;
      var dir = e === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 150), L.CY - 150, 150, 300);
      ctx.strokeRect(Math.min(gx, gx + dir * 56), L.CY - 85, 56, 170);
      ctx.beginPath();
      ctx.arc(gx + dir * 100, L.CY, 3.2, 0, 6.29);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 100, L.CY, 62, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93);
      ctx.stroke();
    }
    // Corner arcs.
    var corners = [[P.x, P.y, 0], [P.x + P.w, P.y, 1], [P.x + P.w, P.y + P.h, 2], [P.x, P.y + P.h, 3]];
    for (var c = 0; c < 4; c++) {
      ctx.beginPath();
      ctx.arc(corners[c][0], corners[c][1], 12, corners[c][2] * Math.PI / 2, corners[c][2] * Math.PI / 2 + Math.PI / 2);
      ctx.stroke();
    }
    drawGoal(ctx, state, P.x, -1);
    drawGoal(ctx, state, P.x + P.w, 1);
  }

  function drawGoal(ctx, state, gx, dir) {
    var x0 = dir > 0 ? gx : gx - C.GOAL_DEPTH;
    // Just after a goal the net bulges and ripples where the ball struck.
    var ripple = state && state.phase === 'goal' && state.phaseT < 1.2;
    var amp = ripple ? 5.5 * (1 - state.phaseT / 1.2) : 0;
    var hitY = ripple ? state.ball.y : L.CY;
    ctx.fillStyle = ripple ? 'rgba(240,246,255,0.30)' : 'rgba(240,246,255,0.16)';
    ctx.fillRect(x0, L.MOUTH_TOP, C.GOAL_DEPTH, C.GOAL_H);
    ctx.strokeStyle = ripple ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    for (var x = x0 + 5; x < x0 + C.GOAL_DEPTH; x += 5) {
      ctx.beginPath();
      if (ripple) {
        var midY = (L.MOUTH_TOP + L.MOUTH_BOT) / 2;
        var fall = Math.max(0, 1 - Math.abs(midY - hitY) / 80);
        var off = amp * fall * Math.sin((midY - hitY) * 0.15 - state.phaseT * 16);
        ctx.moveTo(x, L.MOUTH_TOP);
        ctx.quadraticCurveTo(x + off * dir, midY, x, L.MOUTH_BOT);
      } else {
        ctx.moveTo(x, L.MOUTH_TOP);
        ctx.lineTo(x, L.MOUTH_BOT);
      }
      ctx.stroke();
    }
    for (var y = L.MOUTH_TOP + 6; y < L.MOUTH_BOT; y += 6) {
      ctx.beginPath();
      if (ripple) {
        var fallY = Math.max(0, 1 - Math.abs(y - hitY) / 80);
        var offY = amp * fallY * Math.sin((y - hitY) * 0.15 - state.phaseT * 16);
        ctx.moveTo(x0, y);
        ctx.quadraticCurveTo(x0 + C.GOAL_DEPTH / 2 + offY * dir, y, x0 + C.GOAL_DEPTH, y);
      } else {
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + C.GOAL_DEPTH, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(x0, L.MOUTH_TOP, C.GOAL_DEPTH, C.GOAL_H);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(gx, L.MOUTH_TOP, C.POST_R + 1, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(gx, L.MOUTH_BOT, C.POST_R + 1, 0, 6.29); ctx.fill();
  }

  function drawPlayer(ctx, state, p, time) {
    var team = C.TEAMS[p.team];
    var bob = 0;
    var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (sp > 20) bob = Math.sin(p.stride) * 1.1;
    var jump = p.celebrate > 0 ? -Math.abs(Math.sin(time * 9 + p.index)) * 6 : 0;
    var y = p.y + jump;

    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 8, 11, 4, 0, 0, 6.29);
    ctx.fill();

    // A keeper at full stretch: body along his dive, gloves reaching.
    if (p.role === 'GK' && sp > 120) {
      ctx.save();
      ctx.translate(p.x, y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 8.5, 0, 0, 6.29);
      ctx.fillStyle = team.gkShirt;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#8a6d1f';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-13, 0, 4.2, 0, 6.29);
      ctx.fillStyle = '#e8b48c';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(16, -5, 3.4, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(16, 5, 3.4, 0, 6.29); ctx.fill();
      ctx.restore();
      drawNameLabel(ctx, state, p, y);
      drawStamina(ctx, state, p, y);
      return;
    }

    // Running legs swing with the stride phase.
    if (sp > 30) {
      var swing = Math.sin(p.stride) * 4.5;
      ctx.strokeStyle = team.shorts;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(p.x - 4, y + 7);
      ctx.lineTo(p.x - 4 + swing, y + 14);
      ctx.moveTo(p.x + 4, y + 7);
      ctx.lineTo(p.x + 4 - swing, y + 14);
      ctx.stroke();
    }

    if (state.controlled === p.index && state.phase === 'play') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.x, y, 16.5, 0, 6.29);
      ctx.stroke();
      ctx.fillStyle = '#ffd76d';
      ctx.beginPath();
      ctx.moveTo(p.x - 6, y - 27);
      ctx.lineTo(p.x + 6, y - 27);
      ctx.lineTo(p.x, y - 19);
      ctx.closePath();
      ctx.fill();
    }

    var r = C.PLAYER_R + bob * 0.4;
    ctx.beginPath();
    ctx.arc(p.x, y, r, 0, 6.29);
    ctx.fillStyle = p.role === 'GK' ? team.gkShirt : team.shirt;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = p.role === 'GK' ? '#8a6d1f' : team.shirtDark;
    ctx.stroke();
    // Shorts band across the lower half of the shirt.
    ctx.beginPath();
    ctx.arc(p.x, y, r - 1.2, 0.5, Math.PI - 0.5);
    ctx.strokeStyle = team.shorts;
    ctx.lineWidth = 3.4;
    ctx.stroke();
    // Head toward facing.
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.face) * 5, y + Math.sin(p.face) * 5, 4.2, 0, 6.29);
    ctx.fillStyle = '#e8b48c';
    ctx.fill();
    // Shirt number.
    ctx.fillStyle = p.team === 0 ? '#ffffff' : '#ffffff';
    ctx.font = 'bold 10px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, y + 0.5);

    if (state.controlled === p.index && state.phase === 'play') {
      if (state.charging) {
        var w = 38;
        ctx.fillStyle = 'rgba(6,12,28,0.75)';
        ctx.fillRect(p.x - w / 2, y - 42, w, 7);
        var hue = 120 - state.charge * 120;
        ctx.fillStyle = 'hsl(' + hue + ',85%,55%)';
        ctx.fillRect(p.x - w / 2 + 1, y - 41, (w - 2) * state.charge, 5);
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x - w / 2, y - 42, w, 7);
      } else if (p.stamina < 0.985) {
        ctx.fillStyle = 'rgba(6,12,28,0.6)';
        ctx.fillRect(p.x - 13, y - 24, 26, 4);
        ctx.fillStyle = p.stamina > 0.35 ? '#7de08a' : '#ff8a7a';
        ctx.fillRect(p.x - 12, y - 23, 24 * p.stamina, 2);
      }
    }
    drawNameLabel(ctx, state, p, y);
    drawStamina(ctx, state, p, y);
  }

  // Name plates for the keepers, the carrier, and the man who just shot —
  // the players a viewer needs to identify at a glance.
  function drawNameLabel(ctx, state, p, y) {
    var show = p.role === 'GK' || state.ball.owner === p.index ||
      (state.ball.shot && state.ball.lastKicker === p.index);
    if (!show || state.phase === 'title') return;
    var labelY = y - 24;
    if (state.controlled === p.index && state.phase === 'play') {
      labelY = state.charging ? y - 56 : y - 38;
    }
    ctx.font = 'bold 10.5px ' + FONT;
    var w = ctx.measureText(p.name).width + 12;
    ctx.fillStyle = 'rgba(6,12,28,0.78)';
    roundRect(ctx, p.x - w / 2, labelY - 8, w, 16, 5);
    ctx.fill();
    ctx.fillStyle = p.team === 0 ? '#bcd8ff' : '#ffc4bb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.name, p.x, labelY + 0.5);
  }

  // Tired legs show under every player, not only the controlled one.
  function drawStamina(ctx, state, p, y) {
    if (p.stamina >= 0.85) return;
    if (state.controlled === p.index && state.phase === 'play') return; // bar already above him
    ctx.fillStyle = 'rgba(6,12,28,0.6)';
    ctx.fillRect(p.x - 11, y + 15, 22, 3.4);
    ctx.fillStyle = p.stamina > 0.35 ? '#7de08a' : '#ff8a7a';
    ctx.fillRect(p.x - 10, y + 15.7, 20 * p.stamina, 2);
  }

  function drawBall(ctx, state) {
    var b = state.ball;
    // A fast ball streaks: fading ghosts trail along its velocity.
    var bsp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (bsp > 220 && b.owner < 0) {
      for (var k = 3; k >= 1; k--) {
        ctx.globalAlpha = 0.36 - k * 0.08;
        ctx.fillStyle = '#f7f9fc';
        ctx.beginPath();
        ctx.arc(b.x - b.vx * 0.02 * k, b.y - b.vy * 0.02 * k, C.BALL_R * (1 - k * 0.17), 0, 6.29);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (b.shot) {
        ctx.strokeStyle = 'rgba(255,215,109,0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, C.BALL_R + 3.5, 0, 6.29);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(b.x + 2.5, b.y + 4.5, 7, 2.8, 0, 0, 6.29);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x, b.y, C.BALL_R, 0, 6.29);
    ctx.fillStyle = '#f7f9fc';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#9aa7ba';
    ctx.stroke();
    ctx.fillStyle = '#1c2433';
    for (var i = 0; i < 5; i++) {
      var a = b.spin + i * (Math.PI * 2 / 5);
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 3.8, b.y + Math.sin(a) * 3.8, 1.7, 0, 6.29);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(b.x, b.y, 1.6, 0, 6.29);
    ctx.fill();
  }

  function drawConfetti(ctx, state) {
    for (var i = 0; i < state.confetti.length; i++) {
      var c = state.confetti[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - c.t / c.life);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = CONFETTI_COLORS[c.hue % CONFETTI_COLORS.length];
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(ctx, state, ui) {
    ctx.fillStyle = '#0d1730';
    ctx.fillRect(0, 0, C.WIDTH, 84);
    ctx.fillStyle = '#2f7fe0';
    ctx.fillRect(0, 82, C.WIDTH, 2);

    ctx.textBaseline = 'middle';
    // Scoreboard, left.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#2f7fe0';
    ctx.fillRect(16, 22, 14, 14);
    ctx.font = 'bold 27px ' + FONT;
    ctx.fillStyle = '#6db3ff';
    ctx.fillText('HARBOUR', 38, 30);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.score[0] + ' — ' + state.score[1], 196, 30);
    ctx.fillStyle = '#e0453a';
    ctx.fillRect(308, 22, 14, 14);
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText('EMBER', 330, 30);
    // Possession bar under the score.
    var poss = state.stats.poss;
    var total = poss[0] + poss[1];
    var share = total > 0 ? poss[0] / total : 0.5;
    ctx.fillStyle = '#232c47';
    ctx.fillRect(16, 58, 330, 8);
    ctx.fillStyle = '#2f7fe0';
    ctx.fillRect(16, 58, 330 * share, 8);
    ctx.fillStyle = '#e0453a';
    ctx.fillRect(16 + 330 * share, 58, 330 * (1 - share), 8);
    ctx.font = '10px ' + FONT;
    ctx.fillStyle = '#8fa5c9';
    ctx.fillText('POSSESSION ' + Math.round(share * 100) + '%', 16, 75);
    ctx.font = 'bold 10px ' + FONT;
    ctx.fillStyle = '#dbe7ff';
    ctx.fillText('SHOTS ' + state.stats.shots[0] + '—' + state.stats.shots[1], 198, 75);

    // Clock, centre.
    ctx.textAlign = 'center';
    ctx.font = 'bold 32px ' + FONT;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(L.formatClock(state), L.CX, 28);
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillStyle = '#ffd76d';
    var phaseLabel = state.phase === 'fulltime' ? 'FULL TIME' : state.phase === 'halftime' ? 'HALF TIME' : state.half === 1 ? '1ST HALF' : '2ND HALF';
    ctx.fillText(phaseLabel, L.CX, 58);

    // Right: title, difficulty, keys.
    ctx.textAlign = 'right';
    ctx.font = 'bold 17px ' + FONT;
    ctx.fillStyle = '#dbe7ff';
    ctx.fillText('FLOODLIGHT FIVE', C.WIDTH - 16, 24);
    ctx.font = '12px ' + FONT;
    ctx.fillStyle = '#8fa5c9';
    ctx.fillText(C.DIFFICULTY[state.difficulty].name + (ui.muted ? ' · MUTED' : ''), C.WIDTH - 16, 46);
    ctx.fillText('P pause · M mute', C.WIDTH - 16, 64);
  }

  function drawBottom(ctx, state) {
    ctx.fillStyle = '#0d1730';
    ctx.fillRect(0, 712, C.WIDTH, 88);
    ctx.fillStyle = '#2f7fe0';
    ctx.fillRect(0, 712, C.WIDTH, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 11px ' + FONT;
    ctx.fillStyle = '#8fa5c9';
    ctx.fillText('MATCH LOG', 16, 728);
    ctx.font = '14px ' + FONT;
    var entries = state.log.slice(-3);
    for (var i = 0; i < entries.length; i++) {
      var y = 750 + i * 20;
      ctx.fillStyle = '#ffd76d';
      ctx.fillText(entries[i].t, 16, y);
      ctx.fillStyle = '#eef3ff';
      ctx.fillText(entries[i].text, 74, y);
    }
    // Mini radar: the whole shape of the match at a glance.
    var rw = 196, rh = 62;
    var rx = L.CX - rw / 2, ry = 726;
    ctx.fillStyle = 'rgba(23,92,46,0.85)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.beginPath();
    ctx.moveTo(rx + rw / 2, ry);
    ctx.lineTo(rx + rw / 2, ry + rh);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx + rw / 2, ry + rh / 2, 9, 0, 6.29);
    ctx.stroke();
    for (var q = 0; q < state.players.length; q++) {
      var pl = state.players[q];
      ctx.fillStyle = pl.team === 0 ? '#6db3ff' : '#ff8a7a';
      ctx.beginPath();
      ctx.arc(rx + (pl.x - P.x) / P.w * rw, ry + (pl.y - P.y) / P.h * rh, pl.role === 'GK' ? 2.6 : 2.2, 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rx + (state.ball.x - P.x) / P.w * rw, ry + (state.ball.y - P.y) / P.h * rh, 2.8, 0, 6.29);
    ctx.fill();
    ctx.font = 'bold 9px ' + FONT;
    ctx.fillStyle = '#8fa5c9';
    ctx.textAlign = 'center';
    ctx.fillText('RADAR', L.CX, ry - 7);

    ctx.textAlign = 'right';
    ctx.font = '12.5px ' + FONT;
    ctx.fillStyle = '#8fa5c9';
    ctx.fillText('WASD / ARROWS move · SHIFT sprint', C.WIDTH - 16, 742);
    ctx.fillText('X pass · C through-ball · SPACE shoot (hold for power)', C.WIDTH - 16, 764);
    ctx.fillText('You control the ringed Harbour player', C.WIDTH - 16, 786);
  }

  function drawBanner(ctx, state) {
    var b = state.banner;
    if (!b.title || b.t >= b.dur) return;
    var alpha = 1;
    if (b.t > b.dur - 0.35) alpha = Math.max(0, (b.dur - b.t) / 0.35);
    var isGoal = b.title === 'GOAL!';
    ctx.save();
    ctx.globalAlpha = alpha;
    var w = isGoal ? 460 : 400, h = isGoal ? 118 : 96;
    var x = L.CX - w / 2, y = 268;
    ctx.fillStyle = 'rgba(6,12,28,0.85)';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = isGoal ? '#ffd76d' : '#2f7fe0';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + (isGoal ? 52 : 38) + 'px ' + FONT;
    ctx.fillStyle = isGoal ? '#ffd76d' : '#ffffff';
    ctx.fillText(b.title, L.CX, y + h / 2 - 16);
    ctx.font = '17px ' + FONT;
    ctx.fillStyle = '#dbe7ff';
    ctx.fillText(b.sub, L.CX, y + h / 2 + 24);
    ctx.restore();
  }

  function titleButtons() {
    var diff = [];
    for (var i = 0; i < 3; i++) {
      diff.push({ x: L.CX - 240 + i * 164, y: 452, w: 152, h: 46 });
    }
    return {
      diff: diff,
      kickoff: { x: L.CX - 190, y: 556, w: 380, h: 52 }
    };
  }

  function drawTitle(ctx, state, time) {
    ctx.fillStyle = 'rgba(4,8,20,0.62)';
    ctx.fillRect(0, 84, C.WIDTH, 628);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 62px ' + FONT;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('FLOODLIGHT FIVE', L.CX, 196);
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillStyle = '#ffd76d';
    ctx.fillText('5V5 ARCADE SOCCER UNDER THE LIGHTS', L.CX, 240);
    ctx.font = '19px ' + FONT;
    ctx.fillStyle = '#6db3ff';
    ctx.fillText('HARBOUR CITY (you)', L.CX - 150, 288);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('v', L.CX, 288);
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText('EMBER UNITED', L.CX + 140, 288);
    ctx.font = '14.5px ' + FONT;
    ctx.fillStyle = '#dbe7ff';
    ctx.fillText('Two halves, real restarts, diving keepers. Outscore Ember before the clock runs out.', L.CX, 326);

    var buttons = titleButtons();
    for (var i = 0; i < 3; i++) {
      var r = buttons.diff[i];
      var selected = state.difficulty === i;
      ctx.fillStyle = selected ? '#2f7fe0' : 'rgba(13,23,48,0.9)';
      roundRect(ctx, r.x, r.y, r.w, r.h, 9);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffffff' : '#3d5178';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = 'bold 17px ' + FONT;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(C.DIFFICULTY[i].name, r.x + r.w / 2, r.y + r.h / 2);
    }
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = '#8fa5c9';
    ctx.fillText('DIFFICULTY — keys 1 · 2 · 3 or click', L.CX, 432);

    ctx.font = '15px ' + FONT;
    ctx.fillStyle = '#dbe7ff';
    ctx.fillText('Move WASD/arrows · Sprint SHIFT · Pass X · Through-ball C · Shoot SPACE (hold to charge)', L.CX, 530);

    var k = buttons.kickoff;
    var pulse = 0.75 + 0.25 * Math.sin(time * 3.4);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd76d';
    roundRect(ctx, k.x, k.y, k.w, k.h, 11);
    ctx.fill();
    ctx.font = 'bold 21px ' + FONT;
    ctx.fillStyle = '#14213d';
    ctx.fillText('KICK OFF', L.CX, k.y + k.h / 2);
    ctx.restore();
    ctx.font = '12.5px ' + FONT;
    ctx.fillStyle = '#8fa5c9';
    ctx.fillText('ENTER or click', L.CX, 628);
  }

  function scorerMinute(clockStr) {
    var mm = parseInt(clockStr.split(':')[0], 10);
    return (mm + 1) + "'";
  }

  function drawFulltime(ctx, state) {
    ctx.fillStyle = 'rgba(4,8,20,0.55)';
    ctx.fillRect(0, 84, C.WIDTH, 628);
    var w = 660, h = 452;
    var x = L.CX - w / 2, y = 150;
    ctx.fillStyle = 'rgba(8,15,34,0.94)';
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd76d';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 40px ' + FONT;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('FULL TIME', L.CX, y + 48);
    ctx.font = 'bold 32px ' + FONT;
    ctx.fillStyle = '#6db3ff';
    ctx.fillText('HARBOUR ' + state.score[0], L.CX - 130, y + 98);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('—', L.CX, y + 98);
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText(state.score[1] + ' EMBER', L.CX + 130, y + 98);
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = '#ffd76d';
    var result = state.winner === 0 ? 'HARBOUR WIN THE DERBY' : state.winner === 1 ? 'EMBER WIN THE DERBY' : 'HONOURS EVEN — A DRAW';
    ctx.fillText(result, L.CX, y + 140);

    ctx.font = 'bold 13px ' + FONT;
    ctx.fillStyle = '#8fa5c9';
    ctx.fillText('SCORERS', L.CX, y + 178);
    ctx.font = '15px ' + FONT;
    var homeGoals = state.scorers.filter(function (s) { return s.team === 0; });
    var awayGoals = state.scorers.filter(function (s) { return s.team === 1; });
    ctx.textAlign = 'right';
    ctx.fillStyle = '#dbe7ff';
    for (var i = 0; i < homeGoals.length; i++) {
      ctx.fillText(scorerMinute(homeGoals[i].clock) + ' ' + homeGoals[i].name, L.CX - 24, y + 204 + i * 22);
    }
    ctx.textAlign = 'left';
    for (var j = 0; j < awayGoals.length; j++) {
      ctx.fillText(scorerMinute(awayGoals[j].clock) + ' ' + awayGoals[j].name, L.CX + 24, y + 204 + j * 22);
    }
    if (state.scorers.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillText('No goals — the keepers ruled the night', L.CX, y + 204);
    }

    var poss = state.stats.poss;
    var total = poss[0] + poss[1];
    var share = total > 0 ? Math.round(poss[0] / total * 100) : 50;
    ctx.textAlign = 'center';
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = '#dbe7ff';
    ctx.fillText('Shots  ' + state.stats.shots[0] + ' — ' + state.stats.shots[1] + '      Possession  ' + share + '% — ' + (100 - share) + '%', L.CX, y + 340);
    // Man of the match: the night's top scorer, earliest on a tie.
    var motm = 'the keepers — no goals tonight';
    if (state.scorers.length > 0) {
      var counts = {};
      var bestName = '', bestGoals = 0;
      for (var s2 = 0; s2 < state.scorers.length; s2++) {
        var nm = state.scorers[s2].name;
        counts[nm] = (counts[nm] || 0) + 1;
        if (counts[nm] > bestGoals) { bestGoals = counts[nm]; bestName = nm; }
      }
      motm = bestName + ' (' + bestGoals + (bestGoals === 1 ? ' goal' : ' goals') + ')';
    }
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillStyle = '#ffd76d';
    ctx.fillText('MAN OF THE MATCH — ' + motm, L.CX, y + 368);
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillStyle = '#ffd76d';
    ctx.fillText('ENTER — rematch      T — title screen', L.CX, y + 392);
  }

  function drawPause(ctx) {
    ctx.fillStyle = 'rgba(4,8,20,0.55)';
    ctx.fillRect(0, 84, C.WIDTH, 628);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 44px ' + FONT;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED', L.CX, 360);
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = '#dbe7ff';
    ctx.fillText('P — resume · M — mute · T — title screen', L.CX, 402);
  }

  function draw(ctx, state, ui) {
    drawSurround(ctx, ui.time);
    drawPitch(ctx, state);
    drawBoards(ctx);
    // Players sorted by y so lower ones overlap upper ones.
    var order = state.players.slice().sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < order.length; i++) drawPlayer(ctx, state, order[i], ui.time);
    drawBall(ctx, state);
    drawConfetti(ctx, state);
    drawHud(ctx, state, ui);
    drawBottom(ctx, state);
    if (state.phase !== 'title' && state.phase !== 'fulltime') drawBanner(ctx, state);
    if (state.phase === 'title') drawTitle(ctx, state, ui.time);
    if (state.phase === 'fulltime') drawFulltime(ctx, state);
    if (ui.paused) drawPause(ctx);
  }

  FF.Render = {
    draw: draw,
    titleButtons: titleButtons
  };
})(typeof window !== 'undefined' ? window : globalThis);
