import { AUDIO } from './config.js';
import { BGM, DRUMS, INSTRUMENTS, SE } from './soundData.js';

const LOOK_AHEAD = 1; // この秒数だけ先の音符まで予約しておく(処理落ちしても途切れないように)
const CHECK_INTERVAL = 300; // 音の時計が進んでいるかを見る間隔 (ミリ秒)
const TICK = 60; // 予約を見直す間隔 (ms)
const STORAGE_KEY = 'terubo-muted';
const JINGLES = new Set(['clear', 'fail']); // 次の BGM が始まったら止める長めの音

// ---- 譜面の読み取り ----
const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (name) => SEMITONE[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0);
const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12);
const noteToMidi = (note) => 12 * (Number(note.at(-1)) + 1) + pitch(note);

/** 曲データを、8分音符ごとに鳴らす音の一覧へ展開する */
export function compileTrack(track) {
  const bass = track.bass.split(' ');
  const comp = track.comp.split(' ');
  return [...track.form].flatMap((name) => {
    const { chords, melody } = track.sections[name];
    const tokens = melody.replaceAll('|', ' ').trim().split(/\s+/);
    return tokens.map((token, i) => {
      const beat = i % 8;
      const chord = chords.split(' ')[Math.floor(i / 8)];
      const root = pitch(chord);
      const notes = [0, chord.endsWith('m') ? 3 : 4, 7];
      const low = (root > 7 ? 36 : 48) + root; // 低音
      const mid = (root > 7 ? 48 : 60) + root; // 伴奏

      const step = { drums: Object.keys(track.drums).filter((d) => track.drums[d][beat] === 'x') };
      if (token !== '.' && token !== '-') {
        let length = 1;
        while (tokens[i + length] === '-') length++;
        step.melody = { midi: noteToMidi(token), length };
      }
      if (bass[beat] !== '.') step.bass = low + notes[bass[beat] - 1];
      if (comp[beat] !== '.') step.comp = (comp[beat] === 'x' ? notes : [notes[comp[beat] - 1]]).map((n) => mid + n);
      return step;
    });
  });
}

/** プログラム生成の曲をループ再生する */
class Sequencer {
  constructor(ctx, out, track) {
    Object.assign(this, { ctx, out, track, steps: compileTrack(track), index: 0 });
    this.stepTime = 60 / track.bpm / 2;
    this.nextTime = ctx.currentTime + 0.08;
  }

  start() {
    const tick = () => this.schedule(this.ctx.currentTime + LOOK_AHEAD);
    tick();
    this.timer = setInterval(tick, TICK);
  }

  stop() {
    clearInterval(this.timer);
  }

  /** until までに鳴り始める音をすべて予約する */
  schedule(until) {
    // 処理落ちで遅れたぶんは、まとめて鳴らさずに今の位置から続ける
    if (this.nextTime < this.ctx.currentTime) this.nextTime = this.ctx.currentTime + 0.02;
    for (; this.nextTime < until; this.nextTime += this.stepTime, this.index++) this.#play(this.index % this.steps.length);
  }

  #play(i) {
    const { ctx, out, track, stepTime } = this;
    const step = this.steps[i];
    const at = this.nextTime + (i % 2 ? track.swing * stepTime : 0);
    if (step.melody) INSTRUMENTS[track.lead](ctx, out, frequency(step.melody.midi), at, step.melody.length * stepTime, track.leadVolume);
    step.comp?.forEach((n) => INSTRUMENTS[track.accompany](ctx, out, frequency(n), at, stepTime, track.accompanyVolume / Math.sqrt(step.comp.length)));
    if (step.bass) INSTRUMENTS.bass(ctx, out, frequency(step.bass), at, stepTime, 0.26);
    step.drums.forEach((d) => DRUMS[d](ctx, out, at, 0.22));
  }
}

