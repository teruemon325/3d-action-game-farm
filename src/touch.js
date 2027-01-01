import { CONFIG } from './config.js';

/**
 * スワイプと画面下のボタン。どちらも onLeft / onRight / onJump を呼ぶだけで、
 * ゲームの中身は知らない。マウスには反応しない(ボタンを除く)。
 */
export function setupTouch({ canvas, isPlaying, onLeft, onRight, onJump }) {
  // ---- スワイプ ----
  const starts = new Map(); // 指ごとの開始位置

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' && isPlaying()) starts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  // 指を離すのを待たず、しきい値を超えた瞬間に反応する。1回のスワイプで動くのは1回だけ
  window.addEventListener('pointermove', (e) => {
    const start = starts.get(e.pointerId);
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < CONFIG.swipeThreshold) return;
    starts.delete(e.pointerId);
    if (!isPlaying()) return;
    if (Math.abs(dx) > Math.abs(dy)) (dx < 0 ? onLeft : onRight)();
    else if (dy < 0) onJump();
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (e) => starts.delete(e.pointerId));
  }

  // ---- 画面下のボタン: 押した瞬間に反応する ----
  const actions = { 'touch-left': onLeft, 'touch-jump': onJump, 'touch-right': onRight };
  for (const [id, action] of Object.entries(actions)) {
    const button = document.getElementById(id);
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      action();
    });
    // 読み上げ機能などからの操作(指で押したときは pointerdown で処理済み)
    button.addEventListener('click', (e) => { if (e.detail === 0) action(); });
  }

  // ---- ブラウザの誤動作防止(CSS の touch-action が効かない場合の保険) ----
  const block = (e) => { if (isPlaying() && e.cancelable) e.preventDefault(); };
  document.addEventListener('touchmove', block, { passive: false }); // スクロール
  document.addEventListener('gesturestart', block); // iOS のピンチズーム
  document.addEventListener('contextmenu', (e) => { if (e.pointerType !== 'mouse') block(e); }); // 長押しメニュー
}
