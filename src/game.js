import { auth } from './auth.js';

const AUTH_URL = import.meta.env.VITE_NEON_AUTH_URL;
const DATA_API_URL = import.meta.env.VITE_NEON_DATA_API_URL;
const SAVE_KEY_PREFIX = 'wangwang-park-save-v2:';

async function getNeonJwt() {
  const response = await fetch(`${AUTH_URL}/get-session`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`取得登入憑證失敗：HTTP ${response.status}`);
  const token = response.headers.get('set-auth-jwt');
  if (!token) throw new Error('Auth API 沒有回傳 JWT，請重新登入。');
  return token;
}

// ───────────────────────── 靜態資料 ─────────────────────────
export const DOGS = [
  { id:'momo', name:'奶油', breed:'柯基', emoji:'🐕', color:'#f7c78f', price:0, rarity:'常見', bio:'短短的小腿，跑起來像一顆小麵包。' },
  { id:'dodo', name:'豆豆', breed:'柴犬', emoji:'🐕‍🦺', color:'#e9a45d', price:120, rarity:'常見', bio:'總是笑咪咪，是村莊裡的開心果。' },
  { id:'pipi', name:'皮皮', breed:'貴賓犬', emoji:'🐩', color:'#e8c6a9', price:180, rarity:'常見', bio:'喜歡漂亮的小蝴蝶結，也很愛撒嬌。' },
  { id:'bobo', name:'波波', breed:'博美犬', emoji:'🐶', color:'#f2d6a6', price:220, rarity:'常見', bio:'毛茸茸的一團，最喜歡被摸摸。' },
  { id:'lucky', name:'樂奇', breed:'黃金獵犬', emoji:'🦮', color:'#e6b45f', price:260, rarity:'稀有', bio:'溫柔又可靠，力氣也很大。' },
  { id:'mimi', name:'咪咪', breed:'馬爾濟斯', emoji:'🐶', color:'#f4eee5', price:280, rarity:'稀有', bio:'雪白的小毛球，最愛花草的香氣。' },
  { id:'toto', name:'托托', breed:'法鬥', emoji:'🐾', color:'#c9a58b', price:320, rarity:'稀有', bio:'外表酷酷，其實是個大胃王。' },
  { id:'kiki', name:'奇奇', breed:'邊境牧羊犬', emoji:'🐕', color:'#51443e', price:360, rarity:'稀有', bio:'聰明又敏捷，挖礦最有效率。' },
  { id:'coco', name:'可可', breed:'臘腸犬', emoji:'🐕', color:'#bd7b4e', price:400, rarity:'稀有', bio:'身體長長的，鑽進礦坑最快。' },
  { id:'nini', name:'妮妮', breed:'薩摩耶', emoji:'🐶', color:'#fff4df', price:480, rarity:'夢幻', bio:'像棉花糖一樣，釣魚時特別有耐心。' },
  { id:'yoyo', name:'優優', breed:'哈士奇', emoji:'🐺', color:'#aab8c8', price:520, rarity:'夢幻', bio:'精力充沛的小冒險家，偶爾有點調皮。' },
  { id:'daisy', name:'黛西', breed:'蝴蝶犬', emoji:'🐶', color:'#e7c5a2', price:600, rarity:'夢幻', bio:'耳朵像蝴蝶翅膀，最會照顧花園。' },
];
// DOGS 的 yoyo 在 3.3 以前叫 'yoyo'；保留相同 id 以相容舊存檔

// 隱藏狗狗：不能用金幣買，達成條件後免費迎接
DOGS.push(
  { id:'pudding', name:'布丁', breed:'黃金獵犬寶寶', emoji:'🐕', color:'#f0c77a', price:0, rarity:'隱藏', hidden:true, unlock:{ kind:'served', n:30, text:'累計招待 30 位客人' }, bio:'軟綿綿的小太陽，聽說只有最受歡迎的小鎮才找得到牠。' },
  { id:'mochi', name:'麻糬', breed:'白色柴犬', emoji:'🐶', color:'#fff3e6', price:0, rarity:'隱藏', hidden:true, unlock:{ kind:'rebirth', n:1, text:'完成一次「重新開張」' }, bio:'白白胖胖像一顆麻糬，重新開張的日子特別愛黏人。' },
  { id:'sora', name:'小空', breed:'雲朵小型犬', emoji:'🐩', color:'#a9c4e0', price:0, rarity:'隱藏', hidden:true, unlock:{ kind:'allguests', n:10, text:'招待過全部 10 種客人' }, bio:'天空顏色的小狗，喜歡聽各種客人說故事。' },
);

/** 每隻狗擅長的工作（派到擅長的建築，效率 ×1.5） */
export const DOG_SPECIALTY = {
  momo:'kitchen', pipi:'kitchen', toto:'kitchen',
  bobo:'garden', mimi:'orchard', daisy:'apiary',
  dodo:'lumber', lucky:'lumber',
  nini:'dock', yoyo:'dock',
  kiki:'mine', coco:'mine',
  pudding:'kitchen', mochi:'apiary', sora:'dock',
};

export const RESOURCES = {
  wood:  { name:'木材', emoji:'🪵' },
  veg:   { name:'蔬菜', emoji:'🥕' },
  fish:  { name:'鮮魚', emoji:'🐟' },
  stone: { name:'石頭', emoji:'🪨' },
  fruit: { name:'水果', emoji:'🍎' },
  honey: { name:'蜂蜜', emoji:'🍯' },
};

/**
 * 建築：rate = 1 級、效率 1.0 時「每秒」的產量。
 * 菜園 / 碼頭 / 伐木場 / 礦坑 產出原料；廚房把蔬菜與魚煮成湯賣錢（每秒最多處理 rate 份）。
 */
