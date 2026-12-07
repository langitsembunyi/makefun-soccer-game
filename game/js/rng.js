// FLOODLIGHT FIVE — seeded randomness (mulberry32). The simulation draws
// every random number from one of these so a seed replays a match exactly.
(function (g) {
  'use strict';
  var FF = g.FF = g.FF || {};

  function makeRng(seed) {
    var a = (seed >>> 0) || 1;
    return {
      next: function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        var t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      range: function (lo, hi) {
        return lo + (hi - lo) * this.next();
      },
      int: function (lo, hi) {
        return lo + Math.floor(this.next() * (hi - lo + 1));
      },
      pick: function (arr) {
        return arr[Math.floor(this.next() * arr.length)];
      }
    };
  }

  FF.makeRng = makeRng;
})(typeof window !== 'undefined' ? window : globalThis);
