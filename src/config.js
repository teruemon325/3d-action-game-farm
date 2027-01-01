// ゲームバランスの調整値はすべてここに集約
export const CONFIG = {
  lanes: [-2, 0, 2], // 各レーンの x 座標
  goalDistance: 800, // ゴールまでの距離 (m)
  speedStart: 13, // 開始時の速度 (m/s)
  speedEnd: 21, // ゴール直前の速度
  laneChangeRate: 14, // 大きいほど素早くレーン移動
  jumpVelocity: 9.5,
  gravity: 26,
  jumpBuffer: 0.12, // 着地直前のジャンプ入力を受け付ける秒数

  clearBonus: 1000,

  droneDuration: 6, // ドローンモードの秒数
  droneApples: 20, // この数を自力で集めるとドローン出動
  droneRange: 16, // 引き寄せる前方距離 (m)

  cropChance: 0.55, // りんごの列の真ん中が野菜に変わる確率
  satoimoSecondChance: 0.3, // 二子さといもが1コースに2個出る確率(1個は必ず出る)
};

/**
 * 収穫物の名前・得点・色。weight は野菜どうしの出やすさの比率。
 * りんごと二子さといもは別の規則で配置するため weight を持たない(course.js 参照)。
 */
export const HARVEST = {
  apple: { name: 'りんご', score: 100, color: '#f0302a' },
  carrot: { name: 'にんじん', score: 200, color: '#ff8a1f', weight: 10 },
  potato: { name: 'じゃがいも', score: 120, color: '#e3b76c', weight: 16 },
  cucumber: { name: 'きゅうり', score: 120, color: '#25963c', weight: 16 },
  asparagus: { name: 'アスパラガス', score: 150, color: '#8ed957', weight: 13 },
  tomato: { name: 'トマト', score: 150, color: '#ff4a2e', weight: 13 },
  sweetPotato: { name: 'さつまいも', score: 180, color: '#c42a6e', weight: 11 },
  eggplant: { name: 'なす', score: 200, color: '#6a2bb8', weight: 10 },
  cabbage: { name: 'キャベツ', score: 250, color: '#7cc94e', weight: 7 },
  satoimo: { name: '二子さといも', score: 500, color: '#b87a48', rare: true },
};
