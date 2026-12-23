/** Original Web Audio countdown chimes, fanfare, and stage soundtracks. */

import type { CountdownLabel, StageId } from "./countdown.ts";

export const COUNTDOWN_CHIME_HZ: Record<CountdownLabel, number> = {
  "3": 784,
  "2": 784,
  "1": 784,
  "START!": 1174.66,
};

let audioCtx: AudioContext | null = null;
let musicGain: GainNode | null = null;
let musicTimer: number | null = null;
let musicEnabled = true;
let musicStage: StageId = "kid";
let musicLosing = false;
let nextNoteTime = 0;
let stepIndex = 0;

export function getGameAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = win.AudioContext || win.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  return audioCtx;
}

export function unlockGameAudio(): void {
  const ctx = getGameAudioContext();
  if (ctx && ctx.state === "suspended") void ctx.resume();
}

function playBell(ctx: AudioContext, freq: number, when: number, dur: number, peak: number): void {
  const partials = [
    { mul: 1, gain: 1 },
    { mul: 2.01, gain: 0.38 },
    { mul: 2.99, gain: 0.16 },
    { mul: 4.2, gain: 0.08 },
  ];
  for (const partial of partials) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq * partial.mul, when);
    osc.frequency.exponentialRampToValueAtTime(freq * partial.mul * 0.985, when + dur);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(peak * partial.gain, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }
}

export function playCountdownChime(label: CountdownLabel, soundOn: boolean): void {
  if (!soundOn) return;
  const ctx = getGameAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  const now = ctx.currentTime;
  const isStart = label === "START!";
  playBell(ctx, COUNTDOWN_CHIME_HZ[label], now, isStart ? 0.55 : 0.28, isStart ? 0.22 : 0.16);
  if (isStart) playBell(ctx, COUNTDOWN_CHIME_HZ[label] * 2, now + 0.02, 0.32, 0.08);
}

export function playWrongRouteChime(soundOn: boolean): void {
  if (!soundOn) return;
  const ctx = getGameAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  const now = ctx.currentTime;
  const tones = [
    { freq: 98, at: 0, dur: 0.55, peak: 0.2 },
    { freq: 73.4, at: 0.28, dur: 0.85, peak: 0.24 },
  ];
  for (const tone of tones) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(tone.freq, now + tone.at);
    osc.frequency.exponentialRampToValueAtTime(tone.freq * 0.92, now + tone.at + tone.dur);
    gain.gain.setValueAtTime(0.0001, now + tone.at);
    gain.gain.exponentialRampToValueAtTime(tone.peak, now + tone.at + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.at + tone.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + tone.at);
    osc.stop(now + tone.at + tone.dur + 0.03);
  }
}

export function playStageFanfare(soundOn: boolean): void {
  if (!soundOn) return;
  const ctx = getGameAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => playBell(ctx, freq, now + i * 0.09, 0.42, 0.14));
  playBell(ctx, 1318.5, now + 0.38, 0.55, 0.12);
}

type Vibe = {
  bpm: number;
  bass: number[];
  melody: number[];
  hatEvery: number;
  kickEvery: number;
  snareEvery: number;
  wave: OscillatorType;
  bassWave: OscillatorType;
};

export function soundtrackVibeName(stage: StageId, losing = false): string {
  if (losing) return "trap";
  if (stage === "kid" || stage === "bridge") return "arcade";
  if (stage === "teen" || stage === "ybridge" || stage === "young") return "trap";
  if (stage === "adult") return "coastal";
  return "tropical";
}

function vibeFor(stage: StageId, losing: boolean): Vibe {
  const name = soundtrackVibeName(stage, losing);
  if (name === "arcade") {
    return {
      bpm: 118,
      bass: [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 174.61, 196.0],
      melody: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 783.99, 880.0],
      hatEvery: 1,
      kickEvery: 2,
      snareEvery: 4,
      wave: "square",
      bassWave: "triangle",
    };
  }
  if (name === "trap") {
    return {
      bpm: 96,
      bass: [55.0, 55.0, 55.0, 82.41, 49.0, 49.0, 73.42, 61.74],
      melody: [440.0, 523.25, 0, 659.25, 587.33, 0, 493.88, 440.0],
      hatEvery: 1,
      kickEvery: 4,
      snareEvery: 4,
      wave: "sawtooth",
      bassWave: "sine",
    };
  }
  if (name === "coastal") {
    return {
      bpm: 90,
      bass: [110.0, 110.0, 146.83, 164.81, 98.0, 98.0, 130.81, 146.83],
      melody: [329.63, 392.0, 440.0, 392.0, 349.23, 392.0, 493.88, 440.0],
      hatEvery: 2,
      kickEvery: 4,
      snareEvery: 8,
      wave: "sine",
      bassWave: "triangle",
    };
  }
  return {
    bpm: 108,
    bass: [146.83, 146.83, 185.0, 220.0, 164.81, 164.81, 196.0, 220.0],
    melody: [587.33, 739.99, 880.0, 739.99, 659.25, 783.99, 880.0, 987.77],
    hatEvery: 1,
    kickEvery: 2,
    snareEvery: 4,
    wave: "triangle",
    bassWave: "sine",
  };
}

