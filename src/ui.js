import { CONFIG, HARVEST } from './config.js';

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

  updateHud({ score, apples, total, distance, droneTime, charge }) {
    const goal = CONFIG.goalDistance;
    if (this.#text('score', score.toLocaleString()) && score > 0) {
      $('score').animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 180);
    }
    this.#text('total', total);
    this.#text('apples', apples);
    this.#text('remain', Math.max(0, Math.ceil(goal - distance)));
    $('progress').style.width = `${Math.min(100, (distance / goal) * 100)}%`;

    const active = droneTime > 0;
    $('drone-box').classList.toggle('active', active);
    this.#text('drone-label', active ? 'ドローン収穫中!' : `ドローンまで ${CONFIG.droneApples - charge} 個`);
    $('drone-bar').style.width = `${(active ? droneTime / CONFIG.droneDuration : charge / CONFIG.droneApples) * 100}%`;
  }

  /** 野菜を取ったときに名前と得点を出す */
  announce({ name, score, color, rare }) {
    const toast = $('toast');
    toast.textContent = `${name} +${score}`;
    toast.style.setProperty('--crop', color);
    toast.classList.toggle('rare', Boolean(rare));
    toast.getAnimations().forEach((a) => a.cancel());
    toast.animate(
      [
        { opacity: 0, transform: 'translate(-50%, 16px) scale(0.8)' },
        { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.12 },
        { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.75 },
        { opacity: 0, transform: 'translate(-50%, -12px) scale(1)' },
      ],
      rare ? 2200 : 1100,
    );
  }

  showResult({ cleared, score, harvest, total, distance }) {
    $('result-screen').classList.toggle('cleared', cleared);
    $('result-title').textContent = cleared ? 'ステージクリア!' : 'ゲームオーバー';
    $('result-message').textContent = cleared
      ? '今日の収穫、大成功!'
      : `ゴールまで あと ${Math.ceil(CONFIG.goalDistance - distance)} m`;
    $('final-score').textContent = score.toLocaleString();
    $('final-bonus').textContent = cleared ? `クリアボーナス +${CONFIG.clearBonus.toLocaleString()} を含む` : '';
    $('final-total').textContent = total;
    // 取れた種類だけを内訳に並べる
    $('harvest-list').replaceChildren(
      ...Object.entries(HARVEST).filter(([kind]) => harvest[kind] > 0).map(([kind, { name, color }]) => {
        const li = document.createElement('li');
        li.style.setProperty('--crop', color);
        li.textContent = `${name} ${harvest[kind]}`;
        return li;
      }),
    );
    this.show('result');
  }
}
