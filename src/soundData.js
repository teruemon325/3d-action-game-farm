/**
 * 音のデータ。すべて Web Audio API で鳴らすオリジナルで、外部ファイルは使わない。
 *
 * MP3 などに差し替えるときは public/audio/ にファイルを置き、
 *   BGM:  spring: { url: './audio/spring.mp3', volume: 1, key: 0 }
 *   効果音: jump: { url: './audio/jump.mp3', volume: 1 }
 * のように、その項目を url 付きのオブジェクトに置き換える。
 */

// ---- 楽器 (ctx, 出力先, 周波数, 開始時刻, 長さ, 音量) ----

/** すばやく立ち上がり、dur かけて減衰して、最後にプツッと鳴らないよう閉じる音量変化 */
function envelope(gain, at, dur, vol, attack) {
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(vol, at + attack);
  gain.gain.exponentialRampToValueAtTime(vol * 0.02, at + dur);
  gain.gain.linearRampToValueAtTime(0, at + dur + 0.015);
}

/** 1つの発振器に、立ち上がりの速い減衰を付けて鳴らす。to を渡すと音程がすべる */
export function tone(ctx, out, { type = 'sine', freq, to, at, dur, vol, attack = 0.005 }) {
  if (freq > 16000) return; // 高すぎる倍音は聞こえないので省く
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, at + dur);
  envelope(gain, at, dur, vol, attack);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

const noiseBuffers = new WeakMap();
/** ざらっとした音(シュッ・打楽器)。freq から to へフィルターを動かす */
export function noise(ctx, out, { filter = 'bandpass', freq, to = freq, q = 1, at, dur, vol }) {
  if (!noiseBuffers.has(ctx)) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  const source = ctx.createBufferSource();
  const biquad = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = noiseBuffers.get(ctx);
  biquad.type = filter;
  biquad.Q.value = q;
  biquad.frequency.setValueAtTime(freq, at);
  biquad.frequency.exponentialRampToValueAtTime(to, at + dur);
  envelope(gain, at, dur, vol, Math.min(0.015, dur / 4));
  source.connect(biquad).connect(gain).connect(out);
  source.start(at, 0, dur + 0.02);
}

export const INSTRUMENTS = {
  marimba(ctx, out, freq, at, dur, vol) {
    tone(ctx, out, { freq, at, dur: 0.38 + dur * 0.3, vol });
    tone(ctx, out, { freq: freq * 4, at, dur: 0.09, vol: vol * 0.35 });
  },
  pico(ctx, out, freq, at, dur, vol) {
    tone(ctx, out, { type: 'square', freq, at, dur: dur * 0.9 + 0.06, vol: vol * 0.32 });
    tone(ctx, out, { type: 'triangle', freq, at, dur: dur * 0.9 + 0.1, vol: vol * 0.5 });
  },
  wood(ctx, out, freq, at, dur, vol) {
    tone(ctx, out, { type: 'triangle', freq, at, dur: dur + 0.25, vol: vol * 0.8, attack: 0.015 });
    tone(ctx, out, { freq: freq * 2, at, dur: dur * 0.6 + 0.1, vol: vol * 0.2, attack: 0.01 });
  },
  musicBox(ctx, out, freq, at, dur, vol) {
    tone(ctx, out, { freq, at, dur: 1.1 + dur, vol: vol * 0.8, attack: 0.002 });
    tone(ctx, out, { freq: freq * 2.76, at, dur: 0.35, vol: vol * 0.16, attack: 0.002 });
    tone(ctx, out, { freq: freq * 5.4, at, dur: 0.12, vol: vol * 0.1, attack: 0.002 });
  },
  bass(ctx, out, freq, at, dur, vol) {
    tone(ctx, out, { type: 'triangle', freq, at, dur: dur + 0.12, vol });
  },
};

export const DRUMS = {
  kick: (ctx, out, at, vol) => tone(ctx, out, { freq: 150, to: 48, at, dur: 0.14, vol }),
  hat: (ctx, out, at, vol) => noise(ctx, out, { filter: 'highpass', freq: 7500, at, dur: 0.045, vol: vol * 0.35 }),
  clap: (ctx, out, at, vol) => noise(ctx, out, { freq: 1700, q: 0.8, at, dur: 0.11, vol: vol * 0.6 }),
  bell: (ctx, out, at, vol) => noise(ctx, out, { filter: 'bandpass', freq: 9500, q: 6, at, dur: 0.09, vol: vol * 0.7 }),
};

/**
 * ステージの曲。1小節 = 8分音符8個。
 * melody  音名 / '-' のばす / '.' 休み
 * chords  1小節に1つ
 * bass    和音の何番目を鳴らすか (1=根音 3=5度)   comp 伴奏 (1〜3、x=和音まとめて)
 * drums   x で鳴らす
 * key     収穫音の高さを曲に合わせるための主音 (C からの半音数)
 * form    セクションを演奏する順番(最後まで行くと先頭へ戻る)
 */
