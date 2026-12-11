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

const TASKS = [
  { id:'play1', title:'陪狗狗玩耍 1 次', desc:'讓狗狗開心一下！', target:1, reward:35, xp:12 },
  { id:'play3', title:'陪狗狗玩耍 3 次', desc:'今天也要多多陪伴。', target:3, reward:65, xp:20 },
  { id:'adopt', title:'迎接一位新朋友', desc:'領養一隻新狗狗。', target:1, reward:60, xp:18 },
  { id:'buy', title:'替樂園添購物品', desc:'到商店購買一件物品。', target:1, reward:45, xp:15 },
  { id:'decorate', title:'佈置溫馨小樂園', desc:'在樂園放置一件裝飾。', target:1, reward:50, xp:15 },
];

function defaultState(user) {
  return {
    nickname: user?.name || user?.email?.split('@')[0] || '狗狗朋友',
    level: 1, xp: 0, coins: 300,
    ownedDogs: ['momo'], activeDog: 'momo',
    inventory: {}, placed: [],
    parkExpanded: false,
    taskDate: new Date().toLocaleDateString('en-CA'),
    taskProgress: { play1:0, play3:0, adopt:0, buy:0, decorate:0 },
    claimedTasks: [], totalPlays: 0,
  };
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
  }

  async load() {
    const local = safeParse(localStorage.getItem(this.localKey));
    if (local) this.data = { ...defaultState(this.user), ...local };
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
      if (rows?.[0]?.game_state) this.data = { ...defaultState(this.user), ...rows[0].game_state };
      else await this.save(true);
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
      this.data.taskProgress = { play1:0, play3:0, adopt:0, buy:0, decorate:0 };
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

  play() {
    this.data.totalPlays += 1;
    this.data.coins += 25;
    this.addXp(15);
    this.data.taskProgress.play1 = Math.min(1, (this.data.taskProgress.play1 || 0) + 1);
    this.data.taskProgress.play3 = Math.min(3, (this.data.taskProgress.play3 || 0) + 1);
    this.notice = `和 ${DOGS.find(d => d.id === this.data.activeDog)?.name || '狗狗'} 玩得好開心！獲得 25 金幣與 15 EXP。`;
    this.persist();
  }

  adopt(id) {
    const dog = DOGS.find(d => d.id === id);
    if (!dog || this.data.ownedDogs.includes(id)) return;
    if (this.data.level < (dog.price >= 450 ? 4 : dog.price >= 260 ? 2 : 1)) return this.setNotice('再提升一點等級，就能解鎖這隻狗狗囉！');
    if (this.data.coins < dog.price) return this.setNotice('金幣不夠喔！先陪狗狗玩耍賺一些金幣吧。');
    this.data.coins -= dog.price;
    this.data.ownedDogs.push(id);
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

  place(id, slot) {
    if (!(this.data.inventory[id] > 0)) return this.setNotice('背包裡沒有這個物品，先到商店購買吧。');
    if (this.data.placed.some(p => p.slot === slot)) return this.setNotice('這個位置已經有裝飾了，請先移除原本的物品。');
    this.data.inventory[id] -= 1;
    this.data.placed.push({ id, slot, key: `${id}-${Date.now()}` });
    this.data.taskProgress.decorate = 1;
    this.notice = '佈置完成！你的樂園越來越漂亮了。';
    this.persist();
  }

  removePlaced(key) {
    const index = this.data.placed.findIndex(p => p.key === key);
    if (index < 0) return;
    const [item] = this.data.placed.splice(index, 1);
    this.data.inventory[item.id] = (this.data.inventory[item.id] || 0) + 1;
    this.notice = '已收回背包，可以重新擺放。';
    this.persist();
  }

  expandPark() {
    if (this.data.parkExpanded) return;
    if (this.data.level < 3 || this.data.coins < 500) return this.setNotice('擴建需要 Lv.3 並準備 500 金幣喔！');
    this.data.coins -= 500;
    this.data.parkExpanded = true;
    this.notice = '樂園擴建完成！現在有更多空間可以佈置了。';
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
