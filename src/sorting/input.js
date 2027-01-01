const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
const ACTION_KEYS = new Set(['Space', 'KeyE']);

/** キーボード・仮想スティック・アクションボタンを、移動方向と action() にまとめる */
export class SortingInput {
  constructor({ stick, knob, button, isActive, onAction }) {
    Object.assign(this, { stick, knob, isActive, onAction });
    this.keys = new Set();
    this.stickValue = { x: 0, z: 0 };
    this.stickPointer = null;

    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.reset());

    stick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.stickPointer !== null) return;
      this.stickPointer = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      this.#moveStick(e);
    });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === this.stickPointer) this.#moveStick(e); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      stick.addEventListener(type, (e) => { if (e.pointerId === this.stickPointer) this.#releaseStick(); });
    }

    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (isActive()) onAction();
    });
    button.addEventListener('click', (e) => { if (e.detail === 0 && isActive()) onAction(); }); // 読み上げ機能など

    // ブラウザの誤動作防止(CSS の touch-action が効かない場合の保険)
    const block = (e) => { if (isActive() && e.cancelable) e.preventDefault(); };
    document.addEventListener('touchmove', block, { passive: false });
    document.addEventListener('gesturestart', block);
    document.addEventListener('contextmenu', (e) => { if (e.pointerType !== 'mouse') block(e); });
  }

  /** プレイ中のキー入力。処理したら true */
  keydown(e) {
    const isAction = ACTION_KEYS.has(e.code);
    if (!isAction && !MOVE_KEYS[e.code]) return false;
    e.preventDefault(); // スクロール防止
    if (isAction) {
      if (!e.repeat) this.onAction();
    } else {
      this.keys.add(e.code);
    }
    return true;
  }

  /** 移動方向。斜めでも速くならないよう、長さは1以下 */
  get direction() {
    let { x, z } = this.stickValue;
    for (const code of this.keys) {
      x += MOVE_KEYS[code][0];
      z += MOVE_KEYS[code][1];
    }
    const length = Math.hypot(x, z);
    return length > 1 ? { x: x / length, z: z / length } : { x, z };
  }

  reset() {
    this.keys.clear();
    this.#releaseStick();
  }

  #moveStick(e) {
    const rect = this.stick.getBoundingClientRect();
    const radius = rect.width / 2;
    let x = (e.clientX - rect.left - radius) / (radius * 0.7);
    let z = (e.clientY - rect.top - radius) / (radius * 0.7);
    const length = Math.hypot(x, z);
    if (length > 1) { x /= length; z /= length; }
    this.knob.style.transform = `translate(${x * radius * 0.55}px, ${z * radius * 0.55}px)`;
    this.stickValue = length < 0.18 ? { x: 0, z: 0 } : { x, z }; // 中央は遊び
  }

  #releaseStick() {
    this.stickPointer = null;
    this.stickValue = { x: 0, z: 0 };
    this.knob.style.transform = '';
  }
}
