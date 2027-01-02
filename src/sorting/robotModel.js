import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { add, lambert } from '../primitives.js';

// ファムロボくんとおそろいの色
const WHITE = lambert('#fbfdff');
const BLUE = lambert('#2f6fd0');
const GREEN = lambert('#2f9e4f');
const BLACK = lambert('#10171f');
const METAL = lambert('#cfd9dd');
const CYAN = new THREE.MeshBasicMaterial({ color: '#5cf0ff' });

const UP = new THREE.Vector3(0, 1, 0);
const FRONT = new THREE.Vector3(0, 0, 1);
const LINK = 0.78; // 腕の1節の長さ
const SHOULDER = new THREE.Vector3(0, 0.9, 0.42);

/** 頭の上の判定表示。距離によらず同じ大きさで見える */
class Label {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 112;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.object = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texture, sizeAttenuation: false, depthTest: false, fog: false }));
    this.object.center.set(0.5, 0);
    this.object.scale.set(0.3, 0.3 * (112 / 512), 1);
    this.object.position.y = 2.25;
    this.object.renderOrder = 10;
    // ロボットが画面の端にいるときは、文字が切れないよう内側へずらす
    const at = new THREE.Vector3();
    this.object.onBeforeRender = (_renderer, _scene, camera) => {
      const x = at.setFromMatrixPosition(this.object.matrixWorld).project(camera).x;
      const full = this.object.scale.x * camera.projectionMatrix.elements[0]; // 画面の幅を 2 とした幅
      const edge = Math.max(0, 0.97 - (full * this.fill) / 2);
      const inside = Math.abs(x) < 1.1 ? THREE.MathUtils.clamp(x, -edge, edge) : x;
      this.object.center.x = 0.5 + (x - inside) / full;
    };
    this.set('');
  }

  set(text, background = '#10171f', color = '#5cf0ff') {
    if (this.text === text) return;
    this.text = text;
    this.object.visible = Boolean(text);
    if (!text) return;
    const { width, height } = this.canvas;
    const ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.font = `900 60px ${getComputedStyle(document.body).fontFamily}`;
    const w = Math.min(width - 8, ctx.measureText(text).width + 60);
    this.fill = w / width;
    ctx.fillStyle = background;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect((width - w) / 2, 6, w, height - 12, 44);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2 + 4, width - 50);
    this.texture.needsUpdate = true;
  }
}

/** 自動選果ロボの見た目: 4輪の台車 + センサーの頭 + 2節のアーム。正面は +Z */
export class RobotModel {
  static TRAY = new THREE.Vector3(0, 1.22, -0.05); // 作物を載せる位置
  static STOWED = new THREE.Vector3(0, 1.15, 0.95); // アームをたたんだときの手の位置

  constructor() {
    this.object = new THREE.Group();
    this.light = new THREE.MeshBasicMaterial({ color: '#5cf0ff' });
    this.hand = RobotModel.STOWED.clone();
    this.#buildBody();
    this.#buildArm();
    this.#buildScanner();
    this.label = new Label();
    this.object.add(this.label.object);
    this.#poseArm();
  }

  #buildBody() {
    const { object } = this;
    add(object, new RoundedBoxGeometry(1.05, 0.34, 1.5, 3, 0.1), WHITE, 0, 0.52, 0);
    add(object, new RoundedBoxGeometry(1.1, 0.14, 1.56, 2, 0.06), BLUE, 0, 0.4, 0);
    add(object, new THREE.BoxGeometry(1.08, 0.06, 0.2), this.light, 0, 0.56, 0.68, false); // 前後のライト
    add(object, new THREE.BoxGeometry(0.7, 0.07, 0.04), this.light, 0, 0.56, -0.75, false);
    // 荷台
    add(object, new THREE.CylinderGeometry(0.46, 0.38, 0.14, 20), GREEN, 0, 0.76, RobotModel.TRAY.z);
    add(object, new THREE.TorusGeometry(0.45, 0.045, 8, 24), WHITE, 0, 0.84, RobotModel.TRAY.z).rotation.x = Math.PI / 2;

