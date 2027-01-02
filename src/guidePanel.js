import './guide.css';
import { CONFIG, HARVEST, RANKS, STAGES } from './config.js';
import { rankFor } from './records.js';
import { SORTING } from './sorting/config.js';

const points = (n) => `${n.toLocaleString()}点`;
const keys = (...names) => names.map((n) => `<kbd>${n}</kbd>`).join('');
/** PC とスマホで、見ている端末に合うほうだけを出す (表示の切り替えは CSS) */
const control = (pc, touch, action) =>
  `<li><span class="how"><span class="keys">${pc}</span><span class="touch-only">${touch}</span></span><span>${action}</span></li>`;
const crop = (kind) => `<span class="crop${HARVEST[kind].rare ? ' rare' : ''}">${HARVEST[kind].rare ? '★' : ''}${HARVEST[kind].name}<small>${HARVEST[kind].score}</small></span>`;

const RUN_HTML = `
  <p>ファムロボくんと3レーンの農道を走って、旬の作物を集めながらゴールをめざそう!</p>
  <h4>そうさ</h4>
  <ul class="controls">
    ${control(`${keys('A', 'D')} / ${keys('←', '→')}`, '<span>左右スワイプ /</span> <span>← → ボタン</span>', 'レーン移動')}
    ${control(keys('Space', '↑', 'W'), '<span>上スワイプ /</span> <span>↑ ボタン</span>', 'ジャンプ')}
    ${control(keys('P', 'Esc'), '右上の ⏸ ボタン', '一時停止')}
    <li class="keys"><span class="how">${keys('R')}</span><span>はじめからやり直す</span></li>
  </ul>
  <h4>コツ</h4>
  <ul class="tips">
    <li>木箱とわらロールはジャンプで跳べる。かかしは跳べないので横によけよう。</li>
    ${CONFIG.enableDroneItem ? `<li>青いドローンを取ると、${CONFIG.droneDuration}秒間まわりの作物を自動で集めてくれる。1コースに${STAGES[0].course.drones.length}回のチャンス!</li>` : ''}
    <li>ゴールすると ${points(CONFIG.clearBonus)}のボーナス!</li>
    <li>冬の雪道はすべって少し行き過ぎる。早めに動こう。</li>
  </ul>
  <h4>ステージと作物の得点</h4>
  <ul class="stage-list">${STAGES.map((s) => `
    <li><b style="color:${s.accent}">${s.season}</b><span>${s.level}・${s.goalDistance}m</span>
      <div>${[...Object.keys(s.items), ...(s.rare ? [s.rare.kind] : [])].map(crop).join('')}</div></li>`).join('')}
  </ul>`;

const SORTING_HTML = `
  <p>箱庭を歩いて作物を拾い、同じ名前のコンテナへ。${SORTING.duration}秒で何点とれるかな?</p>
  <h4>そうさ</h4>
  <ul class="controls">
    ${control(`${keys('W', 'A', 'S', 'D')} / 矢印`, '左のスティック', 'ファムロボくんの移動')}
    ${control(keys('Space', 'E'), '右のボタン', '持つ / 入れる / 置く')}
    ${control(keys('P', 'Esc'), '右上の ⏸ ボタン', '一時停止')}
    <li class="keys"><span class="how">${keys('R')}</span><span>はじめからやり直す</span></li>
  </ul>
  <h4>コンテナと得点</h4>
  <ul class="bin-list">${SORTING.bins.map(({ kind, color }) => `
    <li><i style="background:${color}"></i>${HARVEST[kind].name}${HARVEST[kind].rare ? '(レア)' : ''}<b>${points(HARVEST[kind].score)}</b></li>`).join('')}
  </ul>
  <h4>コツ</h4>
  <ul class="tips">
    <li>作物を持つと、入れるコンテナが近くで光る。遠いときは画面上の矢印が目印。</li>
    <li>${HARVEST[SORTING.rare.kind].name}は、毎回${SORTING.rare.at.length}個だけ出る。ほかの作物は、どれも同じ割合で出るよ。</li>
    <li>続けて正解すると、2コンボ目から ${SORTING.comboBonus}点ずつボーナスが増える(${SORTING.comboMax}コンボまで)。まちがえるとコンボは0にもどるよ。</li>
  </ul>
  <h4>自動選果ロボ</h4>
  <ul class="tips">
    <li>自分で${SORTING.robot.chargeCount}個正解するたびに、約${SORTING.robot.workTime}秒間出動! センサーで作物を見分けて、コンテナまで運んでくれる。</li>
    <li>ロボの分は作物の点だけが入る。コンボは増えも切れもしないよ。</li>
    <li>レアの${HARVEST.satoimo.name}は運ばないので、自分でねらおう。</li>
  </ul>`;