function ensureMusicGain(ctx: AudioContext): GainNode {
  if (!musicGain) {
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.0;
    musicGain.connect(ctx.destination);
  }
  return musicGain;
}

function tone(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  when: number,
  dur: number,
  type: OscillatorType,
  peak: number
): void {
  if (freq <= 0) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

function noiseBurst(ctx: AudioContext, dest: AudioNode, when: number, dur: number, peak: number, hp: number): void {
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = hp;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(when);
  src.stop(when + dur + 0.01);
}

function scheduleStep(ctx: AudioContext, dest: GainNode, vibe: Vibe, step: number, when: number): void {
  const beat = 60 / vibe.bpm / 2;
  if (step % vibe.kickEvery === 0) {
    tone(ctx, dest, 78, when, 0.16, "sine", 0.22);
    tone(ctx, dest, 48, when, 0.2, "sine", 0.16);
  }
  if (step % vibe.snareEvery === Math.floor(vibe.snareEvery / 2)) {
    noiseBurst(ctx, dest, when, 0.12, 0.09, 1200);
  }
  if (step % vibe.hatEvery === 0) {
    noiseBurst(ctx, dest, when, 0.04, soundtrackVibeName(musicStage, musicLosing) === "trap" ? 0.045 : 0.028, 5000);
  }
  const bass = vibe.bass[step % vibe.bass.length];
  tone(ctx, dest, bass, when, beat * 0.9, vibe.bassWave, 0.11);
  if (step % 2 === 0) {
    const note = vibe.melody[(step / 2) % vibe.melody.length];
    tone(ctx, dest, note, when, beat * 1.4, vibe.wave, 0.045);
  }
}

function tickMusic(): void {
  const ctx = getGameAudioContext();
  if (!ctx || !musicEnabled) return;
  const dest = ensureMusicGain(ctx);
  dest.gain.setTargetAtTime(0.55, ctx.currentTime, 0.05);
  const vibe = vibeFor(musicStage, musicLosing);
  const stepDur = 60 / vibe.bpm / 2;
  const horizon = ctx.currentTime + 0.14;
  if (nextNoteTime < ctx.currentTime) nextNoteTime = ctx.currentTime + 0.03;
  while (nextNoteTime < horizon) {
    scheduleStep(ctx, dest, vibe, stepIndex, nextNoteTime);
    nextNoteTime += stepDur;
    stepIndex += 1;
  }
}

export function setMusicEnabled(on: boolean): void {
  musicEnabled = on;
  const ctx = getGameAudioContext();
  if (musicGain && ctx) musicGain.gain.setTargetAtTime(on ? 0.55 : 0.0001, ctx.currentTime, 0.04);
  if (!on && musicTimer != null && typeof window !== "undefined") {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function startSoundtrack(stage: StageId, losing = false): void {
  musicStage = stage;
  musicLosing = losing;
  if (!musicEnabled) return;
  const ctx = getGameAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  ensureMusicGain(ctx);
  if (musicTimer == null && typeof window !== "undefined") {
    nextNoteTime = ctx.currentTime + 0.04;
    musicTimer = window.setInterval(tickMusic, 30);
  }
}

export function pauseGameAudio(): void {
  stopSoundtrack();
  const ctx = getGameAudioContext();
  if (ctx && ctx.state === "running") void ctx.suspend();
}

export function resumeGameAudio(): void {
  const ctx = getGameAudioContext();
  if (ctx && ctx.state === "suspended") void ctx.resume();
}

export function stopSoundtrack(): void {
  if (musicTimer != null && typeof window !== "undefined") {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
  const ctx = getGameAudioContext();
  if (musicGain && ctx) musicGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
}

export function setSoundtrackScene(stage: StageId, losing = false): void {
  musicStage = stage;
  musicLosing = losing;
}
