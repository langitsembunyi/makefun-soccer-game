// FLOODLIGHT FIVE — procedural match audio: referee whistle, boot on ball,
// goal roar, and a low crowd bed. Everything is synthesized; no audio files.
(function (g) {
  'use strict';
  var FF = g.FF = g.FF || {};

  var ctx = null;
  var master = null;
  var crowdGain = null;
  var muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startCrowd();
    return true;
  }

  function noiseBuffer(seconds) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startCrowd() {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(3);
    src.loop = true;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.035;
    src.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(master);
    src.start();
  }

  function whistle(count) {
    if (!ensure()) return;
    var t = ctx.currentTime;
    for (var i = 0; i < count; i++) {
      var osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 2350;
      var gain = ctx.createGain();
      var start = t + i * 0.22;
      var dur = count === 1 ? 0.16 : 0.13;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.07, start + 0.015);
      gain.gain.setValueAtTime(0.07, start + dur - 0.02);
      gain.gain.linearRampToValueAtTime(0, start + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    }
  }

  function kick(power) {
    if (!ensure()) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 + power * 60, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12 + power * 0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  function post() {
    if (!ensure()) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 1240;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  function goalRoar() {
    if (!ensure()) return;
    var t = ctx.currentTime;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(2.2);
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700, t);
    filter.frequency.linearRampToValueAtTime(1100, t + 0.4);
    filter.Q.value = 0.7;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.34, t + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 2.0);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
    src.stop(t + 2.2);
    if (crowdGain) {
      crowdGain.gain.cancelScheduledValues(t);
      crowdGain.gain.setValueAtTime(0.12, t + 0.1);
      crowdGain.gain.linearRampToValueAtTime(0.035, t + 2.4);
    }
  }

  function play(type, power) {
    if (muted) return;
    if (type === 'whistle') whistle(power >= 3 ? 3 : power >= 2 ? 2 : 1);
    else if (type === 'kick') kick(power || 0.3);
    else if (type === 'post') post();
    else if (type === 'goal') goalRoar();
    else if (type === 'save') kick(0.5);
    else if (type === 'tackle') kick(0.25);
    else if (type === 'slide') kick(0.12);
    else if (type === 'foul') whistle(1);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  FF.Audio = {
    ensure: ensure,
    play: play,
    toggleMute: toggleMute,
    isMuted: function () { return muted; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
