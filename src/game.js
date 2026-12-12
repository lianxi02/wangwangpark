import { auth } from './auth.js';

const AUTH_URL = import.meta.env.VITE_NEON_AUTH_URL;
const DATA_API_URL = import.meta.env.VITE_NEON_DATA_API_URL;
const SAVE_KEY_PREFIX = 'wangwang-park-save-v2:';

async function getNeonJwt() {
  const response = await fetch(`${AUTH_URL}/get-session`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`取得登入憑證失敗：HTTP ${response.status}`);
  }

  const token = response.headers.get('set-auth-jwt');

  if (!token) {
    throw new Error('Auth API 沒有回傳 JWT，請重新登入。');
  }

  return token;
}

export const DOGS = [
  { id:'momo', name:'奶油', breed:'柯基', emoji:'🐕', color:'#f7c78f', price:0, rarity:'常見', bio:'短短的小腿，跑起來像一顆小麵包。' },
  { id:'dodo', name:'豆豆', breed:'柴犬', emoji:'🐕‍🦺', color:'#e9a45d', price:120, rarity:'常見', bio:'總是笑咪咪，是樂園裡的開心果。' },
  { id:'pipi', name:'皮皮', breed:'貴賓犬', emoji:'🐩', color:'#e8c6a9', price:180, rarity:'常見', bio:'喜歡漂亮的小蝴蝶結，也很愛撒嬌。' },
  { id:'bobo', name:'波波', breed:'博美犬', emoji:'🐶', color:'#f2d6a6', price:220, rarity:'常見', bio:'毛茸茸的一團，最喜歡被摸摸。' },
  { id:'lucky', name:'樂奇', breed:'黃金獵犬', emoji:'🦮', color:'#e6b45f', price:260, rarity:'稀有', bio:'溫柔又可靠，最喜歡陪大家散步。' },
  { id:'mimi', name:'咪咪', breed:'馬爾濟斯', emoji:'🐶', color:'#f4eee5', price:280, rarity:'稀有', bio:'雪白的小毛球，喜歡在草地打滾。' },
  { id:'toto', name:'托托', breed:'法鬥', emoji:'🐾', color:'#c9a58b', price:320, rarity:'稀有', bio:'外表酷酷，內心其實超級黏人。' },
  { id:'kiki', name:'奇奇', breed:'邊境牧羊犬', emoji:'🐕', color:'#51443e', price:360, rarity:'稀有', bio:'聰明又敏捷，最會玩接球遊戲。' },
  { id:'coco', name:'可可', breed:'臘腸犬', emoji:'🐕', color:'#bd7b4e', price:400, rarity:'稀有', bio:'身體長長的，鑽進隧道最快。' },
  { id:'nini', name:'妮妮', breed:'薩摩耶', emoji:'🐶', color:'#fff4df', price:480, rarity:'夢幻', bio:'像棉花糖一樣，笑容可以融化人心。' },
  { id:'yoyo', name:'優優', breed:'哈士奇', emoji:'🐺', color:'#aab8c8', price:520, rarity:'夢幻', bio:'精力充沛的小冒險家，偶爾有點調皮。' },
  { id:'daisy', name:'黛西', breed:'蝴蝶犬', emoji:'🐶', color:'#e7c5a2', price:600, rarity:'夢幻', bio:'耳朵像蝴蝶翅膀，喜歡花園和陽光。' },
];

