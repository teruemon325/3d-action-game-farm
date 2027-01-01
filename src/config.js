// ゲームバランスと見た目の調整値はすべてここに集約

/** 全ステージ共通 */
export const CONFIG = {
  lanes: [-2, 0, 2], // 各レーンの x 座標
  laneChangeRate: 14, // 大きいほど素早くレーン移動(slide のないステージ)
  jumpVelocity: 9.5,
  gravity: 26,
  jumpBuffer: 0.12, // 着地直前のジャンプ入力を受け付ける秒数

  clearBonus: 1000,

  droneDuration: 6, // ドローンモードの秒数
  droneCharge: 20, // この数を自力で集めるとドローン出動
  droneRange: 16, // 引き寄せる前方距離 (m)
};

/**
 * 集めるものの名前・得点・色。
 * rare: 金の輪と豪華な演出が付く / hot: 湯気と暖色の光が付く
 */
export const HARVEST = {
  apple: { name: 'りんご', score: 100, color: '#f0302a' },
  carrot: { name: 'にんじん', score: 200, color: '#ff8a1f' },
  potato: { name: 'じゃがいも', score: 120, color: '#e3b76c' },
  cucumber: { name: 'きゅうり', score: 120, color: '#25963c' },
  asparagus: { name: 'アスパラガス', score: 150, color: '#8ed957' },
  tomato: { name: 'トマト', score: 150, color: '#ff4a2e' },
  sweetPotato: { name: 'さつまいも', score: 180, color: '#c42a6e' },
  eggplant: { name: 'なす', score: 200, color: '#6a2bb8' },
  cabbage: { name: 'キャベツ', score: 250, color: '#7cc94e' },
  satoimo: { name: '二子さといも', score: 500, color: '#b87a48', rare: true },

  bakedApple: { name: '焼きりんご', score: 200, color: '#b8431f', hot: true },
  bakedSweetPotato: { name: '焼き芋', score: 250, color: '#f5b52a', hot: true },
  hotpot: { name: '野菜鍋', score: 350, color: '#8c5334', hot: true },
  imonoko: { name: '芋の子汁', score: 500, color: '#c22a22', hot: true, rare: true },
};

/**
 * ステージ一覧。ここに1件追加すれば選択画面にも自動で並ぶ。
 *
 * goalDistance  ゴールまでの距離 (m)
 * speed         [開始時, ゴール直前] の速度 (m/s)
 * slide         レーン移動の滑り。null なら滑らない
 *   response      大きいほど素早く動き出して早く収まる (目安 10〜18)
 *   friction      1 = 行き過ぎずに止まる / 小さいほどよく滑る (目安 0.6〜1)
 * course
 *   gap           障害物の列の間隔 [序盤, 終盤] (m)。速いステージほど広く取る
 *   doubleChance  2レーンをふさぐ確率(必ず1レーンは空く)
 *   arcChance     跳べる障害物の上にアイテムのアーチが出る確率
 *   mixChance     3個並びの真ん中が別の種類に変わる確率
 *   drones        青いドローンが出る位置(コース全体に対する割合)
 * items         出やすさの比率(大きいほどよく出る)
 * rare          レア枠の種類と、1コースに出る個数 [最小, 最大]
 * featured      プレイ中の画面に個数を出す種類
 * theme         景色。trees: 'leafy' | 'bare'、weather: null で何も舞わない
 */
