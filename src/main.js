import './style.css';
import { GameAudio } from './audio.js';
import { STAGES } from './config.js';
import { Course } from './course.js';
import { DroneBuddy } from './drone.js';
import { Effects } from './effects.js';
import { Game } from './gameLogic.js';
import { Player } from './player.js';
import { createStage } from './scene.js';
import { setupTouch } from './touch.js';
import { UI } from './ui.js';
import { Weather } from './weather.js';

const view = createStage(document.getElementById('game'));
const player = new Player();
const course = new Course();
const drone = new DroneBuddy();
const effects = new Effects();
const weather = new Weather();
view.scene.add(course.object, player.object, drone.object, effects.object, weather.object);

const audio = new GameAudio();
let stageIndex = 0;
const ui = new UI({
  stages: STAGES,
  onStart: start,
  onSelect: selectStage,
  onNext: () => { selectStage(stageIndex + 1); start(); },
  onTitle: () => selectStage(stageIndex),
  onMute: toggleMute,
});
const game = new Game({ player, course, drone, effects, ui, audio, stage: STAGES[0] });
selectStage(0);
ui.setMuted(audio.muted);

function toggleMute() {
  ui.setMuted(audio.toggleMute());
}

/** ステージを切り替えてタイトル画面を出す(最後の次は最初に戻る) */
function selectStage(index) {
  stageIndex = (index + STAGES.length) % STAGES.length;
  const stage = STAGES[stageIndex];
  const resuming = game.state !== 'title';
  game.setStage(stage);
  view.setStage(stage);
  weather.setTheme(stage.theme.weather);
  ui.setStage(stage, STAGES[(stageIndex + 1) % STAGES.length], stageIndex === STAGES.length - 1);
  ui.show('title');
  if (resuming) view.resetCamera();
}

function start() {
  audio.unlock(); // 自動再生制限があるため、必ずクリックやキー操作の中で呼ぶ
  // タイトルからはカメラが回り込み、リトライ時は即座にスタート地点へ
  if (game.state !== 'title') view.resetCamera();
  game.start();
}

const move = (direction) => {
  if (game.state === 'title') selectStage(stageIndex + direction);
  else game.moveLane(direction);
};
const KEYS = {
  KeyA: () => move(-1),
  ArrowLeft: () => move(-1),
  KeyD: () => move(1),
  ArrowRight: () => move(1),
  Space: () => game.jump(),
  Enter: () => { if (game.state === 'title') start(); },
  KeyM: toggleMute,
  KeyR: () => { if (game.state !== 'title') start(); },
};
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+R などは妨げない
  const action = KEYS[e.code];
  if (!action) return;
  if (e.code === 'Enter' && e.target.closest?.('button')) return; // ボタン自身の動作に任せる
  // タイトルの矢印キーは、ラジオボタン標準の移動と二重にならないよう自前で処理する
  if (game.state === 'playing' || e.code.startsWith('Arrow')) e.preventDefault();
  if (!e.repeat) action();
});

setupTouch({
  canvas: document.getElementById('game'),
  isPlaying: () => document.body.dataset.screen === 'playing',
  onLeft: () => game.moveLane(-1),
  onRight: () => game.moveLane(1),
  onJump: () => game.jump(),
});

let previous = performance.now();
function loop(now) {
  const dt = Math.min(Math.max(now - previous, 0) / 1000, 0.05); // タブ復帰時などの飛びを防ぐ
  previous = now;
  game.update(dt);
  weather.update(dt, player.position.z);
  view.update(dt, game.cameraMode, player.position);
  view.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if (import.meta.env.DEV) Object.assign(window, { __game: game, __audio: audio, __selectStage: selectStage }); // 開発時の動作確認用
