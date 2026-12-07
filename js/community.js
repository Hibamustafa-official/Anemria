/* ==========================================================
   Anemria - community.js  (Strict Real Backend API + Socket.IO)
   ========================================================== */

const $ = id => document.getElementById(id);
const tpl = id => $(id).content.firstElementChild.cloneNode(true);
const HINT = $("dmHint");
const TOKEN_KEY = "anemria_token";
const USER_KEY = "anemria_user";

let me = null;
let polls = [];
let people = [];
let incomingReqs = [];
let sentReqs = [];
let friendsList = [];
let messagesByFriend = {};

let typeFilter = "All", mineOnly = false, chatWith = null;
let authMode = "login";

const myId = () => me ? String(me.id || me._id) : null;
const fmt = n => n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
const isFriendId = id => friendsList.some(f => String(f._id) === String(id));
const findSentReq = id => sentReqs.find(r => String((r.receiver && r.receiver._id) || r.receiver) === String(id));
const findIncomingReq = id => incomingReqs.find(r => String((r.sender && r.sender._id) || r.sender) === String(id));
const findFriendObj = id => friendsList.find(f => String(f._id) === String(id));

/* ===== ANEMRIA POP-UP NOTIFICATION ===== */
let toastTimer = null;
function removeAnemriaToast() {
  clearTimeout(toastTimer);
  const el = document.getElementById("anemria-toast");
  if (el) el.remove();
}

function showAnemriaToast(title, bodyText, opts = {}) {
  let box = document.getElementById("anemria-toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "anemria-toast";
    box.style.cssText =
      "position:fixed;top:16px;right:16px;z-index:9999;max-width:340px;" +
      "background:#18142b;color:#fff;border:1px solid rgba(255,255,255,0.18);" +
      "border-radius:12px;padding:12px 14px;box-shadow:0 10px 30px rgba(0,0,0,0.45);" +
      "font-family:Poppins,sans-serif;";
    document.body.appendChild(box);
  }

  const hasActions = Boolean(opts.onAccept || opts.onReject);
  box.innerHTML =
    `<div style="display:flex;gap:10px;align-items:flex-start;">` +
    `<div style="flex:1;">` +
    `<div style="font-weight:700;font-size:13px;color:#ff79c6;">Anemria</div>` +
    `<div style="font-weight:600;font-size:13px;margin-top:2px;">${title}</div>` +
    (bodyText ? `<div style="font-size:12px;opacity:0.85;margin-top:2px;">${bodyText}</div>` : "") +
    `</div>` +
    `<button type="button" class="toast-close" aria-label="Close" style="background:none;border:none;color:#fff;font-size:16px;cursor:pointer;line-height:1;">&times;</button>` +
    `</div>` +
    (hasActions
      ? `<div style="display:flex;gap:8px;margin-top:10px;justify-content:flex-end;">` +
        (opts.onAccept ? `<button type="button" class="btn go small toast-accept">Accept</button>` : "") +
        (opts.onReject ? `<button type="button" class="btn small toast-reject">Reject</button>` : "") +
        `</div>`
      : "");

  box.querySelector(".toast-close").onclick = removeAnemriaToast;
  if (opts.onAccept && box.querySelector(".toast-accept")) {
    box.querySelector(".toast-accept").onclick = async () => { removeAnemriaToast(); await opts.onAccept(); };
  }
  if (opts.onReject && box.querySelector(".toast-reject")) {
    box.querySelector(".toast-reject").onclick = async () => { removeAnemriaToast(); await opts.onReject(); };
  }

  clearTimeout(toastTimer);
  toastTimer = setTimeout(removeAnemriaToast, hasActions ? 8000 : 4500);
}

/* ===== SOCKET.IO CLIENT ===== */
const socket = typeof io !== "undefined" ? io("http://localhost:5000", { reconnectionAttempts: 3, timeout: 3000 }) : null;

function joinSocketRoom() {
  if (socket && socket.connected && me && myId()) {
    socket.emit("join_user", myId());
  }
}

if (socket) {
  socket.on("connect", joinSocketRoom);
  socket.on("new_private_message", (payload) => {
    if (!payload || !payload.message) return;
    const msg = payload.message;
    const senderId = String(msg.sender);
    messagesByFriend[senderId] = messagesByFriend[senderId] || [];
    if (!messagesByFriend[senderId].some(m => String(m._id) === String(msg._id))) {
      messagesByFriend[senderId].push(msg);
    }
    renderChats();
    if (String(chatWith) === senderId) renderDM();
  });
  socket.on("new_friend_request", async (payload) => {
    if (!me) return;
    await loadSocialFromBackend();
    renderAll();
    const who = (payload && payload.senderName) || "Someone";
    const why = payload && payload.anime ? `Wants to talk about ${payload.anime}` : "Sent you a friend request";
    const reqObj = payload && payload.senderId ? findIncomingReq(payload.senderId) : incomingReqs[0];
    showAnemriaToast(
      `${who} sent a request`,
      `${why} — you can Accept or Reject here or in Friends tab.`,
      reqObj ? { onAccept: () => acceptReqById(reqObj._id), onReject: () => rejectReqById(reqObj._id) } : {}
    );
  });
}

