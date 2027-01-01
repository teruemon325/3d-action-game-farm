// スマート選果モードの調整値。ランモードの src/config.js とは独立している
export const SORTING = {
  title: 'スマート選果',
  description: '作物を分けてコンテナへ! 60秒スコアアタック',
  accent: '#0f7f86',
  theme: 'autumn', // 空・山・光に使う季節 (src/config.js の STAGES の id)
  bgm: 'summer', // soundData.js の BGM のキー

  duration: 60, // 制限時間 (秒)
  comboBonus: 50, // 2コンボ目から、1コンボごとに増えるボーナス点
  comboMax: 10, // ボーナスが増える上限のコンボ数

  walkSpeed: 7, // 移動の速さ (m/s)
  acceleration: 12, // 大きいほどキビキビ動き出して止まる
  turnRate: 12, // 大きいほど素早く向きを変える
  playerRadius: 0.5,
  pickRange: 1.9, // 「持つ」が届く距離 (m)
  dropRange: 1.9, // コンテナの端から、この距離で「入れる」ができる (m)
  guideRange: 7, // 正しいコンテナがこの距離から光り始める (m)

  maxItems: 9, // 同時に並ぶ作物の数
  spawnInterval: 0.6, // 補充の間隔 (秒)
  // 出やすさの比率。得点と名前は src/config.js の HARVEST を使う
  items: { apple: 36, satoimo: 8, tomato: 15, cabbage: 14, eggplant: 14, cucumber: 13 },

  camera: { back: 8.6, height: 5, lookAhead: 4.5, sway: 0.28, follow: 6 }, // sway: 進行方向へ回り込む角度 (ラジアン)

  yard: { halfX: 11, halfZ: 9 }, // 箱庭の広さ
  start: { x: 0, z: 3 },
  // コンテナ。accepts が null のものは「ほかのどれにも当てはまらない作物」を受け入れる
  bins: [
    { id: 'red', name: '赤コンテナ', color: '#e2332d', icon: 'apple', accepts: ['apple'], x: -7, z: -7.7 },
    { id: 'brown', name: '茶コンテナ', color: '#8a5527', icon: 'satoimo', accepts: ['satoimo'], x: 0, z: -7.7 },
    { id: 'green', name: '緑コンテナ', color: '#2f9e4f', icon: 'cabbage', accepts: null, x: 7, z: -7.7 },
  ],
  binSize: { halfX: 1.7, halfZ: 1.15, height: 1.15 },
  // 通り抜けられない置物 (x, z は中心)。柵との間は、テルボが通れる幅を空けるか、ぴったり寄せる
  tables: [{ x: 0, z: -1.6, halfX: 1.9, halfZ: 0.75 }],
  crates: [{ x: -10.25, z: 1.5, halfX: 0.75, halfZ: 0.75 }, { x: 10.25, z: 1.5, halfX: 0.75, halfZ: 0.75 }],
};

/** その作物を入れるべきコンテナ */
export const binFor = (kind) => SORTING.bins.find((b) => b.accepts?.includes(kind)) ?? SORTING.bins.find((b) => !b.accepts);