const RUN_CONDITIONS = RANKS.run.goals.map((goal) => {
  const scores = STAGES.filter(({ id }) => goal[id] > 0).map(({ id, season }) => `<span>${season} ${goal[id].toLocaleString()}</span>`);
  return scores.length ? `全季節のベストが ${scores.join(' ')} 点以上` : `${STAGES.map((s) => s.season).join('・')}をすべてゴール`;
});
const SORTING_CONDITIONS = RANKS.sorting.steps.map((step) => `ベスト ${points(step)}以上`);
const RANK_LISTS = [
  ['run', 'spring', '🏃 農園ランのランク', RANKS.run.names, RUN_CONDITIONS],
  ['sorting', 'sorting', '📦 スマート選果のランク', RANKS.sorting.names, SORTING_CONDITIONS],
];

/** ファムロボくんの紹介。文章はここで変えられる */
const HERO = {
  lead: '岩手県北上市のハイテク農園ではたらく、元気いっぱいの農業ロボット!',
  profile: [
    ['おしごと', '四季の畑での収穫と、作物の仕分け'],
    ['チャームポイント', '麦わら帽子からぴょこんと出た双葉と、にっこり笑う画面の顔'],
    ['いつもの服', '青いオーバーオールに、緑の手袋と長ぐつ'],
    ['たいせつな道具', '背中の大きな収穫カゴ'],
    ['とくいなこと', '木箱やわらロールをぴょんと跳びこえること'],
    ['ちょっとにがて', '冬のつるつる雪道'],
  ],
};
const HERO_SVG = `
  <svg viewBox="0 0 200 210" role="img" aria-label="ファムロボくんの絵">
    <path d="M62 150h76l8 60H54z" fill="#2f6fd0"/><path d="M70 138h60v22H70z" fill="#fbfdff"/>
    <path d="M76 138v24M124 138v24" stroke="#2f6fd0" stroke-width="11"/><rect x="74" y="158" width="52" height="34" rx="5" fill="#2f6fd0"/><rect x="85" y="170" width="30" height="16" rx="4" fill="#2459ab"/>
    <circle cx="76" cy="164" r="4.5" fill="#ffd23f"/><circle cx="124" cy="164" r="4.5" fill="#ffd23f"/>
    <path d="M60 158Q40 168 40 188" fill="none" stroke="#fbfdff" stroke-width="15" stroke-linecap="round"/><circle cx="40" cy="194" r="12" fill="#2f9e4f"/>
    <path d="M140 156Q164 152 170 130" fill="none" stroke="#fbfdff" stroke-width="15" stroke-linecap="round"/><circle cx="171" cy="120" r="12" fill="#2f9e4f"/>
    <rect x="37" y="86" width="14" height="34" rx="6" fill="#2f6fd0"/><rect x="149" y="86" width="14" height="34" rx="6" fill="#2f6fd0"/>
    <rect x="46" y="62" width="108" height="82" rx="20" fill="#fbfdff"/><rect x="57" y="76" width="86" height="56" rx="9" fill="#10171f"/>
    <path d="M69 103q9-15 18 0M113 103q9-15 18 0M92 113q8 9 16 0" fill="none" stroke="#5cf0ff" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="100" cy="66" rx="82" ry="12" fill="#f2c02e"/><path d="M62 62L70 34Q100 24 130 34L138 62Q100 72 62 62z" fill="#ffd23f"/><path d="M62 62l3-11q35 10 70 0l3 11q-38 10-76 0z" fill="#2f9e4f"/>
    <path d="M100 30V14" stroke="#4fc45a" stroke-width="5" stroke-linecap="round"/><path d="M100 16Q78 20 70 2 92-4 100 16zM100 16Q122 20 130 2 108-4 100 16z" fill="#4fc45a"/>
  </svg>`;