/* ===== 1. PICTURES (DP) ===== */
function fileToDp(file) {
  return new Promise(resolve => {
    if (!file || !file.type.startsWith("image/") || file.size > 8 * 1024 * 1024) return resolve(null);
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const S = 128, c = document.createElement("canvas"); c.width = c.height = S;
      const side = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

function fillAv(el, name, dp) {
  if (!el) return;
  el.textContent = "";
  if (dp) {
    const im = document.createElement("img");
    im.alt = name || "";
    im.src = dp;
    im.onerror = () => {
      im.remove();
      el.textContent = (name || "?")[0].toUpperCase();
    };
    el.appendChild(im);
  } else {
    el.textContent = (name || "?")[0].toUpperCase();
  }
}

/* ===== 2. TABS, PAGE TEXT AND STATS ===== */
const TABS = ["polls", "friends", "messages"];
const TAB_TEXT = {
  polls: "Vote in polls, add friends who love the same anime, and chat with them.",
  friends: "Your friends and the requests waiting for you.",
  messages: "Chat with your anime friends."
};

function showTab(name) {
  TABS.forEach(t => {
    $("tab-" + t).setAttribute("aria-selected", t === name);
    $("panel-" + t).hidden = t !== name;
  });
  $("pageSub").textContent = TAB_TEXT[name];
  $("statsPolls").hidden = name !== "polls";
  $("statsFriends").hidden = name !== "friends";
}
TABS.forEach(t => { $("tab-" + t).onclick = () => showTab(t); });

function renderStats() {
  const votes = polls.reduce((n, p) => n + (p.totalVotes || 0), 0);
  $("stPolls").textContent = fmt(polls.length);
  $("stVotes").textContent = fmt(votes);
  $("stMembers").textContent = fmt(me ? people.length + 1 : people.length);
  $("stFriends").textContent = me ? friendsList.length : 0;
  $("stRequests").textContent = me ? incomingReqs.length : 0;
}

/* ===== 3. REAL LOGIN / SIGN UP / OTP / FORGOT PASSWORD ===== */
function resetPasswordEyes() {
  if ($("authPass")) {
    $("authPass").type = "password";
    if ($("togglePass")) {
      $("togglePass").setAttribute("aria-pressed", "false");
      $("togglePass").setAttribute("aria-label", "Show password");
    }
  }
  if ($("authNewPass")) {
    $("authNewPass").type = "password";
    if ($("toggleNewPass")) {
      $("toggleNewPass").setAttribute("aria-pressed", "false");
      $("toggleNewPass").setAttribute("aria-label", "Show new password");
    }
  }
}

function setAuthMode(mode, keepEmail = false) {
  authMode = mode;
  const isLogin = mode === "login";
  const isSignup = mode === "signup";
  const isVerify = mode === "verify_signup";
  const isForgotSend = mode === "forgot_send";
  const isForgotReset = mode === "forgot_reset";

  if ($("goLogin")) $("goLogin").setAttribute("aria-pressed", String(isLogin || isForgotSend || isForgotReset));
  if ($("goSignup")) $("goSignup").setAttribute("aria-pressed", String(isSignup || isVerify));

  if ($("usernameRow")) $("usernameRow").hidden = !isSignup;
  if ($("emailRow")) $("emailRow").hidden = false;
  if ($("passwordRow")) $("passwordRow").hidden = !(isLogin || isSignup);
  if ($("otpRow")) $("otpRow").hidden = !(isVerify || isForgotReset);
  if ($("newPasswordRow")) $("newPasswordRow").hidden = !isForgotReset;
  if ($("dpRow")) $("dpRow").hidden = !isSignup;

  if ($("authUser")) $("authUser").required = isSignup;
  if ($("authEmail")) {
    $("authEmail").required = true;
    $("authEmail").readOnly = false;
    if (!keepEmail) $("authEmail").value = "";
  }
  if ($("authPass")) {
    $("authPass").required = isLogin || isSignup;
    $("authPass").autocomplete = isSignup ? "new-password" : "current-password";
  }
  if ($("authOtp")) $("authOtp").required = isVerify || isForgotReset;
  if ($("authNewPass")) $("authNewPass").required = isForgotReset;

  if ($("forgotPassBtn")) $("forgotPassBtn").hidden = !isLogin;
  if ($("verifyEmailLinkBtn")) $("verifyEmailLinkBtn").hidden = !isLogin;
  if ($("resendOtpBtn")) $("resendOtpBtn").hidden = !(isVerify || isForgotReset);

  if ($("authSubmit")) {
    if (isLogin) $("authSubmit").textContent = "Log in";
    else if (isSignup) $("authSubmit").textContent = "Send code";
    else if (isVerify) $("authSubmit").textContent = "Verify email";
    else if (isForgotSend) $("authSubmit").textContent = "Send reset code";
    else if (isForgotReset) $("authSubmit").textContent = "Reset password";
  }

  if ($("authNote")) $("authNote").textContent = "";
  resetPasswordEyes();
}

function openAuth(asSignup = false, presetEmail = "", startMode = null) {
  $("authForm").reset();
  const targetMode = startMode || (asSignup ? "signup" : "login");
  setAuthMode(targetMode, false);
  if (presetEmail && $("authEmail")) {
    $("authEmail").value = presetEmail;
  }
  $("authDlg").showModal();
}
window.openLogin = () => openAuth(false);

if ($("togglePass") && $("authPass")) {
  $("togglePass").onclick = () => {
    const show = $("authPass").type === "password";
    $("authPass").type = show ? "text" : "password";
    $("togglePass").setAttribute("aria-pressed", String(show));
    $("togglePass").setAttribute("aria-label", show ? "Hide password" : "Show password");
  };
}

if ($("toggleNewPass") && $("authNewPass")) {
  $("toggleNewPass").onclick = () => {
    const show = $("authNewPass").type === "password";
    $("authNewPass").type = show ? "text" : "password";
    $("toggleNewPass").setAttribute("aria-pressed", String(show));
    $("toggleNewPass").setAttribute("aria-label", show ? "Hide new password" : "Show new password");
  };
}

function needLogin() {
  if (me) return false;
  openAuth(false);
  return true;
}

function clearAuthStorage() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch (e) {}
  me = null;
  people = [];
  incomingReqs = [];
  sentReqs = [];
  friendsList = [];
  messagesByFriend = {};
  chatWith = null;
  mineOnly = false;
}

$("goLogin").onclick = () => setAuthMode("login", false);
$("goSignup").onclick = () => setAuthMode("signup", false);
$("authCancel").onclick = () => {
  resetPasswordEyes();
  $("authDlg").close();
};

if ($("forgotPassBtn")) {
  $("forgotPassBtn").onclick = () => {
    const currentEmail = ($("authEmail") && $("authEmail").value.trim()) || "";
    setAuthMode("forgot_send", true);
    if (currentEmail && $("authEmail")) $("authEmail").value = currentEmail;
    if ($("authNote")) $("authNote").textContent = "Enter your account email to receive a 6-digit reset code.";
  };
}

if ($("verifyEmailLinkBtn")) {
  $("verifyEmailLinkBtn").onclick = () => {
    const currentEmail = ($("authEmail") && $("authEmail").value.trim()) || "";
    setAuthMode("verify_signup", true);
    if (currentEmail && $("authEmail")) $("authEmail").value = currentEmail;
    if ($("authNote")) {
      $("authNote").textContent = "Enter your email and 6-digit code, or click Resend code.";
    }
  };
}

if ($("resendOtpBtn")) {
  $("resendOtpBtn").onclick = async () => {
    const email = ($("authEmail") && $("authEmail").value.trim().toLowerCase()) || "";
    const note = $("authNote");
    if (!email) {
      if (note) note.textContent = "Enter your email first.";
      return;
    }

    const endpoint = authMode === "forgot_reset" ? "/auth/forgot-password" : "/auth/resend-otp";
    if (note) note.textContent = "Sending new code...";

    try {
      const res = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify({ email })
      });
      if (note) note.textContent = res.message || "A new 6-digit code has been sent to your email.";
      if ($("authOtp")) $("authOtp").focus();
    } catch (err) {
      if (note) note.textContent = err.message || "Could not resend code.";
    }
  };
}

