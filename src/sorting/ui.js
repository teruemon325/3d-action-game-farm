import './sorting.css';
import { HARVEST } from '../config.js';
import { SORTING, binFor } from './config.js';

const $ = (id) => document.getElementById(id);

const PLAY_HTML = `
  <div id="sorting-hud">
    <div class="sorting-score">スコア <strong id="sorting-score">0</strong></div>
    <div class="sorting-time"><span>のこり</span> <strong id="sorting-time">60</strong> 秒</div>
    <div class="sorting-combo">コンボ <strong id="sorting-combo">0</strong></div>
    <div class="sorting-guide" id="sorting-guide"></div>
    <div class="sorting-robot" id="sorting-robot">自動選果ロボ <span class="pips">${'<i></i>'.repeat(SORTING.robot.chargeCount)}</span><b id="sorting-robot-time"></b></div>
  </div>
  <div id="sorting-toast" aria-hidden="true"></div>
  <div id="sorting-controls">
    <div id="sorting-stick" aria-label="移動スティック"><i id="sorting-knob"></i></div>
    <button id="sorting-action" type="button">持つ</button>
  </div>
  <section id="sorting-result">
    <p>スマート選果</p>
    <h2>しゅうりょう!</h2>
    <div class="result-main">
      <div class="final">最終スコア<strong id="sorting-final">0</strong><span class="cheer"></span></div>
      <div class="record-panel" id="sorting-record"></div>
    </div>
    <p class="sorting-detail"><span>正解 <b id="sorting-correct"></b> 個</span><span>まちがい <b id="sorting-wrong"></b> 回</span><span>最大コンボ <b id="sorting-max"></b></span><span>自動選果ロボ <b id="sorting-robot-count"></b> 個</span></p>
    <div class="actions">
      <button id="sorting-retry" type="button">もう1回</button>
      <button id="sorting-title" type="button">タイトルへ戻る</button>
    </div>
    <p class="hint"><kbd>R</kbd> キーでももう1回</p>
  </section>`;

const swatch = (bin) => `<span class="swatch" style="--crop:${bin.color}"></span>${HARVEST[bin.kind].name}`;
const TITLE_HTML = `
  <dl class="mode-sorting">
    <div class="keys"><dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>ファムロボくんを動かす(矢印キーでもOK)</dd></div>
    <div class="keys"><dt><kbd>Space</kbd><kbd>E</kbd></dt><dd>持つ / 入れる</dd></div>
    <div class="touch-only"><dt>スマホ</dt><dd>左でファムロボくんを操作、右で持つ / 入れる</dd></div>
    <div><dt>コンテナ</dt><dd class="sorting-bins">${SORTING.bins.map((b) => `<span>${swatch(b)}</span>`).join('')}</dd></div>
    <div><dt class="rare-key">${HARVEST.satoimo.name}</dt><dd>金の輪が目印のレア枠(+${HARVEST.satoimo.score}点)</dd></div>
    <div class="robot-key"><dt>自動ロボ</dt><dd>${SORTING.robot.chargeCount}個正解するたびに出動!</dd></div>
  </dl>`;

/** 選果モードの画面表示。要素はすべてここで作る */
export class SortingUI {
  constructor({ onRetry, onTitle }) {
    this.cache = {};
    document.body.insertAdjacentHTML('beforeend', PLAY_HTML);
    $('start').insertAdjacentHTML('afterend', TITLE_HTML);
    for (const [id, action] of [['sorting-retry', onRetry], ['sorting-title', onTitle]]) {
      $(id).addEventListener('click', (e) => {
        e.currentTarget.blur();
        action();
      });
    }
    this.stick = $('sorting-stick');
    this.knob = $('sorting-knob');
    this.button = $('sorting-action');
  }

  #text(id, value) {
    if (this.cache[id] === value) return false;
    this.cache[id] = value;
    $(id).textContent = value;
    return true;
  }

  /** held: 持っている作物の種類 / position: ファムロボくんの位置 / action: ボタンの文字 / robot: 自動選果ロボ */
  updateHud({ time, score, combo, held, position, action, robot }) {
    this.#text('sorting-time', Math.ceil(time));
    $('sorting-hud').classList.toggle('hurry', time <= 10);
    if (this.#text('sorting-score', score.toLocaleString()) && score > 0) {
      $('sorting-score').animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 180);
    }
    this.#text('sorting-combo', combo);
    this.#text('sorting-action', action);
    this.#text('sorting-robot-time', !robot.working ? '' : robot.timeLeft > 0 ? `出動中 ${Math.ceil(robot.timeLeft)}` : 'もどります');
    if (this.cache.charged !== robot.charged) {
      this.cache.charged = robot.charged;
      document.querySelectorAll('#sorting-robot i').forEach((pip, i) => pip.classList.toggle('on', i < robot.charged));
    }
    $('sorting-robot').classList.toggle('working', robot.working);
    if (this.cache.held !== held) {
      this.cache.held = held;
      const guide = $('sorting-guide');
      const bin = held && binFor(held);
      guide.innerHTML = held ? `${swatch(bin)}のコンテナへ<i id="sorting-arrow"></i>` : '作物に近づいて「持つ」';
      guide.style.setProperty('--crop', bin ? bin.color : 'transparent');
    }
    if (held) {
      // コンテナのある向きを指す(画面の外にあるときの目印)
      const bin = binFor(held);
      $('sorting-arrow').style.transform = `rotate(${Math.atan2(bin.x - position.x, position.z - bin.z)}rad)`;
    }
  }

  toast(text, color) {
    const toast = $('sorting-toast');
    toast.textContent = text;
    toast.style.setProperty('--crop', color);
    toast.getAnimations().forEach((a) => a.cancel());
    toast.animate([
      { opacity: 0, transform: 'translate(-50%, 14px) scale(0.8)' },
      { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.14 },
      { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.75 },
      { opacity: 0, transform: 'translate(-50%, -12px) scale(1)' },
    ], 1100);
  }

  showResult({ score, correct, wrong, maxCombo, robotCount }) {
    $('sorting-robot-count').textContent = robotCount;
    $('sorting-final').textContent = score.toLocaleString();
    $('sorting-correct').textContent = correct;
    $('sorting-wrong').textContent = wrong;
    $('sorting-max').textContent = maxCombo;
    // 連打していたボタンが、現れたばかりの結果画面に当たらないようにする
    const section = $('sorting-result');
    section.classList.add('guard');
    setTimeout(() => section.classList.remove('guard'), 400);
  }
}