export const STAGES = [
  {
    id: 'spring',
    name: '春夏の野菜畑',
    season: '春夏',
    level: 'やさしい',
    accent: '#2f9e4f',
    description: 'とれたて野菜がいっぱい。まずはここから!',
    clearMessage: '今日の収穫、大成功!',
    countLabel: '収穫',
    goalDistance: 750,
    speed: [12.5, 19],
    slide: null,
    course: { gap: [16, 21], doubleChance: 0.5, arcChance: 0.45, mixChance: 0.5, drones: [0.25, 0.6] },
    items: { asparagus: 18, cucumber: 18, tomato: 18, potato: 17, carrot: 12, cabbage: 10, apple: 7 },
    rare: { kind: 'satoimo', count: [1, 1] },
    featured: 'apple',
    theme: {
      sky: { horizon: '#d3edf8', top: '#3fa4ea', cloud: '#ffffff' },
      fog: [45, 150],
      light: { sky: '#eaf7ff', ground: '#9dbb72', ambient: 1.9, sun: '#fff3d6', sunPower: 2.3 },
      mountain: { body: '#7fa3c4', hills: ['#86c487', '#a2d394'], snow: [0.1, 0.4] }, // snow: 山頂の雪が届く範囲
      ground: {
        grass: '#8ccb5a', verge: '#58ad3c', soil: '#9a6838', soilCenter: '#a87443',
        tufts: ['#4f9e35', '#63b544', '#7cc653'], clods: ['#8a5a2f', '#b98553', '#7d5129'],
      },
      field: { base: '#8f6237', levee: '#6ab845', plants: ['#5fbf3c', '#7fd24f', '#98de62'], size: 0.85, step: [1.5, 0.8] },
      trees: { type: 'leafy', rows: 3, crowns: ['#4fae43', '#62bd4e', '#45a33f'], dots: '#ffe3ec', dotSize: 0.7, dotCount: 5 },
      weather: null,
      snowy: false,
    },
  },
  {
    id: 'autumn',
    name: '秋のりんご&さといも畑',
    season: '秋',
    level: 'ふつう',
    accent: '#d2561c',
    description: 'りんごが大豊作。二子さといもも見つけやすい!',
    clearMessage: '実りの秋、カゴいっぱい!',
    countLabel: '収穫',
    goalDistance: 850,
    speed: [14, 22],
    slide: null,
    course: { gap: [16, 21.5], doubleChance: 0.72, arcChance: 0.55, mixChance: 0.45, drones: [0.25, 0.6] },
    items: { apple: 70, sweetPotato: 13, eggplant: 13, carrot: 2, potato: 2 },
    rare: { kind: 'satoimo', count: [2, 3] },
    featured: 'apple',
    theme: {
      sky: { horizon: '#ffdfb5', top: '#6d9fd6', cloud: '#fff1de' },
      fog: [45, 150],
      light: { sky: '#fff0dc', ground: '#b98d4c', ambient: 1.8, sun: '#ffd79a', sunPower: 2.4 },
      mountain: { body: '#8c86a8', hills: ['#c9743a', '#dc9c48'], snow: [0.06, 0.15] },
      ground: {
        grass: '#c2b04e', verge: '#a79a3c', soil: '#8f5c30', soilCenter: '#a06c3c',
        tufts: ['#c98a2e', '#d9a63c', '#b5632a'], clods: ['#7d4e28', '#b0793f', '#cf6a2c'],
      },
      field: { base: '#d9a62c', levee: '#a89a3e', plants: ['#f2c53d', '#e8b52e', '#ffd75a'], size: 1, step: [0.8, 0.9] },
      trees: { type: 'leafy', rows: 4, crowns: ['#6f9a38', '#8a9c36', '#c48a30', '#5c8f38'], dots: '#f0201f', dotSize: 1.15, dotCount: 8 },
      weather: { count: 45, colors: ['#e0702a', '#f0b03c', '#c8402a'], size: 0.13, fall: 1.6, drift: 1.6 },
      snowy: false,
    },
  },
  {
    id: 'winter',
    name: '冬のあったかグルメラン',
    season: '冬',
    level: 'むずかしい',
    accent: '#2f74c8',
    description: '雪道はほんのり滑るよ。ほかほかグルメで高得点!',
    clearMessage: '体も心も、ぽっかぽか!',
    countLabel: 'グルメ',
    goalDistance: 950,
    speed: [15, 24],
    slide: { response: 13, friction: 0.72 },
    course: { gap: [19.5, 27], doubleChance: 0.7, arcChance: 0.55, mixChance: 0.5, drones: [0.22, 0.5, 0.78] },
    items: { bakedApple: 42, bakedSweetPotato: 35, hotpot: 23 },
    rare: { kind: 'imonoko', count: [1, 2] },
    featured: 'hotpot',
    theme: {
      sky: { horizon: '#dcebf7', top: '#3d8fdb', cloud: '#ffffff' },
      fog: [45, 145],
      light: { sky: '#e6f1ff', ground: '#aebfd2', ambient: 1.7, sun: '#fff4e2', sunPower: 1.9 },
      mountain: { body: '#f6faff', hills: ['#d3e0ec', '#e2ebf4'], snow: null },
      ground: {
        grass: '#f0f5fb', verge: '#dce7f2', soil: '#c9baac', soilCenter: '#d8cbbe',
        tufts: ['#ffffff', '#eef4fb', '#cdb98c'], clods: ['#ffffff', '#f2f6fb', '#e6eef7'],
      },
      field: { base: '#f7faff', levee: '#dfe9f4', plants: ['#c9b27a', '#b89c62', '#e8e2d2'], size: 0.4, step: [1.5, 1.3] },
      trees: { type: 'bare', rows: 3 },
      weather: { count: 320, colors: ['#ffffff'], size: 0.065, fall: 2.4, drift: 0.7 },
      snowy: true, // 障害物の雪・足元の雪煙
    },
  },
];
