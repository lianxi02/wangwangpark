import './style.css';
import './game.css';
import { auth } from './auth.js';
import { ParkGame, DOGS, ITEMS, FOODS, PARK_LEVELS, affectionInfo, moodInfo } from './game.js';
import { createParkEngine } from './game-engine/PhaserPark.js';
import './game-engine/phaser-park.css';

const app = document.querySelector('#app');
let parkEngine = null; // 常駐的 Phaser 樂園引擎（整個 App 只建立一次）
// 引擎事件一律延後一個 tick 再改遊戲資料，避免在 Phaser 事件處理中途重繪 DOM
const engineHooks = {
  onDogTap: id => setTimeout(() => state.game?.petDog(id), 0),
  onFacility: (id, itemId, kind) => state.game?.facilityUse(id, kind),
};
function syncEngine() {
  const g = state.game; if (!g || !parkEngine) return;
  const d = g.data;
  parkEngine.sync({
    dogs: d.ownedDogs.map(id => DOGS.find(x => x.id === id)).filter(Boolean),
    activeId: d.activeDog,
    stats: Object.fromEntries(d.ownedDogs.map(id => { const s = g.stat(id); return [id, { hunger: s.hunger, mood: s.mood }]; })),
    placed: d.placed,
    catalog: Object.fromEntries(ITEMS.map(i => [i.id, { emoji: i.emoji, name: i.name }])),
    parkLevel: d.parkLevel,
  });
}
// 每分鐘依時間更新飽足 / 心情，並把心情狀態傳給場景
setInterval(() => { if (state.game) { state.game.decayStats(); syncEngine(); } }, 60000);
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
  const g=state.game,d=g.data, active=DOGS.find(x=>x.id===d.activeDog)||DOGS[0];
  return `<main class="game-shell"><header class="game-top"><a class="game-logo" href="#" data-nav="home"><span>🐾</span><span><b>汪汪樂園</b><small>我的狗狗小鎮</small></span></a><div class="player-stats"><span class="stat-pill">🪙 ${d.coins.toLocaleString()}</span><span class="stat-pill">⭐ Lv.${d.level}</span><button class="avatar-pill" id="profile-btn">${esc(d.nickname)} ▾</button></div></header><div class="level-strip"><div class="level-copy"><b>Lv.${d.level} 樂園小主人</b><span>${d.xp} / ${d.level*100} EXP</span></div><div class="xp-track"><i style="width:${Math.min(100,d.xp/(d.level*100)*100)}%"></i></div></div><nav class="game-nav">${[['home','🏡','樂園'],['dogs','🐶','狗狗圖鑑'],['shop','🛍️','商店'],['decorate','🎨','自由裝潢'],['tasks','📋','每日任務']].map(([id,ico,label])=>`<button data-nav="${id}" class="nav-btn ${g.view===id?'active':''}"><span>${ico}</span>${label}</button>`).join('')}</nav>${g.notice?`<div class="game-notice">${esc(g.notice)}</div>`:''}${content}<footer class="game-footer">🐾 用愛心打造每一個狗狗的小日常 <button id="save-now">☁️ 立即儲存</button><button id="logout">登出</button></footer></main>`;
}
function renderGame(){ if(!state.game)return; const g=state.game; let content=''; if(g.view==='dogs')content=dogsView(g);else if(g.view==='shop')content=shopView(g);else if(g.view==='decorate')content=decorateView(g);else if(g.view==='tasks')content=tasksView(g);else content=homeView(g); parkEngine?.detach(); app.innerHTML=shell(content); bindGame(); }
function careView(g){
  const d=g.data, id=d.ownedDogs.includes(g.careDog)?g.careDog:d.activeDog, dog=DOGS.find(x=>x.id===id)||DOGS[0];
  const st=g.stat(id), aff=affectionInfo(st.affection), mood=moodInfo(st);
  const bar=(label,val,cls,text)=>`<div class="care-bar"><span>${label}</span><div class="care-track"><i class="${cls}" style="width:${Math.round(val)}%"></i></div><b>${text}</b></div>`;
  return `<section class="panel care-panel"><div class="panel-heading"><div><span class="eyebrow">TAKE CARE OF THEM</span><h2>照顧 ${esc(dog.name)} <small class="mood-tag">${mood.emoji} ${mood.label}</small></h2></div></div><div class="care-chips">${d.ownedDogs.map(x=>{const dd=DOGS.find(y=>y.id===x);return dd?`<button class="care-chip ${x===id?'on':''}" data-care="${x}">${dd.name}</button>`:''}).join('')}</div><div class="care-bars">${bar('🍖 飽足度',st.hunger,'hunger',Math.round(st.hunger)+'%')}${bar('💛 心情',st.mood,'mood',Math.round(st.mood)+'%')}${bar('♥ 親密度',aff.pct,'aff',`Lv.${aff.level} ${aff.title}${aff.next?`（${st.affection}/${aff.next}）`:''}`)}</div><div class="food-row">${FOODS.map(f=>`<button class="food-btn" data-feed="${f.id}" data-dog="${id}"><span>${f.emoji}</span><b>${f.name}</b><small>🪙 ${f.price}・飽足 +${f.hunger}</small></button>`).join('')}</div><p class="care-tip">小提醒：點一點樂園裡的狗狗可以摸摸牠（每天最多增加 30 點親密度），也試試放噴水池、狗狗屋讓牠們自己玩！</p></section>`;
}
function homeView(g){const d=g.data, dog=DOGS.find(x=>x.id===d.activeDog)||DOGS[0], placed=d.placed.length, lv=PARK_LEVELS[d.parkLevel], next=g.nextParkLevel, mood=moodInfo(g.stat(dog.id));return `<section class="welcome-banner"><div><span class="eyebrow">WELCOME TO YOUR LITTLE PARK</span><h1>嗨，${esc(d.nickname)}！</h1><p>今天也和狗狗們一起創造快樂回憶吧。</p><div class="banner-chips"><span>🐶 ${d.ownedDogs.length} 隻狗狗</span><span>🌷 ${placed} / ${lv.maxItems} 件裝飾</span><span>🏡 ${lv.name}</span></div></div><div class="banner-dog">${dog.emoji}</div><div class="banner-sparkle">✦</div></section><section class="home-grid"><article class="panel park-panel"><div class="panel-heading"><div><span class="eyebrow">YOUR HAPPY PLACE</span><h2>今日樂園</h2></div><button class="soft-btn" data-nav="decorate">整理樂園 ↗</button></div><div class="park-scene level-${d.parkLevel}"><div class="scene-sun">☀️</div><div class="scene-cloud">☁️</div><div class="scene-path"></div><div class="scene-grass"></div><div class="scene-sign">${esc(d.nickname)} 的小鎮</div></div><div class="park-actions"><button class="play-btn" id="play-dog">🎾 和 ${dog.name} 玩耍 <small>+25 金幣・+15 EXP・丟球遊戲</small></button>${next?`<button class="expand-btn" id="expand-park">🏡 擴建為「${next.name}」 <small>Lv.${next.needLevel}・${next.cost} 金幣</small></button>`:''}</div></article><aside class="panel buddy-panel"><span class="eyebrow">YOUR BEST BUDDY</span><h2>今日陪伴</h2><div class="buddy-art">${dog.emoji}</div><h3>${dog.name}</h3><p>${dog.breed}・${dog.rarity}</p><p class="buddy-mood">${mood.emoji} ${mood.label}</p><div class="buddy-note">「汪！今天要一起玩什麼呢？」</div><button class="outline-btn" data-nav="dogs">看看我的狗狗</button></aside></section>${careView(g)}<section class="quick-grid"><button class="quick-card" data-nav="dogs"><span>🐕</span><b>狗狗圖鑑</b><small>收集 12 種可愛狗狗</small></button><button class="quick-card" data-nav="shop"><span>🛍️</span><b>樂園商店</b><small>添購喜歡的家具與玩具</small></button><button class="quick-card" data-nav="decorate"><span>🎨</span><b>自由裝潢</b><small>打造獨一無二的小鎮</small></button><button class="quick-card" data-nav="tasks"><span>🎁</span><b>每日任務</b><small>完成任務領取獎勵</small></button></section>`;}
function dogsView(g){const d=g.data;return `<section class="page-heading"><div><span class="eyebrow">MEET YOUR LITTLE FRIENDS</span><h1>狗狗圖鑑</h1><p>每一位新朋友，都會為樂園帶來更多歡笑。</p></div><div class="collection-count">🐾 ${d.ownedDogs.length} / ${DOGS.length} 已收集</div></section><div class="dog-grid">${DOGS.map(dog=>{const owned=d.ownedDogs.includes(dog.id),active=d.activeDog===dog.id,locked=d.level<(dog.price>=450?4:dog.price>=260?2:1);return `<article class="dog-card ${owned?'owned':''}"><div class="dog-card-top"><span class="rarity ${dog.rarity}">${dog.rarity}</span>${owned?'<span class="owned-tag">✓ 已領養</span>':''}</div><div class="dog-portrait" style="--dog-color:${dog.color}">${dog.emoji}</div><h3>${dog.name}</h3><b class="dog-breed">${dog.breed}</b>${owned?`<div class="aff-line">♥ Lv.${affectionInfo(g.stat(dog.id).affection).level} ${affectionInfo(g.stat(dog.id).affection).title}</div>`:''}<p>${dog.bio}</p>${owned?(active?'<button class="dog-action selected" disabled>正在陪伴你</button>':`<button class="dog-action" data-active="${dog.id}">選擇陪伴</button>`):`<button class="dog-action adopt" data-adopt="${dog.id}" ${locked?'disabled':''}>${locked?'🔒 Lv. 解鎖':`🪙 ${dog.price} 領養`}</button>`}</article>`}).join('')}</div>`;}
function shopView(g){return `<section class="page-heading"><div><span class="eyebrow">A LITTLE SHOP FULL OF JOY</span><h1>樂園商店</h1><p>用努力賺來的金幣，替樂園添購新家具吧！</p></div><div class="collection-count">🪙 ${g.data.coins} 金幣</div></section><div class="shop-grid">${ITEMS.map(it=>`<article class="shop-card"><div class="shop-emoji">${it.emoji}</div><span class="shop-type">${it.type}</span><h3>${it.name}</h3><p>${it.desc}</p><div class="shop-bottom"><b>🪙 ${it.price}</b><button data-buy="${it.id}">購買</button></div><small>背包持有：${g.data.inventory[it.id]||0}</small></article>`).join('')}</div>`;}
function decorateView(g){const d=g.data, lv=PARK_LEVELS[d.parkLevel], inv=ITEMS.filter(it=>(d.inventory[it.id]||0)>0), sel=ITEMS.find(i=>i.id===g.selectedItem);return `<section class="page-heading"><div><span class="eyebrow">MAKE IT YOUR OWN</span><h1>自由裝潢</h1><p>選一件裝飾，點樂園空地就能放；拖曳可以移動，輕點物品可以收回。</p></div><div class="collection-count">🌷 已佈置 ${d.placed.length} / ${lv.maxItems} 件</div></section><div class="decorate-layout"><section class="panel decorate-panel"><div class="panel-heading"><h2>我的樂園・${lv.name}</h2><span class="small-hint">狗狗也會自己使用設施喔</span></div><div class="park-scene edit level-${d.parkLevel}"><div class="scene-sun">☀️</div><div class="scene-cloud">☁️</div><div class="scene-path"></div><div class="scene-grass"></div></div><div class="selected-hint" id="selected-hint">${sel?`已選擇「${sel.name}」，點樂園空地放置（可連續放置）。`:'先從右側背包選擇一件裝飾，再點樂園空地。'}</div></section><aside class="panel inventory-panel"><div class="panel-heading"><h2>裝飾背包</h2><span>🎒</span></div>${inv.length?inv.map(it=>`<div class="inventory-row"><span>${it.emoji}</span><div><b>${it.name}</b><small>持有 ${d.inventory[it.id]} 件${FAC_HINT[it.id]?`・${FAC_HINT[it.id]}`:''}</small></div><button data-place-select="${it.id}" class="${g.selectedItem===it.id?'chosen':''}">${g.selectedItem===it.id?'取消':'選擇'}</button></div>`).join(''):'<div class="empty-inventory">🎁<b>背包還空空的</b><small>去商店買些喜歡的裝飾吧！</small><button class="soft-btn" data-nav="shop">前往商店</button></div>'}</aside></div>`;}
const FAC_HINT={house:'狗狗會進去睡覺',tent:'狗狗會進去睡覺',fountain:'狗狗會來喝水',bench:'狗狗會來坐',tree:'狗狗會在樹蔭休息',ball:'狗狗會來玩',bone:'狗狗會來啃',flower:'狗狗會來聞香'};
function tasksView(g){return `<section class="page-heading"><div><span class="eyebrow">A NEW DAY, A NEW ADVENTURE</span><h1>每日任務</h1><p>完成小小挑戰，讓狗狗小鎮每天都更熱鬧！</p></div><div class="collection-count">🎁 每日更新</div></section><div class="task-list">${g.tasks.map(t=>{const progress=g.data.taskProgress[t.id]||0,claimed=g.data.claimedTasks.includes(t.id),done=progress>=t.target;return `<article class="task-card"><div class="task-icon">${({adopt:'🐶',buy:'🛍️',decorate:'🎨',feed1:'🍖',pet5:'💕'})[t.id]||'🎾'}</div><div class="task-info"><h3>${t.title}</h3><p>${t.desc}</p><div class="task-progress"><span style="width:${Math.min(100,progress/t.target*100)}%"></span></div><small>${Math.min(progress,t.target)} / ${t.target}</small></div><div class="task-reward"><b>🪙 ${t.reward}</b><small>⭐ ${t.xp} EXP</small><button data-claim="${t.id}" ${!done||claimed?'disabled':''}>${claimed?'已領取':done?'領取獎勵':'進行中'}</button></div></article>`}).join('')}</div>`;}
function bindGame(){const g=state.game;
  document.querySelectorAll('[data-nav]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();g.view=b.dataset.nav;g.notice='';renderGame();}));
  document.querySelector('#play-dog')?.addEventListener('click',()=>{if(g.play())parkEngine?.cheer(g.data.activeDog);});
  document.querySelector('#expand-park')?.addEventListener('click',()=>g.expandPark());
  document.querySelectorAll('[data-adopt]').forEach(b=>b.addEventListener('click',()=>g.adopt(b.dataset.adopt)));
  document.querySelectorAll('[data-active]').forEach(b=>b.addEventListener('click',()=>g.setActiveDog(b.dataset.active)));
  document.querySelectorAll('[data-buy]').forEach(b=>b.addEventListener('click',()=>g.buy(b.dataset.buy)));
  document.querySelectorAll('[data-claim]').forEach(b=>b.addEventListener('click',()=>g.claimTask(b.dataset.claim)));
  document.querySelectorAll('[data-care]').forEach(b=>b.addEventListener('click',()=>{g.careDog=b.dataset.care;renderGame();}));
  document.querySelectorAll('[data-feed]').forEach(b=>b.addEventListener('click',()=>{const food=FOODS.find(f=>f.id===b.dataset.feed);if(food&&g.feed(b.dataset.dog,food.id))parkEngine?.feedDog(b.dataset.dog,food.emoji);}));
  document.querySelectorAll('[data-place-select]').forEach(b=>b.addEventListener('click',()=>{g.selectedItem=g.selectedItem===b.dataset.placeSelect?null:b.dataset.placeSelect;renderGame();}));
  document.querySelector('#save-now')?.addEventListener('click',()=>g.save());
  document.querySelector('#logout')?.addEventListener('click',handleLogout);
  document.querySelector('#profile-btn')?.addEventListener('click',editNickname);
  const park=document.querySelector('.park-scene');
  if(park){
    parkEngine??=createParkEngine(engineHooks);
    parkEngine.attach(park);
    syncEngine();
    const editing=g.view==='decorate', sel=ITEMS.find(i=>i.id===g.selectedItem);
    parkEngine.setEdit(editing?{
      enabled:true, selectedId:sel?.id||null, emoji:sel?.emoji||'',
      onPlace:(id,x,y)=>setTimeout(()=>g.placeAt(id,x,y),0),
      onMove:(key,x,y)=>g.moveItem(key,x,y),
      onRemove:key=>setTimeout(()=>g.removePlaced(key),0),
    }:null);
  }
}
async function editNickname(){const g=state.game;const value=prompt('請輸入新的遊戲暱稱（最多 24 個字）：',g.data.nickname);if(value===null)return;const clean=value.trim();if(!clean||clean.length>24)return alert('暱稱不可空白，且最多 24 個字。');try{if(typeof auth.updateUser==='function'){const r=await auth.updateUser({name:clean});if(r?.error)throw r.error;}g.data.nickname=clean;g.persist();}catch(e){alert('暱稱更新失敗：'+errMsg(e));}}
async function handleLogout(){try{await auth.signOut();}catch(e){console.warn(e);}parkEngine?.destroy();parkEngine=null;state.user=null;state.session=null;state.game=null;state.view='login';state.message='你已經登出汪汪樂園。';state.messageType='success';render();}
async function boot(){if(!auth){render();return;}try{const r=await auth.getSession();if(r?.error)throw r.error;const user=getUser(r);if(user){state.user=user;state.session=getSession(r);state.game=new ParkGame(user,()=>renderGame());render();await state.game.load();return;}}catch(e){console.warn('讀取登入狀態失敗：',e);}render();}
boot();
