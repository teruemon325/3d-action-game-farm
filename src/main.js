import './style.css';
import './players.css';
import { GameAudio } from './audio.js';
import { STAGES } from './config.js';
import { Course } from './course.js';
import { DroneBuddy } from './drone.js';
import { Effects } from './effects.js';
import { Game } from './gameLogic.js';
import { Player } from './player.js';
import { PlayerPanel } from './playerPanel.js';
import { GuidePanel } from './guidePanel.js';
import { PausePanel, isPaused } from './pausePanel.js';
import { RecordPanel } from './recordPanel.js';
import { PlayerStore } from './records.js';
import { createStage } from './scene.js';
import { SortingMode } from './sorting/index.js';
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
const store = new PlayerStore();
const recordPanel = new RecordPanel({ store, audio });
let stageIndex = 0;
let mode = 'run'; // 'run' = 農園ラン / 'sorting' = スマート選果
let sorting = null; // 初めて選ばれたときに作る
const ui = new UI({
  stages: STAGES,
  onStart: () => (mode === 'sorting' ? sorting.start() : start()),
  onSelect: selectStage,
  onNext: () => { selectStage(stageIndex + 1); start(); },
  onTitle: () => selectStage(stageIndex),
  onMute: toggleMute,
  onMode: setMode,
  onResult: ({ stage, score, total, cleared }) => recordPanel.show(document.getElementById('run-record'), stage.id, { score, count: total, cleared }, { jingle: true }),
});
store.onChange(() => ui.setBests(store.current.records));
const guidePanel = new GuidePanel(store);
const playerPanel = new PlayerPanel(store, { onRanks: () => guidePanel.open('rank') });
const game = new Game({ player, course, drone, effects, ui, audio, stage: STAGES[0] });
const pausePanel = new PausePanel({
  onChange: (paused) => {
    audio.setPaused(paused);
    if (paused && mode === 'sorting') sorting.pause();
  },
  onGuide: () => guidePanel.open(),
  onTitle: () => (mode === 'sorting' ? sorting.showTitle() : selectStage(stageIndex)),
});
document.getElementById('version').textContent = `ver ${__APP_VERSION__.replace(/\.0$/, '')}`; // 1.0.0 は 1.0、1.0.1 はそのまま
selectStage(0);
ui.setMuted(audio.muted);

/** タイトル画面でモードを切り替える */
function setMode(next) {
  if (next === mode) return;
  mode = next;
  ui.setMode(mode);
  playerPanel.renderButton(); // ランクはモードごとに違う
  if (mode === 'sorting') {
    sorting ??= new SortingMode({
      renderer: view.renderer, audio, show: (screen) => ui.show(screen), onTitle: () => sorting.showTitle(),
      onResult: ({ score, correct }) => recordPanel.show(document.getElementById('sorting-record'), 'sorting', { score, count: correct }),
    });
    sorting.showTitle();
  } else {
    selectStage(stageIndex);
  }
}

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
  ArrowUp: () => game.jump(),
  KeyW: () => game.jump(),
  Enter: () => { if (game.state === 'title') start(); },
  KeyM: toggleMute,
  KeyR: () => { if (game.state !== 'title') start(); },
};
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+R などは妨げない
  if (document.querySelector('dialog[open]') || e.target.closest?.('input[type="text"]')) return; // パネルを開いている間・名前の入力中
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
    e.preventDefault(); // この Esc で、開いたパネルがすぐ閉じないように
    pausePanel.pause();
    return;
  }
  if (mode === 'sorting' && e.code !== 'KeyM') {
    sorting.keydown(e);
    return;
  }
  const action = KEYS[e.code];
  if (!action) return;
  const onControl = e.target.closest?.('button, input');
  if (e.code === 'Enter' && e.target.closest?.('button')) return; // ボタン自身の動作に任せる
  // 矢印キーと Space で画面がスクロールしないようにする(押しっぱなしの間も)。
  // プレイ中以外の Space だけは、選択中のボタンを押すキーとして残す
  const scrolls = e.code.startsWith('Arrow') || (e.code === 'Space' && !onControl);
  if (game.state === 'playing' || scrolls) e.preventDefault();
  if (!e.repeat) action();
});

setupTouch({
  canvas: document.getElementById('game'),
  isPlaying: () => document.body.dataset.screen === 'playing' && !isPaused(),
  onLeft: () => game.moveLane(-1),
  onRight: () => game.moveLane(1),
  onJump: () => game.jump(),
});

let previous = performance.now();
function loop(now) {
  const dt = Math.min(Math.max(now - previous, 0) / 1000, 0.05); // タブ復帰時などの飛びを防ぐ
  previous = now;
  requestAnimationFrame(loop);
  const paused = isPaused(); // 止めている間も、画面の回転などに備えて描画は続ける
  if (mode === 'sorting') {
    if (!paused) sorting.update(dt);
    sorting.render();
    return;
  }
  if (!paused) {
    game.update(dt);
    weather.update(dt, player.position.z);
    view.update(dt, game.cameraMode, player.position);
  }
  view.render();
}
requestAnimationFrame(loop);

if (import.meta.env.DEV) Object.assign(window, { __game: game, __audio: audio, __selectStage: selectStage, __setMode: setMode, __sorting: () => sorting, __store: store }); // 開発時の動作確認用