export const BUILDINGS = {
  kitchen: { id:'kitchen', name:'燉湯廚房', emoji:'🍲', out:null,    rate:1.0,  build:{ coins:150, wood:10 }, desc:'把蔬菜和鮮魚煮成濃湯賣給客人，是金幣的主要來源。' },
  garden:  { id:'garden',  name:'蔬菜園',   emoji:'🥕', out:'veg',   rate:0.5,  build:{ coins:80 },           desc:'種出新鮮蔬菜，送去廚房煮湯。' },
  lumber:  { id:'lumber',  name:'伐木場',   emoji:'🪓', out:'wood',  rate:0.4,  build:{ coins:100 },          desc:'砍下木材，建造與升級建築都需要。' },
  dock:    { id:'dock',    name:'釣魚碼頭', emoji:'🎣', out:'fish',  rate:0.35, build:{ coins:260, wood:25 }, desc:'釣上肥美的魚，魚湯比蔬菜湯更值錢。' },
  orchard: { id:'orchard', name:'果園',     emoji:'🍎', out:'fruit', rate:0.45, build:{ coins:1200, wood:40 }, desc:'結實纍纍的蘋果，煮成甜湯比蔬菜更值錢。' },
  apiary:  { id:'apiary',  name:'養蜂場',   emoji:'🐝', out:'honey', rate:0.2,  build:{ coins:3500, wood:60, stone:30 }, desc:'採收香甜的蜂蜜，是最高級的湯底食材。' },
  mine:    { id:'mine',    name:'石頭礦坑', emoji:'⛏️', out:'stone', rate:0.25, build:{ coins:500, wood:60 }, desc:'挖出堅硬的石頭，高級升級需要它。' },
};
export const BUILDING_ORDER = ['kitchen', 'garden', 'lumber', 'dock', 'orchard', 'mine', 'apiary'];
export const SOUP_VALUE = { veg:2, fruit:3, fish:4, honey:8 };   // 每份食材煮成湯的價值
export const FOOD_ORDER = ['honey', 'fish', 'fruit', 'veg'];     // 廚房優先使用最值錢的食材
export const MAX_BUILDING_LEVEL = 8;
export const SLOTS_BY_LEVEL = [0, 1, 1, 2, 2, 3, 3, 4, 4]; // 依建築等級可派駐的狗狗數
export const PLOT_COUNT = 8;
export const PLOT_UNLOCK_COST = [0, 0, 0, 800, 3000, 9000, 25000, 60000];

/** 菜單研發：依序研發，每道新菜讓湯的售價提高（連乘） */
export const RECIPES = [
  { id:'onion',    name:'洋蔥甜湯',     emoji:'🧅', pct:10, cost:{ coins:1500 } },
  { id:'mushroom', name:'奶油蘑菇濃湯', emoji:'🍄', pct:15, cost:{ coins:6000, wood:60 } },
  { id:'chowder',  name:'海鮮巧達濃湯', emoji:'🦐', pct:20, cost:{ coins:20000, stone:50 } },
  { id:'truffle',  name:'松露燉湯',     emoji:'✨', pct:25, cost:{ coins:70000, stone:150 } },
  { id:'chef',     name:'主廚特製大鍋', emoji:'👨‍🍳', pct:30, cost:{ coins:220000, stone:400 } },
];
/** 重新開張：用這一輪賺到的金幣換「星星」，每顆星永久 +5% 全村產量 */
export const STAR_DIVISOR = 50000;
export const STAR_PCT = 5;
export const prestigeStars = earned => Math.floor(Math.sqrt(Math.max(0, earned) / STAR_DIVISOR));
export const OFFLINE_CAP_HOURS = 8;

export const buildingTier = level => (level <= 2 ? 1 : level <= 5 ? 2 : 3);
export const buildingRate = (type, level) => BUILDINGS[type].rate * (1 + 0.6 * (level - 1));
export const jobXpNeed = level => 60 * level;       // 工作經驗（秒）

export function upgradeCost(type, level) {
  const def = BUILDINGS[type];
  const cost = {
    coins: Math.round(def.build.coins * Math.pow(2.6, level - 1) + 40 * level),
    wood: Math.round(6 * Math.pow(1.6, level - 1)),
  };
  if (level >= 3) cost.stone = Math.round(4 * Math.pow(1.7, level - 3));
  return cost;
}

/** 裝飾品＝提升村莊「舒適度」，所有建築產量加成（上限 30%） */
export const ITEMS = [
  { id:'flower', name:'小雛菊花圃', emoji:'🌼', type:'植物', price:45, comfort:1, desc:'讓草地多一點春天氣息。' },
  { id:'tree', name:'圓圓小樹', emoji:'🌳', type:'植物', price:80, comfort:2, desc:'一棵可以乘涼的小樹。' },
  { id:'ball', name:'彩虹球', emoji:'🏀', type:'玩具', price:35, comfort:1, desc:'狗狗休息時最愛的球。' },
  { id:'bone', name:'大骨頭玩具', emoji:'🦴', type:'玩具', price:30, comfort:1, desc:'咬咬玩具，快樂一整天。' },
  { id:'bench', name:'木製長椅', emoji:'🪑', type:'家具', price:100, comfort:2, desc:'坐下來欣賞村莊風景。' },
  { id:'house', name:'迷你狗狗屋', emoji:'🏠', type:'設施', price:180, comfort:3, desc:'給狗狗一個溫暖的小窩。' },
  { id:'fountain', name:'愛心噴水池', emoji:'⛲', type:'設施', price:260, comfort:5, desc:'村莊最受歡迎的打卡點。' },
  { id:'rainbow', name:'彩虹拱門', emoji:'🌈', type:'裝飾', price:150, comfort:4, desc:'走進村莊就有好心情。' },
  { id:'tent', name:'野餐帳篷', emoji:'⛺', type:'家具', price:210, comfort:3, desc:'週末野餐的好地方。' },
  { id:'lamp', name:'星星路燈', emoji:'💡', type:'裝飾', price:90, comfort:2, desc:'夜晚也能照亮小鎮。' },
];
export const COMFORT_CAP = 30;

