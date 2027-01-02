import { CONFIG, HARVEST } from './config.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor({ stages, onStart, onSelect, onNext, onTitle, onMute, onMode, onResult }) {
    this.cache = {};
    this.onResult = onResult;
    $('drone-row').hidden = !CONFIG.enableDroneItem;
    const actions = { start: onStart, retry: onStart, next: onNext, 'to-title': onTitle, mute: onMute };
    for (const [id, action] of Object.entries(actions)) {
      $(id).addEventListener('click', (e) => {
        e.currentTarget.blur(); // Space がボタンを再度押さないように
        action();
      });
    }

    for (const mode of ['run', 'sorting']) {
      $(`mode-${mode}`).addEventListener('click', (e) => {
        e.currentTarget.blur();
        onMode(mode);
      });
    }

    // ステージ選択(見た目はカード、中身はラジオボタン)
    this.radios = stages.map(({ id, name, season, level, accent }, i) => {
      const label = document.createElement('label');
      label.style.setProperty('--accent', accent);
      label.innerHTML = '<input type="radio" name="stage"><b></b><span></span><em></em><i></i>';
      const radio = label.querySelector('input');
      radio.value = id;
      label.querySelector('b').textContent = season;
      label.querySelector('span').textContent = name;
      label.querySelector('em').textContent = level;
      radio.addEventListener('change', () => onSelect(i));
      $('stages').append(label);
      return radio;
    });
  }

  /** 選択中のステージに合わせて文言と色を切り替える */
  setStage(stage, next, isLast) {
    this.radios.forEach((radio) => { radio.checked = radio.value === stage.id; });
    document.body.style.setProperty('--accent', stage.accent);
    $('stage-title').textContent = `${stage.name}（${stage.level}）`; // 小さい画面でだけ表示される
    $('stage-description').textContent = stage.description;
    // レア枠がないステージでは、いちばん得点の高いアイテムを紹介する
    const best = stage.rare?.kind ?? Object.keys(stage.items).reduce((a, b) => (HARVEST[b].score > HARVEST[a].score ? b : a));
    $('best-name').textContent = HARVEST[best].name;
    $('best-note').textContent = `${stage.rare ? '金の輪が目印のレア枠' : 'このステージの高得点'}(+${HARVEST[best].score}点)`;
    $('stage-name').textContent = stage.name;
    $('count-label').textContent = stage.countLabel;
    $('result-count-label').textContent = stage.countLabel;
    $('featured-name').textContent = HARVEST[stage.featured].name;
    $('next').textContent = isLast ? '最初のステージへ' : '次のステージへ';
    $('next').title = next.name;
  }

  /** ステージとモードのカードに、今のプレイヤーのベストを出す */
  setBests(records) {
    this.radios.forEach((radio) => {
      const best = records[radio.value];
      radio.parentElement.querySelector('i').textContent = best ? `${best.cleared ? '🏁' : '★'}${best.score.toLocaleString()}` : '★ －';
      radio.parentElement.title = best ? `ベスト ${best.score.toLocaleString()}点${best.cleared ? '(ゴール済み)' : ''}` : 'ベスト記録はまだありません';
    });
    const { sorting } = records;
    $('sorting-title-best').hidden = !sorting;
    if (sorting) $('sorting-title-best').textContent = `★${sorting.score.toLocaleString()}点${sorting.count ? `・${sorting.count}個` : ''}`;
  }

  /** mode: 'run' | 'sorting' */
  setMode(mode) {
    document.body.dataset.mode = mode;
    for (const m of ['run', 'sorting']) $(`mode-${m}`).setAttribute('aria-pressed', m === mode);
    $('start').textContent = `${$(`mode-${mode}`).querySelector('b').textContent}をスタート`;
  }

  setMuted(muted) {
    $('mute').classList.toggle('muted', muted);
    $('mute').setAttribute('aria-pressed', muted);
    $('mute').title = muted ? '音を出す (M)' : '音を消す (M)';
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

  updateHud({ score, featured, total, distance, goal, droneTime, charge }) {
    if (this.#text('score', score.toLocaleString()) && score > 0) {
      $('score').animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 180);
    }
    this.#text('total', total);
    this.#text('featured', featured);
    this.#text('remain', Math.max(0, Math.ceil(goal - distance)));
    $('progress').style.width = `${Math.min(100, (distance / goal) * 100)}%`;

    const active = droneTime > 0;
    $('drone-box').hidden = !active && !CONFIG.enableAutoDrone; // ゲージがなければ、働いている間だけ出す
    $('drone-box').classList.toggle('active', active);
    this.#text('drone-label', active ? 'ドローン収穫中!' : `ドローンまで ${CONFIG.droneCharge - charge} 個`);
    $('drone-bar').style.width = `${(active ? droneTime / CONFIG.droneDuration : charge / CONFIG.droneCharge) * 100}%`;
  }

  /** 取ったものの名前と得点を出す */
  announce({ name, score, color, rare }) {
    const toast = $('toast');
    const running = toast.getAnimations().length > 0;
    if (running && !rare && toast.classList.contains('rare')) return; // レアの表示を優先
    toast.textContent = `${name} +${score}`;
    toast.style.setProperty('--crop', color);
    toast.classList.toggle('rare', Boolean(rare));
    toast.getAnimations().forEach((a) => a.cancel());
    toast.animate(
      [
        // 続けて取ったときは点滅しないよう、表示したまま弾ませる
        running
          ? { opacity: 1, transform: 'translate(-50%, 0) scale(1.12)' }
          : { opacity: 0, transform: 'translate(-50%, 16px) scale(0.8)' },
        { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.12 },
        { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.75 },
        { opacity: 0, transform: 'translate(-50%, -12px) scale(1)' },
      ],
      rare ? 2200 : 1100,
    );
  }

  showResult({ stage, cleared, score, harvest, total, distance }) {
    $('result-screen').classList.toggle('cleared', cleared);
    $('result-title').textContent = cleared ? 'ステージクリア!' : 'ゲームオーバー';
    $('result-message').textContent = cleared
      ? stage.clearMessage
      : `ゴールまで あと ${Math.ceil(stage.goalDistance - distance)} m`;
    $('result-stage').textContent = stage.name;
    $('next').hidden = !cleared;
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
    this.onResult({ stage, score, total, cleared });
    // 操作ボタンの連打が、現れたばかりの結果画面のボタンに当たらないようにする
    $('result-screen').classList.add('guard');
    setTimeout(() => $('result-screen').classList.remove('guard'), 400);
  }
}