async function completeLoginSession(token, backendUser, pendingDp) {
  localStorage.setItem(TOKEN_KEY, token);
  let userObj = {
    id: backendUser.id || backendUser._id,
    username: backendUser.username,
    email: backendUser.email,
    profilePicture: backendUser.profilePicture || "",
    bio: backendUser.bio || ""
  };

  if (pendingDp) {
    try {
      const updated = await apiRequest("/profile/me", {
        method: "PUT",
        body: JSON.stringify({ profilePicture: pendingDp })
      });
      if (updated && updated.user) {
        userObj.profilePicture = updated.user.profilePicture || pendingDp;
      }
    } catch (e) {}
  }

  me = userObj;
  localStorage.setItem(USER_KEY, JSON.stringify(userObj));
  joinSocketRoom();
  if (window.updateHeaderAuth) window.updateHeaderAuth();
  resetPasswordEyes();
  $("authDlg").close();
  await refreshFromBackend();
  applyPending();
}

let pendingSignupDp = null;

$("authForm").onsubmit = async e => {
  e.preventDefault();
  const note = $("authNote");
  note.textContent = "";

  const email = ($("authEmail").value || "").trim().toLowerCase();
  const password = ($("authPass").value || "");
  const username = ($("authUser").value || "").trim();
  const otp = ($("authOtp") && $("authOtp").value.trim()) || "";
  const newPassword = ($("authNewPass") && $("authNewPass").value) || "";

  try {
    if (authMode === "signup") {
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        note.textContent = "Username: 3 to 20 letters, numbers or underscore.";
        return;
      }
      pendingSignupDp = await fileToDp($("authDp").files[0]);
      const data = await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify({ username, email, password })
      });
      setAuthMode("verify_signup", true);
      if ($("authEmail")) $("authEmail").value = data.email || email;
      note.textContent = data.message || "Verification code sent to your email.";
      if ($("authOtp")) $("authOtp").focus();
      return;
    }

    if (authMode === "verify_signup") {
      const data = await apiRequest("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email, code: otp })
      });
      const dpToApply = pendingSignupDp;
      pendingSignupDp = null;
      await completeLoginSession(data.token, data.user, dpToApply);
      return;
    }

    if (authMode === "forgot_send") {
      const data = await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email })
      });
      setAuthMode("forgot_reset", true);
      if ($("authEmail")) $("authEmail").value = email;
      note.textContent = data.message || "Reset code sent to your email.";
      if ($("authOtp")) $("authOtp").focus();
      return;
    }

    if (authMode === "forgot_reset") {
      const data = await apiRequest("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code: otp, newPassword })
      });
      setAuthMode("login", true);
      if ($("authEmail")) $("authEmail").value = email;
      if ($("authPass")) $("authPass").value = "";
      note.textContent = data.message || "Password reset successful. Please log in.";
      return;
    }

    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    await completeLoginSession(data.token, data.user, null);
  } catch (err) {
    if (err && err.isNetworkError) {
      note.textContent = "Backend server is offline. Please start the backend server and try again.";
      return;
    }
    if (authMode === "login" && /verify your email/i.test(err.message || "")) {
      setAuthMode("verify_signup", true);
      if ($("authEmail")) $("authEmail").value = email;
    }
    note.textContent = err.message || "Authentication failed.";
  }
};