/**
 * ゲームから使う窓口。unlock() を呼ぶまでは何を呼んでも無音で、エラーにもならない。
 *   unlock()       ユーザー操作の中で呼ぶ(自動再生制限の解除)
 *   playBgm(name)  ループ再生(再生中の曲は止まる)
 *   stopBgm()
 *   playSe(name)
 *   setPaused(on)  一時停止中は音をすべて止め、解除すると続きから鳴らす
 *   toggleMute()   ミュートを切り替えて、新しい状態を返す
 */
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.paused = false;
    this.bgm = null;
    this.sounds = { ...SE };
    this.buffers = new Map(); // url → 読み込み済みの音声
    this.combo = 0;
    this.lastPickup = -Infinity;
    this.key = 0;
    try {
      this.muted = localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      this.muted = false; // プライベートモードなどで保存できない場合
    }
  }

  /** context は動作確認で差し替えるための引数 */
  unlock(context) {
    if (this.ctx) return this.#resume();
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!context && !Context) return;
    this.#build(context ?? new Context({ latencyHint: 'interactive' }));
    if (context) return;
    this.#resume();
    this.#watch();
    for (const sound of [...Object.values(BGM), ...Object.values(SE)]) if (sound.url) this.#load(sound.url);
  }

  #build(ctx) {
    this.ctx = ctx;
    this.lastTime = null;
    this.stalled = 0; // 音の時計が止まっているのを、続けて何回見たか

    // 音が重なっても割れないよう、最後に圧縮をかける
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 8;
    limiter.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : AUDIO.volume;
    this.master.connect(limiter);
    this.seOut = this.#group(AUDIO.seVolume);
  }

  /** 画面を隠したら止め、戻ったら再開する */
  #watch() {
    document.addEventListener('visibilitychange', () => {
      this.lastTime = null;
      if (document.hidden) this.ctx.suspend().catch(() => {});
      else this.#resume();
    });
    window.addEventListener('pageshow', () => this.#resume());
    // iOS は再開に操作が要ることがあるので、次の操作でも試みる
    for (const type of ['pointerup', 'touchend', 'keydown']) window.addEventListener(type, () => this.#onGesture());
    setInterval(() => this.#checkClock(), CHECK_INTERVAL);
  }

  #resume() {
    // state は当てにならないことがあるので見ない(再生中に呼んでも害はない)
    if (!document.hidden && !this.paused) this.ctx.resume().catch(() => {});
  }

  /** iOS では、別のアプリから戻ると state が running のまま無音になることがある。時計が進むかで見分ける */
  #checkClock() {
    const { ctx } = this;
    if (document.hidden || this.paused) {
      this.lastTime = null;
      this.stalled = 0;
      return;
    }
    const now = ctx.currentTime;
    this.stalled = now === this.lastTime ? this.stalled + 1 : 0;
    if (this.lastTime !== null && now > this.lastTime) this.rebuilt = false;
    this.lastTime = now;
    // まずは、いったん止めてから再開してみる
    if (this.stalled === 2 && ctx.state === 'running') {
      ctx.suspend().catch(() => {}).then(() => { if (this.ctx === ctx) this.#resume(); });
    }
  }

  #onGesture() {
    // 再開し直しても止まったままなら、作り直す。新しい音は操作の中でないと鳴らせない
    if (this.stalled >= 4 && !this.rebuilt && !document.hidden && !this.paused) this.#rebuild();
    else if (this.ctx.state !== 'running' || this.stalled) this.#resume();
  }

  #rebuild() {
    const name = this.bgm?.name;
    this.bgm?.sequencer?.stop();
    this.bgm = this.jingleOut = null;
    this.lastPickup = -Infinity;
    this.ctx.close().catch(() => {});
    this.rebuilt = true; // 音の出ない環境で、何度も作り直さないように
    this.#build(new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' }));
    this.#resume();
    if (name) this.playBgm(name);
  }

  #group(volume) {
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    gain.connect(this.master);
    return gain;
  }

  #fadeOut(gain, seconds) {
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + seconds);
    setTimeout(() => gain.disconnect(), seconds * 1000 + 100);
  }

  #load(url) {
    if (!this.buffers.has(url)) {
      this.buffers.set(url, fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`${res.status}`))))
        .then((data) => this.ctx.decodeAudioData(data))
        .catch((error) => console.warn(`音声を読み込めません: ${url}`, error)));
    }
    return this.buffers.get(url);
  }

  async #playFile({ url, volume = 1 }, out, { loop = false, isCurrent = () => true } = {}) {
    const buffer = await this.#load(url);
    if (!buffer || !isCurrent()) return;
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    gain.gain.value = volume;
    source.connect(gain).connect(out);
    source.start();
  }

  playBgm(name) {
    const track = BGM[name];
    if (!this.ctx || !track) return;
    this.stopBgm(0.05);
    if (this.jingleOut) this.#fadeOut(this.jingleOut, 0.05);
    this.jingleOut = null;
    this.combo = 0;
    this.key = track.key ?? 0;

    const out = this.#group(AUDIO.bgmVolume * (track.url ? 1 : track.volume));
    const bgm = { name, out };
    this.bgm = bgm;
    if (track.url) {
      this.#playFile(track, out, { loop: true, isCurrent: () => this.bgm === bgm });
    } else {
      bgm.sequencer = new Sequencer(this.ctx, out, track);
      bgm.sequencer.start();
    }
  }

  stopBgm(fade = 0.25) {
    if (!this.bgm) return;
    this.bgm.sequencer?.stop();
    this.#fadeOut(this.bgm.out, fade);
    this.bgm = null;
  }

  /** 効果音を追加する(形式は soundData.js の SE と同じ) */
  addSounds(sounds) {
    Object.assign(this.sounds, sounds);
  }

  /** options: 効果音の関数へ追加で渡す値 */
  playSe(name, options) {
    const sound = this.sounds[name];
    if (!this.ctx || !sound) return;
    const now = this.ctx.currentTime;
    let out = this.seOut;

    if (name === 'pickup') {
      const gap = now - this.lastPickup;
      if (gap < 0.045) return; // ドローンでまとめて取ったときに重なりすぎないように
      this.combo = gap < AUDIO.comboWindow ? this.combo + 1 : 0;
      this.lastPickup = now;
    } else if (JINGLES.has(name)) {
      out = this.jingleOut = this.#group(AUDIO.seVolume);
    }

    if (sound.url) this.#playFile(sound, out);
    else sound(this.ctx, out, now + 0.005, { combo: this.combo, key: this.key, ...options });
  }

  setPaused(paused) {
    this.paused = paused;
    if (!this.ctx) return;
    if (paused) this.ctx.suspend().catch(() => {});
    else this.#resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
    } catch { /* 保存できなくても切り替えはできる */ }
    this.master?.gain.setTargetAtTime(this.muted ? 0 : AUDIO.volume, this.ctx.currentTime, 0.015);
    return this.muted;
  }
}
