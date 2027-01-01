# テルボのわくわくハイテク農園ラン

Vite + Three.js 製の3レーン3Dランナーゲーム(MVP)。外部モデル・画像は使わず、すべて Three.js の図形で描いています。

## 起動

Node.js 20.19 以上(または 22.12 以上)が必要です。

```bash
npm install
npm run dev      # 表示された http://localhost:5173 を開く
npm run build    # dist/ に本番用ファイルを出力
npm run preview  # ビルド結果の確認
```

## 操作

| キー | 動作 |
| --- | --- |
| A / D、← / → | レーン移動 |
| Space | ジャンプ(木箱・わらロールは跳べる。かかしは横によける) |
| R | リトライ |

## 得点

りんご 100 / にんじん 200 / クリアボーナス 1,000。
青いドローンを取るか、りんごを自力で20個集めると、6秒間ドローンが自動収穫します。

## ファイル

| ファイル | 役割 |
| --- | --- |
| `src/config.js` | 速度・距離・得点などの調整値 |
| `src/main.js` | 起動・キー入力・メインループ |
| `src/scene.js` | レンダラ・空・岩手山・ライト・カメラ |
| `src/player.js` | テルボのモデルとアニメーション |
| `src/drone.js` | ドローンのモデルと飛行 |
| `src/course.js` | あぜ道・景色・アイテム・障害物・ゴール |
| `src/effects.js` | 取得エフェクト・紙吹雪 |
| `src/gameLogic.js` | 状態遷移・当たり判定・得点 |
| `src/ui.js` / `src/style.css` | HUD・タイトル・結果画面 |
| `src/primitives.js` | 図形生成の共通関数 |