export const ITEMS = [
  { id:'flower', name:'小雛菊花圃', emoji:'🌼', type:'植物', price:45, desc:'讓草地多一點春天氣息。' },
  { id:'tree', name:'圓圓小樹', emoji:'🌳', type:'植物', price:80, desc:'一棵可以乘涼的小樹。' },
  { id:'ball', name:'彩虹球', emoji:'🏀', type:'玩具', price:35, desc:'狗狗最愛追著跑的球。' },
  { id:'bone', name:'大骨頭玩具', emoji:'🦴', type:'玩具', price:30, desc:'咬咬玩具，快樂一整天。' },
  { id:'bench', name:'木製長椅', emoji:'🪑', type:'家具', price:100, desc:'坐下來欣賞狗狗玩耍。' },
  { id:'house', name:'迷你狗狗屋', emoji:'🏠', type:'設施', price:180, desc:'給狗狗一個溫暖的小窩。' },
  { id:'fountain', name:'愛心噴水池', emoji:'⛲', type:'設施', price:260, desc:'樂園最受歡迎的打卡點。' },
  { id:'rainbow', name:'彩虹拱門', emoji:'🌈', type:'裝飾', price:150, desc:'走進樂園就有好心情。' },
  { id:'tent', name:'野餐帳篷', emoji:'⛺', type:'家具', price:210, desc:'週末野餐的好地方。' },
  { id:'lamp', name:'星星路燈', emoji:'💡', type:'裝飾', price:90, desc:'夜晚也能照亮小鎮。' },
];

export const FOODS = [
  { id:'kibble', name:'香香狗糧', emoji:'🥣', price:5, hunger:25, mood:2, affection:1 },
  { id:'treat', name:'肉骨頭點心', emoji:'🍖', price:15, hunger:45, mood:6, affection:3 },
  { id:'cake', name:'狗狗蛋糕', emoji:'🍰', price:40, hunger:70, mood:15, affection:8 },
];

export const AFFECTION_LEVELS = [
  { min:0, title:'初次見面' }, { min:10, title:'熟悉的朋友' }, { min:30, title:'好朋友' },
  { min:60, title:'最佳夥伴' }, { min:100, title:'心靈相通' }, { min:160, title:'一輩子的家人' },
];

export const PARK_LEVELS = [
  { level:0, name:'溫馨小樂園', maxItems:12 },
  { level:1, name:'擴建樂園', maxItems:24, cost:500, needLevel:3 },
  { level:2, name:'幸福大樂園', maxItems:40, cost:1500, needLevel:6 },
];

// 設施互動效果（狗狗使用裝飾品時給的數值）
export const FACILITY_EFFECTS = {
  sleep: { mood:8, hunger:0, affection:0 },
  drink: { mood:4, hunger:5, affection:0 },
  play:  { mood:8, hunger:-2, affection:1 },
  sit:   { mood:3, hunger:0, affection:0 },
  sniff: { mood:3, hunger:0, affection:0 },
};

export function affectionInfo(points = 0) {
  let idx = 0;
  AFFECTION_LEVELS.forEach((l, i) => { if (points >= l.min) idx = i; });
  const cur = AFFECTION_LEVELS[idx], next = AFFECTION_LEVELS[idx + 1];
  const pct = next ? Math.min(100, ((points - cur.min) / (next.min - cur.min)) * 100) : 100;
  return { level: idx + 1, title: cur.title, points, base: cur.min, next: next ? next.min : null, pct };
}

export function moodInfo(stat) {
  if (!stat) return { emoji: '🙂', label: '心情不錯' };
  if (stat.hunger < 30) return { emoji: '🍖', label: '肚子餓了' };
  if (stat.mood >= 75) return { emoji: '😄', label: '超開心' };
  if (stat.mood >= 50) return { emoji: '🙂', label: '心情不錯' };
  if (stat.mood >= 30) return { emoji: '😐', label: '有點無聊' };
  return { emoji: '🥺', label: '想要陪伴' };
}

