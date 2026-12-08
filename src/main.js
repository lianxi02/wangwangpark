import "./style.css";
import { auth } from "./auth.js";

const app = document.querySelector("#app");

const state = {
  view: "login",
  busy: false,
  message: "",
  messageType: "info",
  user: null,
  session: null,
};

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function showMessage(message, type = "info") {
  state.message = message;
  state.messageType = type;
  render();
}

function setBusy(value) {
  state.busy = value;
  render();
}

function getUserFromResult(result) {
  return result?.data?.user ?? result?.user ?? null;
}

function getSessionFromResult(result) {
  return result?.data?.session ?? result?.session ?? null;
}

function messageFromError(error) {
  return error?.message || error?.error?.message || "發生錯誤，請稍後再試。";
}

function authReady() {
  if (!auth) {
    showMessage("尚未設定 Neon Auth URL。請先依照 README 設定 .env 檔案。", "error");
    return false;
  }
  return true;
}

function render() {
  if (state.user) {
    renderPark();
    return;
  }
  renderAuth();
}

function renderAuth() {
  const isRegister = state.view === "register";
  const isReset = state.view === "reset";
  const title = isRegister ? "加入汪汪樂園" : isReset ? "重設密碼" : "歡迎回到汪汪樂園";
  const subtitle = isRegister
    ? "建立帳號，開始打造你的狗狗小鎮"
    : isReset
      ? "輸入註冊信箱，我們會寄送重設密碼的指示"
      : "登入後，繼續照顧你的狗狗朋友";

  app.innerHTML = `
    <main class="auth-shell">
      <section class="hero-panel">
        <div class="sun"></div>
        <div class="brand-mark">🐾</div>
        <p class="eyebrow">A LITTLE WORLD FULL OF PAWS</p>
        <h1>汪汪樂園</h1>
        <p class="hero-copy">每一隻狗狗，都有一個幸福的小天地。</p>
        <div class="dog-scene" aria-label="可愛狗狗插圖">
          <div class="cloud cloud-one"></div><div class="cloud cloud-two"></div>
          <div class="hill hill-back"></div><div class="hill hill-front"></div>
          <div class="dog dog-corgi"><span class="ear left"></span><span class="ear right"></span><span class="face"></span><span class="eye e1"></span><span class="eye e2"></span><span class="nose"></span><span class="cheek c1"></span><span class="cheek c2"></span></div>
          <div class="dog dog-shiba"><span class="ear left"></span><span class="ear right"></span><span class="face"></span><span class="eye e1"></span><span class="eye e2"></span><span class="nose"></span><span class="cheek c1"></span><span class="cheek c2"></span></div>
          <div class="flower f1">✿</div><div class="flower f2">✿</div><div class="flower f3">✿</div>
        </div>
        <div class="hero-foot"><span>🌷</span> 收集狗狗・裝飾樂園・創造回憶 <span>🌷</span></div>
      </section>

      <section class="form-panel">
        <div class="mobile-brand">🐾 汪汪樂園</div>
        <div class="form-card">
          <div class="form-heading">
            <span class="tiny-paw">🐾</span>
            <h2>${title}</h2>
            <p>${subtitle}</p>
          </div>

          ${state.message ? `<div class="notice ${state.messageType}">${escapeHtml(state.message)}</div>` : ""}

          ${isReset ? `
            <form id="reset-form" class="form-stack">
              <label>Email 信箱<input name="email" type="email" placeholder="you@example.com" autocomplete="email" required /></label>
              <button class="primary-btn" type="submit" ${state.busy ? "disabled" : ""}>${state.busy ? "處理中…" : "寄送重設密碼信"}</button>
            </form>
            <button class="text-btn" data-view="login">返回登入</button>
          ` : `
            <button class="google-btn" id="google-login" ${state.busy ? "disabled" : ""}>
              <span class="google-g">G</span> 使用 Google 帳號繼續
            </button>
            <div class="or-divider"><span>或使用 Email</span></div>
            <form id="auth-form" class="form-stack">
              ${isRegister ? `<label>遊戲暱稱<input name="nickname" type="text" placeholder="例如：奶油小隊長" maxlength="24" autocomplete="nickname" required /></label>` : ""}
              <label>Email 信箱<input name="email" type="email" placeholder="you@example.com" autocomplete="email" required /></label>
              <label>密碼<input name="password" type="password" placeholder="至少 8 個字元" minlength="8" autocomplete="${isRegister ? "new-password" : "current-password"}" required /></label>
              <button class="primary-btn" type="submit" ${state.busy ? "disabled" : ""}>${state.busy ? "處理中…" : isRegister ? "建立我的帳號" : "登入汪汪樂園"}</button>
            </form>
            ${!isRegister ? `<button class="text-btn forgot-btn" data-view="reset">忘記密碼？</button>` : ""}
            <div class="switch-line">
              ${isRegister ? "已經有帳號了嗎？" : "還沒有帳號嗎？"}
              <button class="text-btn inline" data-view="${isRegister ? "login" : "register"}">${isRegister ? "返回登入" : "立即註冊"}</button>
            </div>
          `}
          <p class="terms">繼續使用即表示你同意遊戲服務條款與隱私政策。</p>
        </div>
        <footer>© 2026 汪汪樂園 · Made with ♡ for dog lovers</footer>
      </section>
    </main>
  `;

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      state.view = button.dataset.view;
      state.message = "";
      render();
    });
  });

  document.querySelector("#google-login")?.addEventListener("click", handleGoogle);
  document.querySelector("#auth-form")?.addEventListener("submit", handleEmailAuth);
  document.querySelector("#reset-form")?.addEventListener("submit", handlePasswordReset);
}