/* ===== 4. BACKEND DATA LOADERS ===== */
function normalizePoll(raw) {
  const uid = myId();
  const votesByUser = {};
  const optionCounts = [];
  let totalVotes = 0;

  (raw.options || []).forEach((opt, idx) => {
    const vList = Array.isArray(opt.votes) ? opt.votes : [];
    optionCounts.push(vList.length);
    totalVotes += vList.length;
    vList.forEach(voter => {
      const voterId = typeof voter === "object" ? String(voter._id || voter.id) : String(voter);
      if (uid && voterId === uid) {
        votesByUser[uid] = idx;
      }
    });
  });

  const authorObj = raw.author && typeof raw.author === "object" ? raw.author : null;
  return {
    id: String(raw._id),
    isSeed: false,
    type: raw.type || "Shonen",
    q: raw.question,
    opts: (raw.options || []).map(o => o.text),
    optionCounts,
    votesByUser,
    totalVotes,
    ownerId: authorObj ? String(authorObj._id) : String(raw.author || ""),
    byName: authorObj ? authorObj.username : "Member",
    byDp: authorObj ? (authorObj.profilePicture || "") : "",
    at: raw.createdAt ? new Date(raw.createdAt).getTime() : Date.now()
  };
}

async function loadPollsFromBackend() {
  try {
    const res = await apiRequest("/polls");
    const list = Array.isArray(res.polls) ? res.polls : [];
    polls = list.map(normalizePoll);
  } catch (e) {
    polls = [];
  }
}

async function loadSocialFromBackend() {
  const token = localStorage.getItem(TOKEN_KEY);
  const cachedRaw = localStorage.getItem(USER_KEY);

  if (!token) {
    me = null;
    return;
  }

  if (cachedRaw) {
    try {
      const parsed = JSON.parse(cachedRaw);
      if (parsed && typeof parsed === "object") {
        me = parsed;
        if (window.updateHeaderAuth) window.updateHeaderAuth();
      }
    } catch (e) {}
  }

  try {
    const profRes = await apiRequest("/profile/me");
    const u = profRes.user;
    me = {
      id: u._id,
      username: u.username,
      email: u.email,
      profilePicture: u.profilePicture || "",
      bio: u.bio || ""
    };
    localStorage.setItem(USER_KEY, JSON.stringify(me));
    joinSocketRoom();
    if (window.updateHeaderAuth) window.updateHeaderAuth();

    const [discRes, incRes, sentRes, frRes] = await Promise.all([
      apiRequest("/friends/discover"),
      apiRequest("/friends/requests/incoming"),
      apiRequest("/friends/requests/sent"),
      apiRequest("/friends")
    ]);

    people = discRes.users || [];
    incomingReqs = incRes.requests || [];
    sentReqs = sentRes.requests || [];
    friendsList = frRes.friends || [];
  } catch (e) {
    if (e && e.status === 401) {
      clearAuthStorage();
      if (window.updateHeaderAuth) window.updateHeaderAuth();
    }
  }
}

async function loadMessagesForFriend(friendId) {
  if (!me || !friendId) return;
  try {
    const res = await apiRequest(`/messages/${friendId}`);
    messagesByFriend[String(friendId)] = res.messages || [];
    await apiRequest(`/messages/${friendId}/read`, { method: "PUT" }).catch(() => {});
  } catch (e) {
    messagesByFriend[String(friendId)] = [];
  }
}

async function refreshFromBackend() {
  await loadPollsFromBackend();
  await loadSocialFromBackend();
  if (chatWith && !isFriendId(chatWith)) {
    chatWith = null;
  }
  if (chatWith) {
    await loadMessagesForFriend(chatWith);
  }
  renderAll();
}

/* ===== Live Suggestions Helper for Community Inputs ===== */
(function injectCommunitySuggestStyle() {
  if (document.getElementById("anemriaCommunitySuggestStyle")) return;
  const st = document.createElement("style");
  st.id = "anemriaCommunitySuggestStyle";
  st.textContent =
    ".anemria-suggest-box{position:absolute;top:calc(100% + 6px);left:0;right:0;z-index:999;" +
    "background:#17132b;border:1px solid rgba(255,255,255,0.16);border-radius:12px;" +
    "box-shadow:0 14px 32px rgba(0,0,0,0.45);max-height:240px;overflow-y:auto;text-align:left;}" +
    ".anemria-suggest-item{padding:8px 12px;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.06);" +
    "color:#fff;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:8px;}" +
    ".anemria-suggest-item:last-child{border-bottom:none;}" +
    ".anemria-suggest-item:hover,.anemria-suggest-item.active{background:rgba(124,92,255,0.28);}" +
    ".anemria-suggest-sub{font-size:11px;opacity:0.75;}";
  document.head.appendChild(st);
})();