const emptyProgress = () => ({ play1:0, play3:0, adopt:0, buy:0, decorate:0, feed1:0, pet5:0 });
const today = () => new Date().toLocaleDateString('en-CA');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const TASKS = [
  { id:'play1', title:'陪狗狗玩耍 1 次', desc:'讓狗狗開心一下！', target:1, reward:35, xp:12 },
  { id:'play3', title:'陪狗狗玩耍 3 次', desc:'今天也要多多陪伴。', target:3, reward:65, xp:20 },
  { id:'adopt', title:'迎接一位新朋友', desc:'領養一隻新狗狗。', target:1, reward:60, xp:18 },
  { id:'buy', title:'替樂園添購物品', desc:'到商店購買一件物品。', target:1, reward:45, xp:15 },
  { id:'decorate', title:'佈置溫馨小樂園', desc:'在樂園放置一件裝飾。', target:1, reward:50, xp:15 },
  { id:'feed1', title:'餵狗狗吃點心', desc:'替任何一隻狗狗準備食物。', target:1, reward:30, xp:10 },
  { id:'pet5', title:'摸摸狗狗 5 次', desc:'在樂園裡點點狗狗，增加親密度。', target:5, reward:40, xp:12 },
];

function defaultState(user) {
  return {
    nickname: user?.name || user?.email?.split('@')[0] || '狗狗朋友',
    level: 1, xp: 0, coins: 300,
    ownedDogs: ['momo'], activeDog: 'momo',
    inventory: {}, placed: [],
    parkExpanded: false, parkLevel: 0,
    dogStats: {},
    taskDate: today(),
    taskProgress: emptyProgress(),
    claimedTasks: [], totalPlays: 0,
  };
}

// 舊存檔只有 parkExpanded，沒有 parkLevel：合併預設值之前先換算
function legacy(saved) {
  if (saved && typeof saved.parkLevel !== 'number') return { ...saved, parkLevel: saved.parkExpanded ? 1 : 0 };
  return saved;
}

function safeParse(value) { try { return JSON.parse(value); } catch { return null; } }
function clone(value) { return JSON.parse(JSON.stringify(value)); }

export class ParkGame {
  constructor(user, onChange) {
    this.user = user;
    this.onChange = onChange;
    this.data = defaultState(user);
    this.view = 'home';
    this.notice = '';
    this.busy = false;
    this.saveTimer = null;
    this.localKey = SAVE_KEY_PREFIX + (user?.id || user?.email || 'guest');
    this.careDog = null;       // 照顧面板目前選擇的狗狗（只存在記憶體）
    this.selectedItem = null;  // 自由裝潢目前選擇的物品（只存在記憶體）
    this.facCd = {};
    this.normalize();
  }

  /** 舊存檔相容 + 補齊欄位（slot 格子 → 自由座標、parkExpanded → parkLevel、新任務欄位）。 */
  normalize() {
    const d = this.data;
    if (typeof d.parkLevel !== 'number') d.parkLevel = d.parkExpanded ? 1 : 0;
    d.parkLevel = clamp(d.parkLevel, 0, PARK_LEVELS.length - 1);
    d.parkExpanded = d.parkLevel >= 1;
    d.dogStats = d.dogStats || {};
    d.taskProgress = { ...emptyProgress(), ...(d.taskProgress || {}) };
    d.placed = (d.placed || []).map((p, i) => {
      if (typeof p.x === 'number' && typeof p.y === 'number') return p;
      const slot = Number.isFinite(p.slot) ? p.slot : i;
      return { id: p.id, key: p.key || `${p.id}-${i}`, x: clamp(0.12 + (slot % 4) * 0.25, 0.05, 0.95), y: clamp(0.3 + Math.floor(slot / 4) * 0.22, 0.2, 0.95) };
    });
    (d.ownedDogs || []).forEach(id => this.ensureStat(id));
    this.decayStats();
  }