async function handleEmailAuth(event) {
  event.preventDefault();
  if (!authReady()) return;
  const form = new FormData(event.currentTarget);
  const email = String(form.get("email") || "").trim();
  const password = String(form.get("password") || "");
  const isRegister = state.view === "register";
  const nickname = String(form.get("nickname") || "").trim();

  try {
    setBusy(true);
    state.message = "";
    let result;
    if (isRegister) {
      result = await auth.signUp.email({ email, password, name: nickname });
    } else {
      result = await auth.signIn.email({ email, password });
    }

    if (result?.error) throw result.error;
    const user = getUserFromResult(result);
    const session = getSessionFromResult(result);

    if (user) {
      state.user = user;
      state.session = session;
      state.message = "";
      render();
    } else if (isRegister) {
      state.view = "login";
      showMessage("註冊資料已送出！如果 Neon 有啟用 Email 驗證，請先到信箱完成驗證，再回來登入。", "success");
    } else {
      showMessage("登入請求已送出，但尚未取得使用者工作階段。請確認 Email 驗證設定或重新登入。", "error");
    }
  } catch (error) {
    showMessage(messageFromError(error), "error");
  } finally {
    state.busy = false;
  }
}

async function handleGoogle() {
  if (!authReady()) return;
  try {
    setBusy(true);
    const result = await auth.signIn.social({
      provider: "google",
      callbackURL: window.location.origin
    });
    if (result?.error) throw result.error;
  } catch (error) {
    showMessage(messageFromError(error), "error");
    state.busy = false;
  }
}

