import { NAME_MAX } from './config.js';
import { cleanName, rankFor } from './records.js';

const HTML = `
  <div class="new-record" hidden>🎉 NEW RECORD!</div>
  <div class="rank"><span class="rank-icon" aria-hidden="true"></span><span><small>ランク <em class="rank-up" hidden>⬆ ランクアップ!</em></small><b class="rank-name"></b></span></div>
  <div class="bar"><i></i></div>
  <div class="rank-next"></div>
  <div class="best-line"></div>
  <form class="guest-save" hidden>
    <label>名前を入れてこの記録を保存する</label>
    <div class="name-row"><input type="text" autocomplete="off" enterkeyhint="done" placeholder="なまえ" /><button type="submit">保存</button></div>
    <div class="form-message" role="alert"></div>
    <div class="confirm-row" hidden><button type="button" data-yes>この人に保存</button><button type="button" data-no>別の名前にする</button></div>
  </form>`;

/** スコアの下に出す、ファムロボくんのひとこと。幅が狭いときは「/」の位置で改行する */
function cheerFor({ isRecord, rankUp, failed }) {
  if (rankUp) return 'ファムロボくんも/大よろこび!';
  if (isRecord) return 'ファムロボくんと/新記録!';
  if (failed) return 'ファムロボくんと/もう一度!';
  return 'ファムロボくんも/おつかれさま!';
}

/** 結果画面の「NEW RECORD・ランク・ベスト・あとから登録」 */
export class RecordPanel {
  constructor({ store, audio }) {
    Object.assign(this, { store, audio });
  }

  /** key: 記録のキー / result: { score, count, cleared } / jingle: クリアなどの曲が鳴っている最中か(NEW RECORD の音を少し遅らせる) */
  show(element, key, result, { jingle = false } = {}) {
    const { store } = this;
    const { isRecord, previous, rankUp } = store.submit(key, result);
    element.innerHTML = HTML;
    const $ = (selector) => element.querySelector(selector);

    this.#updatePlayer(element, key);
    const failed = key !== 'sorting' && !result.cleared;
    element.parentElement.querySelector('.cheer').innerHTML = cheerFor({ isRecord, rankUp, failed })
      .split('/').map((part) => `<span>${part}</span>`).join('');
    $('.new-record').hidden = !isRecord;
    $('.rank-up').hidden = !rankUp;
    if (isRecord || rankUp) this.#celebrate(element, jingle ? 900 : 150);
    if (store.isGuest && result.score > 0) this.#setupGuestForm(element, key, result, previous);
  }

  /** 今のプレイヤーのランクとベストを出す */
  #updatePlayer(element, key) {
    const { name, records } = this.store.current;
    const rank = rankFor(key, records);
    element.querySelector('.rank-icon').textContent = rank.icon;
    element.querySelector('.rank-name').textContent = rank.name;
    element.querySelector('.bar i').style.width = `${rank.progress * 100}%`;
    element.querySelector('.rank-next').textContent = rank.next;
    const best = records[key];
    element.querySelector('.best-line').textContent = best
      ? `${name}のベスト ${best.score.toLocaleString()}点${key === 'sorting' && best.count ? `・最多 ${best.count}個` : ''}`
      : `${name}のベストはまだないよ`;
  }

  #setupGuestForm(element, key, result, previous) {
    const { store } = this;
    const $ = (selector) => element.querySelector(selector);
    const form = $('form');
    const input = $('input');
    const message = $('.form-message');
    const confirm = $('.confirm-row');
    input.id = `guest-name-${key}`;
    input.maxLength = NAME_MAX;
    $('label').htmlFor = input.id;
    form.hidden = false;

    const reset = () => {
      message.textContent = '';
      confirm.hidden = true;
    };
    const save = (player) => {
      store.moveFromGuest(player, key, result, previous);
      form.hidden = true;
      $('.rank-up').hidden = true; // ゲストのランクの話なので消す
      this.#updatePlayer(element, key);
      const done = document.createElement('div');
      done.className = 'saved';
      done.setAttribute('role', 'status');
      done.textContent = `✓ 「${player.name}」の記録に保存したよ!`;
      form.after(done);
      this.audio.playSe('pickup');
    };
    input.addEventListener('input', reset);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      reset();
      const error = store.nameError(input.value);
      if (error) {
        message.textContent = error;
        input.focus();
        return;
      }
      input.blur(); // スマホのキーボードを閉じる
      const same = store.find(input.value);
      if (same) {
        message.textContent = `「${same.name}」はもう登録されているよ。この人の記録に保存する?`;
        confirm.hidden = false;
      } else {
        save(store.add(cleanName(input.value)));
      }
    });
    $('[data-yes]').addEventListener('click', () => {
      const same = store.find(input.value);
      if (same) save(same);
    });
    $('[data-no]').addEventListener('click', () => {
      reset();
      input.select();
    });
  }

  /** 紙吹雪と音 */
  #celebrate(element, delay) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (element.getClientRects().length && document.body.dataset.screen !== 'title') this.audio.playSe('record');
    }, delay);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const layer = document.createElement('div');
    layer.className = 'confetti';
    layer.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 44; i++) {
      const piece = document.createElement('i');
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = ['#ff5a4d', '#ffd84d', '#4fc3ff', '#7ddb5a', '#ff9ad0'][i % 5];
      layer.append(piece);
      piece.animate([
        { transform: 'translateY(-10vh) rotate(0)' },
        { transform: `translate(${Math.random() * 120 - 60}px, 110vh) rotate(${Math.random() * 1400 - 700}deg)` },
      ], { duration: 1800 + Math.random() * 1600, delay: Math.random() * 700, easing: 'cubic-bezier(.3,.3,.7,1)', fill: 'both' });
    }
    document.body.append(layer);
    setTimeout(() => layer.remove(), 4300);
  }
}
