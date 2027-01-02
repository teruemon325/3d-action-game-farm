// ゲームバランスと見た目の調整値はすべてここに集約

/** 全ステージ共通 */
export const CONFIG = {
  lanes: [-2, 0, 2], // 各レーンの x 座標
  laneChangeRate: 14, // 大きいほど素早くレーン移動(slide のないステージ)
  jumpVelocity: 9.5,
  gravity: 26,
  jumpBuffer: 0.12, // 着地直前のジャンプ入力を受け付ける秒数

  swipeThreshold: 30, // 指がこの距離 (px) 動いたらスワイプとみなす

  clearBonus: 1000,

  enableDroneItem: true, // コース上に、取ると働く青いドローンを出す
  enableAutoDrone: false, // true にすると、集めた数のゲージがたまって自動でも出動する
  droneDuration: 6, // 1回の出動で働く秒数
  droneCharge: 20, // この数を自力で集めるとドローン出動
  droneRange: 16, // 引き寄せる前方距離 (m)
};

/** 音量 (0〜1)。曲や効果音そのものは soundData.js */
export const AUDIO = {
  volume: 0.8, // 全体
  bgmVolume: 0.5,
  seVolume: 0.9,
  comboWindow: 0.9, // この秒数以内に続けて取ると、収穫音が1段ずつ上がる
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
  satoimo: { name: 'さといも', score: 500, color: '#b87a48', rare: true },

  bakedApple: { name: '焼きりんご', score: 200, color: '#b8431f', hot: true },
  bakedSweetPotato: { name: '焼き芋', score: 250, color: '#f5b52a', hot: true },
  hotpot: { name: '野菜鍋', score: 350, color: '#8c5334', hot: true },
  imonoko: { name: '芋の子汁', score: 500, color: '#c22a22', hot: true, rare: true },
};

/**
 * ステージ一覧。ここに1件追加すれば選択画面にも自動で並ぶ。
 *
 * bgm           soundData.js の BGM のキー
 * goalDistance  ゴールまでの距離 (m)
 * speed         [開始時, ゴール直前] の速度 (m/s)
 * slide         レーン移動の滑り。null なら滑らない
 *   response      大きいほど素早く動き出して早く収まる (目安 10〜18)
 *   friction      1 = 行き過ぎずに止まる / 小さいほどよく滑る (目安 0.6〜1)
 * course
 *   gap           障害物の列の間隔 [序盤, 終盤] (m)。速いステージほど広く取る
 *   doubleChance  2レーンをふさぐ確率(必ず1レーンは空く)
 *   arcChance     跳べる障害物の上にアイテムのアーチが出る確率
 *   lineCount     列と列の間に並ぶアイテムの数(奇数、5まで)
 *   mixChance     並びの真ん中が別の種類に変わる確率
 *   drones        青いドローンが出る位置(コース全体に対する割合)。enableDroneItem が true のときだけ使う
 * items         出やすさの比率(大きいほどよく出る)
 * rare          レア枠の種類と、1コースに出る個数 [最小, 最大]。null ならレア枠なし
 * featured      プレイ中の画面に個数を出す種類
 * theme         景色
 *   cloudType     'puffy' = わた雲 / 'towering' = 入道雲
 *   trees         type は 'leafy' | 'bare'
 *   farTrees      畑の向こうの並木(省略可)
 *   flowers       道端の花(省略可)。type は 'nanohana' | 'sunflower'、lines は道の中心からの距離
 *   weather       舞うもの(雪・落ち葉・花びら)。null ならなし
 */
