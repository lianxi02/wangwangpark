import './style.css';
import './game.css';
import { auth } from './auth.js';
import { ParkGame, DOGS, ITEMS, FOODS, BUILDINGS, BUILDING_ORDER, RESOURCES, DOG_SPECIALTY, SLOTS_BY_LEVEL, MAX_BUILDING_LEVEL, upgradeCost, buildingRate, affectionInfo, moodInfo, jobXpNeed, GUEST_KINDS, GUEST_MAX, GUEST_STAY_MIN, FRIEND_CAP, friendLevel, friendNext, BOARD_SLOTS, RECIPES, PLOT_COUNT, STAR_PCT, STAR_DIVISOR, COSMETICS } from './game.js';
import { composePhoto, FRAMES } from './photo.js';
import { createParkEngine } from './game-engine/PhaserPark.js';
import './game-engine/phaser-park.css';

const app = document.querySelector('#app');
let parkEngine = null; // 常駐的 Phaser 村莊引擎（整個 App 只建立一次）
// 引擎事件一律延後一個 tick 再改遊戲資料，避免在 Phaser 事件處理中途重繪 DOM
const engineHooks = {
  onDogTap: id => setTimeout(() => state.game?.petDog(id), 0),
  onPlotTap: i => setTimeout(() => { const g = state.game; if (!g) return; g.selectedPlot = i; renderGame(); document.querySelector('.plot-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 0),
};
const BUILDING_NAMES = Object.fromEntries(Object.values(BUILDINGS).map(b => [b.id, b.name]));
function syncEngine() {
  const g = state.game; if (!g || !parkEngine) return;
  const d = g.data;
  parkEngine.sync({
    plots: d.plots, plotsUnlocked: d.plotsUnlocked, unlockCost: g.nextPlotCost, names: BUILDING_NAMES,
    selectedPlot: g.selectedPlot, starved: g.kitchenStarved(),
    dogs: d.ownedDogs.map(id => DOGS.find(x => x.id === id)).filter(Boolean).map(x => ({ ...x, outfit: d.outfits[x.id] || {} })),
    stats: Object.fromEntries(d.ownedDogs.map(id => { const s = g.stat(id); return [id, { hunger: s.hunger, mood: s.mood }]; })),
    decor: d.decor,
    catalog: Object.fromEntries(ITEMS.map(i => [i.id, { emoji: i.emoji, name: i.name }])),
  });
}
const fmt = n => Math.floor(n).toLocaleString();

// ───────── 放置收益主迴圈：每秒結算一次，只更新資源列，不重繪畫面 ─────────
const popAcc = Array.from({ length: PLOT_COUNT }, () => ({ coins: 0, amount: 0 }));
let tickCount = 0;
function updateHud() {
  const g = state.game; if (!g) return;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('hud-coins', fmt(g.data.coins));
  Object.keys(RESOURCES).forEach(k => set('hud-' + k, fmt(g.data.res[k])));
  set('hud-income', g.incomePerSec().toFixed(1));
  set('hud-comfort', g.bonusPct());
  const now = Date.now();
  document.querySelectorAll('.g-left').forEach(el => { const m = Math.max(0, Math.ceil((GUEST_STAY_MIN * 60 - (now - Number(el.dataset.arrive)) / 1000) / 60)); el.textContent = `${m} 分鐘`; });
  document.querySelectorAll('.q-card[data-res]').forEach(el => {
    const have = Math.floor(g.data.res[el.dataset.res] || 0), need = Number(el.dataset.need);
    const h = el.querySelector('.q-have'); if (h) h.textContent = have;
    const bar = el.querySelector('.q-bar i'); if (bar) bar.style.width = Math.min(100, have / need * 100) + '%';
    const btn = el.querySelector('[data-deliver]'); if (btn) btn.disabled = have < need;
  });
  document.querySelectorAll('.q-cool').forEach(el => { el.textContent = `${Math.max(0, Math.ceil((Number(el.dataset.ready) - now) / 1000))} 秒`; });
}
let lastSig = '', lastGuestIds = null;
const sigOf = g => g.data.guests.map(x => x.id).join(',') + '|' + g.data.board.map(q => (q && q.need ? q.id : q ? 'cd' : '-')).join(',');
function gameTick() {
  const g = state.game; if (!g || !g.data) return;
  const rep = g.advance();
  const sig = sigOf(g), ids = g.data.guests.map(x => x.id);
  if (lastGuestIds && parkEngine) {
    const fresh = g.data.guests.filter(x => !lastGuestIds.includes(x.id));
    const ki = g.data.plots.findIndex(p => p && p.type === 'kitchen');
    if (fresh.length && ki >= 0) parkEngine.popups(fresh.map(x => ({ plot: ki, text: `${GUEST_KINDS.find(k => k.id === x.kind).emoji} 來訪！`, color: '#b8742f' })));
  }
  lastGuestIds = ids;
  if (sig !== lastSig) { lastSig = sig; if (g.view === 'home') { renderGame(); return; } }
  tickCount += 1;
  updateHud();
  if (rep?.levelUps?.length) { const u = rep.levelUps[rep.levelUps.length - 1]; g.setNotice(`${g.dogName(u.id)}工作經驗變多了，升到 Lv.${u.level}！工作更有效率了。`); }
  if (tickCount % 3 === 0 && parkEngine) {
    const acc = g.drainAcc(), pops = [];
    acc.forEach((a, i) => {
      popAcc[i].coins += a.coins; popAcc[i].amount += a.amount;
      const p = g.data.plots[i];
      if (popAcc[i].coins >= 1) { pops.push({ plot: i, text: `+${Math.floor(popAcc[i].coins)} 🪙`, color: '#c98a3c' }); popAcc[i].coins -= Math.floor(popAcc[i].coins); }
      if (p && popAcc[i].amount >= 1 && BUILDINGS[p.type].out) { const r = RESOURCES[BUILDINGS[p.type].out]; pops.push({ plot: i, text: `+${Math.floor(popAcc[i].amount)} ${r.emoji}`, color: '#5d8a4e' }); popAcc[i].amount -= Math.floor(popAcc[i].amount); }
    });
    if (pops.length) parkEngine.popups(pops);
  }
  if (tickCount % 15 === 0) g.persistQuiet();
}
setInterval(gameTick, 1000);
// 每分鐘更新心情狀態並同步給場景
setInterval(() => { if (state.game) { state.game.decayStats(); syncEngine(); } }, 60000);
// 切回分頁時補算離開期間的收益並提示
document.addEventListener('visibilitychange', () => { if (!document.hidden && state.game) { state.game.welcomeBack(); state.game.emit(); } });

const state = { view:'login', busy:false, message:'', messageType:'info', user:null, session:null, game:null };
const esc = (value='') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const getUser = r => r?.data?.user ?? r?.user ?? null;
const getSession = r => r?.data?.session ?? r?.session ?? null;
const errMsg = e => e?.message || e?.error?.message || '發生錯誤，請稍後再試。';

function notice(message, type='info') { state.message=message; state.messageType=type; render(); }
function busy(value) { state.busy=value; render(); }
function authReady() { if (!auth) { notice('尚未設定 Neon Auth URL，請先設定 .env。','error'); return false; } return true; }
function render() { if (state.user) renderGame(); else renderAuth(); }

function renderAuth() {
  const register=state.view==='register', reset=state.view==='reset';
  const title=register?'加入汪汪樂園':reset?'重設密碼':'歡迎回到汪汪樂園';
  const subtitle=register?'建立帳號，開始打造你的狗狗小鎮':reset?'輸入註冊信箱，我們會寄送重設密碼的指示':'登入後，繼續照顧你的狗狗朋友';
  app.innerHTML=`<main class="auth-shell"><section class="hero-panel"><div class="sun"></div><div class="brand-mark">🐾</div><p class="eyebrow">A LITTLE WORLD FULL OF PAWS</p><h1>汪汪樂園</h1><p class="hero-copy">每一隻狗狗，都有一個幸福的小天地。</p><div class="dog-scene"><div class="cloud cloud-one"></div><div class="cloud cloud-two"></div><div class="hill hill-back"></div><div class="hill hill-front"></div><div class="dog dog-corgi"><span class="ear left"></span><span class="ear right"></span><span class="face"></span><span class="eye e1"></span><span class="eye e2"></span><span class="nose"></span><span class="cheek c1"></span><span class="cheek c2"></span></div><div class="dog dog-shiba"><span class="ear left"></span><span class="ear right"></span><span class="face"></span><span class="eye e1"></span><span class="eye e2"></span><span class="nose"></span><span class="cheek c1"></span><span class="cheek c2"></span></div><div class="flower f1">✿</div><div class="flower f2">✿</div><div class="flower f3">✿</div></div><div class="hero-foot">🌷 收集狗狗・裝飾樂園・創造回憶 🌷</div></section><section class="form-panel"><div class="mobile-brand">🐾 汪汪樂園</div><div class="form-card"><div class="form-heading"><span class="tiny-paw">🐾</span><h2>${title}</h2><p>${subtitle}</p></div>${state.message?`<div class="notice ${state.messageType}">${esc(state.message)}</div>`:''}${reset?`<form id="reset-form" class="form-stack"><label>Email 信箱<input name="email" type="email" placeholder="you@example.com" required></label><button class="primary-btn" type="submit" ${state.busy?'disabled':''}>寄送重設密碼信</button></form><button class="text-btn" data-view="login">返回登入</button>`:`<button class="google-btn" id="google-login" ${state.busy?'disabled':''}><span class="google-g">G</span> 使用 Google 帳號繼續</button><div class="or-divider"><span>或使用 Email</span></div><form id="auth-form" class="form-stack">${register?`<label>遊戲暱稱<input name="nickname" type="text" placeholder="例如：奶油小隊長" maxlength="24" required></label>`:''}<label>Email 信箱<input name="email" type="email" placeholder="you@example.com" required></label><label>密碼<input name="password" type="password" placeholder="至少 8 個字元" minlength="8" required></label><button class="primary-btn" type="submit" ${state.busy?'disabled':''}>${state.busy?'處理中…':register?'建立我的帳號':'登入汪汪樂園'}</button></form>${!register?'<button class="text-btn forgot-btn" data-view="reset">忘記密碼？</button>':''}<div class="switch-line">${register?'已經有帳號了嗎？':'還沒有帳號嗎？'} <button class="text-btn inline" data-view="${register?'login':'register'}">${register?'返回登入':'立即註冊'}</button></div>`}<p class="terms">繼續使用即表示你同意遊戲服務條款與隱私政策。</p></div><footer>© 2026 汪汪樂園 · Made with ♡ for dog lovers</footer></section></main>`;
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{state.view=b.dataset.view;state.message='';render();}));
  document.querySelector('#google-login')?.addEventListener('click',handleGoogle);
  document.querySelector('#auth-form')?.addEventListener('submit',handleEmailAuth);
  document.querySelector('#reset-form')?.addEventListener('submit',handleReset);
}

async function handleEmailAuth(event) {
  event.preventDefault(); if(!authReady()) return;
  const f=new FormData(event.currentTarget), email=String(f.get('email')||'').trim(), password=String(f.get('password')||''), register=state.view==='register', nickname=String(f.get('nickname')||'').trim();
  try { busy(true); state.message=''; const result=register?await auth.signUp.email({email,password,name:nickname}):await auth.signIn.email({email,password}); if(result?.error) throw result.error; const user=getUser(result), session=getSession(result); if(user){state.user=user;state.session=session;state.message='';state.game=new ParkGame(user,()=>renderGame());render();await state.game.load();} else if(register){state.view='login';notice('註冊資料已送出！如果 Neon 有啟用 Email 驗證，請先到信箱完成驗證，再回來登入。','success');} else notice('登入請求已送出，但尚未取得使用者工作階段。請確認 Email 驗證設定或重新登入。','error'); }
  catch(e){notice(errMsg(e),'error');} finally{state.busy=false;}
}
async function handleGoogle(){if(!authReady())return;try{busy(true);const r=await auth.signIn.social({provider:'google',callbackURL:window.location.origin});if(r?.error)throw r.error;}catch(e){notice(errMsg(e),'error');state.busy=false;}}
async function handleReset(event){event.preventDefault();if(!authReady())return;const email=String(new FormData(event.currentTarget).get('email')||'').trim();try{busy(true);if(typeof auth.requestPasswordReset!=='function')throw new Error('目前 Neon Auth 尚未開啟密碼重設功能。');const r=await auth.requestPasswordReset({email,redirectTo:`${location.origin}/reset-password`});if(r?.error)throw r.error;notice('如果這個信箱已註冊，Neon 會寄送密碼重設指示。','success');}catch(e){notice(errMsg(e),'error');}finally{state.busy=false;}}

function shell(content) {
  const g=state.game,d=g.data;
  const resPills=Object.entries(RESOURCES).map(([k,r])=>`<span class="res-pill" title="${r.name}">${r.emoji} <b id="hud-${k}">${fmt(d.res[k])}</b></span>`).join('');
  return `<main class="game-shell"><header class="game-top"><a class="game-logo" href="#" data-nav="home"><span>🐾</span><span><b>汪汪樂園</b><small>狗狗小鎮・放置經營</small></span></a><div class="player-stats"><span class="stat-pill">⭐ Lv.${d.level}</span><button class="avatar-pill" id="profile-btn">${esc(d.nickname)} ▾</button></div></header><div class="res-bar"><span class="res-pill coin" title="金幣">🪙 <b id="hud-coins">${fmt(d.coins)}</b></span>${resPills}<span class="income-pill" title="預估每秒金幣收入（含裝飾舒適度加成）">⚡ +<b id="hud-income">${g.incomePerSec().toFixed(1)}</b>/秒</span><span class="income-pill soft" title="裝飾舒適度與客人友好度帶來的全村產量加成">🌷 +<b id="hud-comfort">${g.bonusPct()}</b>%</span></div><div class="level-strip"><div class="level-copy"><b>Lv.${d.level} 村長</b><span>${d.xp} / ${d.level*100} EXP</span></div><div class="xp-track"><i style="width:${Math.min(100,d.xp/(d.level*100)*100)}%"></i></div></div><nav class="game-nav">${[['home','🏡','村莊'],['dogs','🐶','狗狗'],['shop','🛍️','商店'],['wardrobe','👗','衣櫃'],['research','🍳','研發'],['tasks','📋','每日任務']].map(([id,ico,label])=>`<button data-nav="${id}" class="nav-btn ${g.view===id?'active':''}"><span>${ico}</span>${label}</button>`).join('')}</nav>${g.notice?`<div class="game-notice">${esc(g.notice)}</div>`:''}${content}<footer class="game-footer">🐾 讓每一隻狗狗都有喜歡的工作 <button id="save-now">☁️ 立即儲存</button><button id="logout">登出</button></footer></main>`;
}
function renderGame(){ if(!state.game)return; const g=state.game; let content=''; if(g.view==='dogs')content=dogsView(g);else if(g.view==='shop')content=shopView(g);else if(g.view==='tasks')content=tasksView(g);else if(g.view==='research')content=researchView(g);else if(g.view==='wardrobe')content=wardrobeView(g);else content=homeView(g); parkEngine?.detach(); app.innerHTML=shell(content); bindGame(); }

// ───────── 村莊 ─────────
const costChips=(g,cost)=>{const d=g.data;const part=(ok,t)=>`<span class="cost ${ok?'':'lack'}">${t}</span>`;const out=[];if(cost.coins)out.push(part(d.coins>=cost.coins,`🪙${fmt(cost.coins)}`));Object.keys(RESOURCES).forEach(k=>{if(cost[k])out.push(part(d.res[k]>=cost[k],`${RESOURCES[k].emoji}${cost[k]}`));});return out.join('')||'<span class="cost">免費</span>';};
const jobLabel=(g,id)=>{const i=g.plotOf(id);return i>=0?`${BUILDINGS[g.data.plots[i].type].emoji} ${BUILDINGS[g.data.plots[i].type].name}`:'💤 休息中';};
function plotPanel(g){
  const d=g.data,i=g.selectedPlot;
  if(i===null||i===undefined) {
    const tips=[];
    if(g.kitchenStarved())tips.push('❗ 廚房的食材不夠了：多蓋蔬菜園、釣魚碼頭，或把狗狗派去補足。');
    d.plots.forEach((p,k)=>{if(p&&!p.workers.length)tips.push(`💤 「${BUILDINGS[p.type].name}」還沒有狗狗駐守，點它來派一位吧。`);});
    if(d.plots.slice(0,d.plotsUnlocked).some(p=>!p))tips.push('🌱 還有空地可以蓋新建築！');
    return `<section class="panel plot-panel"><div class="panel-heading"><div><span class="eyebrow">HOW IT WORKS</span><h2>村莊經營小撇步</h2></div></div><ul class="tip-list"><li>狗狗派駐到建築後會<b>自己工作、自己賺錢</b>，離線最多 8 小時也會累積收益。</li><li>🥕蔬菜園、🍎果園、🎣釣魚碼頭、🐝養蜂場產出食材，🍲廚房優先用最值錢的煮成湯賣出變成金幣。</li><li>🪓伐木場的木材、⛏️礦坑的石頭，用來升級與蓋新建築。</li><li>派狗狗去牠<b>擅長的工作</b>效率 ×1.5；吃飽、心情好的狗狗做得更快。</li>${tips.map(t=>`<li class="tip-warn">${t}</li>`).join('')}</ul><p class="care-tip">點一下村莊裡的建築或空地開始管理。</p></section>`;
  }
  const head=(t,s)=>`<div class="panel-heading"><div><span class="eyebrow">${s}</span><h2>${t}</h2></div><button class="soft-btn" data-plot-close>關閉 ✕</button></div>`;
  if(i>=d.plotsUnlocked){
    const cost=g.nextPlotCost;
    if(i!==d.plotsUnlocked)return `<section class="panel plot-panel">${head('未開墾的土地','LOCKED LAND')}<p class="care-tip">請先開墾前一塊土地。</p></section>`;
    return `<section class="panel plot-panel">${head('開墾新土地','NEW LAND')}<p class="plot-desc">多一塊土地，就能多蓋一座建築，讓更多狗狗一起工作。</p><div class="plot-actions"><button class="big-btn" data-unlock ${d.coins<cost?'disabled':''}>🌱 開墾 <span class="cost ${d.coins>=cost?'':'lack'}">🪙${fmt(cost)}</span></button></div></section>`;
  }
  const p=d.plots[i];
  if(!p){
    return `<section class="panel plot-panel">${head('蓋一座新建築','BUILD')}<p class="plot-desc">想換建築類型也可以：先拆除舊的，再蓋新的。</p><div class="build-grid">${BUILDING_ORDER.map(t=>{const b=BUILDINGS[t],ok=g.canAfford(b.build);return `<article class="build-card"><div class="build-emoji">${b.emoji}</div><h3>${b.name}</h3><p>${b.desc}</p><div class="cost-row">${costChips(g,b.build)}</div><button data-build="${t}" data-plot="${i}" ${ok?'':'disabled'}>建造</button></article>`;}).join('')}</div></section>`;
  }
  const def=BUILDINGS[p.type], slots=SLOTS_BY_LEVEL[p.level], rate=g.plotRate(i);
  const maxed=p.level>=MAX_BUILDING_LEVEL, cost=maxed?null:upgradeCost(p.type,p.level), canUp=cost&&g.canAfford(cost);
  const outText=def.out?`每秒產出 ${RESOURCES[def.out].emoji} ${rate.toFixed(2)}`:`每秒最多煮 ${rate.toFixed(2)} 份食材`;
  const slotsHtml=Array.from({length:slots},(_,k)=>{
    const id=p.workers[k];
    if(id){const dog=DOGS.find(x=>x.id===id),w=g.work(id),spec=DOG_SPECIALTY[id]===p.type;return `<div class="slot filled"><span class="slot-emoji">${dog.emoji}</span><div><b>${dog.name}</b><small>工作 Lv.${w.level}・效率 ×${g.workerEff(id,p.type).toFixed(2)}${spec?'・⭐拿手':''}</small></div><button data-unassign="${id}">調回休息</button></div>`;}
    return `<div class="slot empty"><span class="slot-emoji">＋</span><div><b>空的工作位</b><small>從下方選一隻狗狗派駐</small></div></div>`;
  }).join('');
  const candidates=d.ownedDogs.filter(id=>!p.workers.includes(id));
  const candHtml=p.workers.length<slots?(candidates.length?`<div class="cand-title">派駐狗狗（點選）</div><div class="cand-row">${candidates.map(id=>{const dog=DOGS.find(x=>x.id===id),spec=DOG_SPECIALTY[id]===p.type;return `<button class="dog-chip ${spec?'spec':''}" data-assign="${id}" data-plot="${i}"><span>${dog.emoji}</span><b>${dog.name}</b><small>${jobLabel(g,id)}・×${g.workerEff(id,p.type).toFixed(2)}${spec?' ⭐':''}</small></button>`;}).join('')}</div>`:'<p class="care-tip">所有狗狗都已經在這裡工作了。到「狗狗」頁面可以雇用更多夥伴！</p>'):'';
  return `<section class="panel plot-panel">${head(`${def.emoji} ${def.name}　Lv.${p.level}`,'BUILDING')}<p class="plot-desc">${def.desc}</p><div class="plot-stats"><span>⚙️ ${outText}</span><span>🐶 ${p.workers.length}/${slots} 位</span><span>🌷 舒適度 +${g.comfortPct()}%</span></div>${!p.workers.length?'<p class="tip-warn big">💤 還沒有狗狗駐守，這座建築暫停運作。</p>':''}${def.id==='kitchen'&&g.kitchenStarved()?'<p class="tip-warn big">❗ 食材供應跟不上廚房，多蓋蔬菜園或釣魚碼頭吧。</p>':''}<div class="slot-list">${slotsHtml}</div>${candHtml}<div class="plot-actions"><button class="big-btn" data-upgrade="${i}" ${canUp?'':'disabled'}>${maxed?'已是最高等級':`⬆️ 升級到 Lv.${p.level+1}`} ${cost?costChips(g,cost):''}</button>${!maxed&&SLOTS_BY_LEVEL[p.level+1]>slots?'<small class="hint">升級後多一個工作位</small>':''}<button class="soft-btn danger" data-demolish="${i}">🔨 拆除（退回 ${fmt((p.spent||0)*0.5)} 金幣）</button></div></section>`;
}
function guestPanel(g){
  const d=g.data, now=Date.now();
  const cards=d.guests.map(x=>{
    const k=g.guestKind(x), miss=g.guestMissing(x), tip=g.guestTip(x), lv=friendLevel(d.friends[k.id]||0);
    return `<article class="guest-card ${miss.length?'blocked':''}"><div class="guest-emoji">${k.emoji}</div><div class="guest-body"><b>${k.name}${lv?` <small class="lv-tag">熟客 Lv.${lv}</small>`:''}</b><span>想喝「${k.dish}」</span><small>⏳ 還能等 <span class="g-left" data-arrive="${x.arrive}">${Math.max(0,Math.ceil(g.guestLeft(x,now)/60))} 分鐘</span></small>${miss.length?`<small class="need-line">需要駐守：${miss.map(t=>`${BUILDINGS[t].emoji}${BUILDINGS[t].name}`).join('、')}</small>`:''}</div><div class="guest-act"><span class="cost">🪙 約 ${fmt(tip)}</span><button data-serve="${x.id}" class="${miss.length?'ghost':''}">招待</button></div></article>`;
  }).join('');
  const hasKitchen=g.staffed('kitchen');
  const empty=hasKitchen?`<p class="care-tip">客人會陸續來訪（最多 ${GUEST_MAX} 位同時等待）。多蓋不同的建築，就能招待更多種客人！</p>`:`<p class="tip-warn big">🍲 燉湯廚房要有狗狗駐守，客人才會上門。</p>`;
  const fr=GUEST_KINDS.map(k=>{const pts=d.friends[k.id]||0,lv=friendLevel(pts),nx=friendNext(pts);return `<span class="friend-chip ${pts?'on':''}" title="${k.name}：已招待 ${pts} 次${nx?`，再 ${nx-pts} 次升級`:'（滿級）'}">${k.emoji}<b>${lv}</b></span>`;}).join('');
  return `<section class="panel guest-panel"><div class="panel-heading"><div><span class="eyebrow">VISITORS</span><h2>🍲 客人來訪</h2></div><span class="income-pill soft" title="每位熟客等級 +1% 全村產量，上限 ${FRIEND_CAP}%">💞 友好度 +${g.friendPct()}%</span></div><div class="guest-list">${cards}</div>${d.guests.length?'':empty}<div class="friend-row"><small>熟客圖鑑</small>${fr}</div></section>`;
}
function boardPanel(g){
  const d=g.data, now=Date.now();
  const slots=d.board.map((q,i)=>{
    if(q&&q.need){const r=RESOURCES[q.res],have=Math.floor(d.res[q.res]||0);return `<article class="q-card" data-res="${q.res}" data-need="${q.need}"><div class="q-title">📜 交付${r.name}</div><div class="q-need">${r.emoji} <b class="q-have">${have}</b> / ${q.need}</div><div class="q-bar"><i style="width:${Math.min(100,have/q.need*100)}%"></i></div><div class="q-reward"><span class="cost">🪙 ${fmt(q.reward)}</span><span class="cost">⭐ ${q.xp} EXP</span></div><button data-deliver="${i}" ${have>=q.need?'':'disabled'}>交付</button></article>`;}
    if(q)return `<article class="q-card idle"><div class="q-title">⏳ 新的委託準備中…</div><div class="q-need"><span class="q-cool" data-ready="${q.readyAt}">${Math.max(0,Math.ceil((q.readyAt-now)/1000))} 秒</span></div></article>`;
    return `<article class="q-card idle"><div class="q-title">📜 空白的委託</div><div class="q-need small">蓋「伐木場」或「石頭礦坑」並派狗狗駐守後，這裡會出現委託。</div></article>`;
  }).join('');
  return `<section class="panel board-panel"><div class="panel-heading"><div><span class="eyebrow">QUEST BOARD</span><h2>📋 委託板</h2></div><small class="hint">已完成 ${d.boardDone} 件</small></div><div class="q-grid">${slots}</div></section>`;
}
function homeView(g){
  const d=g.data;
  return `<section class="panel village-panel"><div class="village-scene"></div><div class="village-hint">👆 點建築或空地來管理　🐶 點狗狗可以摸摸牠（增加親密度）<button class="photo-btn" data-photo>📸 拍照</button></div></section>${plotPanel(g)}${guestPanel(g)}${boardPanel(g)}<section class="panel roster-panel"><div class="panel-heading"><div><span class="eyebrow">YOUR TEAM</span><h2>狗狗夥伴</h2></div><button class="soft-btn" data-nav="dogs">照顧與雇用 ↗</button></div><div class="roster-row">${d.ownedDogs.map(id=>{const dog=DOGS.find(x=>x.id===id);if(!dog)return '';const st=g.stat(id),m=moodInfo(st);return `<div class="roster-chip"><span class="r-emoji">${dog.emoji}</span><div><b>${dog.name}</b><small>${jobLabel(g,id)}</small></div><span class="r-mood" title="${m.label}">${m.emoji}</span></div>`;}).join('')}</div></section>`;
}

// ───────── 狗狗（雇用 + 照顧）─────────
function careView(g){
  const d=g.data, id=d.ownedDogs.includes(g.careDog)?g.careDog:d.activeDog, dog=DOGS.find(x=>x.id===id)||DOGS[0];
  const st=g.stat(id), aff=affectionInfo(st.affection), mood=moodInfo(st), w=g.work(id);
  const bar=(label,val,cls,text)=>`<div class="care-bar"><span>${label}</span><div class="care-track"><i class="${cls}" style="width:${Math.round(val)}%"></i></div><b>${text}</b></div>`;
  return `<section class="panel care-panel"><div class="panel-heading"><div><span class="eyebrow">TAKE CARE OF THEM</span><h2>照顧 ${esc(dog.name)} <small class="mood-tag">${mood.emoji} ${mood.label}</small></h2></div></div><div class="care-chips">${d.ownedDogs.map(x=>{const dd=DOGS.find(y=>y.id===x);return dd?`<button class="care-chip ${x===id?'on':''}" data-care="${x}">${dd.name}</button>`:''}).join('')}</div><div class="care-bars">${bar('🍖 飽足度',st.hunger,'hunger',Math.round(st.hunger)+'%')}${bar('💛 心情',st.mood,'mood',Math.round(st.mood)+'%')}${bar('♥ 親密度',aff.pct,'aff',`Lv.${aff.level} ${aff.title}${aff.next?`（${st.affection}/${aff.next}）`:''}`)}${bar('🛠️ 工作經驗',w.level>=20?100:(w.xp/jobXpNeed(w.level))*100,'xp',`Lv.${w.level}${w.level>=20?'（滿級）':''}`)}</div><p class="care-tip">餓肚子（&lt;30%）效率 ×0.5，心情好（≥75%）效率 ×1.15；親密度每升一級再 +3%。目前：${jobLabel(g,id)}。</p><div class="food-row">${FOODS.map(f=>`<button class="food-btn" data-feed="${f.id}" data-dog="${id}"><span>${f.emoji}</span><b>${f.name}</b><small>🪙 ${f.price}・飽足 +${f.hunger}</small></button>`).join('')}</div></section>`;
}
function dogsView(g){const d=g.data;return `${careView(g)}<section class="page-heading"><div><span class="eyebrow">MEET YOUR LITTLE FRIENDS</span><h1>狗狗圖鑑</h1><p>每隻狗狗都有拿手的工作，派對地方效率 ×1.5！</p></div><div class="collection-count">🐾 ${d.ownedDogs.length} / ${DOGS.length} 已加入</div></section><div class="dog-grid">${DOGS.map(dog=>{const owned=d.ownedDogs.includes(dog.id),locked=d.level<(dog.price>=450?4:dog.price>=260?2:1),sp=BUILDINGS[DOG_SPECIALTY[dog.id]];
    if(dog.hidden&&!owned){const u=g.dogUnlock(dog);if(!u.ok)return `<article class="dog-card hidden-dog"><div class="dog-card-top"><span class="rarity 隱藏">隱藏</span></div><div class="dog-portrait" style="--dog-color:#e6dccf">❔</div><h3>？？？</h3><b class="dog-breed">神祕的小狗</b><p>解鎖條件：${u.text}</p><div class="care-track"><i class="aff" style="width:${u.have/u.need*100}%"></i></div><small class="hint">${u.have} / ${u.need}</small><button class="dog-action" disabled>🔒 尚未解鎖</button></article>`;}
    return `<article class="dog-card ${owned?'owned':''}"><div class="dog-card-top"><span class="rarity ${dog.rarity}">${dog.rarity}</span>${owned?'<span class="owned-tag">✓ 已加入</span>':''}</div><div class="dog-portrait" style="--dog-color:${dog.color}">${dog.emoji}</div><h3>${dog.name}</h3><b class="dog-breed">${dog.breed}</b><div class="spec-line">擅長：${sp.emoji} ${sp.name}</div>${owned?`<div class="aff-line">♥ Lv.${affectionInfo(g.stat(dog.id).affection).level}・${jobLabel(g,dog.id)}</div>`:''}<p>${dog.bio}</p>${owned?`<button class="dog-action ${g.careDog===dog.id?'selected':''}" data-care="${dog.id}">${g.careDog===dog.id?'照顧中':'照顧牠'}</button>`:`<button class="dog-action adopt" data-adopt="${dog.id}" ${locked?'disabled':''}>${locked?'🔒 等級不足':dog.price?`🪙 ${dog.price} 雇用`:'🎁 免費迎接'}</button>`}</article>`}).join('')}</div>`;}

// ───────── 商店 / 任務 ─────────
function shopView(g){const d=g.data;return `<section class="page-heading"><div><span class="eyebrow">COZY VILLAGE DECOR</span><h1>村莊商店</h1><p>裝飾品會自動布置在村莊，提升「舒適度」＝全村產量加成（上限 30%）。</p></div><div class="collection-count">🌷 舒適度 +${g.comfortPct()}%</div></section><div class="shop-grid">${ITEMS.map(it=>{const owned=d.decor.includes(it.id);return `<article class="shop-card"><div class="shop-emoji">${it.emoji}</div><span class="shop-type">${it.type}</span><h3>${it.name}</h3><p>${it.desc}</p><div class="shop-bottom"><b>🪙 ${it.price}</b><button data-buy="${it.id}" ${owned?'disabled':''}>${owned?'已布置':'購買'}</button></div><small>產量 +${it.comfort}%</small></article>`;}).join('')}</div>`;}
function wardrobeView(g){
  const d=g.data, id=d.ownedDogs.includes(g.careDog)?g.careDog:d.activeDog, dog=DOGS.find(x=>x.id===id)||DOGS[0], worn=g.outfitOf(id);
  const slotName={hat:'帽子',neck:'項圈・圍巾・披風'};
  const section=slot=>`<div class="panel-heading"><div><h2>${slot==='hat'?'🎩':'🧣'} ${slotName[slot]}</h2></div>${worn[slot]?`<button class="soft-btn" data-unequip="${slot}" data-dog="${id}">全部脫下</button>`:''}</div><div class="cos-grid">${COSMETICS.filter(c=>c.slot===slot).map(c=>{
    const own=d.wardrobe.includes(c.id), on=worn[slot]===c.id, by=g.wearer(c.id), reqOk=g.cosmeticReq(c);
    return `<article class="cos-card ${on?'on':''}"><div class="cos-emoji">${c.emoji}</div><b>${c.name}</b>${own?`<small>${on?'穿在牠身上':by&&by!==id?`目前是 ${DOGS.find(x=>x.id===by)?.name||''} 穿著`:'已擁有'}</small>`:`<small class="${reqOk?'':'need-line'}">${reqOk?`🪙 ${fmt(c.price)}`:`需要：${c.req.text}`}</small>`}${own?(on?`<button data-unequip="${slot}" data-dog="${id}" class="ghost">脫下</button>`:`<button data-equip="${c.id}" data-slot="${slot}" data-dog="${id}">穿上</button>`):`<button data-buycos="${c.id}" ${reqOk&&d.coins>=c.price?'':'disabled'}>購買</button>`}</article>`;}).join('')}</div>`;
  return `<section class="page-heading"><div><span class="eyebrow">DRESS UP</span><h1>狗狗衣櫃</h1><p>幫牠們換上可愛的打扮！工作時也會穿著，還可以拍照留念。</p></div><div class="collection-count">👗 擁有 ${d.wardrobe.length} / ${COSMETICS.length}</div></section>
  <section class="panel village-panel"><div class="village-scene"></div><div class="village-hint">👀 穿上後可以直接在村莊裡看到效果<button class="photo-btn" data-photo>📸 拍照</button></div></section>
  <section class="panel"><div class="panel-heading"><div><span class="eyebrow">WHO TO DRESS</span><h2>選擇狗狗：${esc(dog.name)}</h2></div></div><div class="care-chips">${d.ownedDogs.map(x=>{const dd=DOGS.find(y=>y.id===x);return dd?`<button class="care-chip ${x===id?'on':''}" data-care="${x}">${dd.name}</button>`:''}).join('')}</div></section>
  <section class="panel">${section('hat')}</section><section class="panel">${section('neck')}</section>`;
}
// ───────── 拍照 ─────────
let photoRaw=null, photoFrame='sticker';
function closePhoto(){document.getElementById('photo-modal')?.remove();photoRaw=null;}
function renderPhoto(){
  const g=state.game, modal=document.getElementById('photo-modal'); if(!modal||!photoRaw)return;
  const date=new Date().toLocaleDateString('zh-TW',{year:'numeric',month:'long',day:'numeric'});
  const url=composePhoto(photoRaw,photoFrame,`${g?.data.nickname||'狗狗'}的汪汪小鎮`,date).toDataURL('image/png');
  modal.querySelector('img').src=url;
  const a=modal.querySelector('[data-photo-save]'); a.href=url; a.download=`wangwang-park-${Date.now()}.png`;
  modal.querySelectorAll('[data-frame]').forEach(b=>b.classList.toggle('on',b.dataset.frame===photoFrame));
}
function takePhoto(){
  if(!parkEngine)return;
  parkEngine.snapshot(img=>{
    if(!img){state.game?.setNotice('現在拍不到照片，請回到村莊再試一次。');return;}
    photoRaw=img; document.getElementById('photo-modal')?.remove();
    const m=document.createElement('div'); m.id='photo-modal'; m.className='photo-modal';
    m.innerHTML=`<div class="photo-card"><img alt="村莊照片"><div class="photo-frames">${FRAMES.map(f=>`<button data-frame="${f.id}">${f.name}</button>`).join('')}</div><div class="photo-actions"><a data-photo-save class="big-btn">💾 儲存照片</a><button class="soft-btn" data-photo-close>關閉</button></div></div>`;
    document.body.appendChild(m);
    m.addEventListener('click',e=>{ if(e.target===m||e.target.closest('[data-photo-close]'))closePhoto(); const fb=e.target.closest('[data-frame]'); if(fb){photoFrame=fb.dataset.frame;renderPhoto();} });
    renderPhoto();
  });
}

function researchView(g){
  const d=g.data, next=g.nextRecipe(), gain=g.prestigeGain();
  const rows=RECIPES.map(r=>{
    const done=d.menu.includes(r.id), isNext=next&&next.id===r.id;
    return `<article class="recipe-card ${done?'done':isNext?'next':'locked'}"><div class="recipe-emoji">${done||isNext?r.emoji:'❔'}</div><div class="recipe-body"><b>${done||isNext?r.name:'神祕新菜色'}</b><small>湯的售價 +${r.pct}%</small>${isNext?`<div class="cost-row left">${costChips(g,r.cost)}</div>`:''}</div><div class="recipe-act">${done?'<span class="owned-tag">✓ 已研發</span>':isNext?`<button data-research ${g.canAfford(r.cost)?'':'disabled'}>研發</button>`:'<small class="hint">先研發前一道</small>'}</div></article>`;
  }).join('');
  const kept=['狗狗與親密度、工作等級','裝飾品','客人熟客等級','村長等級'];
  return `<section class="page-heading"><div><span class="eyebrow">KITCHEN LAB</span><h1>研發與傳承</h1><p>花錢研發新菜色，讓每碗湯賣得更貴；賺夠了，還可以重新開張換取永久加成。</p></div><div class="collection-count">🍲 湯價 ×${g.soupMult().toFixed(2)}</div></section>
  <section class="panel"><div class="panel-heading"><div><span class="eyebrow">NEW RECIPES</span><h2>🍳 菜單研發</h2></div></div><div class="recipe-list">${rows}</div></section>
  <section class="panel prestige-panel"><div class="panel-heading"><div><span class="eyebrow">GRAND REOPENING</span><h2>⭐ 重新開張</h2></div><span class="income-pill soft">目前星星 ${d.stars} 顆・全村 +${g.starPct()}%</span></div>
  <p class="plot-desc">把小鎮收掉重新來過，用這一輪賺到的金幣換<b>星星</b>：每顆星永久讓全村產量 +${STAR_PCT}%，之後每一輪都會更快。星星數 = √(這一輪累積金幣 ÷ ${STAR_DIVISOR.toLocaleString()})。</p>
  <div class="plot-stats"><span>🪙 這一輪累積 ${fmt(d.runEarned)}</span><span>⭐ 現在重開可得 ${gain} 顆</span><span>🔁 已重開 ${d.rebirths} 次</span></div>
  <div class="prestige-cols"><div><b>會保留</b><ul>${kept.map(k=>`<li>${k}</li>`).join('')}</ul></div><div><b>會重置</b><ul><li>金幣與所有資源（重開後送 ${300+200*(d.stars+gain)} 金幣）</li><li>所有建築與土地、菜單研發</li><li>目前的客人與委託</li></ul></div></div>
  <div class="plot-actions"><button class="big-btn" data-rebirth ${gain>=1?'':'disabled'}>⭐ 重新開張（+${gain} 顆星）</button>${gain<1?`<small class="hint">這一輪還要再賺 ${fmt(STAR_DIVISOR-d.runEarned)} 金幣才有第一顆星</small>`:`<small class="hint">賺得越多、星星越多（不是越早重開越好）</small>`}</div></section>`;
}
function tasksView(g){return `<section class="page-heading"><div><span class="eyebrow">A NEW DAY, A NEW ADVENTURE</span><h1>每日任務</h1><p>完成小小挑戰，讓狗狗小鎮每天都更熱鬧！</p></div><div class="collection-count">🎁 每日更新</div></section><div class="task-list">${g.tasks.map(t=>{const progress=Math.floor(g.data.taskProgress[t.id]||0),claimed=g.data.claimedTasks.includes(t.id),done=progress>=t.target;return `<article class="task-card"><div class="task-icon">${({earn:'🪙',upgrade:'🏗️',feed1:'🍖',pet5:'💕',adopt:'🐶',buy:'🛍️',serve:'🍲',board:'📋'})[t.id]||'🎾'}</div><div class="task-info"><h3>${t.title}</h3><p>${t.desc}</p><div class="task-progress"><span style="width:${Math.min(100,progress/t.target*100)}%"></span></div><small>${Math.min(progress,t.target)} / ${t.target}</small></div><div class="task-reward"><b>🪙 ${t.reward}</b><small>⭐ ${t.xp} EXP</small><button data-claim="${t.id}" ${!done||claimed?'disabled':''}>${claimed?'已領取':done?'領取獎勵':'進行中'}</button></div></article>`}).join('')}</div>`;}

function bindGame(){const g=state.game;
  const on=(sel,fn)=>document.querySelectorAll(sel).forEach(b=>b.addEventListener('click',e=>fn(b,e)));
  on('[data-nav]',(b,e)=>{e.preventDefault();g.view=b.dataset.nav;g.notice='';renderGame();});
  on('[data-adopt]',b=>g.adopt(b.dataset.adopt));
  on('[data-buy]',b=>g.buyDecor(b.dataset.buy));
  on('[data-claim]',b=>g.claimTask(b.dataset.claim));
  on('[data-care]',b=>{g.careDog=b.dataset.care;renderGame();});
  on('[data-feed]',b=>{const food=FOODS.find(f=>f.id===b.dataset.feed);if(food&&g.feed(b.dataset.dog,food.id))parkEngine?.feedDog(b.dataset.dog,food.emoji);});
  on('[data-serve]',b=>g.serveGuest(b.dataset.serve));
  on('[data-deliver]',b=>g.deliverQuest(Number(b.dataset.deliver)));
  on('[data-photo]',()=>takePhoto());
  on('[data-equip]',b=>g.equip(b.dataset.dog,b.dataset.slot,b.dataset.equip));
  on('[data-unequip]',b=>g.equip(b.dataset.dog,b.dataset.unequip,null));
  on('[data-buycos]',b=>g.buyCosmetic(b.dataset.buycos));
  on('[data-research]',()=>g.research());
  on('[data-rebirth]',()=>{if(confirm(`確定要重新開張嗎？\n會獲得 ${g.prestigeGain()} 顆星星，但金幣、建築、土地與菜單研發都會重置（狗狗、裝飾、熟客保留）。`))g.rebirth();});
  on('[data-plot-close]',()=>{g.selectedPlot=null;renderGame();});
  on('[data-build]',b=>g.build(Number(b.dataset.plot),b.dataset.build));
  on('[data-upgrade]',b=>g.upgrade(Number(b.dataset.upgrade)));
  on('[data-assign]',b=>g.assign(b.dataset.assign,Number(b.dataset.plot)));
  on('[data-unassign]',b=>g.unassign(b.dataset.unassign));
  on('[data-unlock]',()=>g.unlockPlot());
  on('[data-demolish]',b=>{const i=Number(b.dataset.demolish);if(confirm('確定要拆除這座建築嗎？駐守的狗狗會回到休息區，並退回一半的金幣投資。'))g.demolish(i);});
  document.querySelector('#save-now')?.addEventListener('click',()=>g.save());
  document.querySelector('#logout')?.addEventListener('click',handleLogout);
  document.querySelector('#profile-btn')?.addEventListener('click',editNickname);
  const village=document.querySelector('.village-scene');
  if(village){
    parkEngine??=createParkEngine(engineHooks);
    parkEngine.attach(village);
    syncEngine();
  }
}
async function editNickname(){const g=state.game;const value=prompt('請輸入新的遊戲暱稱（最多 24 個字）：',g.data.nickname);if(value===null)return;const clean=value.trim();if(!clean||clean.length>24)return alert('暱稱不可空白，且最多 24 個字。');try{if(typeof auth.updateUser==='function'){const r=await auth.updateUser({name:clean});if(r?.error)throw r.error;}g.data.nickname=clean;g.persist();}catch(e){alert('暱稱更新失敗：'+errMsg(e));}}
async function handleLogout(){try{await auth.signOut();}catch(e){console.warn(e);}parkEngine?.destroy();parkEngine=null;state.user=null;state.session=null;state.game=null;state.view='login';state.message='你已經登出汪汪樂園。';state.messageType='success';render();}
async function boot(){if(!auth){render();return;}try{const r=await auth.getSession();if(r?.error)throw r.error;const user=getUser(r);if(user){state.user=user;state.session=getSession(r);state.game=new ParkGame(user,()=>renderGame());render();await state.game.load();return;}}catch(e){console.warn('讀取登入狀態失敗：',e);}render();}
boot();