const HERO_HTML = `
  <div class="hero">${HERO_SVG}<div><h4>ファムロボくん</h4><p>${HERO.lead}</p></div></div>
  <ul class="profile">${HERO.profile.map(([label, text]) => `<li><b>${label}</b><span>${text}</span></li>`).join('')}</ul>`;

const TABS = [['run', '農園ラン'], ['sorting', 'スマート選果'], ['rank', 'ランク'], ['hero', 'ファムロボくん']];

/** タイトル画面の「遊び方・ランク」。内容は設定ファイルの値から作る */
export class GuidePanel {
  constructor(store) {
    this.store = store;
    this.button = document.getElementById('guide-button');
    this.dialog = document.createElement('dialog');
    this.dialog.id = 'guide-dialog';
    this.dialog.setAttribute('aria-labelledby', 'guide-title');
    this.dialog.innerHTML = `
      <div class="guide-top">
        <div class="dialog-head"><h3 id="guide-title">遊び方・ランク</h3><button type="button" class="close" aria-label="閉じる">✕</button></div>
        <div class="tabs">${TABS.map(([id, label]) => `<button type="button" data-tab="${id}">${label}</button>`).join('')}</div>
      </div>
      <div class="guide-page" data-page="run">${RUN_HTML}</div>
      <div class="guide-page" data-page="sorting">${SORTING_HTML}</div>
      <div class="guide-page" data-page="rank"></div>
      <div class="guide-page" data-page="hero">${HERO_HTML}</div>`;
    document.body.append(this.dialog);

    this.button.addEventListener('click', () => this.open());
    this.dialog.querySelector('.close').addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) this.dialog.close(); // 外側
      const { tab } = e.target.dataset;
      if (tab) this.#select(tab);
    });
    this.dialog.addEventListener('close', () => this.button.blur()); // Enter でまた開かないように
  }

  /** tab: 'run' | 'sorting' | 'rank' | 'hero' */
  open(tab = document.body.dataset.mode === 'sorting' ? 'sorting' : 'run') {
    this.#renderRanks();
    this.dialog.showModal();
    this.#select(tab);
  }

  #select(tab) {
    this.dialog.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab));
    this.dialog.querySelectorAll('[data-page]').forEach((p) => { p.hidden = p.dataset.page !== tab; });
    this.dialog.scrollTop = 0;
  }

  #renderRanks() {
    const { name, records } = this.store.current;
    const page = this.dialog.querySelector('[data-page="rank"]');
    page.innerHTML = `<p>ランクは、これまでのベスト記録で決まるよ。点が低い回があっても下がらないよ!</p>${RANK_LISTS.map(([, key, title, names, conditions]) => {
      const now = rankFor(key, records);
      return `<h4>${title}</h4>
        <ol class="rank-list">${names.map(([icon, label], i) => `
          <li class="${i === now.level ? 'now' : i < now.level ? 'done' : ''}"><span class="rank-icon" aria-hidden="true">${icon}</span>
            <div><b>${label}</b>${i === now.level ? '<em></em>' : ''}<small>${i ? conditions[i - 1] : 'はじめのランク'}</small></div></li>`).join('')}
        </ol>
        <p class="next">${now.next}</p>`;
    }).join('')}`;
    page.querySelectorAll('em').forEach((e) => { e.textContent = `${name}はいまここ`; }); // 名前は必ず textContent で入れる
  }
}