  async load() {
    const local = safeParse(localStorage.getItem(this.localKey));
    if (local) this.data = { ...defaultState(this.user), ...legacy(local) };
    this.normalize();
    this.refreshDailyTasks();
    if (!DATA_API_URL) {
      this.notice = '尚未設定 Neon Data API，目前先使用這台裝置的暫存存檔。';
      this.emit();
      return;
    }
    try {
      const token = await getNeonJwt();
      if (!token) throw new Error('目前沒有取得登入憑證，請重新登入後再試。');
      const url = `${DATA_API_URL}/game_saves?select=game_state&user_id=eq.${encodeURIComponent(this.user.id)}&limit=1`;
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
      if (!response.ok) throw new Error(await this.readApiError(response));
      const rows = await response.json();
      if (rows?.[0]?.game_state) this.data = { ...defaultState(this.user), ...legacy(rows[0].game_state) };
      else await this.save(true);
      this.normalize();
      this.refreshDailyTasks();
      localStorage.setItem(this.localKey, JSON.stringify(this.data));
      this.notice = '雲端存檔同步完成！';
    } catch (error) {
      this.notice = `雲端讀取尚未成功：${error.message}。目前先保留本機存檔，請完成資料庫 SQL 設定後再同步。`;
    }
    this.emit();
  }

  async readApiError(response) {
    const body = await response.text();
    try { const json = JSON.parse(body); return json.message || json.hint || json.details || body; }
    catch { return body || `HTTP ${response.status}`; }
  }

  refreshDailyTasks() {
    const today = new Date().toLocaleDateString('en-CA');
    if (this.data.taskDate !== today) {
      this.data.taskDate = today;
      this.data.taskProgress = emptyProgress();
      this.data.claimedTasks = [];
    }
  }