function attachLiveSuggest(inputEl, getItemsFn, onPickFn) {
  if (!inputEl) return { hide: () => {} };
  let box = null;
  let activeIdx = -1;
  let currentItems = [];

  function hide() {
    if (box) box.hidden = true;
    activeIdx = -1;
  }

  function ensure() {
    if (!box) {
      const parent = inputEl.parentElement;
      if (parent && getComputedStyle(parent).position === "static") {
        parent.style.position = "relative";
      }
      box = document.createElement("div");
      box.className = "anemria-suggest-box";
      box.hidden = true;
      if (parent) parent.appendChild(box);
    }
    return box;
  }

  function highlight() {
    if (!box) return;
    [...box.querySelectorAll(".anemria-suggest-item")].forEach((r, i) =>
      r.classList.toggle("active", i === activeIdx));
  }

  function showSuggestions(rawVal) {
    const q = String(rawVal || "").trim().toLowerCase();
    if (!q) { hide(); return; }
    const b = ensure();
    currentItems = (getItemsFn(q) || []).slice(0, 6);
    activeIdx = -1;
    b.innerHTML = "";

    if (!currentItems.length) {
      const em = document.createElement("div");
      em.className = "anemria-suggest-sub";
      em.style.padding = "9px 12px";
      em.textContent = "No matching suggestions";
      b.appendChild(em);
      b.hidden = false;
      return;
    }

    currentItems.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "anemria-suggest-item";
      const main = document.createElement("span");
      main.textContent = item.label;
      const sub = document.createElement("span");
      sub.className = "anemria-suggest-sub";
      sub.textContent = item.sub || "";
      row.append(main, sub);

      row.addEventListener("mousedown", e => {
        e.preventDefault();
        inputEl.value = item.value;
        hide();
        onPickFn(item);
      });
      row.addEventListener("mouseenter", () => { activeIdx = idx; highlight(); });
      b.appendChild(row);
    });
    b.hidden = false;
  }

  inputEl.addEventListener("focus", () => { if (inputEl.value.trim()) showSuggestions(inputEl.value); });
  inputEl.addEventListener("keydown", e => {
    const rows = box && !box.hidden ? [...box.querySelectorAll(".anemria-suggest-item")] : [];
    if (e.key === "ArrowDown" && rows.length) {
      e.preventDefault(); activeIdx = (activeIdx + 1) % rows.length; highlight();
    } else if (e.key === "ArrowUp" && rows.length) {
      e.preventDefault(); activeIdx = (activeIdx - 1 + rows.length) % rows.length; highlight();
    } else if (e.key === "Escape") {
      hide();
    } else if (e.key === "Enter" && activeIdx >= 0 && currentItems[activeIdx]) {
      e.preventDefault();
      const picked = currentItems[activeIdx];
      inputEl.value = picked.value;
      hide();
      onPickFn(picked);
    }
  });
  document.addEventListener("click", e => {
    if (box && !box.contains(e.target) && e.target !== inputEl) hide();
  });

  return { show: showSuggestions, hide };
}

/* ===== 5. POLLS ===== */
const votedAnime = p => {
  const uid = myId();
  if (!uid || p.votesByUser[uid] === undefined) return "";
  return p.opts[p.votesByUser[uid]] || "";
};

function pollFriendBtn(p, btn) {
  const o = p.ownerId;
  if (!o || String(o) === String(myId())) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  btn.disabled = false;
  btn.classList.remove("is-friend", "pending");

  const sent = findSentReq(o);
  const inc = findIncomingReq(o);

  if (me && isFriendId(o)) {
    btn.textContent = "Friends";
    btn.classList.add("is-friend");
    btn.disabled = true;
  } else if (me && sent) {
    btn.textContent = "Pending";
    btn.classList.add("pending");
    btn.title = "Click to cancel";
    btn.onclick = () => {
      if (confirm("Cancel your request to " + p.byName + "?")) cancelReqById(sent._id);
    };
  } else if (me && inc) {
    btn.textContent = "Accept";
    btn.onclick = () => acceptReqById(inc._id);
  } else {
    btn.onclick = () => {
      if (!needLogin()) sendReq(o, votedAnime(p));
    };
  }
}

function renderPolls() {
  const list = $("pollList");
  list.innerHTML = "";
  const q = $("pollSearch").value.trim().toLowerCase();
  const uid = myId();

  const filtered = polls.filter(p =>
    (typeFilter === "All" || p.type === typeFilter) &&
    (!mineOnly || (uid && String(p.ownerId) === uid)) &&
    (!q ||
      (p.byName || "").toLowerCase().includes(q) ||
      (p.q || "").toLowerCase().includes(q) ||
      (p.opts || []).some(o => o.toLowerCase().includes(q)))
  );

  filtered.forEach(p => {
    const el = tpl("tplPoll");
    el.dataset.id = p.id;
    el.querySelector(".tag").textContent = p.type;
    el.querySelector(".q").textContent = p.q;
    el.querySelector(".by").textContent = p.byName || "Member";
    el.querySelector(".date").textContent = new Date(p.at).toLocaleDateString("en-US");
    fillAv(el.querySelector(".poll-head .av"), p.byName || "Member", p.byDp || "");

    const del = el.querySelector(".del");
    if (uid && String(p.ownerId) === uid) {
      del.hidden = false;
      del.onclick = async () => {
        if (!confirm("Delete this poll?")) return;
        try {
          await apiRequest(`/polls/${p.id}`, { method: "DELETE" });
          await refreshFromBackend();
        } catch (err) {
          alert(err.message);
        }
      };
    }

    pollFriendBtn(p, el.querySelector(".add-friend"));

    const total = p.totalVotes || 0;
    const myChoice = uid ? p.votesByUser[uid] : undefined;

    p.opts.forEach((o, i) => {
      const li = tpl("tplPollOption");
      const b = li.querySelector(".opt");
      const count = (p.optionCounts && p.optionCounts[i]) || 0;
      const pct = total ? Math.round((count / total) * 100) : 0;
      b.style.setProperty("--pct", pct + "%");
      li.querySelector(".label").textContent = o;
      li.querySelector(".pct").textContent = pct + "%";
      if (myChoice === i) b.classList.add("mine");
      b.onclick = () => vote(p, i);
      el.querySelector(".opts").appendChild(li);
    });

    el.querySelector(".total").textContent = total + (total === 1 ? " vote" : " votes");
    list.appendChild(el);
  });

  $("pollEmpty").hidden = filtered.length > 0;
  renderStats();
}