export const BGM = {
  // 明るく弾むマリンバ
  spring: {
    bpm: 126, key: 0, swing: 0, volume: 1,
    lead: 'marimba', accompany: 'pico', leadVolume: 0.34, accompanyVolume: 0.1,
    bass: '1 . . . 3 . . .', comp: '. . x . . . x .',
    drums: { kick: 'x...x...', hat: '..x...x.' },
    form: 'AAB',
    sections: {
      A: {
        chords: 'C F G C Am F G C',
        melody: `G4 . C5 . E5 . D5 C5 | A4 . C5 . F5 . E5 - | D5 . B4 . G4 . A4 B4 | C5 . E5 . C5 - . . |
                 E5 . E5 D5 C5 . A4 . | F5 . F5 E5 D5 . C5 . | B4 . D5 . G5 . F5 D5 | E5 . C5 . C5 - . .`,
      },
      B: {
        chords: 'F G Em Am F G C G',
        melody: `A4 C5 F5 . A5 . F5 . | G5 . D5 . B4 . D5 . | G4 B4 E5 . G5 . E5 . | C5 . E5 . A5 - . . |
                 F5 . A5 . G5 . F5 . | D5 . G5 . F5 . D5 . | E5 . C5 . G4 . C5 . | D5 - G4 A4 B4 - . .`,
      },
    },
  },
  // 速くて爽やかなピコピコ
  summer: {
    bpm: 156, key: 2, swing: 0, volume: 0.95,
    lead: 'pico', accompany: 'marimba', leadVolume: 0.3, accompanyVolume: 0.13,
    bass: '1 . 1 . 3 . 1 .', comp: '1 2 3 2 1 2 3 2',
    drums: { kick: 'x...x...', clap: '..x...x.', hat: '.x.x.x.x' },
    form: 'AAB',
    sections: {
      A: {
        chords: 'D A Bm G D A G A',
        melody: `D5 . F#5 A5 . F#5 D5 . | C#5 . E5 A5 . E5 C#5 . | B4 . D5 F#5 . D5 B4 . | G4 B4 D5 . G5 - F#5 E5 |
                 F#5 . A5 F#5 . D5 F#5 . | E5 . C#5 A4 . C#5 E5 . | G5 . F#5 . E5 . D5 . | E5 - - C#5 A4 - . .`,
      },
      B: {
        chords: 'G A F#m Bm G A D A',
        melody: `B4 . D5 . G5 . B5 . | A5 . G5 . E5 . C#5 . | A4 . C#5 . F#5 . A5 . | F#5 . E5 . D5 - . . |
                 G5 G5 . B5 . G5 D5 . | E5 E5 . A5 . E5 C#5 . | D5 . F#5 . A5 . F#5 . | E5 - . . A4 . C#5 .`,
      },
    },
  },
  // ゆったり跳ねる、温かい木の音
  autumn: {
    bpm: 112, key: 5, swing: 0.3, volume: 1,
    lead: 'wood', accompany: 'marimba', leadVolume: 0.34, accompanyVolume: 0.14,
    bass: '1 . . 1 3 . . .', comp: '. . x . . . x x',
    drums: { kick: 'x...x..x', hat: '..x...x.' },
    form: 'AAB',
    sections: {
      A: {
        chords: 'F C Dm Bb F C Bb C',
        melody: `C5 - A4 C5 F5 - E5 D5 | E5 - C5 - G4 - . . | D5 - F5 D5 A4 - G4 F4 | Bb4 - D5 - F5 - . . |
                 A5 - G5 F5 C5 - F5 - | G5 - F5 E5 C5 - . . | D5 - Bb4 D5 F5 - D5 - | C5 - E5 - G5 - . .`,
      },
      B: {
        chords: 'Bb C Am Dm Gm C F F',
        melody: `D5 - F5 - Bb5 - A5 G5 | G5 - E5 - C5 - . . | C5 - E5 - A5 - G5 E5 | F5 - D5 - A4 - . . |
                 Bb4 - D5 G5 F5 - D5 - | E5 - G5 E5 C5 - Bb4 - | A4 - C5 F5 A5 - G5 - | F5 - - - . . . .`,
      },
    },
  },
  // きらきらしたオルゴール
  winter: {
    bpm: 124, key: 7, swing: 0, volume: 0.95,
    lead: 'musicBox', accompany: 'musicBox', leadVolume: 0.3, accompanyVolume: 0.09,
    bass: '1 . . . 3 . . .', comp: '1 2 3 2 1 2 3 2',
    drums: { bell: 'x.x.x.x.' },
    form: 'AAB',
    sections: {
      A: {
        chords: 'G D Em C G D C D',
        melody: `B5 . G5 . D5 . G5 . | A5 . F#5 . D5 - . . | G5 . E5 . B4 . E5 . | G5 . E5 . C5 - . . |
                 D5 G5 B5 . D6 . B5 . | A5 . D6 . A5 - F#5 - | E5 G5 C6 . B5 . G5 . | A5 - F#5 - D5 - . .`,
      },
      B: {
        chords: 'C D Bm Em Am D G G',
        melody: `E5 . G5 . C6 . E6 . | D6 . A5 . F#5 . A5 . | D5 . F#5 . B5 . D6 . | B5 . G5 . E5 - . . |
                 C6 . A5 . E5 . A5 . | D5 . F#5 . A5 . C6 . | B5 - G5 - D5 - G5 - | G5 - . . . . . .`,
      },
    },
  },
};