  emit() { this.onChange?.(this); }
  setNotice(message) { this.notice = message; this.emit(); }
  persist() {
    this.refreshDailyTasks();
    localStorage.setItem(this.localKey, JSON.stringify(this.data));
    this.emit();
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), 700);
  }

  /** 不重繪畫面的存檔（拖曳擺放、設施互動等頻繁事件使用）。 */
  persistQuiet() {
    localStorage.setItem(this.localKey, JSON.stringify(this.data));
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(true), 1500);
  }

  async save(silent = false) {
    if (!DATA_API_URL || !this.user?.id) return false;
    try {
      const token = await getNeonJwt();
      if (!token) throw new Error('登入憑證已失效，請重新登入。');
      const response = await fetch(`${DATA_API_URL}/game_saves?on_conflict=user_id`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({ user_id: this.user.id, game_state: this.data, updated_at: new Date().toISOString() }),
      });
      if (!response.ok) throw new Error(await this.readApiError(response));
      if (!silent) this.notice = '已同步儲存到雲端 ☁️';
      this.emit();
      return true;
    } catch (error) {
      if (!silent) this.notice = `雲端存檔失敗：${error.message}（本機暫存仍保留）`;
      this.emit();
      return false;
    }
  }

  addXp(amount) {
    this.data.xp += amount;
    while (this.data.xp >= this.data.level * 100) {
      this.data.xp -= this.data.level * 100;
      this.data.level += 1;
      this.data.coins += 100;
      this.notice = `升級了！現在是 Lv.${this.data.level}，獲得 100 金幣獎勵！`;
    }
  }

  // ───────── 3.2 狗狗數值 ─────────
  ensureStat(id) {
    if (!this.data.dogStats[id]) this.data.dogStats[id] = { hunger: 80, mood: 70, affection: 0, at: Date.now(), petDate: '', petsToday: 0, lastPet: 0 };
    return this.data.dogStats[id];
  }

  stat(id) { return this.ensureStat(id); }

  /** 依經過的真實時間降低飽足與心情（上限 12 小時，且不會低於底線，避免離線太久被懲罰）。 */
  decayStats(now = Date.now()) {
    Object.values(this.data.dogStats).forEach(s => {
      const hrs = Math.min(12, Math.max(0, (now - (s.at || now)) / 3600000));
      s.hunger = Math.max(15, s.hunger - hrs * 5);
      s.mood = Math.max(20, s.mood - hrs * 4);
      if (s.hunger < 30) s.mood = Math.min(s.mood, 40);
      s.at = now;
    });
  }

  dogName(id) { return DOGS.find(d => d.id === id)?.name || '狗狗'; }

  addAffection(id, points) {
    if (!points) return;
    const s = this.ensureStat(id);
    const before = affectionInfo(s.affection).level;
    s.affection += points;
    const after = affectionInfo(s.affection);
    if (after.level > before) {
      const bonus = after.level * 30;
      this.data.coins += bonus;
      this.notice = `你和${this.dogName(id)}的關係提升為「${after.title}」！獲得 ${bonus} 金幣。`;
    }
  }

  /** 在樂園裡點狗狗：增加親密度（每隻每天最多 30 點）與心情。 */
  petDog(id) {
    if (!this.data.ownedDogs.includes(id)) return;
    const s = this.ensureStat(id), now = Date.now();
    this.careDog = id;
    if (now - s.lastPet < 2500) return this.emit();
    s.lastPet = now;
    if (s.petDate !== today()) { s.petDate = today(); s.petsToday = 0; }
    if (s.petsToday < 30) { s.petsToday += 1; this.addAffection(id, 1); }
    s.mood = Math.min(100, s.mood + 3);
    this.data.taskProgress.pet5 = Math.min(5, (this.data.taskProgress.pet5 || 0) + 1);
    this.persist();
  }

  feed(id, foodId) {
    const food = FOODS.find(f => f.id === foodId);
    if (!food || !this.data.ownedDogs.includes(id)) return false;
    const s = this.ensureStat(id);
    if (s.hunger >= 95) { this.setNotice(`${this.dogName(id)}已經吃得很飽了，等一下再餵吧！`); return false; }
    if (this.data.coins < food.price) { this.setNotice('金幣不夠喔！先陪狗狗玩耍賺一些金幣吧。'); return false; }
    this.data.coins -= food.price;
    s.hunger = Math.min(100, s.hunger + food.hunger);
    s.mood = Math.min(100, s.mood + food.mood);
    this.data.taskProgress.feed1 = 1;
    this.notice = `${this.dogName(id)}吃了${food.name}，好滿足！`;
    this.addXp(3);
    this.addAffection(id, food.affection);
    this.persist();
    return true;
  }

  /** 狗狗使用樂園設施（床、噴水池、玩具…）：每隻狗每 40 秒最多算一次。 */
  facilityUse(id, kind) {
    const fx = FACILITY_EFFECTS[kind];
    if (!fx || !this.data.ownedDogs.includes(id)) return false;
    const now = Date.now();
    if (now - (this.facCd[id] || 0) < 40000) return false;
    this.facCd[id] = now;
    const s = this.ensureStat(id);
    s.hunger = clamp(s.hunger + fx.hunger, 0, 100);
    s.mood = clamp(s.mood + fx.mood, 0, 100);
    if (fx.affection) this.addAffection(id, fx.affection);
    this.persistQuiet();
    return true;
  }

  play() {
    const id = this.data.activeDog;
    const s = this.ensureStat(id);
    if (s.hunger < 15) { this.setNotice(`${this.dogName(id)}肚子太餓了，先餵點東西吧！`); return false; }
    this.data.totalPlays += 1;
    this.data.coins += 25;
    this.addXp(15);
    s.mood = Math.min(100, s.mood + 12);
    s.hunger = Math.max(0, s.hunger - 6);
    this.data.taskProgress.play1 = Math.min(1, (this.data.taskProgress.play1 || 0) + 1);
    this.data.taskProgress.play3 = Math.min(3, (this.data.taskProgress.play3 || 0) + 1);
    this.notice = `和 ${this.dogName(id)} 玩得好開心！獲得 25 金幣與 15 EXP。`;
    this.addAffection(id, 2);
    this.persist();
    return true;
  }

  adopt(id) {
    const dog = DOGS.find(d => d.id === id);
    if (!dog || this.data.ownedDogs.includes(id)) return;
    if (this.data.level < (dog.price >= 450 ? 4 : dog.price >= 260 ? 2 : 1)) return this.setNotice('再提升一點等級，就能解鎖這隻狗狗囉！');
    if (this.data.coins < dog.price) return this.setNotice('金幣不夠喔！先陪狗狗玩耍賺一些金幣吧。');
    this.data.coins -= dog.price;
    this.data.ownedDogs.push(id);
    this.ensureStat(id);
    this.data.activeDog = id;
    this.data.taskProgress.adopt = 1;
    this.addXp(20);
    this.notice = `歡迎 ${dog.name} 加入汪汪樂園！`;
    this.persist();
  }

  setActiveDog(id) {
    if (!this.data.ownedDogs.includes(id)) return;
    this.data.activeDog = id;
    this.notice = `現在由 ${DOGS.find(d => d.id === id)?.name} 陪伴你！`;
    this.persist();
  }

  buy(id) {
    const item = ITEMS.find(i => i.id === id);
    if (!item) return;
    if (this.data.coins < item.price) return this.setNotice('金幣不夠喔！多陪狗狗玩幾次吧。');
    this.data.coins -= item.price;
    this.data.inventory[id] = (this.data.inventory[id] || 0) + 1;
    this.data.taskProgress.buy = 1;
    this.notice = `已購買 ${item.name}！到「自由裝潢」放置它吧。`;
    this.persist();
  }

  /** 自由擺放：x、y 為 0~1 的樂園相對座標。 */
  placeAt(id, x, y) {
    if (!(this.data.inventory[id] > 0)) return this.setNotice('背包裡沒有這個物品，先到商店購買吧。');
    const max = PARK_LEVELS[this.data.parkLevel].maxItems;
    if (this.data.placed.length >= max) return this.setNotice(`目前的樂園最多放 ${max} 件裝飾，擴建後可以放更多！`);
    this.data.inventory[id] -= 1;
    this.data.placed.push({ id, key: `${id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`, x: clamp(x, 0.02, 0.98), y: clamp(y, 0.02, 0.98) });
    this.data.taskProgress.decorate = 1;
    if (this.data.inventory[id] <= 0) this.selectedItem = null;
    this.notice = '佈置完成！你的樂園越來越漂亮了。';
    this.persist();
  }

  moveItem(key, x, y) {
    const p = this.data.placed.find(i => i.key === key);
    if (!p) return;
    p.x = clamp(x, 0.02, 0.98); p.y = clamp(y, 0.02, 0.98);
    this.persistQuiet();
  }

  removePlaced(key) {
    const index = this.data.placed.findIndex(p => p.key === key);
    if (index < 0) return;
    const [item] = this.data.placed.splice(index, 1);
    this.data.inventory[item.id] = (this.data.inventory[item.id] || 0) + 1;
    this.notice = '已收回背包，可以重新擺放。';
    this.persist();
  }

  get nextParkLevel() { return PARK_LEVELS[this.data.parkLevel + 1] || null; }

  expandPark() {
    const next = this.nextParkLevel;
    if (!next) return this.setNotice('樂園已經擴建到最大囉！');
    if (this.data.level < next.needLevel || this.data.coins < next.cost) return this.setNotice(`擴建「${next.name}」需要 Lv.${next.needLevel} 並準備 ${next.cost} 金幣喔！`);
    this.data.coins -= next.cost;
    this.data.parkLevel = next.level;
    this.data.parkExpanded = true;
    this.notice = `樂園升級為「${next.name}」！空間變大，最多可放 ${next.maxItems} 件裝飾。`;
    this.persist();
  }

  claimTask(id) {
    const task = TASKS.find(t => t.id === id);
    if (!task || this.data.claimedTasks.includes(id)) return;
    if ((this.data.taskProgress[id] || 0) < task.target) return;
    this.data.claimedTasks.push(id);
    this.data.coins += task.reward;
    this.addXp(task.xp);
    this.notice = `完成任務：${task.title}！獲得 ${task.reward} 金幣與 ${task.xp} EXP。`;
    this.persist();
  }

  get tasks() { return TASKS; }
}