async function vote(p, optionIndex) {
  if (needLogin()) return;
  try {
    await apiRequest(`/polls/${p.id}/vote`, {
      method: "POST",
      body: JSON.stringify({ optionIndex })
    });
    await loadPollsFromBackend();
    renderPolls();
  } catch (err) {
    alert(err.message);
  }
}

function setChips() {
  document.querySelectorAll("#pollTypes .chip").forEach(c =>
    c.setAttribute("aria-pressed", c.dataset.type === typeFilter)
  );
}

$("pollTypes").onclick = e => {
  const b = e.target.closest(".chip");
  if (!b) return;
  typeFilter = b.dataset.type;
  setChips();
  renderPolls();
};

$("myPolls").onclick = () => {
  if (needLogin()) return;
  mineOnly = !mineOnly;
  renderPolls();
  renderAuth();
};

const pollSuggest = attachLiveSuggest(
  $("pollSearch"),
  q => {
    const out = [];
    const seen = new Set();
    polls.forEach(p => {
      if ((p.byName || "").toLowerCase().includes(q) && !seen.has("by:" + p.byName)) {
        seen.add("by:" + p.byName);
        out.push({ label: p.byName, sub: "Author", value: p.byName });
      }
      if ((p.q || "").toLowerCase().includes(q) && !seen.has("q:" + p.q)) {
        seen.add("q:" + p.q);
        out.push({ label: p.q, sub: p.type, value: p.q });
      }
    });
    return out;
  },
  () => renderPolls()
);

let pollTimer;
$("pollSearch").oninput = () => {
  clearTimeout(pollTimer);
  pollSuggest.show($("pollSearch").value);
  pollTimer = setTimeout(renderPolls, 150);
};

function setComposer(open) {
  $("pollForm").hidden = !open;
  if (open) $("pollQ").focus({ preventScroll: true });
}
const toggleComposer = () => setComposer($("pollForm").hidden);
$("createToggle").onclick = toggleComposer;
$("composerText").onclick = toggleComposer;

$("addOption").onclick = () => {
  const box = $("pollOptions"), n = box.querySelectorAll("input").length;
  if (n >= 5) return;
  const i = document.createElement("input");
  i.type = "text";
  i.maxLength = 50;
  i.placeholder = "Option " + (n + 1);
  box.appendChild(i);
  i.focus();
};

$("pollForm").onsubmit = async e => {
  e.preventDefault();
  if (needLogin()) return;

  const opts = [...$("pollOptions").querySelectorAll("input")].map(i => i.value.trim()).filter(Boolean);
  if (opts.length < 2 || new Set(opts.map(o => o.toLowerCase())).size !== opts.length) {
    alert("Add at least 2 different options.");
    return;
  }

  try {
    await apiRequest("/polls", {
      method: "POST",
      body: JSON.stringify({
        question: $("pollQ").value.trim(),
        type: $("pollType").value,
        options: opts
      })
    });
    $("pollForm").reset();
    $("pollOptions").querySelectorAll("input").forEach((inp, i) => { if (i > 1) inp.remove(); });
    setComposer(false);
    typeFilter = "All";
    mineOnly = false;
    $("pollSearch").value = "";
    setChips();
    await loadPollsFromBackend();
    renderPolls();
    renderAuth();
  } catch (err) {
    alert(err.message);
  }
};

/* ===== 6. FRIENDS ===== */
async function sendReq(targetUserId, anime) {
  if (!me || !targetUserId || String(targetUserId) === String(myId())) return;
  try {
    await apiRequest(`/friends/request/${targetUserId}`, {
      method: "POST",
      body: JSON.stringify({ anime: anime || "" })
    });
    if (socket && socket.connected) {
      socket.emit("friend_request_sent", {
        receiverId: String(targetUserId),
        senderId: String(myId()),
        senderName: me.username,
        anime: anime || ""
      });
    }
    await loadSocialFromBackend();
    renderAll();
    showAnemriaToast("Friend request sent", anime ? `Anime topic: ${anime}` : "Delivered in real time.");
  } catch (err) {
    alert(err.message);
  }
}

function applyPending() {
  const raw = sessionStorage.getItem("anemria_pending");
  if (!raw || !me) return;
  sessionStorage.removeItem("anemria_pending");
  try {
    const p = JSON.parse(raw);
    sendReq(p.to, p.anime);
    showTab("friends");
  } catch (e) {}
}

async function cancelReqById(requestId) {
  try {
    await apiRequest(`/friends/cancel/${requestId}`, { method: "DELETE" });
    await loadSocialFromBackend();
    renderAll();
  } catch (err) {
    alert(err.message);
  }
}

async function acceptReqById(requestId) {
  try {
    await apiRequest(`/friends/accept/${requestId}`, { method: "PUT" });
    await loadSocialFromBackend();
    renderAll();
    showAnemriaToast("Request accepted", "Added to your friends. Open Friends tab to message.");
  } catch (err) {
    alert(err.message);
  }
}

