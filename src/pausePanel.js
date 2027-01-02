import './pause.css';

/** 一時停止中か。スワイプやスティックの処理もこれを見て止まる */
export const isPaused = () => 'paused' in document.body.dataset;

const isPlayScreen = () => ['playing', 'sorting'].includes(document.body.dataset.screen);

/**
 * プレイ中の一時停止ボタンと、そのパネル(再開 / 遊び方 / タイトルへ戻る)。
 * パネルが閉じれば必ず再開するので、Esc で閉じても止まったままにはならない。
 *   onChange(paused)  止める / 動かす
 */
export class PausePanel {
  constructor({ onChange, onGuide, onTitle }) {
    this.onChange = onChange;
    this.button = document.getElementById('pause');
    this.dialog = document.createElement('dialog');
    this.dialog.id = 'pause-dialog';
    this.dialog.setAttribute('aria-labelledby', 'pause-title');
    this.dialog.innerHTML = `
      <h3 id="pause-title">ひとやすみ中</h3>
      <button type="button" class="resume">▶ 再開する</button>
      <button type="button" class="guide">📖 遊び方・ランク</button>
      <button type="button" class="quit">タイトルへ戻る</button>
      <p>タイトルへ戻ると、この回の得点は記録されません</p>`;
    document.body.append(this.dialog);

    const on = (selector, action) => this.dialog.querySelector(selector).addEventListener('click', action);
    this.button.addEventListener('click', () => this.pause());
    on('.resume', () => this.dialog.close());
    on('.guide', onGuide); // このパネルの上に開き、閉じるとここへ戻る
    on('.quit', () => {
      this.dialog.close();
      this.#set(false);
      onTitle();
    });
    this.dialog.addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !e.repeat) this.dialog.close(); });
    this.dialog.addEventListener('close', () => {
      this.#set(false);
      this.button.blur(); // ジャンプの Space でまた押さないように
    });
  }

  pause() {
    if (!isPlayScreen() || isPaused()) return;
    this.#set(true);
    this.dialog.showModal();
  }

  #set(paused) {
    if (paused === isPaused()) return;
    if (paused) document.body.dataset.paused = '';
    else delete document.body.dataset.paused;
    this.onChange(paused);
  }
}