// ---- 効果音 (ctx, 出力先, 開始時刻, { combo, key }) ----
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const PENTATONIC = [0, 2, 4, 7, 9]; // どの和音の上でも濁りにくい音階
/** 音符を並べて鳴らす。notes: [MIDI番号, 開始の遅れ, 長さ] */
const phrase = (ctx, out, at, instrument, vol, notes) => notes.forEach(([n, delay, dur]) => INSTRUMENTS[instrument](ctx, out, midi(n), at + delay, dur, vol));

export const SE = {
  // シュッ
  lane(ctx, out, at) {
    noise(ctx, out, { freq: 1400, to: 4200, q: 1, at, dur: 0.14, vol: 0.9 });
  },
  // ピョン↑
  jump(ctx, out, at) {
    tone(ctx, out, { type: 'triangle', freq: 300, to: 950, at, dur: 0.24, vol: 0.6 });
    tone(ctx, out, { type: 'square', freq: 600, to: 1900, at: at + 0.02, dur: 0.18, vol: 0.09 });
  },
  // ピロン♪ 続けて取るほど音階が上がる
  pickup(ctx, out, at, { combo, key }) {
    const note = (i) => 72 + key + PENTATONIC[i % 5] + 12 * Math.floor(i / 5);
    const step = Math.min(combo, 7);
    phrase(ctx, out, at, 'marimba', 0.36, [[note(step), 0, 0.05], [note(step + 2), 0.06, 0.12]]);
  },
  // キラキラ + ミニファンファーレ
  rare(ctx, out, at, { key }) {
    const k = 60 + key;
    phrase(ctx, out, at, 'pico', 0.32, [[k + 12, 0, 0.08], [k + 12, 0.1, 0.08], [k + 16, 0.2, 0.08], [k + 19, 0.3, 0.45], [k + 16, 0.3, 0.45]]);
    phrase(ctx, out, at, 'musicBox', 0.16, [24, 28, 31, 36, 31, 36, 40, 43].map((n, i) => [k + n, 0.34 + i * 0.07, 0.2]));
  },
  // NEW RECORD: タタタ ターン♪ + きらめき
  record(ctx, out, at) {
    phrase(ctx, out, at, 'pico', 0.3, [[72, 0, 0.08], [76, 0.1, 0.08], [79, 0.2, 0.08], [84, 0.3, 0.55], [79, 0.3, 0.55], [76, 0.3, 0.55]]);
    phrase(ctx, out, at, 'musicBox', 0.16, [84, 88, 91, 96, 91, 96, 100, 103].map((n, i) => [n, 0.36 + i * 0.07, 0.25]));
  },
  // ドローン出動: プルルッ↑
  drone(ctx, out, at) {
    for (let i = 0; i < 4; i++) tone(ctx, out, { type: 'triangle', freq: 520 * 1.22 ** i, to: 620 * 1.22 ** i, at: at + i * 0.065, dur: 0.1, vol: 0.32 });
  },
  // ボカッ → ヒュ〜ン → ポヨン
  fail(ctx, out, at) {
    noise(ctx, out, { filter: 'lowpass', freq: 1200, to: 200, at, dur: 0.18, vol: 0.6 });
    tone(ctx, out, { freq: 190, to: 60, at, dur: 0.2, vol: 0.5 });
    [[67, 0.25], [66, 0.45], [65, 0.65]].forEach(([n, d]) => tone(ctx, out, { type: 'square', freq: midi(n), to: midi(n - 1), at: at + d, dur: 0.17, vol: 0.12 }));
    tone(ctx, out, { type: 'square', freq: midi(64), to: midi(50), at: at + 0.85, dur: 0.6, vol: 0.13 });
    tone(ctx, out, { freq: 160, to: 420, at: at + 1.45, dur: 0.16, vol: 0.35 });
  },
  // パパパパーン♪
  clear(ctx, out, at, { key }) {
    const k = 60 + key;
    phrase(ctx, out, at, 'pico', 0.34, [
      [k + 7, 0, 0.1], [k + 7, 0.14, 0.1], [k + 7, 0.28, 0.1], [k + 12, 0.42, 0.3],
      [k + 9, 0.8, 0.12], [k + 11, 0.97, 0.12], [k + 12, 1.14, 0.12], [k + 14, 1.31, 0.12], [k + 16, 1.48, 1.0],
      [k + 12, 1.48, 1.0], [k + 7, 1.48, 1.0],
    ]);
    phrase(ctx, out, at, 'bass', 0.34, [[k - 12, 0.42, 0.3], [k - 7, 0.8, 0.28], [k - 5, 1.14, 0.28], [k - 12, 1.48, 0.9]]);
    phrase(ctx, out, at, 'musicBox', 0.15, [24, 28, 31, 36, 40, 43, 48].map((n, i) => [k + n, 1.55 + i * 0.08, 0.3]));
  },
};