async function rejectReqById(requestId) {
  try {
    await apiRequest(`/friends/reject/${requestId}`, { method: "PUT" });
    await loadSocialFromBackend();
    renderAll();
    showAnemriaToast("Request rejected", "Friend request declined.");
  } catch (err) {
    alert(err.message);
  }
}

function personCard(u) {
  const el = tpl("tplPerson"), b = el.querySelector(".act");
  fillAv(el.querySelector(".av"), u.username, u.profilePicture || "");
  el.querySelector(".nm").textContent = u.username;

  const sent = findSentReq(u._id);
  const inc = findIncomingReq(u._id);

  if (isFriendId(u._id)) {
    b.textContent = "Friends";
    b.classList.add("is-friend");
    b.disabled = true;
  } else if (sent) {
    b.textContent = "Pending";
    b.classList.add("pending");
    b.title = "Click to cancel";
    b.onclick = () => {
      if (confirm("Cancel your request to " + u.username + "?")) cancelReqById(sent._id);
    };
  } else if (inc) {
    b.textContent = "Accept request";
    b.onclick = () => acceptReqById(inc._id);
  } else {
    b.textContent = "Send request";
    b.onclick = () => sendReq(u._id);
  }
  return el;
}

function renderFriends() {
  $("meCard").hidden = !me;
  if (me) {
    fillAv($("myAv"), me.username, me.profilePicture || "");
    $("myName").textContent = me.username;
    $("dpRemove").hidden = !me.profilePicture;
  }

  const ul = $("incomingList");
  ul.innerHTML = "";
  incomingReqs.forEach(r => {
    const sender = r.sender || {};
    const el = tpl("tplIncoming");
    fillAv(el.querySelector(".av"), sender.username || "User", sender.profilePicture || "");
    el.querySelector(".nm").textContent = sender.username || "User";
    el.querySelector(".why").textContent = r.anime ? "Wants to talk about " + r.anime : "Sent you a request";
    el.querySelector(".accept").onclick = () => acceptReqById(r._id);
    el.querySelector(".reject").onclick = () => rejectReqById(r._id);
    ul.appendChild(el);
  });
  $("inCount").textContent = incomingReqs.length;
  $("inEmpty").hidden = incomingReqs.length > 0;
  $("reqBadge").textContent = incomingReqs.length;
  $("reqBadge").hidden = incomingReqs.length === 0;

  const fl = $("friendsList");
  fl.innerHTML = "";
  friendsList.forEach(f => {
    const el = tpl("tplFriend");
    fillAv(el.querySelector(".av"), f.username, f.profilePicture || "");
    el.querySelector(".nm").textContent = f.username;
    el.querySelector(".why").textContent = f.connectedAnime ? "Connected over " + f.connectedAnime : "Friends";
    el.querySelector(".chat").onclick = () => {
      showTab("messages");
      openChat(f._id);
    };
    fl.appendChild(el);
  });
  $("frCount").textContent = friendsList.length;
  $("frEmpty").hidden = friendsList.length > 0;

  const grid = $("peopleGrid");
  grid.innerHTML = "";
  const q = $("peopleSearch").value.trim().toLowerCase();
  const shown = people
    .filter(u => (u.username || "").toLowerCase().includes(q))
    .sort((a, b) => (a.username || "").localeCompare(b.username || ""));

  shown.forEach(u => grid.appendChild(personCard(u)));
  $("peopleCount").textContent = people.length;
  $("peopleEmpty").hidden = shown.length > 0;
  $("peopleEmpty").textContent = !me
    ? "Log in to see the people here."
    : people.length ? "No one found with this username."
    : "No other accounts yet. Ask a friend to sign up.";
}

const peopleSuggest = attachLiveSuggest(
  $("peopleSearch"),
  q => people
    .filter(u => (u.username || "").toLowerCase().includes(q))
    .map(u => ({
      label: u.username,
      sub: isFriendId(u._id) ? "Friend" : (u.favoriteAnime || "Member"),
      value: u.username
    })),
  () => renderFriends()
);

$("peopleSearch").oninput = () => {
  peopleSuggest.show($("peopleSearch").value);
  renderFriends();
};

$("dpBtn").onclick = () => $("dpInput").click();
$("dpInput").onchange = async () => {
  const dp = await fileToDp($("dpInput").files[0]);
  $("dpInput").value = "";
  if (!me || !dp) return;
  try {
    const res = await apiRequest("/profile/me", {
      method: "PUT",
      body: JSON.stringify({ profilePicture: dp })
    });
    me.profilePicture = res.user.profilePicture || "";
    localStorage.setItem(USER_KEY, JSON.stringify(me));
    if (window.updateHeaderAuth) window.updateHeaderAuth();
    await loadPollsFromBackend();
    renderAll();
  } catch (err) {
    alert(err.message);
  }
};

$("dpRemove").onclick = async () => {
  if (!me) return;
  try {
    const res = await apiRequest("/profile/me", {
      method: "PUT",
      body: JSON.stringify({ profilePicture: "" })
    });
    me.profilePicture = res.user.profilePicture || "";
    localStorage.setItem(USER_KEY, JSON.stringify(me));
    if (window.updateHeaderAuth) window.updateHeaderAuth();
    await loadPollsFromBackend();
    renderAll();
  } catch (err) {
    alert(err.message);
  }
};

