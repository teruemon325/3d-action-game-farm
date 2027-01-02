import * as THREE from 'three';
import { Effects } from '../effects.js';
import { isPaused } from '../pausePanel.js';
import { titleShift } from '../scene.js';
import { SORTING } from './config.js';
import { SortingGame } from './game.js';
import { SortingInput } from './input.js';
import { SORTING_SE } from './sounds.js';
import { SortingUI } from './ui.js';
import { Walker } from './walker.js';
import { SortingWorld } from './world.js';

/**
 * スマート選果モードの窓口。ランモードとは別のシーン・カメラ・ファムロボくんを持ち、
 * 共有するのは描画器 (renderer) と音 (audio) だけ。
 *   showTitle()  タイトル画面の背景として表示
 *   start()      60秒のプレイを開始(もう1回も同じ)
 *   pause()      押しっぱなしの移動を離す(止めるのは呼び出し側が update を呼ばないことで行う)
 *   update(dt) / render() / keydown(event)
 */
export class SortingMode {
  constructor({ renderer, audio, show, onTitle, onResult }) {
    Object.assign(this, { renderer, audio, show });
    audio.addSounds(SORTING_SE);

    this.world = new SortingWorld();
    this.walker = new Walker();
    this.effects = new Effects();
    this.world.scene.add(this.walker.object, this.effects.object);
    this.ui = new SortingUI({ onRetry: () => this.start(), onTitle });
    this.game = new SortingGame({
      world: this.world,
      walker: this.walker,
      effects: this.effects,
      audio,
      ui: this.ui,
      onFinish: (result) => {
        this.input.reset();
        this.ui.showResult(result);
        show('sorting-result');
        onResult(result);
      },
    });
    this.input = new SortingInput({
      stick: this.ui.stick,
      knob: this.ui.knob,
      button: this.ui.button,
      isActive: () => document.body.dataset.screen === 'sorting' && !isPaused(),
      onAction: () => this.game.action(),
    });

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.3, 900);
    this.look = new THREE.Vector3();
    this.yaw = 0;
    this.snapCamera = true;
    const resize = () => {
      const { innerWidth: w, innerHeight: h } = window;
      this.camera.aspect = w / h;
      this.camera.fov = w < h ? 74 : 60;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', resize);
    resize();
  }

  showTitle() {
    this.input.reset();
    this.game.reset();
    this.snapCamera = true;
    document.body.style.setProperty('--accent', SORTING.accent);
    this.audio.playBgm(SORTING.bgm);
    this.show('title');
  }

  start() {
    this.input.reset();
    this.game.start();
    this.audio.unlock(); // クリックやキー操作の中で呼ばれる
    this.audio.playBgm(SORTING.bgm);
    this.show('sorting');
  }

  pause() {
    this.input.reset();
  }

  /** ミュート以外のキー操作 */
  keydown(e) {
    const { screen } = document.body.dataset;
    if (screen === 'sorting') {
      if (e.code === 'KeyR' && !e.repeat) this.start();
      else this.input.keydown(e);
      return;
    }
    const onButton = e.target.closest?.('button');
    if (e.code.startsWith('Arrow') || (e.code === 'Space' && !onButton)) e.preventDefault();
    if (e.repeat) return;
    if (screen === 'title' && e.code === 'Enter' && !onButton) this.start();
    if (screen === 'sorting-result' && e.code === 'KeyR') this.start();
  }

  update(dt) {
    this.game.update(dt, this.input.direction);
    this.#updateCamera(dt);
    this.world.update(dt, this.camera, this.game.guides);
  }

  render() {
    this.renderer.render(this.world.scene, this.camera);
  }

  #updateCamera(dt) {
    const { camera, walker, look } = this;
    const { x, z } = walker.position;
    const want = new THREE.Vector3();
    const wantLook = new THREE.Vector3();
    let rate = 3.5;
    if (this.game.state === 'playing') {
      // 斜め後ろ上から追従し、横へ進むと進行方向へ少し回り込む。
      // 大きくは回さないので、操作の向きはいつも画面の上下左右と一致する
      const { back, height, lookAhead, sway, follow } = SORTING.camera;
      this.yaw = THREE.MathUtils.damp(this.yaw, -(walker.velocity.x / SORTING.walkSpeed) * sway, 2.5, dt);
      want.set(x - Math.sin(-this.yaw) * back, height, z + Math.cos(this.yaw) * back);
      wantLook.set(x + Math.sin(-this.yaw) * lookAhead, 1.4, z - Math.cos(this.yaw) * lookAhead);
      rate = follow;
    } else {
      // タイトル・終了時は正面から
      const shift = titleShift(camera);
      want.set(x + shift * 0.55, 1.9, z + 5.2);
      wantLook.set(x + shift, camera.aspect > 1.1 ? 1.45 : 1.75, z);
      this.yaw = 0;
    }
    const t = this.snapCamera ? 1 : 1 - Math.exp(-rate * dt);
    this.snapCamera = false;
    camera.position.lerp(want, t);
    look.lerp(wantLook, t);
    camera.lookAt(look);
  }
}
