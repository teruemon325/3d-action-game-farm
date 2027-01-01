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

  appleScore: 100,
  cropScore: 200,
  clearBonus: 1000,

  droneDuration: 6, // ドローンモードの秒数
  droneApples: 20, // この数を自力で集めるとドローン出動
  droneRange: 16, // 引き寄せる前方距離 (m)
};