/* ===== 7. MESSAGES (REST + REAL-TIME SOCKET.IO) ===== */
function renderChats() {
  const ul = $("chatList");
  ul.innerHTML = "";
  friendsList.forEach(f => {
    const fid = String(f._id);
    const el = tpl("tplChat"), b = el.querySelector(".chat-item");
    const msgs = messagesByFriend[fid] || [];
    const last = msgs[msgs.length - 1];
    fillAv(el.querySelector(".av"), f.username, f.profilePicture || "");
    el.querySelector(".nm").textContent = f.username;
    el.querySelector(".last").textContent = last
      ? (String(last.sender) === String(myId()) ? "You: " : "") + last.text
      : "Say hi!";
    if (String(chatWith) === fid) b.classList.add("active");
    b.onclick = () => openChat(fid);
    ul.appendChild(el);
  });

  $("chatsEmpty").hidden = friendsList.length > 0;
  $("chatsEmpty").textContent = me
    ? "Accept a friend request to start messaging."
    : "Log in to message your friends.";
}

async function openChat(friendId) {
  chatWith = String(friendId);
  await loadMessagesForFriend(chatWith);
  renderChats();
  renderDM();
  if ($("dmText")) $("dmText").focus();
}

function stamp(t) {
  const d = new Date(t), time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString()
    ? time
    : d.toLocaleDateString([], { day: "numeric", month: "short" }) + ", " + time;
}

function renderDM() {
  const box = $("dmMsgs");
  box.innerHTML = "";
  const friend = chatWith ? findFriendObj(chatWith) : null;

  if (!me || !friend) {
    chatWith = null;
    $("dmTop").hidden = true;
    $("dmForm").hidden = true;
    HINT.hidden = false;
    box.appendChild(HINT);
    return;
  }

  HINT.hidden = true;
  $("dmTop").hidden = false;
  $("dmForm").hidden = false;
  fillAv($("dmAv"), friend.username, friend.profilePicture || "");
  $("dmName").textContent = friend.username;
  $("dmSub").textContent = friend.connectedAnime ? "Talking about " + friend.connectedAnime : "Friends";

  const msgs = messagesByFriend[String(friend._id)] || [];
  if (!msgs.length) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = "No messages yet. Say hi!";
    box.appendChild(p);
  }

  msgs.forEach(m => {
    const el = tpl("tplMsg");
    if (String(m.sender) === String(myId())) el.classList.add("me");
    el.querySelector(".txt").textContent = m.text;
    el.querySelector(".time").textContent = stamp(m.createdAt || Date.now());
    box.appendChild(el);
  });
  box.scrollTop = box.scrollHeight;
}

$("dmForm").onsubmit = async e => {
  e.preventDefault();
  const t = $("dmText").value.trim();
  if (!t || !me || !chatWith || !isFriendId(chatWith)) return;
  const fid = String(chatWith);

  try {
    const res = await apiRequest(`/messages/${fid}`, {
      method: "POST",
      body: JSON.stringify({ text: t })
    });
    messagesByFriend[fid] = messagesByFriend[fid] || [];
    messagesByFriend[fid].push(res.data);
    if (socket && socket.connected) {
      socket.emit("private_message_sent", { receiverId: fid, message: res.data });
    }
    $("dmText").value = "";
    renderDM();
    renderChats();
  } catch (err) {
    alert(err.message);
  }
};

$("dmBack").onclick = () => {
  chatWith = null;
  renderChats();
  renderDM();
};

/* ===== 8. DRAW EVERYTHING ===== */
function renderAuth() {
  const chip = $("profileBox");
  if (chip) {
    chip.hidden = !me;
    chip.style.display = me ? "inline-flex" : "none";
  }
  if (me) {
    fillAv($("hdAv"), me.username, me.profilePicture || "");
    if ($("hdName")) $("hdName").textContent = me.username;
    fillAv($("composerAv"), me.username, me.profilePicture || "");
  } else {
    if ($("hdName")) $("hdName").textContent = "";
    if ($("hdAv")) $("hdAv").textContent = "";
    if ($("composerAv")) $("composerAv").textContent = "You";
  }
  if (window.updateHeaderAuth) window.updateHeaderAuth();
  if ($("myPolls")) $("myPolls").setAttribute("aria-pressed", mineOnly);
}

function renderAll() {
  renderAuth();
  renderPolls();
  renderFriends();
  renderChats();
  renderDM();
}

/* ===== 9. HASH LINKS (#create, #poll=ID, #login, #friends) ===== */
function handleHash() {
  const h = location.hash.slice(1);
  if (!h) return;
  if (h === "login") { if (!me) openAuth(false); return; }
  if (h === "friends") { showTab("friends"); return; }
  showTab("polls");

  if (h === "create") {
    setComposer(true);
    $("newPollBox").scrollIntoView({ behavior: "smooth", block: "center" });
  } else if (h.startsWith("poll=")) {
    const id = decodeURIComponent(h.slice(5));
    const card = document.querySelector('.poll[data-id="' + id + '"]');
    if (card) {
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.add("highlight");
      setTimeout(() => card.classList.remove("highlight"), 2500);
    }
  }
}

window.addEventListener("anemria-auth", async () => {
  if (!localStorage.getItem(TOKEN_KEY)) {
    clearAuthStorage();
    renderAll();
  } else {
    await refreshFromBackend();
  }
});

if ($("profileBox")) $("profileBox").onclick = () => showTab("friends");
setChips();
refreshFromBackend().then(handleHash);
window.addEventListener("hashchange", handleHash);