/**
 * js/sound.js
 * Lightweight Web Audio synthesizer for subtle cockpit tactile feedback.
 */

(function (global) {
  'use strict';

  class SoundEffects {
    constructor() {
      this.ctx = null;
      this.enabled = global.QuizStorage ? global.QuizStorage.getSoundEnabled() : true;
    }

    init() {
      if (!this.ctx) {
        const AudioContext = global.AudioContext || global.webkitAudioContext;
        if (AudioContext) this.ctx = new AudioContext();
      }
    }

    playTone(freq, type, duration, startVol = 0.09, endVol = 0.0001) {
      if (!this.enabled) return;
      try {
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(startVol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, endVol), this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
      } catch (e) {}
    }

    click() {
      this.playTone(760, 'sine', 0.035, 0.045, 0.001);
    }

    correct() {
      if (!this.enabled) return;
      this.playTone(587.33, 'triangle', 0.09, 0.09, 0.005);
      setTimeout(() => this.playTone(880, 'triangle', 0.18, 0.11, 0.001), 95);
    }

    incorrect() {
      if (!this.enabled) return;
      this.playTone(290, 'sawtooth', 0.13, 0.08, 0.005);
      setTimeout(() => this.playTone(215, 'sawtooth', 0.22, 0.09, 0.001), 110);
    }

    warning() {
      if (!this.enabled) return;
      this.playTone(660, 'sine', 0.12, 0.08, 0.001);
      setTimeout(() => this.playTone(660, 'sine', 0.12, 0.08, 0.001), 170);
    }

    complete() {
      if (!this.enabled) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        setTimeout(() => this.playTone(n, 'triangle', 0.22, 0.1, 0.001), i * 110);
      });
    }
  }

  global.QuizSound = new SoundEffects();
})(window);