export const STAGES = [
  {
    id: 'spring',
    bgm: 'spring',
    name: '春の芽吹き畑',
    season: '春',
    level: 'やさしい',
    accent: '#d6487e',
    description: 'みずみずしい春野菜を集めよう。まずはここから!',
    clearMessage: '春の恵み、たっぷり収穫!',
    countLabel: '収穫',
    goalDistance: 700,
    speed: [12, 17.5],
    slide: null,
    course: { gap: [16, 20], doubleChance: 0.45, arcChance: 0.45, lineCount: 3, mixChance: 0.5, drones: [0.25, 0.6] },
    items: { asparagus: 28, cabbage: 22, potato: 27, carrot: 23 },
    rare: null,
    featured: 'cabbage',
    theme: {
      sky: { horizon: '#d9f0fa', top: '#4dabec', cloud: '#ffffff', cloudType: 'puffy' },
      fog: [45, 150],
      light: { sky: '#eef8ff', ground: '#a8c47c', ambient: 1.9, sun: '#fff5dc', sunPower: 2.25 },
      mountain: { body: '#86a8c8', hills: ['#93cd8c', '#b0da98'], snow: [0.14, 0.48] }, // snow: 山頂の雪が届く範囲
      ground: {
        grass: '#98d463', verge: '#68b944', soil: '#9a6838', soilCenter: '#a87443',
        tufts: ['#5fae3c', '#74c24c', '#92d45e'], clods: ['#8a5a2f', '#b98553', '#7d5129'],
      },
      field: { base: '#8f6237', levee: '#78c04c', plants: ['#6cc843', '#8ad956', '#a6e56c'], size: 0.7, step: [1.5, 0.8] },
      trees: { type: 'leafy', rows: 3, crowns: ['#62bd4e', '#78cb5c', '#55b048'], dots: '#ffffff', dotSize: 0.7, dotCount: 5 },
      farTrees: { type: 'leafy', crowns: ['#ffb7d2', '#ffc9de', '#f9a3c4'], dots: '#fff0f6', dotSize: 0.8, dotCount: 3 }, // 桜並木
      flowers: { type: 'nanohana', lines: [4.75, 20.4, 21.4], step: 1.5 },
      weather: { count: 50, colors: ['#ffc4da', '#ffdbe8', '#ffaecb'], size: 0.09, fall: 1.1, drift: 1.8 },
      snowy: false,
    },
  },
  {
    id: 'summer',
    bgm: 'summer',
    name: '夏の太陽畑',
    season: '夏',
    level: 'ふつう',
    accent: '#16804a',
    description: 'きゅうり・トマト・なす。夏野菜の御三家が勢ぞろい!',
    clearMessage: '太陽いっぱい、夏の大収穫!',
    countLabel: '収穫',
    goalDistance: 800,
    speed: [13, 21],
    slide: null,
    course: { gap: [16, 21], doubleChance: 0.65, arcChance: 0.45, lineCount: 3, mixChance: 0.5, drones: [0.25, 0.6] },
    items: { cucumber: 30, tomato: 32, eggplant: 28, carrot: 5, asparagus: 5 },
    rare: null,
    featured: 'tomato',
    theme: {
      sky: { horizon: '#c3e8fb', top: '#0f6fd0', cloud: '#ffffff', cloudType: 'towering' },
      fog: [50, 155],
      light: { sky: '#eefaff', ground: '#86b85c', ambient: 1.85, sun: '#fff2c4', sunPower: 2.6 },
      mountain: { body: '#4f86a0', hills: ['#3f9a58', '#57ad62'], snow: null },
      ground: {
        grass: '#63b83c', verge: '#3f962e', soil: '#a06a36', soilCenter: '#b27a42',
        tufts: ['#3a8a2a', '#4ea338', '#68b846'], clods: ['#8a5a2f', '#c08c56', '#7d5129'],
      },
      field: { base: '#3f8a4c', levee: '#4fa83a', plants: ['#3fae3a', '#55c244', '#74d152'], size: 1, step: [0.8, 0.9] },
      trees: { type: 'leafy', rows: 3, crowns: ['#2f8f35', '#3a9e3c', '#27802f'], dots: '#b4dc4a', dotSize: 0.75, dotCount: 4 }, // 青りんご
      flowers: { type: 'sunflower', lines: [4.75], step: 4.2 },
      weather: null,
      snowy: false,
    },
  },
  {
    id: 'autumn',
    bgm: 'autumn',
    name: '秋のりんご＆さといも畑',
    season: '秋',
    level: 'ややむずかしい',
    accent: '#d2561c',
    description: 'りんごが大豊作。お宝のさといもを探そう!',
    clearMessage: '実りの秋、カゴいっぱい!',
    countLabel: '収穫',
    goalDistance: 850,
    speed: [14, 22],
    slide: null,
    course: { gap: [16, 21.5], doubleChance: 0.72, arcChance: 0.55, lineCount: 5, mixChance: 0.45, drones: [0.25, 0.6] },
    items: { apple: 74, sweetPotato: 26 },
    rare: { kind: 'satoimo', count: [2, 3] },
    featured: 'apple',
    theme: {
      sky: { horizon: '#ffdfb5', top: '#6d9fd6', cloud: '#fff1de', cloudType: 'puffy' },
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
    bgm: 'winter',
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
    course: { gap: [19.5, 27], doubleChance: 0.7, arcChance: 0.55, lineCount: 3, mixChance: 0.5, drones: [0.3, 0.65] },
    items: { bakedApple: 42, bakedSweetPotato: 35, hotpot: 23 },
    rare: { kind: 'imonoko', count: [1, 2] },
    featured: 'hotpot',
    theme: {
      sky: { horizon: '#dcebf7', top: '#3d8fdb', cloud: '#ffffff', cloudType: 'puffy' },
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

/**
 * ランク(称号)。1回の得点ではなく、プレイヤーのこれまでの記録で決まる。
 * names: [絵文字, 称号] を下から順に / 条件の数は names より1つ少なくする
 *
 * run.goals      次のランクの条件。「全季節をゴール」し、さらに全季節のベストがこの得点以上 (0 ならゴールだけ)
 * sorting.steps  次のランクになるベストスコア
 */
export const RANKS = {
  run: {
    names: [['🌱', '見習いファーマー'], ['🧑‍🌾', '一人前ファーマー'], ['🚜', 'ベテラン農園長'], ['🏅', '収穫マスター'], ['👑', 'ハイテク農園レジェンド']],
    goals: [
      { spring: 0, summer: 0, autumn: 0, winter: 0 },
      { spring: 12000, summer: 12500, autumn: 15500, winter: 18500 },
      { spring: 15500, summer: 16500, autumn: 21000, winter: 24500 },
      { spring: 18500, summer: 20000, autumn: 25500, winter: 30000 },
    ],
  },
  sorting: {
    names: [['🌱', '見習い選果員'], ['📦', '一人前選果員'], ['🔍', 'ベテラン選果員'], ['🏅', '選果名人'], ['👑', '選果レジェンド']],
    steps: [5500, 9000, 12500, 15500],
  },
};

/** プレイヤー名の最大文字数 */
export const NAME_MAX = 12;
