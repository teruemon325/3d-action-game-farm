import { NAME_MAX, RANKS } from './config.js';

const STORAGE_KEY = 'terubo-players';
const OLD_SORTING_KEY = 'terubo-sorting-best'; // プレイヤー機能ができる前の選果ベスト
export const GUEST = 'guest';
const GUEST_NAME = 'ゲスト';

const toCount = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

/** 前後の空白や全角・半角のゆれをそろえる */
export const cleanName = (name) => name.normalize('NFKC').replace(/\s+/g, ' ').trim();

/** 壊れたデータや知らない項目を取り除く */
function cleanRecords(raw) {
  const records = {};
  for (const key of Object.keys(RANKS)) {
    const score = toCount(raw?.[key]?.score);
    if (score) records[key] = { score, count: toCount(raw[key].count) };
  }
  return records;
}

/**
 * プレイヤーと、それぞれのベスト記録。localStorage に保存する。
 * 記録のキーは RANKS と同じ (spring / summer / autumn / winter / sorting)。
 * 保存できない環境でも、ページを開いている間は動く。
 */
export class PlayerStore {
  constructor() {
    this.listeners = [];
    this.#load();
    // 別のタブで変更されたら読み直す
    window.addEventListener('storage', (e) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return;
      this.#load();
      this.#notify();
    });
  }

  /** ゲストを先頭にした全員 */
  get everyone() {
    return [this.guest, ...this.players];
  }

  get current() {
    return this.everyone.find((p) => p.id === this.currentId) ?? this.guest;
  }

  get isGuest() {
    return this.current === this.guest;
  }

  onChange(listener) {
    this.listeners.push(listener);
    listener();
  }

  select(id) {
    this.currentId = id;
    this.#save();
  }

  find(name) {
    return this.players.find((p) => sameName(p.name, cleanName(name)));
  }

  /** 名前の問題点。なければ null(重複は find で調べる) */
  nameError(name) {
    const text = cleanName(name);
    if (!text) return '名前を入れてね';
    if ([...text].length > NAME_MAX) return `名前は${NAME_MAX}文字までだよ`;
    if (sameName(text, GUEST_NAME)) return '「ゲスト」は使えないよ。別の名前を入れてね';
    return null;
  }

  /** 登録して、そのプレイヤーに切り替える */
  add(name) {
    const player = { id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, name: cleanName(name), records: {} };
    this.players.push(player);
    this.select(player.id);
    return player;
  }

  remove(id) {
    this.players = this.players.filter((p) => p.id !== id);
    if (this.currentId === id) this.currentId = GUEST;
    this.#save();
  }

  /** 今のプレイヤーの記録に反映する。previous は反映する前の記録 */
  submit(key, result) {
    const player = this.current;
    const previous = player.records[key];
    const isRecord = result.score > (previous?.score ?? 0);
    this.#merge(player, key, result);
    this.#save();
    return { isRecord, previous };
  }

  /** ゲストの今回の記録を登録プレイヤーへ移し、そのプレイヤーに切り替える */
  moveFromGuest(player, key, result, previous) {
    if (previous) this.guest.records[key] = previous;
    else delete this.guest.records[key];
    this.#merge(player, key, result);
    this.select(player.id);
  }

  /** 得点の高い順 */
  ranking(key) {
    return this.everyone.filter((p) => p.records[key]).sort((a, b) => b.records[key].score - a.records[key].score);
  }

  #merge(player, key, { score, count = 0 }) {
    const old = player.records[key];
    const best = { score: Math.max(score, old?.score ?? 0), count: Math.max(count, old?.count ?? 0) };
    if (best.score > 0) player.records[key] = best;
  }

  #load() {
    let data = null;
    let oldSorting = 0;
    try {
      data = JSON.parse(localStorage.getItem(STORAGE_KEY));
      oldSorting = Number(localStorage.getItem(OLD_SORTING_KEY));
    } catch { /* 読めないときは新しく始める */ }
    // 以前の選果ベストは、ゲストの記録として引き継ぐ
    const guestRecords = data?.guest ?? { sorting: { score: oldSorting } };
    this.guest = { id: GUEST, name: GUEST_NAME, records: cleanRecords(guestRecords) };
    this.players = (Array.isArray(data?.players) ? data.players : [])
      .filter((p) => typeof p?.id === 'string' && typeof p.name === 'string' && p.id !== GUEST)
      .map((p) => ({ id: p.id, name: p.name, records: cleanRecords(p.records) }));
    this.currentId = data?.current ?? GUEST;
  }

  #save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ current: this.currentId, guest: this.guest.records, players: this.players }));
    } catch { /* 保存できなくても、開いている間は使える */ }
    this.#notify();
  }

  #notify() {
    this.listeners.forEach((listener) => listener());
  }
}

/** 得点からランクを求める。next は次のランク(最高ランクなら null) */
export function rankFor(key, score) {
  const { names, steps } = RANKS[key];
  const level = steps.filter((step) => score >= step).length;
  const [icon, name] = names[level];
  if (level === steps.length) return { level, icon, name, next: null, progress: 1 };
  const from = steps[level - 1] ?? 0;
  return {
    level, icon, name,
    next: { name: names[level + 1][1], points: steps[level] - score },
    progress: (score - from) / (steps[level] - from),
  };
}
