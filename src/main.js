import './style.css';
import { Course } from './course.js';
import { DroneBuddy } from './drone.js';
import { Effects } from './effects.js';
import { Game } from './gameLogic.js';
import { Player } from './player.js';
import { createStage } from './scene.js';
import { UI } from './ui.js';

const stage = createStage(document.getElementById('game'));
const player = new Player();
const course = new Course();
const drone = new DroneBuddy();
const effects = new Effects();
stage.scene.add(course.object, player.object, drone.object, effects.object);

const ui = new UI({ onStart: start });
const game = new Game({ player, course, drone, effects, ui });

function start() {
  // タイトルからはカメラが回り込み、リトライ時は即座にスタート地点へ
  if (game.state !== 'title') stage.resetCamera();
  game.start();
}

const KEYS = {
  KeyA: () => game.moveLane(-1),
  ArrowLeft: () => game.moveLane(-1),
  KeyD: () => game.moveLane(1),
  ArrowRight: () => game.moveLane(1),
  Space: () => game.jump(),
  KeyR: () => { if (game.state !== 'title') start(); },
};
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+R などは妨げない
  const action = KEYS[e.code];
  if (!action) return;
  if (game.state === 'playing') e.preventDefault();
  if (!e.repeat) action();
});

let previous = performance.now();
function loop(now) {
  const dt = Math.min(Math.max(now - previous, 0) / 1000, 0.05); // タブ復帰時などの飛びを防ぐ
  previous = now;
  game.update(dt);
  stage.update(dt, game.cameraMode, player.position);
  stage.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if (import.meta.env.DEV) window.__game = game; // 開発時の動作確認用
