import { CONFIG } from './config.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor({ onStart }) {
    this.cache = {};
    for (const id of ['start', 'retry']) {
      $(id).addEventListener('click', (e) => {
        e.currentTarget.blur(); // Space がボタンを再度押さないように
        onStart();
      });
    }
  }

  /** screen: 'title' | 'playing' | 'result'(表示切り替えは CSS 側) */
  show(screen) {
    document.body.dataset.screen = screen;
  }

  #text(id, value) {
    if (this.cache[id] === value) return false;
    this.cache[id] = value;
    $(id).textContent = value;
    return true;
  }

  updateHud({ score, apples, distance, droneTime, charge }) {
    const goal = CONFIG.goalDistance;
    if (this.#text('score', score.toLocaleString()) && score > 0) {
      $('score').animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 180);
    }
    this.#text('apples', apples);
    this.#text('remain', Math.max(0, Math.ceil(goal - distance)));
    $('progress').style.width = `${Math.min(100, (distance / goal) * 100)}%`;

    const active = droneTime > 0;
    $('drone-box').classList.toggle('active', active);
    this.#text('drone-label', active ? 'ドローン収穫中!' : `ドローンまで ${CONFIG.droneApples - charge} 個`);
    $('drone-bar').style.width = `${(active ? droneTime / CONFIG.droneDuration : charge / CONFIG.droneApples) * 100}%`;
  }

  showResult({ cleared, score, apples, distance }) {
    $('result-screen').classList.toggle('cleared', cleared);
    $('result-title').textContent = cleared ? 'ステージクリア!' : 'ゲームオーバー';
    $('result-message').textContent = cleared
      ? '今日の収穫、大成功!'
      : `ゴールまで あと ${Math.ceil(CONFIG.goalDistance - distance)} m`;
    $('final-score').textContent = score.toLocaleString();
    $('final-detail').textContent = `りんご ${apples} 個${cleared ? ` / クリアボーナス +${CONFIG.clearBonus.toLocaleString()}` : ''}`;
    this.show('result');
  }
}
