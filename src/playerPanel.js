import { NAME_MAX, STAGES } from './config.js';
import { GUEST, cleanName, rankFor } from './records.js';

const CATEGORIES = [...STAGES.map(({ id, season }) => [id, season]), ['sorting', '選果']];

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // 名前は必ず textContent で入れる
  if (tag === 'button') node.type = 'button';
  return node;
};

/** タイトル画面のプレイヤー表示ボタンと、選択・登録・削除・ランキングのパネル */
export class PlayerPanel {
  /** onRanks: 「ランク一覧」が押されたとき */
  constructor(store, { onRanks }) {
    this.store = store;
    this.category = CATEGORIES[0][0];
    this.deleting = null; // 削除の確認を出しているプレイヤー
    this.button = document.getElementById('player-button');
    this.dialog = el('dialog');
    this.dialog.id = 'player-dialog';
    this.dialog.setAttribute('aria-labelledby', 'player-dialog-title');
    this.dialog.innerHTML = `
      <div class="dialog-head"><h3 id="player-dialog-title">だれが遊ぶ?</h3><button type="button" class="close" aria-label="閉じる">✕</button></div>
      <ul class="player-list"></ul>
      <form class="new-player">
        <label for="new-player-name">新しいプレイヤーを登録</label>
        <div class="name-row"><input id="new-player-name" type="text" maxlength="${NAME_MAX}" autocomplete="off" enterkeyhint="done" placeholder="なまえ(${NAME_MAX}文字まで)" /><button type="submit">登録</button></div>
        <div class="form-message" role="alert"></div>
      </form>
      <button type="button" class="to-ranks">🏅 ランク一覧を見る</button>
      <h4>この端末のランキング</h4>
      <div class="ranking-tabs"></div>
      <ol class="ranking"></ol>`;
    document.body.append(this.dialog);
    this.$ = (selector) => this.dialog.querySelector(selector);
    this.input = this.$('#new-player-name');

    this.button.addEventListener('click', () => this.open());
    this.$('.to-ranks').addEventListener('click', () => {
      this.dialog.close();
      onRanks();
    });
    this.$('.close').addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('click', (e) => { if (e.target === this.dialog) this.dialog.close(); }); // 外側
    this.dialog.addEventListener('close', () => this.button.blur()); // Enter でまた開かないように
    this.input.addEventListener('input', () => this.#message(''));
    this.$('form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.#register();
    });
    for (const [id, label] of CATEGORIES) {
      const tab = el('button', '', label);
      tab.dataset.id = id;
      tab.addEventListener('click', () => {
        this.category = id;
        this.#renderRanking();
      });
      this.$('.ranking-tabs').append(tab);
    }
    store.onChange(() => this.#render());
  }

  /** category: 最初に見せるランキング */
  open(category = document.body.dataset.mode === 'sorting' ? 'sorting' : document.querySelector('#stages input:checked')?.value) {
    this.category = category ?? this.category;
    this.deleting = null;
    this.input.value = '';
    this.#message('');
    this.#render();
    this.dialog.showModal();
    this.$('.player-list [aria-pressed="true"]')?.focus({ preventScroll: true }); // 入力欄に合わせるとスマホのキーボードが開いてしまう
    this.dialog.scrollTop = 0;
  }

  #message(text) {
    this.$('.form-message').textContent = text;
  }

  #register() {
    const { store, input } = this;
    const same = store.find(input.value);
    const error = store.nameError(input.value) ?? (same ? `「${same.name}」はもう登録されているよ。別の名前を入れてね` : null);
    if (error) {
      this.#message(error);
      input.focus();
      return;
    }
    store.add(cleanName(input.value));
    this.dialog.close();
  }

  #render() {
    this.renderButton();
    this.$('.player-list').replaceChildren(...this.store.everyone.map((p) => this.#row(p)));
    this.#renderRanking();
  }

  /** タイトル画面のボタン。今のプレイヤーと、選んでいるモードのランクを出す */
  renderButton() {
    const { name, records } = this.store.current;
    const rank = rankFor(document.body.dataset.mode === 'sorting' ? 'sorting' : 'spring', records);
    const who = el('span', 'who');
    who.append(el('span', 'name', name), el('span', 'title', `${rank.icon} ${rank.name}`));
    this.button.replaceChildren(el('span', 'icon', '👤'), who, el('span', '', '▾'));
    this.button.setAttribute('aria-label', `プレイヤー: ${name}、ランク: ${rank.name}。押すと切り替え`);
  }

  #row(player) {
    const row = el('li');
    if (this.deleting === player.id) {
      row.className = 'deleting';
      const yes = el('button', 'danger', '削除する');
      yes.addEventListener('click', () => {
        this.deleting = null;
        this.store.remove(player.id);
      });
      const no = el('button', '', 'やめる');
      no.addEventListener('click', () => {
        this.deleting = null;
        this.#render();
      });
      const buttons = el('div', 'confirm-row');
      buttons.append(yes, no);
      row.append(el('div', '', `「${player.name}」を本当に削除しますか? 記録も消えます。`), buttons);
      return row;
    }

    const selected = player === this.store.current;
    const choose = el('button', 'choose');
    choose.setAttribute('aria-pressed', selected);
    const bests = CATEGORIES.filter(([id]) => player.records[id]).map(([id, label]) => `${label} ${player.records[id].score.toLocaleString()}`);
    const titles = el('small', 'titles');
    for (const key of ['spring', 'sorting']) { // 農園ランと選果の称号
      const { icon, name } = rankFor(key, player.records);
      titles.append(el('span', '', `${icon} ${name}`));
    }
    choose.append(
      el('b', '', `${selected ? '✓ ' : ''}${player.id === GUEST ? 'ゲストで遊ぶ' : player.name}`),
      titles,
      el('small', '', bests.join(' / ') || 'まだ記録がないよ'),
    );
    choose.addEventListener('click', () => {
      this.store.select(player.id);
      this.dialog.close();
    });
    row.append(choose);
    if (player.id !== GUEST) {
      const remove = el('button', 'remove', '🗑');
      remove.setAttribute('aria-label', `${player.name}を削除`);
      remove.addEventListener('click', () => {
        this.deleting = player.id;
        this.#render();
        this.$('.deleting button:last-child').focus();
      });
      row.append(remove);
    }
    return row;
  }

  #renderRanking() {
    this.dialog.querySelectorAll('.ranking-tabs button').forEach((tab) => tab.setAttribute('aria-pressed', tab.dataset.id === this.category));
    const top = this.store.ranking(this.category).slice(0, 5);
    this.$('.ranking').replaceChildren(...(top.length ? top.map((p, i) => {
      const { score, count } = p.records[this.category];
      const row = el('li');
      row.append(
        el('span', 'place', ['🥇', '🥈', '🥉'][i] ?? `${i + 1}`),
        el('span', 'name', p.name),
        el('span', 'points', `${score.toLocaleString()}点${this.category === 'sorting' && count ? `・最多${count}個` : ''}`),
      );
      return row;
    }) : [el('li', 'empty', 'まだ記録がないよ。最初の1位をめざそう!')]));
  }
}