    const tire = new THREE.CylinderGeometry(0.31, 0.31, 0.2, 20).rotateZ(Math.PI / 2);
    const hub = new THREE.CylinderGeometry(0.17, 0.17, 0.22, 12).rotateZ(Math.PI / 2);
    const spoke = new THREE.BoxGeometry(0.23, 0.46, 0.07);
    this.wheels = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => {
      const wheel = new THREE.Group();
      wheel.position.set(x * 0.6, 0.31, z * 0.48);
      object.add(wheel);
      add(wheel, tire, BLACK);
      add(wheel, hub, BLUE);
      add(wheel, spoke, METAL);
      return wheel;
    });

    // センサーの頭(後ろのマストの上)
    add(object, new THREE.CylinderGeometry(0.06, 0.08, 1, 10), METAL, 0, 1.15, -0.6);
    this.head = new THREE.Group();
    this.head.position.set(0, 1.78, -0.55);
    object.add(this.head);
    add(this.head, new RoundedBoxGeometry(0.78, 0.44, 0.4, 3, 0.12), WHITE);
    add(this.head, new RoundedBoxGeometry(0.64, 0.3, 0.06, 2, 0.03), BLACK, 0, 0, 0.19);
    this.eyes = [-1, 1].map((s) => add(this.head, new THREE.SphereGeometry(0.065, 12, 8), CYAN, s * 0.16, 0.01, 0.215, false));
    for (const s of [-1, 1]) add(this.head, new THREE.CylinderGeometry(0.1, 0.1, 0.08, 14).rotateZ(Math.PI / 2), BLUE, s * 0.42, 0, 0);
    add(this.head, new THREE.CylinderGeometry(0.14, 0.17, 0.13, 16), this.light, 0, 0.28, 0, false); // 判定の色に光るランプ
  }

  #buildArm() {
    const { object } = this;
    add(object, new THREE.CylinderGeometry(0.17, 0.21, 0.24, 14), BLUE, SHOULDER.x, 0.78, SHOULDER.z);
    const bar = new RoundedBoxGeometry(0.14, 0.14, LINK, 2, 0.05).translate(0, 0, LINK / 2);
    const joint = new THREE.SphereGeometry(0.12, 14, 10);
    this.links = [0, 1].map(() => add(object, bar, WHITE));
    this.joints = [0, 1].map(() => add(object, joint, BLUE));
    this.gripper = new THREE.Group();
    object.add(this.gripper);
    add(this.gripper, new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12), METAL);
    this.fingers = [0, 1, 2].map((i) => {
      const finger = new THREE.Group();
      finger.rotation.y = (i / 3) * Math.PI * 2;
      this.gripper.add(finger);
      const pivot = new THREE.Group();
      finger.add(pivot);
      add(pivot, new THREE.BoxGeometry(0.08, 0.3, 0.06), GREEN, 0, -0.14, 0.14).rotation.x = -0.7;
      add(pivot, new THREE.BoxGeometry(0.08, 0.24, 0.06), GREEN, 0, -0.34, 0.24);
      return pivot;
    });
    this.grip = 0;
  }

  #buildScanner() {
    const see = (opacity) => new THREE.MeshBasicMaterial({ color: '#5cf0ff', transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    this.beam = add(this.object, new THREE.ConeGeometry(0.62, 1, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5), see(0.3), 0, 0, 0, false);
    this.scanRing = add(this.object, new THREE.TorusGeometry(0.72, 0.035, 8, 36).rotateX(Math.PI / 2), see(0.95), 0, 0, 0, false);
    this.beam.visible = this.scanRing.visible = false;
  }

  /** 光の色を変える(ランプ・光線・輪) */
  setColor(color) {
    for (const m of [this.light, this.beam.material, this.scanRing.material]) m.color.set(color);
  }

  /** at: 作物の位置(ロボット基準)。null で消す。phase は輪の上下 */
  scan(at, phase = 0) {
    this.beam.visible = this.scanRing.visible = Boolean(at);
    if (!at) return;
    const from = new THREE.Vector3(0, 1.75, -0.33);
    const dir = at.clone().sub(from);
    this.beam.position.copy(from);
    this.beam.scale.set(1, 1, dir.length());
    this.beam.quaternion.setFromUnitVectors(FRONT, dir.normalize());
    this.scanRing.position.copy(at);
    this.scanRing.position.y += Math.sin(phase) * 0.45;
  }

  /** hand: 手を伸ばす先(ロボット基準) / grip: 1 でつかむ / roll: 進んだ距離 (m) */
  update(dt, { hand, grip, roll, time }) {
    this.hand.lerp(hand, 1 - Math.exp(-16 * dt));
    this.grip = THREE.MathUtils.damp(this.grip, grip, 18, dt);
    this.#poseArm();
    this.wheels.forEach((w) => { w.rotation.x += roll / 0.31; });
    this.head.rotation.y = Math.sin(time * 1.7) * 0.18;
    const blink = time % 3.2 < 0.12 ? 0.15 : 1;
    this.eyes.forEach((eye) => { eye.scale.y = blink; });
  }

  /** 肩と手の位置から、ひじの位置を決める */
  #poseArm() {
    const dir = this.hand.clone().sub(SHOULDER);
    const length = Math.min(dir.length(), LINK * 1.98);
    dir.normalize();
    const end = SHOULDER.clone().addScaledVector(dir, length);
    const side = UP.clone().addScaledVector(dir, -dir.y);
    if (side.lengthSq() < 0.01) side.copy(FRONT);
    const elbow = SHOULDER.clone().addScaledVector(dir, length / 2)
      .addScaledVector(side.normalize(), Math.sqrt(LINK ** 2 - (length / 2) ** 2));
    [[SHOULDER, elbow], [elbow, end]].forEach(([from, to], i) => {
      this.links[i].position.copy(from);
      this.links[i].quaternion.setFromUnitVectors(FRONT, to.clone().sub(from).normalize());
    });
    this.joints[0].position.copy(elbow);
    this.joints[1].position.copy(end);
    this.gripper.position.copy(end);
    this.fingers.forEach((f) => { f.rotation.x = -0.5 * (1 - this.grip); });
  }
}

/** 充電台。たまった数だけランプがつく */
export class RobotDock {
  constructor({ x, z }, count) {
    this.object = new THREE.Group();
    this.object.position.set(x, 0, z);
    add(this.object, new THREE.CylinderGeometry(1.12, 1.2, 0.06, 32), METAL, 0, 0.03, 0);
    add(this.object, new THREE.CylinderGeometry(0.95, 0.95, 0.02, 32), BLACK, 0, 0.065, 0, false);
    this.lamps = Array.from({ length: count }, (_, i) => {
      const a = (i - (count - 1) / 2) * 0.34;
      return add(this.object, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), new THREE.MeshBasicMaterial(), Math.sin(a) * 1.04, 0.08, Math.cos(a) * 1.04, false);
    });
    this.show(0);
  }

  show(charge) {
    this.lamps.forEach((lamp, i) => lamp.material.color.set(i < charge ? '#5cf0ff' : '#5b6b73'));
  }
}