/** 打扮：每隻狗一個帽子位 + 一個項圈位（工作時帽子會換成職業帽，項圈照常顯示） */
export const COSMETICS = [
  { id:'flower', slot:'hat',  name:'小花冠',     emoji:'🌸', price:300 },
  { id:'ribbon', slot:'hat',  name:'大蝴蝶結',   emoji:'🎀', price:250 },
  { id:'beret',  slot:'hat',  name:'畫家貝雷帽', emoji:'🎨', price:600 },
  { id:'party',  slot:'hat',  name:'派對尖帽',   emoji:'🎉', price:900 },
  { id:'bear',   slot:'hat',  name:'小熊耳帽',   emoji:'🧸', price:1500 },
  { id:'wizard', slot:'hat',  name:'星星巫師帽', emoji:'🪄', price:4000 },
  { id:'crown',  slot:'hat',  name:'閃亮小皇冠', emoji:'👑', price:12000, req:{ rebirths:1, text:'完成一次重新開張' } },
  { id:'scarf',  slot:'neck', name:'暖暖紅圍巾', emoji:'🧣', price:300 },
  { id:'bowtie', slot:'neck', name:'紳士領結',   emoji:'👔', price:500 },
  { id:'bell',   slot:'neck', name:'金鈴鐺項圈', emoji:'🔔', price:800 },
  { id:'heart',  slot:'neck', name:'愛心項鍊',   emoji:'💖', price:2000 },
  { id:'cape',   slot:'neck', name:'星星披風',   emoji:'🦸', price:6000 },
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

// ───────────────────────── 4.2 客人來訪 / 委託板 ─────────────────────────
// 客人想喝的湯需要「廚房 + 指定建築有狗狗駐守」；招待成功拿小費並累積友好度（全村產量加成）。
export const GUEST_KINDS = [
  { id:'rabbit',   emoji:'🐰', name:'小白兔', dish:'紅蘿蔔濃湯',   needs:['garden'] },
  { id:'cat',      emoji:'🐱', name:'橘貓',   dish:'鮮魚湯',       needs:['dock'] },
  { id:'bear',     emoji:'🐻', name:'小熊',   dish:'蜂蜜暖湯',     needs:[] },
  { id:'fox',      emoji:'🦊', name:'狐狸',   dish:'海陸大鍋湯',   needs:['garden', 'dock'] },
  { id:'panda',    emoji:'🐼', name:'熊貓',   dish:'竹筍湯',       needs:['garden'] },
  { id:'squirrel', emoji:'🐿️', name:'松鼠',   dish:'堅果燉湯',     needs:['lumber'] },
  { id:'penguin',  emoji:'🐧', name:'企鵝',   dish:'冰魚湯',       needs:['dock'] },
  { id:'hedgehog', emoji:'🦔', name:'刺蝟',   dish:'岩鹽香菇湯',   needs:['mine'] },
  { id:'deer',     emoji:'🦌', name:'小鹿',   dish:'蘋果甜湯',     needs:['orchard'] },
  { id:'owl',      emoji:'🦉', name:'貓頭鷹', dish:'蜂蜜牛奶湯',   needs:['apiary'] },
];
export const GUEST_MAX = 3;
export const GUEST_STAY_MIN = 12;              // 客人最多等幾分鐘
const GUEST_GAP = [60, 110];                  // 兩位客人到訪的間隔（秒）
const FRIEND_STEPS = [1, 3, 6, 10, 15];       // 友好度各等級所需招待次數
export const FRIEND_CAP = 15;                 // 友好度帶來的產量加成上限（%）
export const friendLevel = points => FRIEND_STEPS.filter(n => points >= n).length;
export const friendNext = points => FRIEND_STEPS.find(n => points < n) ?? null;
export const BOARD_SLOTS = 3;
export const BOARD_COOLDOWN = 120;            // 完成後多久出現新委託（秒）
export const BOARD_UNIT = { wood:2.5, stone:4.5 }; // 每單位的基礎價值（金幣）
const rnd = (a, b) => a + Math.random() * (b - a);
const fmtN = n => Math.round(n).toLocaleString();

const TASKS = [
  { id:'earn', title:'賺取 500 金幣', desc:'讓狗狗們努力工作吧！', target:500, reward:60, xp:15 },
  { id:'upgrade', title:'升級一座建築', desc:'投資村莊，產量更高。', target:1, reward:50, xp:15 },
  { id:'feed1', title:'餵狗狗吃點心', desc:'吃飽的狗狗工作效率更高。', target:1, reward:30, xp:10 },
  { id:'pet5', title:'摸摸狗狗 5 次', desc:'點點村莊裡的狗狗，增加親密度。', target:5, reward:40, xp:12 },
  { id:'adopt', title:'雇用一位新夥伴', desc:'到狗狗頁面迎接新朋友。', target:1, reward:60, xp:18 },
  { id:'buy', title:'替村莊添購裝飾', desc:'裝飾品會提升全村產量。', target:1, reward:45, xp:15 },
  { id:'serve', title:'招待 2 位客人', desc:'客人想喝的湯，要有對應的建築駐守才煮得出來。', target:2, reward:55, xp:15 },
  { id:'board', title:'完成一件委託', desc:'到委託板交付木材或石頭。', target:1, reward:50, xp:15 },
];

const emptyProgress = () => ({ earn:0, upgrade:0, feed1:0, pet5:0, adopt:0, buy:0, serve:0, board:0 });
const today = () => new Date().toLocaleDateString('en-CA');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const emptyRes = () => Object.fromEntries(Object.keys(RESOURCES).map(k => [k, 0]));

function defaultState(user) {
  return {
    version: 3,
    nickname: user?.name || user?.email?.split('@')[0] || '狗狗朋友',
    level: 1, xp: 0, coins: 300,
    res: emptyRes(),
    ownedDogs: ['momo', 'bobo'], activeDog: 'momo',
    plots: [
      { type:'kitchen', level:1, workers:['momo'], spent:0 },
      { type:'garden', level:1, workers:['bobo'], spent:0 },
      null, null, null, null,
    ],
    plotsUnlocked: 3,
    decor: [],
    dogWork: {}, dogStats: {},
    lastTick: Date.now(), totalEarned: 0,
    taskDate: today(),
    taskProgress: emptyProgress(),
    claimedTasks: [],
    guests: [], nextGuestAt: Date.now() + 30000, friends: {}, guestsServed: 0,
    board: [null, null, null], boardDone: 0,
    menu: [], stars: 0, rebirths: 0, runEarned: 0,
    wardrobe: [], outfits: {},
  };
}

// 舊存檔（沒有 plots）：交給 normalize() 轉換成放置經營格式
function legacy(saved) {
  if (saved && !Array.isArray(saved.plots)) return { ...saved, plots: null, plotsUnlocked: undefined, res: undefined, decor: undefined };
  return saved;
}

function safeParse(value) { try { return JSON.parse(value); } catch { return null; } }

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
    this.careDog = null;      // 狗狗頁面目前照顧的狗狗
    this.selectedPlot = null; // 村莊目前選擇的格子
    this.acc = Array.from({ length: PLOT_COUNT }, () => ({ coins: 0, amount: 0 }));
    this.levelUps = [];
    this.normalize();
  }

  // ───────────────────────── 存檔 / 相容 ─────────────────────────
  normalize() {
    const d = this.data;
    d.version = 3;
    if (!Array.isArray(d.ownedDogs) || !d.ownedDogs.length) d.ownedDogs = ['momo'];
    if (!d.ownedDogs.includes(d.activeDog)) d.activeDog = d.ownedDogs[0];
    if (!Array.isArray(d.plots)) this.migrateFromV2();
    d.res = { ...emptyRes(), ...(d.res || {}) };
    Object.keys(d.res).forEach(k => { if (!Number.isFinite(d.res[k])) d.res[k] = 0; });
    if (!Number.isFinite(d.coins)) d.coins = 0;
    d.dogWork = d.dogWork || {};
    d.dogStats = d.dogStats || {};
    d.taskProgress = { ...emptyProgress(), ...(d.taskProgress || {}) };
    d.plotsUnlocked = clamp(Number(d.plotsUnlocked) || 3, 3, PLOT_COUNT);
    d.guests = (Array.isArray(d.guests) ? d.guests : []).filter(g => g && GUEST_KINDS.some(k => k.id === g.kind) && Number.isFinite(g.arrive)).slice(0, GUEST_MAX);
    d.friends = (d.friends && typeof d.friends === 'object') ? d.friends : {};
    d.menu = (Array.isArray(d.menu) ? d.menu : []).filter((id, i) => RECIPES[i]?.id === id);
    d.stars = Math.max(0, Math.floor(Number(d.stars) || 0)); d.rebirths = Math.max(0, Math.floor(Number(d.rebirths) || 0));
    d.runEarned = Number.isFinite(d.runEarned) ? d.runEarned : (d.totalEarned || 0);
    d.wardrobe = Array.from(new Set((Array.isArray(d.wardrobe) ? d.wardrobe : []).filter(id => COSMETICS.some(c => c.id === id))));
    if (!d.outfits || typeof d.outfits !== 'object') d.outfits = {};
    Object.keys(d.outfits).forEach(dog => {
      const o = d.outfits[dog] || {}, clean = {};
      ['hat', 'neck'].forEach(sl => { const c = COSMETICS.find(x => x.id === o[sl]); if (c && c.slot === sl && d.wardrobe.includes(c.id)) clean[sl] = c.id; });
      if (d.ownedDogs.includes(dog) && Object.keys(clean).length) d.outfits[dog] = clean; else delete d.outfits[dog];
    });
    d.guestsServed = Number(d.guestsServed) || 0; d.boardDone = Number(d.boardDone) || 0;
    if (!Number.isFinite(d.nextGuestAt)) d.nextGuestAt = Date.now() + 30000;
    d.board = Array.from({ length: BOARD_SLOTS }, (_, i) => {
      const q = Array.isArray(d.board) ? d.board[i] : null;
      if (q && BOARD_UNIT[q.res] && q.need > 0 && q.reward > 0) return q;
      return q && Number.isFinite(q.readyAt) ? { readyAt: q.readyAt } : null;
    });
    d.decor = Array.from(new Set((d.decor || []).filter(id => ITEMS.some(i => i.id === id))));
    while (d.plots.length < PLOT_COUNT) d.plots.push(null);
    d.plots.length = PLOT_COUNT;
    // 清理派駐：只能是已擁有的狗、每隻只在一處、不超過人數上限
    const used = new Set();
    d.plots = d.plots.map((p, i) => {
      if (!p || !BUILDINGS[p.type] || i >= d.plotsUnlocked) return null;
      p.level = clamp(Math.round(p.level) || 1, 1, MAX_BUILDING_LEVEL);
      p.spent = p.spent || 0;
      p.workers = (p.workers || []).filter(id => d.ownedDogs.includes(id) && !used.has(id)).slice(0, SLOTS_BY_LEVEL[p.level]);
      p.workers.forEach(id => used.add(id));
      return p;
    });
    d.ownedDogs.forEach(id => { this.ensureStat(id); this.ensureWork(id); });
    if (!d.lastTick) d.lastTick = Date.now();
    this.decayStats();
  }

  migrateFromV2() {
    const d = this.data, owned = d.ownedDogs;
    d.plots = [
      { type:'kitchen', level:1, workers: owned[0] ? [owned[0]] : [], spent:0 },
      { type:'garden', level:1, workers: owned[1] ? [owned[1]] : [], spent:0 },
      null, null, null, null,
    ];
    const keep = new Set();
    (d.placed || []).forEach(p => p?.id && keep.add(p.id));
    Object.entries(d.inventory || {}).forEach(([id, n]) => { if (n > 0) keep.add(id); });
    d.decor = [...keep];
    const lv = d.parkLevel ?? (d.parkExpanded ? 1 : 0);
    d.plotsUnlocked = 3 + clamp(Number(lv) || 0, 0, 3);
    d.res = emptyRes();
    ['placed', 'inventory', 'parkExpanded', 'parkLevel', 'totalPlays'].forEach(k => delete d[k]);
  }

  async load() {
    const local = safeParse(localStorage.getItem(this.localKey));
    if (local) this.data = { ...defaultState(this.user), ...legacy(local) };
    this.normalize();
    this.refreshDailyTasks();
    if (!DATA_API_URL) {
      this.notice = '尚未設定 Neon Data API，目前先使用這台裝置的暫存存檔。';
      this.welcomeBack();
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
      this.normalize();
      this.refreshDailyTasks();
      if (!rows?.[0]?.game_state) await this.save(true);
      localStorage.setItem(this.localKey, JSON.stringify(this.data));
      this.notice = '雲端存檔同步完成！';
    } catch (error) {
      this.notice = `雲端讀取尚未成功：${error.message}。目前先保留本機存檔，請完成資料庫 SQL 設定後再同步。`;
    }
    this.welcomeBack();
    this.emit();
  }

  /** 計算離線期間的收益並提示 */
  welcomeBack() {
    const rep = this.advance();
    if (rep && rep.dt > 120 && (rep.coins > 0 || Object.values(rep.res).some(v => v > 0))) {
      const mins = Math.round(Math.min(rep.dt, OFFLINE_CAP_HOURS * 3600) / 60);
      const parts = [`🪙 ${Math.round(rep.coins)}`];
      Object.entries(rep.res).forEach(([k, v]) => { if (v >= 1) parts.push(`${RESOURCES[k].emoji} ${Math.round(v)}`); });
      this.notice = `歡迎回來！狗狗們在你離開的 ${mins} 分鐘裡努力工作，帶回了 ${parts.join('、')}。`;
    }
  }

  async readApiError(response) {
    const body = await response.text();
    try { const json = JSON.parse(body); return json.message || json.hint || json.details || body; }
    catch { return body || `HTTP ${response.status}`; }
  }

  refreshDailyTasks() {
    const t = today();
    if (this.data.taskDate !== t) {
      this.data.taskDate = t;
      this.data.taskProgress = emptyProgress();
      this.data.claimedTasks = [];
    }
  }

  emit() { this.onChange?.(this); }
  setNotice(message) { this.notice = message; this.emit(); return false; }

  persist() {
    this.refreshDailyTasks();
    localStorage.setItem(this.localKey, JSON.stringify(this.data));
    this.emit();
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(true), 700);
  }

  /** 不重繪畫面的存檔（每秒 tick、摸摸等頻繁事件使用）。 */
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

  // ───────────────────────── 玩家等級 ─────────────────────────
  addXp(amount) {
    this.data.xp += amount;
    while (this.data.xp >= this.data.level * 100) {
      this.data.xp -= this.data.level * 100;
      this.data.level += 1;
      this.data.coins += 100;
      this.notice = `升級了！現在是 Lv.${this.data.level}，獲得 100 金幣獎勵！`;
    }
  }

  // ───────────────────────── 狗狗數值 ─────────────────────────
  ensureStat(id) {
    if (!this.data.dogStats[id]) this.data.dogStats[id] = { hunger: 80, mood: 70, affection: 0, at: Date.now(), petDate: '', petsToday: 0, lastPet: 0 };
    return this.data.dogStats[id];
  }
  stat(id) { return this.ensureStat(id); }
  ensureWork(id) {
    if (!this.data.dogWork[id]) this.data.dogWork[id] = { level: 1, xp: 0 };
    return this.data.dogWork[id];
  }
  work(id) { return this.ensureWork(id); }
  dogName(id) { return DOGS.find(d => d.id === id)?.name || '狗狗'; }

  /** 依真實時間降低飽足與心情（上限 12 小時、有底線）。工作中的狗狗消耗較快一點。 */
  decayStats(now = Date.now()) {
    Object.values(this.data.dogStats).forEach(s => {
      const hrs = Math.min(12, Math.max(0, (now - (s.at || now)) / 3600000));
      s.hunger = Math.max(15, s.hunger - hrs * 5);
      s.mood = Math.max(20, s.mood - hrs * 4);
      if (s.hunger < 30) s.mood = Math.min(s.mood, 40);
      s.at = now;
    });
  }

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

  petDog(id) {
    if (!this.data.ownedDogs.includes(id)) return;
    const s = this.ensureStat(id), now = Date.now();
    if (now - s.lastPet < 2500) return;
    s.lastPet = now;
    if (s.petDate !== today()) { s.petDate = today(); s.petsToday = 0; }
    if (s.petsToday < 30) { s.petsToday += 1; this.addAffection(id, 1); }
    s.mood = Math.min(100, s.mood + 3);
    this.data.taskProgress.pet5 = Math.min(5, (this.data.taskProgress.pet5 || 0) + 1);
    this.persistQuiet();
  }

  feed(id, foodId) {
    const food = FOODS.find(f => f.id === foodId);
    if (!food || !this.data.ownedDogs.includes(id)) return false;
    const s = this.ensureStat(id);
    if (s.hunger >= 95) { this.setNotice(`${this.dogName(id)}已經吃得很飽了，等一下再餵吧！`); return false; }
    if (this.data.coins < food.price) { this.setNotice('金幣不夠喔！'); return false; }
    this.data.coins -= food.price;
    s.hunger = Math.min(100, s.hunger + food.hunger);
    s.mood = Math.min(100, s.mood + food.mood);
    this.data.taskProgress.feed1 = 1;
    this.notice = `${this.dogName(id)}吃了${food.name}，精神百倍，工作效率提升了！`;
    this.addXp(3);
    this.addAffection(id, food.affection);
    this.persist();
    return true;
  }

  // ───────────────────────── 產量計算 ─────────────────────────
  workerEff(id, role) {
    const w = this.work(id), s = this.stat(id);
    const base = 1 + 0.12 * (w.level - 1);
    const spec = DOG_SPECIALTY[id] === role ? 1.5 : 1;
    const cond = s.hunger < 30 ? 0.5 : (s.mood >= 75 ? 1.15 : 1);
    const aff = 1 + 0.03 * (affectionInfo(s.affection).level - 1);
    return base * spec * cond * aff;
  }

  comfortPct() {
    const sum = this.data.decor.reduce((t, id) => t + (ITEMS.find(i => i.id === id)?.comfort || 0), 0);
    return Math.min(COMFORT_CAP, sum);
  }

  // ───────────────────────── 菜單研發 / 重新開張 ─────────────────────────
  nextRecipe() { return RECIPES[this.data.menu.length] || null; }
  research() {
    const r = this.nextRecipe();
    if (!r) return this.setNotice('所有菜色都研發完成了！');
    if (!this.canAfford(r.cost)) return this.setNotice(`研發「${r.name}」需要：${this.costText(r.cost)}。`);
    this.pay(r.cost);
    this.data.menu.push(r.id);
    this.notice = `${r.emoji}「${r.name}」研發成功！湯的售價 +${r.pct}%（目前合計 ×${this.soupMult().toFixed(2)}）。`;
    this.addXp(30);
    this.persist();
    return true;
  }
  prestigeGain() { return prestigeStars(this.data.runEarned); }
  rebirth() {
    const d = this.data, gain = this.prestigeGain();
    if (gain < 1) return this.setNotice(`這一輪至少要賺到 ${fmtN(STAR_DIVISOR)} 金幣，才能換到星星。`);
    d.stars += gain; d.rebirths += 1; d.runEarned = 0;
    d.coins = 300 + 200 * d.stars;
    d.res = emptyRes();
    d.plots = [
      { type:'kitchen', level:1, workers: d.ownedDogs[0] ? [d.ownedDogs[0]] : [], spent:0 },
      { type:'garden', level:1, workers: d.ownedDogs[1] ? [d.ownedDogs[1]] : [], spent:0 },
      ...Array(PLOT_COUNT - 2).fill(null),
    ];
    d.plotsUnlocked = 3; d.menu = []; d.guests = []; d.board = [null, null, null];
    d.nextGuestAt = Date.now() + 30000; d.lastTick = Date.now();
    this.acc.forEach(a => { a.coins = 0; a.amount = 0; });
    this.selectedPlot = null;
    this.notice = `⭐ 小鎮重新開張！獲得 ${gain} 顆星星，全村產量永久 +${d.stars * STAR_PCT}%。狗狗、親密度、裝飾與熟客都留著。`;
    this.persist();
    return true;
  }

  /** 全村產量加成 = 裝飾舒適度 + 客人友好度 */
  bonusPct() { return this.comfortPct() + this.friendPct() + this.starPct(); }
  starPct() { return this.data.stars * STAR_PCT; }
  soupMult() { return this.data.menu.reduce((m, id) => m * (1 + RECIPES.find(r => r.id === id).pct / 100), 1); }
  friendPct() { return Math.min(FRIEND_CAP, GUEST_KINDS.reduce((t, k) => t + friendLevel(this.data.friends[k.id] || 0), 0)); }

  plotEff(i) {
    const p = this.data.plots[i];
    if (!p) return 0;
    return p.workers.reduce((t, id) => t + this.workerEff(id, p.type), 0);
  }

  /** 該格目前每秒的產量（廚房＝每秒最多處理幾份食材） */
  plotRate(i) {
    const p = this.data.plots[i];
    if (!p || !p.workers.length) return 0;
    return buildingRate(p.type, p.level) * this.plotEff(i) * (1 + this.bonusPct() / 100);
  }

  /** 預估每秒金幣（HUD 顯示用）：廚房吃到的食材 × 湯的價值 */
  incomePerSec() {
    const supply = {}; let cap = 0;
    this.data.plots.forEach((p, i) => {
      if (!p) return;
      const r = this.plotRate(i), out = BUILDINGS[p.type].out;
      if (out && SOUP_VALUE[out]) supply[out] = (supply[out] || 0) + r; else if (p.type === 'kitchen') cap += r;
    });
    let total = 0;
    for (const f of FOOD_ORDER) { const use = Math.min(supply[f] || 0, cap); cap -= use; total += use * SOUP_VALUE[f]; }
    return total * this.soupMult();
  }

  /** 廚房的食材供應是否跟不上（提示玩家多蓋菜園 / 碼頭） */
  kitchenStarved() {
    let supply = 0, cap = 0;
    this.data.plots.forEach((p, i) => {
      if (!p) return;
      const r = this.plotRate(i);
      if (SOUP_VALUE[BUILDINGS[p.type].out]) supply += r; else if (p.type === 'kitchen') cap += r;
    });
    return cap > 0 && supply < cap * 0.95 && FOOD_ORDER.every(f => this.data.res[f] < 1);
  }

  // ───────────────────────── 時間推進（放置收益）─────────────────────────
  /** 依時間差結算收益（離線最多 8 小時）。回傳這次獲得的金幣 / 資源。 */
  advance(now = Date.now()) {
    const d = this.data;
    const real = (now - d.lastTick) / 1000;
    d.lastTick = now;
    if (!(real > 0)) return null;
    const dt = Math.min(real, OFFLINE_CAP_HOURS * 3600);
    const before = { coins: d.coins, res: { ...d.res } };
    const n = Math.max(1, Math.ceil(dt / 30)), h = dt / n;
    for (let k = 0; k < n; k++) this.step(h);
    this.decayStats(now);
    this.updateGuests(now); this.refreshBoard(now);
    const res = {};
    Object.keys(d.res).forEach(k => { res[k] = d.res[k] - before.res[k]; });
    const rep = { dt: real, coins: d.coins - before.coins, res, levelUps: this.levelUps.splice(0) };
    if (rep.coins > 0) {
      d.totalEarned += rep.coins; d.runEarned += rep.coins;
      d.taskProgress.earn = Math.min(TASKS[0].target, (d.taskProgress.earn || 0) + rep.coins);
    }
    return rep;
  }

  // ───────────────────────── 客人來訪 ─────────────────────────
  staffed(type) { return this.data.plots.some(p => p && p.type === type && p.workers.length > 0); }
  guestKind(g) { return GUEST_KINDS.find(k => k.id === g.kind); }
  /** 這位客人的湯還缺哪些建築駐守（空陣列＝可以招待） */
  guestMissing(g) { return ['kitchen', ...this.guestKind(g).needs].filter(t => !this.staffed(t)); }
  guestTip(g) { return Math.round(Math.max(30, this.incomePerSec() * 150) * (1 + 0.25 * this.guestKind(g).needs.length)); }
  guestLeft(g, now = Date.now()) { return Math.max(0, GUEST_STAY_MIN * 60 - (now - g.arrive) / 1000); }

  /** 到訪與離開；回傳是否有變動 */
  updateGuests(now = Date.now()) {
    const d = this.data, n0 = d.guests.length;
    d.guests = d.guests.filter(g => now - g.arrive < GUEST_STAY_MIN * 60000);
    let changed = d.guests.length !== n0;
    if (!this.staffed('kitchen')) return changed;
    if (now - d.nextGuestAt > GUEST_STAY_MIN * 60000) d.nextGuestAt = now - rnd(0, 5 * 60000); // 離開很久：回來時客人剛到不久
    while (d.guests.length < GUEST_MAX && now >= d.nextGuestAt) {
      const eligible = GUEST_KINDS.filter(k => k.needs.every(t => this.staffed(t)) && !d.guests.some(g => g.kind === k.id));
      const fresh = GUEST_KINDS.filter(k => !d.guests.some(g => g.kind === k.id));
      const pool = (eligible.length && Math.random() < 0.75) ? eligible : (fresh.length ? fresh : GUEST_KINDS);
      const kind = pool[Math.floor(Math.random() * pool.length)];
      d.guests.push({ id: `g${Math.floor(d.nextGuestAt)}${Math.floor(Math.random() * 1000)}`, kind: kind.id, arrive: d.nextGuestAt });
      d.nextGuestAt += rnd(...GUEST_GAP) * 1000;
      changed = true;
    }
    if (d.guests.length >= GUEST_MAX && now >= d.nextGuestAt) d.nextGuestAt = now + rnd(...GUEST_GAP) * 1000;
    return changed;
  }

  serveGuest(id) {
    const d = this.data, g = d.guests.find(x => x.id === id);
    if (!g) return false;
    const k = this.guestKind(g), missing = this.guestMissing(g);
    if (missing.length) return this.setNotice(`${k.name}想喝「${k.dish}」，還缺：${missing.map(t => BUILDINGS[t].name).join('、')}要有狗狗駐守。`);
    const tip = this.guestTip(g), before = friendLevel(d.friends[k.id] || 0);
    d.coins += tip; d.totalEarned += tip; d.runEarned += tip;
    d.friends[k.id] = (d.friends[k.id] || 0) + 1;
    d.guests = d.guests.filter(x => x.id !== id);
    d.guestsServed += 1;
    d.taskProgress.serve = Math.min(2, (d.taskProgress.serve || 0) + 1);
    const after = friendLevel(d.friends[k.id]);
    this.notice = after > before
      ? `${k.emoji}${k.name}喝完${k.dish}超滿意，給了 ${tip} 金幣小費！成為「Lv.${after} 熟客」，全村產量 +1%。`
      : `${k.emoji}${k.name}喝完${k.dish}很開心，留下 ${tip} 金幣小費！`;
    this.addXp(8);
    this.persist();
    return true;
  }

  // ───────────────────────── 委託板 ─────────────────────────
  boardRate(res) { let r = 0; this.data.plots.forEach((p, i) => { if (p && BUILDINGS[p.type].out === res) r += this.plotRate(i); }); return r; }

  makeQuest(res) {
    const need = Math.max(10, Math.round(this.boardRate(res) * 270 / 5) * 5);
    return { id: `q${Date.now()}${Math.floor(Math.random() * 1000)}`, res, need, reward: Math.round(need * BOARD_UNIT[res] * rnd(1.1, 1.5)), xp: Math.round(6 + need / 10) };
  }

  refreshBoard(now = Date.now()) {
    const d = this.data; let changed = false;
    d.board.forEach((q, i) => {
      if (q && q.need) return;
      if (q && q.readyAt > now) return;
      const opts = Object.keys(BOARD_UNIT).filter(r => this.boardRate(r) > 0);
      if (!opts.length) { if (q) { d.board[i] = null; changed = true; } return; }
      const others = d.board.filter(x => x && x.need).map(x => x.res);
      const fresh = opts.filter(r => !others.includes(r));
      const pool = fresh.length ? fresh : opts;
      d.board[i] = this.makeQuest(pool[Math.floor(Math.random() * pool.length)]);
      changed = true;
    });
    return changed;
  }

  deliverQuest(i) {
    const d = this.data, q = d.board[i];
    if (!q || !q.need) return false;
    if (d.res[q.res] < q.need) return this.setNotice(`${RESOURCES[q.res].name}還不夠：需要 ${q.need}，目前 ${Math.floor(d.res[q.res])}。`);
    d.res[q.res] -= q.need;
    d.coins += q.reward; d.totalEarned += q.reward; d.runEarned += q.reward;
    d.board[i] = { readyAt: Date.now() + BOARD_COOLDOWN * 1000 };
    d.boardDone += 1;
    d.taskProgress.board = 1;
    this.notice = `委託完成！交付 ${RESOURCES[q.res].emoji}${q.need}，獲得 ${q.reward} 金幣與 ${q.xp} EXP。`;
    this.addXp(q.xp);
    this.persist();
    return true;
  }

  step(h) {
    const d = this.data, bonus = 1 + this.bonusPct() / 100;
    const kitchens = [];
    d.plots.forEach((p, i) => {
      if (!p || !p.workers.length) return;
      const def = BUILDINGS[p.type];
      const amount = buildingRate(p.type, p.level) * this.plotEff(i) * bonus * h;
      if (def.out) {
        d.res[def.out] += amount;
        this.acc[i].amount += amount;
      } else kitchens.push({ i, cap: amount });
      p.workers.forEach(id => this.gainWorkXp(id, h));
    });
    const mult = this.soupMult();
    kitchens.forEach(k => {
      let cap = k.cap, coins = 0;
      for (const r of FOOD_ORDER) { const use = Math.min(d.res[r], cap); d.res[r] -= use; cap -= use; coins += use * SOUP_VALUE[r]; }
      coins *= mult;
      d.coins += coins;
      this.acc[k.i].coins += coins;
    });
  }

  gainWorkXp(id, sec) {
    const w = this.work(id);
    if (w.level >= 20) return;
    w.xp += sec;
    while (w.level < 20 && w.xp >= jobXpNeed(w.level)) {
      w.xp -= jobXpNeed(w.level);
      w.level += 1;
      this.levelUps.push({ id, level: w.level });
    }
  }

  /** 取出並清空各格累積的產量（用來顯示飄字） */
  drainAcc() {
    const out = this.acc.map(a => ({ ...a }));
    this.acc.forEach(a => { a.coins = 0; a.amount = 0; });
    return out;
  }

  // ───────────────────────── 建築 ─────────────────────────
  canAfford(cost) {
    const d = this.data;
    return d.coins >= (cost.coins || 0) && ['wood', 'veg', 'fish', 'stone'].every(k => d.res[k] >= (cost[k] || 0));
  }
  pay(cost) {
    const d = this.data;
    d.coins -= cost.coins || 0;
    ['wood', 'veg', 'fish', 'stone'].forEach(k => { d.res[k] -= cost[k] || 0; });
  }
  costText(cost) {
    const parts = [];
    if (cost.coins) parts.push(`🪙${cost.coins}`);
    Object.keys(RESOURCES).forEach(k => { if (cost[k]) parts.push(`${RESOURCES[k].emoji}${cost[k]}`); });
    return parts.join(' ') || '免費';
  }

  build(i, type) {
    const d = this.data, def = BUILDINGS[type];
    if (!def || i >= d.plotsUnlocked || d.plots[i]) return false;
    if (!this.canAfford(def.build)) return this.setNotice(`資源不足，建造「${def.name}」需要 ${this.costText(def.build)}。`);
    this.pay(def.build);
    d.plots[i] = { type, level: 1, workers: [], spent: def.build.coins || 0 };
    this.selectedPlot = i;
    this.addXp(5);
    this.notice = `「${def.name}」蓋好了！派一隻狗狗進去工作吧。`;
    this.persist();
    return true;
  }

  upgrade(i) {
    const p = this.data.plots[i];
    if (!p) return false;
    if (p.level >= MAX_BUILDING_LEVEL) return this.setNotice('這座建築已經是最高等級囉！');
    const cost = upgradeCost(p.type, p.level);
    if (!this.canAfford(cost)) return this.setNotice(`資源不足，升級需要 ${this.costText(cost)}。`);
    this.pay(cost);
    p.level += 1;
    p.spent += cost.coins || 0;
    this.data.taskProgress.upgrade = 1;
    this.addXp(8 * p.level);
    if (!this.notice.includes('升級了')) this.notice = `「${BUILDINGS[p.type].name}」升到 Lv.${p.level}！產量變多${SLOTS_BY_LEVEL[p.level] > SLOTS_BY_LEVEL[p.level - 1] ? '，還多了一個工作位' : ''}。`;
    this.persist();
    return true;
  }

  demolish(i) {
    const p = this.data.plots[i];
    if (!p) return false;
    const refund = Math.floor((p.spent || 0) * 0.5);
    this.data.coins += refund;
    this.data.plots[i] = null;
    this.notice = `已拆除「${BUILDINGS[p.type].name}」，退回 ${refund} 金幣，狗狗們回到休息區。`;
    this.persist();
    return true;
  }

  get nextPlotCost() {
    const i = this.data.plotsUnlocked;
    return i < PLOT_COUNT ? PLOT_UNLOCK_COST[i] : null;
  }

  unlockPlot() {
    const cost = this.nextPlotCost;
    if (cost === null) return this.setNotice('所有土地都開墾完了！');
    if (this.data.coins < cost) return this.setNotice(`開墾新土地需要 ${cost} 金幣喔！`);
    this.data.coins -= cost;
    this.data.plotsUnlocked += 1;
    this.selectedPlot = this.data.plotsUnlocked - 1;
    this.notice = '開墾了一塊新土地！快蓋一座新建築吧。';
    this.persist();
    return true;
  }

  // ───────────────────────── 派駐 ─────────────────────────
  plotOf(dogId) { return this.data.plots.findIndex(p => p && p.workers.includes(dogId)); }

  assign(dogId, i) {
    const d = this.data, p = d.plots[i];
    if (!p || !d.ownedDogs.includes(dogId)) return false;
    if (p.workers.includes(dogId)) return false;
    if (p.workers.length >= SLOTS_BY_LEVEL[p.level]) return this.setNotice('這座建築的工作位滿了，升級後可以容納更多狗狗。');
    d.plots.forEach(q => { if (q) q.workers = q.workers.filter(id => id !== dogId); });
    p.workers.push(dogId);
    const spec = DOG_SPECIALTY[dogId] === p.type;
    this.notice = `${this.dogName(dogId)}去「${BUILDINGS[p.type].name}」工作了${spec ? '，這是牠的拿手工作，效率 ×1.5！' : '。'}`;
    this.persist();
    return true;
  }

  unassign(dogId) {
    this.data.plots.forEach(q => { if (q) q.workers = q.workers.filter(id => id !== dogId); });
    this.notice = `${this.dogName(dogId)}回休息區放鬆囉。`;
    this.persist();
  }

  // ───────────────────────── 雇用 / 商店 ─────────────────────────
  /** 隱藏狗狗的解鎖狀態：{ ok, have, need, text } */
  dogUnlock(dog) {
    const d = this.data, u = dog.unlock;
    if (!u) return { ok: true, have: 1, need: 1, text: '' };
    const have = u.kind === 'served' ? d.guestsServed : u.kind === 'rebirth' ? d.rebirths : GUEST_KINDS.filter(k => (d.friends[k.id] || 0) > 0).length;
    return { ok: have >= u.n, have: Math.min(have, u.n), need: u.n, text: u.text };
  }

  // ───────────────────────── 打扮 ─────────────────────────
  cosmeticReq(c) { return !c.req || this.data.rebirths >= c.req.rebirths; }
  buyCosmetic(id) {
    const c = COSMETICS.find(x => x.id === id), d = this.data;
    if (!c || d.wardrobe.includes(id)) return false;
    if (!this.cosmeticReq(c)) return this.setNotice(`「${c.name}」需要：${c.req.text}。`);
    if (d.coins < c.price) return this.setNotice('金幣不夠喔！');
    d.coins -= c.price; d.wardrobe.push(id);
    this.notice = `${c.emoji}「${c.name}」買好了！到衣櫃幫狗狗穿上吧。`;
    this.addXp(6);
    this.persist();
    return true;
  }
  /** 穿上 / 脫下（itemId 為 null＝脫下該欄位） */
  equip(dogId, slot, itemId) {
    const d = this.data;
    if (!d.ownedDogs.includes(dogId)) return false;
    if (itemId) {
      const c = COSMETICS.find(x => x.id === itemId);
      if (!c || c.slot !== slot || !d.wardrobe.includes(itemId)) return false;
      // 同一件只能穿在一隻狗身上：其他狗自動脫掉
      Object.keys(d.outfits).forEach(k => { if (d.outfits[k][slot] === itemId) { delete d.outfits[k][slot]; if (!Object.keys(d.outfits[k]).length) delete d.outfits[k]; } });
      d.outfits[dogId] = { ...(d.outfits[dogId] || {}), [slot]: itemId };
    } else if (d.outfits[dogId]) {
      delete d.outfits[dogId][slot];
      if (!Object.keys(d.outfits[dogId]).length) delete d.outfits[dogId];
    }
    this.persist();
    return true;
  }
  outfitOf(dogId) { return this.data.outfits[dogId] || {}; }
  wearer(itemId) { return Object.keys(this.data.outfits).find(k => Object.values(this.data.outfits[k]).includes(itemId)) || null; }

  adopt(id) {
    const dog = DOGS.find(d => d.id === id);
    if (!dog || this.data.ownedDogs.includes(id)) return;
    if (dog.hidden && !this.dogUnlock(dog).ok) return this.setNotice(`這是隱藏狗狗，條件：${dog.unlock.text}。`);
    if (this.data.level < (dog.price >= 450 ? 4 : dog.price >= 260 ? 2 : 1)) return this.setNotice('再提升一點等級，就能解鎖這隻狗狗囉！');
    if (this.data.coins < dog.price) return this.setNotice('金幣不夠喔！讓狗狗們多工作一會兒吧。');
    this.data.coins -= dog.price;
    this.data.ownedDogs.push(id);
    this.ensureStat(id); this.ensureWork(id);
    this.data.taskProgress.adopt = 1;
    this.addXp(20);
    // 自動派到第一個有空位的、與牠擅長工作相同的建築；沒有就先休息
    const idx = this.data.plots.findIndex(p => p && p.type === DOG_SPECIALTY[id] && p.workers.length < SLOTS_BY_LEVEL[p.level]);
    if (idx >= 0) this.data.plots[idx].workers.push(id);
    this.notice = `歡迎 ${dog.name} 加入汪汪村！${idx >= 0 ? `牠已經去「${BUILDINGS[this.data.plots[idx].type].name}」報到了。` : '到村莊頁面替牠安排工作吧。'}`;
    this.persist();
  }

  setActiveDog(id) {
    if (!this.data.ownedDogs.includes(id)) return;
    this.data.activeDog = id;
    this.careDog = id;
    this.persist();
  }

  buyDecor(id) {
    const item = ITEMS.find(i => i.id === id);
    if (!item) return;
    if (this.data.decor.includes(id)) return this.setNotice('這件裝飾已經在村莊裡囉！');
    if (this.data.coins < item.price) return this.setNotice('金幣不夠喔！');
    this.data.coins -= item.price;
    this.data.decor.push(id);
    this.data.taskProgress.buy = 1;
    this.notice = `「${item.name}」布置好了！全村產量 +${item.comfort}%（目前舒適度加成 ${this.comfortPct()}%）。`;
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
