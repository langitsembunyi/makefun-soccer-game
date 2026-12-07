// FLOODLIGHT FIVE — pitch, teams, timings, and difficulty constants.
(function (g) {
  'use strict';
  var FF = g.FF = g.FF || {};

  FF.CONFIG = {
    WIDTH: 1280,
    HEIGHT: 800,
    PITCH: { x: 70, y: 100, w: 1140, h: 596 },
    GOAL_H: 132,
    GOAL_DEPTH: 20,
    PLAYER_R: 11,
    BALL_R: 7,
    POST_R: 4,

    HALF_SECONDS: 90,
    CLOCK_SCALE: 30, // 180 sim seconds display as a 90:00 match clock

    PLAYER_SPEED: 168,
    SPRINT_SPEED: 238,
    CARRIER_FACTOR: 0.93,
    BALL_FRICTION: 250, // px per second squared
    PASS_SPEED: 430,
    SHOT_MIN: 540,
    SHOT_MAX: 900,
    CHARGE_SECONDS: 0.7,
    PICKUP_R: 17,
    PICKUP_MAX_SPEED: 470,
    GK_CATCH_SPEED: 660,
    TACKLE_R: 25,

    TEAMS: [
      {
        id: 'home', name: 'HARBOUR', full: 'Harbour City', dir: 1,
        shirt: '#2f7fe0', shirtDark: '#1f5fae', shorts: '#f4f6f8', gkShirt: '#f2c531',
        players: [
          { role: 'GK', name: 'S. Ivers', num: 1 },
          { role: 'DF', name: 'R. Costa', num: 4 },
          { role: 'DF', name: 'M. Venn', num: 5 },
          { role: 'MF', name: 'J. Marek', num: 8 },
          { role: 'FW', name: 'T. Alda', num: 9 }
        ]
      },
      {
        id: 'away', name: 'EMBER', full: 'Ember United', dir: -1,
        shirt: '#e0453a', shirtDark: '#b02f26', shorts: '#23262b', gkShirt: '#39c26d',
        players: [
          { role: 'GK', name: 'F. Lindt', num: 1 },
          { role: 'DF', name: 'D. Kova', num: 3 },
          { role: 'DF', name: 'L. Brandt', num: 6 },
          { role: 'MF', name: 'P. Sarr', num: 10 },
          { role: 'FW', name: 'N. Okafor', num: 11 }
        ]
      }
    ],

    // Formation anchors as pitch fractions for a team attacking +x; the
    // other team mirrors x. Order matches TEAMS[].players: GK, DF, DF, MF, FW.
    FORMATION: [
      { x: 0.035, y: 0.5 },
      { x: 0.2, y: 0.27 },
      { x: 0.2, y: 0.73 },
      { x: 0.4, y: 0.5 },
      { x: 0.56, y: 0.5 }
    ],

    DIFFICULTY: [
      { name: 'ROOKIE', aiSpeed: 0.8, react: 0.3, aimErr: 46, tackle: 0.42, gk: 0.8 },
      { name: 'PRO', aiSpeed: 0.95, react: 0.18, aimErr: 26, tackle: 0.55, gk: 0.95 },
      { name: 'LEGEND', aiSpeed: 1.06, react: 0.1, aimErr: 12, tackle: 0.66, gk: 1.1 }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