async function handlePasswordReset(event) {
  event.preventDefault();
  if (!authReady()) return;
  const form = new FormData(event.currentTarget);
  const email = String(form.get("email") || "").trim();
  try {
    setBusy(true);
    // Neon Auth Better Auth client exposes requestPasswordReset when password reset is enabled.
    if (typeof auth.requestPasswordReset !== "function") {
      throw new Error("目前這個 Neon Auth 設定尚未開啟密碼重設功能。請先在 Neon Auth 設定中確認 Email／密碼與密碼重設功能。");
    }
    const result = await auth.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/reset-password`
    });
    if (result?.error) throw result.error;
    showMessage("如果這個信箱已註冊，Neon 會寄送密碼重設指示。請檢查收件匣及垃圾郵件。", "success");
  } catch (error) {
    showMessage(messageFromError(error), "error");
  } finally {
    state.busy = false;
  }
}

function renderPark() {
  const userName = state.user?.name || state.user?.email?.split("@")[0] || "狗狗朋友";
  app.innerHTML = `
    <main class="park-shell">
      <header class="park-header">
        <div class="park-brand"><span>🐾</span><div><strong>汪汪樂園</strong><small>你的專屬狗狗小鎮</small></div></div>
        <div class="user-chip"><span class="avatar">🐶</span><span>${escapeHtml(userName)}</span><button id="edit-nickname" class="logout-btn">改暱稱</button><button id="logout" class="logout-btn">登出</button></div>
      </header>
      <section class="welcome-card">
        <div><p class="eyebrow">WELCOME HOME</p><h1>嗨，${escapeHtml(userName)}！</h1><p>歡迎回到你的狗狗小鎮。準備好和狗狗們一起玩了嗎？</p><div class="phase-tag">第一階段：帳號系統已登入</div></div>
        <div class="welcome-dog">🐕‍🦺</div>
        <div class="sparkle s1">✦</div><div class="sparkle s2">✧</div>
      </section>
      <section class="coming-section">
        <div class="section-title"><div><span class="eyebrow">YOUR LITTLE WORLD</span><h2>樂園準備中</h2></div><span class="paw-bubble">🐾</span></div>
        <div class="feature-grid">
          <article class="feature-card"><div class="feature-icon pink">🐶</div><h3>狗狗圖鑑</h3><p>認識不同品種，收集可愛狗狗。</p><span>第二階段開放</span></article>
          <article class="feature-card"><div class="feature-icon green">🌳</div><h3>自由裝潢</h3><p>打造屬於你的夢幻狗狗樂園。</p><span>第二階段開放</span></article>
          <article class="feature-card"><div class="feature-icon yellow">🏡</div><h3>樂園擴建</h3><p>解鎖新區域，讓小鎮越來越熱鬧。</p><span>第二階段開放</span></article>
        </div>
      </section>
      <footer class="park-footer">🐾 每一個美好的小鎮，都從一個帳號開始。</footer>
    </main>
  `;
  document.querySelector("#logout").addEventListener("click", handleLogout);
  document.querySelector("#edit-nickname").addEventListener("click", handleEditNickname);
}

async function handleEditNickname() {
  const currentName = state.user?.name || "";
  const nickname = window.prompt("請輸入新的遊戲暱稱（最多 24 個字）：", currentName);
  if (nickname === null) return;
  const cleanName = nickname.trim();
  if (!cleanName || cleanName.length > 24) {
    window.alert("暱稱不可空白，且最多 24 個字。");
    return;
  }
  try {
    if (typeof auth.updateUser !== "function") {
      throw new Error("目前載入的 Neon Auth SDK 未提供 updateUser 方法，請確認套件版本。");
    }
    const result = await auth.updateUser({ name: cleanName });
    if (result?.error) throw result.error;
    const refreshed = await auth.getSession();
    state.user = getUserFromResult(refreshed) || { ...state.user, name: cleanName };
    state.session = getSessionFromResult(refreshed);
    render();
  } catch (error) {
    window.alert("暱稱更新失敗：" + messageFromError(error));
  }
}

async function handleLogout() {
  try {
    await auth.signOut();
  } catch (error) {
    showMessage(messageFromError(error), "error");
  }
  state.user = null;
  state.session = null;
  state.view = "login";
  state.message = "你已經登出汪汪樂園。";
  state.messageType = "success";
  render();
}

async function boot() {
  if (!auth) {
    render();
    return;
  }
  try {
    const result = await auth.getSession();
    if (result?.error) throw result.error;
    const user = getUserFromResult(result);
    if (user) {
      state.user = user;
      state.session = getSessionFromResult(result);
    }
  } catch (error) {
    console.warn("讀取登入狀態失敗：", error);
  }
  render();
}

boot();
