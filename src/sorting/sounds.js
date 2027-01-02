import { INSTRUMENTS, noise, tone } from '../soundData.js';

const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const SCALE = [0, 2, 4, 7, 9];

/** 選果モードの効果音。形式は soundData.js の SE と同じ */
export const SORTING_SE = {
  // ヒョイッ
  sortHold(ctx, out, at) {
    tone(ctx, out, { type: 'triangle', freq: 420, to: 840, at, dur: 0.12, vol: 0.45 });
    tone(ctx, out, { freq: 1260, at: at + 0.07, dur: 0.09, vol: 0.16 });
  },
  // ポトッ
  sortPut(ctx, out, at) {
    tone(ctx, out, { type: 'triangle', freq: 420, to: 210, at, dur: 0.13, vol: 0.45 });
  },
  // ピンポーン♪ コンボが続くほど高くなる
  sortCorrect(ctx, out, at, { combo, key }) {
    const i = Math.min(combo, 8);
    const root = 67 + key + SCALE[i % 5] + 12 * Math.floor(i / 5);
    [[root, 0], [root + 4, 0.08], [root + 7, 0.16], [root + 12, 0.24]].forEach(([n, d]) => INSTRUMENTS.marimba(ctx, out, midi(n), at + d, 0.14, 0.34));
  },
  // ブッブー + ボヨヨン
  sortWrong(ctx, out, at) {
    for (const d of [0, 0.17]) {
      tone(ctx, out, { type: 'square', freq: 156, at: at + d, dur: 0.14, vol: 0.2 });
      tone(ctx, out, { type: 'sawtooth', freq: 165, at: at + d, dur: 0.14, vol: 0.14 });
    }
    [0, 1, 2].forEach((i) => tone(ctx, out, { freq: 330 - i * 60, to: 190 - i * 30, at: at + 0.36 + i * 0.1, dur: 0.11, vol: 0.34 - i * 0.07 }));
  },
  // 自動選果ロボ出動: ピポパッ↑ + ウィーン
  sortRobotGo(ctx, out, at) {
    [660, 880, 1320].forEach((freq, i) => tone(ctx, out, { type: 'triangle', freq, at: at + 0.3 + i * 0.09, dur: 0.1, vol: 0.3 }));
    tone(ctx, out, { type: 'triangle', freq: 170, to: 430, at: at + 0.58, dur: 0.4, vol: 0.18 });
  },
  // スキャン: ピロロロ
  sortRobotScan(ctx, out, at) {
    for (let i = 0; i < 5; i++) tone(ctx, out, { freq: 1500 + (i % 2) * 420, at: at + i * 0.09, dur: 0.06, vol: 0.1 });
  },
  // 判定: ピコン
  sortRobotFound(ctx, out, at) {
    tone(ctx, out, { type: 'triangle', freq: 1175, at, dur: 0.07, vol: 0.2 });
    tone(ctx, out, { type: 'triangle', freq: 1760, at: at + 0.08, dur: 0.14, vol: 0.2 });
  },
  // コンテナへ: ポン
  sortRobotDone(ctx, out, at) {
    tone(ctx, out, { type: 'triangle', freq: 520, to: 780, at, dur: 0.13, vol: 0.3 });
  },
  // 残りわずか: ピッ
  sortTick(ctx, out, at) {
    tone(ctx, out, { type: 'square', freq: 1175, at, dur: 0.08, vol: 0.12 });
  },
  // ピピーーッ
  sortWhistle(ctx, out, at) {
    for (const [delay, length] of [[0, 0.16], [0.24, 0.85]]) {
      for (let t = 0; t < length; t += 0.035) {
        tone(ctx, out, { type: 'triangle', freq: 2350, to: 2520, at: at + delay + t, dur: 0.045, vol: 0.3 });
      }
      noise(ctx, out, { freq: 2600, q: 4, at: at + delay, dur: length, vol: 0.18 });
    }
  },
};
