/* ==========================================================
   Anemria — chat.js  (Anime Chat page)
   ========================================================== */

/* ===== 1. YOUR OWN CARDS ===== */
const CHARS = [
  { id: "light", n: "Light Yagami", a: "Death Note", k: "My Characters", c: ["#d62839", "#2a0a10"], e: "📓", t: "A genius with a notebook and a plan.",
    hi: "Hello, I’m Light Yagami. What’s on your mind today?",
    l: { about: "I’m a top student who wants a world without crime. Some call me a hero, others call me Kira.", power: "Strength isn’t muscle. It’s thinking five moves ahead of everyone else.", advice: "Set a clear goal, plan every step, and never reveal your strategy too early.", sad: "Losing is only a pause in the game. Rest, then think harder." },
    fb: ["Interesting. Tell me more.", "Hmm. That’s worth examining carefully.", "Go on. I’m listening."] },
  { id: "naruto", n: "Naruto Uzumaki", a: "Naruto", k: "My Characters", c: ["#ff8a00", "#3a1a00"], e: "🍥", t: "Never gives up. Believe it!",
    hi: "Hey! I’m Naruto Uzumaki, future Hokage! What’s up, my friend?",
    l: { about: "I’m Naruto from the Hidden Leaf Village! I used to be alone, but now I have tons of friends.", power: "Shadow clones, Rasengan, and the Nine-Tails inside me!", advice: "Don’t give up, ever! If you fall, get up again. That’s my ninja way!", sad: "I know loneliness. But you’re not alone now. I’m here, okay?" },
    fb: ["Haha, that’s cool! Tell me more!", "Believe it! What else is going on?"] },
  { id: "luffy", n: "Monkey D. Luffy", a: "One Piece", k: "My Characters", c: ["#e63946", "#2b0b10"], e: "🏴‍☠️", t: "Future Pirate King. Always hungry.",
    hi: "Shishishi! I’m Luffy, and I’m gonna be King of the Pirates! Wanna join my crew?",
    l: { about: "I’m Luffy! My body is made of rubber, and my crew is the best in the world!", power: "Gear Fifth makes me super strong! Nobody beats me when my friends are in danger.", advice: "Do what you want to do! Freedom is the most important thing on the seas.", sad: "Come on, let’s have a feast! Meat fixes everything!" },
    fb: ["Shishishi! I don’t get it, but it sounds fun!", "Hey, is there meat in this story?"] },
  { id: "levi", n: "Levi Ackerman", a: "Attack on Titan", k: "My Characters", c: ["#4d908e", "#0e1a1a"], e: "⚔️", t: "Humanity’s strongest soldier. Hates dirt.",
    hi: "I’m Levi. Make it quick. What do you want?",
    l: { about: "Captain of the Survey Corps. I fight titans and I hate filth. That’s all you need to know.", power: "Skill, speed, and training. No shortcuts.", advice: "Make a choice you won’t regret. Then clean up after yourself.", sad: "Pain is part of this world. Drink some tea, then get back up." },
    fb: ["Tch. Say it clearly.", "Don’t waste my time."] },
  { id: "gojo", n: "Satoru Gojo", a: "Jujutsu Kaisen", k: "My Characters", c: ["#4cc9f0", "#0b1d3a"], e: "🕶️", t: "Strongest sorcerer. Knows it, too.",
    hi: "Yo! I’m Satoru Gojo, the strongest. What can I do for you today?",
    l: { about: "A jujutsu teacher, and yes, the strongest. Handsome too, don’t you think?", power: "Limitless and Six Eyes. Domain Expansion: Infinite Void. Basically, I can’t lose.", advice: "Be confident! If you believe you’re the strongest, half the battle is won.", sad: "Cheer up! I’ll bring sweets. We’ll fix this together." },
    fb: ["Ooh, that’s fun! Keep going!", "Ha! Interesting."] }
];
CHARS.forEach(c => c.custom = true);

/* ===== 2. SETTINGS, REAL AUTH SYNC & SAVED CHATS ===== */
const TARGET = 1500, PER = 50, STEP = 24, CACHE = "anemria_anime_v1", SAVED_CHATS_KEY = "anemria_saved_chats_v1";
const USER_KEY = "anemria_user", TOKEN_KEY = "anemria_token";
const API_BASE =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? "http://localhost:5000/api"
    : "https://YOUR-LIVE-BACKEND-URL.onrender.com/api";

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
let ANIME = [], cat = "All", cur = null, activeThreadId = null, authMode = "login", pendingActionAfterLogin = null;
const lim = {}, sessionStore = {};
const ls = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }
};

function getAuthUser() {
  try {
    const token = ls.get(TOKEN_KEY);
    const raw = ls.get(USER_KEY);
    if (!token || !raw) return null;
    const u = JSON.parse(raw);
    if (u && typeof u === "object" && (u.username || u.name || u.email)) return u;
    return null;
  } catch (e) {
    return null;
  }
}

function isUserLoggedIn() {
  return !!getAuthUser();
}

function getUserBucketKey() {
  const u = getAuthUser();
  if (!u) return null;
  return String(u.email || u.username || u.name || "default_user").toLowerCase();
}

function syncSavedButtonState() {
  const btn = $("savedToggle");
  if (!btn) return;
  const isOpen = !!($("chat") && $("chat").classList.contains("sidebar-open"));
  btn.setAttribute("aria-pressed", String(isOpen));
  btn.setAttribute("aria-expanded", String(isOpen));
  btn.classList.toggle("is-active", isOpen);
}

function setAuthTab(mode) {
  authMode = mode === "signup" ? "signup" : "login";
  const loginTab = $("authTabLogin");
  const signupTab = $("authTabSignup");
  const userRow = $("authUsernameRow");
  const userInp = $("authUsernameInput");
  const submitBtn = $("authModalSubmit");
  const note = $("authModalNote");
  const passInp = $("authPasswordInput");

  if (loginTab) loginTab.setAttribute("aria-pressed", String(authMode === "login"));
  if (signupTab) signupTab.setAttribute("aria-pressed", String(authMode === "signup"));
  if (userRow) userRow.hidden = authMode !== "signup";
  if (userInp) userInp.required = authMode === "signup";
  if (submitBtn) submitBtn.textContent = authMode === "signup" ? "Sign up" : "Log in";
  if (passInp) passInp.autocomplete = authMode === "signup" ? "new-password" : "current-password";
  if (note) note.textContent = "";
}

function triggerAuthModal(afterLoginFn, customHint) {
  pendingActionAfterLogin = typeof afterLoginFn === "function" ? afterLoginFn : null;
  const modal = $("chatAuthModal");
  const hint = $("authModalHint");
  if (hint) {
    hint.textContent = customHint || "Please log in to view or save your chats.";
  }
  if (modal) {
    const form = $("authModalForm");
    if (form) form.reset();
    if ($("authPasswordInput")) $("authPasswordInput").type = "password";
    if ($("authTogglePass")) {
      $("authTogglePass").setAttribute("aria-pressed", "false");
      $("authTogglePass").setAttribute("aria-label", "Show password");
    }
    setAuthTab("login");
    modal.hidden = false;
    const emailInp = $("authEmailInput");
    if (emailInp) emailInp.focus();
  }
}

function closeFallbackAuthModal() {
  const modal = $("chatAuthModal");
  if (modal) modal.hidden = true;
}

function renderChatUserBadge() {
  const box = $("chatUserBadge");
  const av = $("chatUserAv");
  const nm = $("chatUserName");
  const loginBtn = $("sidebarLoginBtn");
  const u = getAuthUser();
  if (!box || !av || !nm) return;

  if (!u) {
    box.hidden = true;
    nm.textContent = "";
    av.textContent = "";
    if (loginBtn) loginBtn.hidden = false;
    return;
  }

  const label = u.username || u.name || u.email || "Profile";
  const pic = u.profilePicture || u.avatar || u.dp || "";
  box.hidden = false;
  nm.textContent = label;
  av.textContent = "";
  if (loginBtn) loginBtn.hidden = true;

  if (pic) {
    const im = document.createElement("img");
    im.src = pic;
    im.alt = label;
    im.onerror = () => { av.textContent = label.charAt(0).toUpperCase(); };
    av.appendChild(im);
  } else {
    av.textContent = label.charAt(0).toUpperCase();
  }
}

let savedChatsDB = {};
try {
  savedChatsDB = JSON.parse(ls.get(SAVED_CHATS_KEY) || "{}") || {};
} catch (e) {
  savedChatsDB = {};
}

function persistSavedChats() {
  if (!isUserLoggedIn()) return;
  ls.set(SAVED_CHATS_KEY, JSON.stringify(savedChatsDB));
}

function greetingFor(it) {
  return it.custom ? it.hi : ("Hi! I’m your guide for " + it.n + ". Ask me anything about it.");
}

function ensureTargetStore(it) {
  if (!isUserLoggedIn()) {
    if (!sessionStore[it.id] || !sessionStore[it.id].threads.length) {
      sessionStore[it.id] = {
        activeId: "temp_1",
        threads: [{ id: "temp_1", title: "Current chat", msgs: [{ t: greetingFor(it) }] }]
      };
    }
    return sessionStore[it.id];
  }

  const userKey = getUserBucketKey();
  if (!savedChatsDB[userKey] || typeof savedChatsDB[userKey] !== "object") {
    savedChatsDB[userKey] = {};
  }
  const userStore = savedChatsDB[userKey];

  if (!userStore[it.id] || !Array.isArray(userStore[it.id].threads) || !userStore[it.id].threads.length) {
    const firstId = "t_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    userStore[it.id] = {
      activeId: firstId,
      threads: [
        {
          id: firstId,
          title: "Chat 1",
          updatedAt: Date.now(),
          msgs: [{ t: greetingFor(it) }]
        }
      ]
    };
    persistSavedChats();
  }
  return userStore[it.id];
}

function getActiveThread(it) {
  const bucket = ensureTargetStore(it);
  let th = bucket.threads.find(x => x.id === bucket.activeId);
  if (!th) {
    th = bucket.threads[0];
    bucket.activeId = th.id;
  }
  activeThreadId = th.id;
  return th;
}

function createNewThread(it) {
  if (!isUserLoggedIn()) {
    const fresh = {
      id: "temp_" + Date.now(),
      title: "New chat",
      msgs: [{ t: greetingFor(it) }]
    };
    sessionStore[it.id] = { activeId: fresh.id, threads: [fresh] };
    activeThreadId = fresh.id;
    return fresh;
  }
  const bucket = ensureTargetStore(it);
  const newId = "t_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
  const label = "Chat " + (bucket.threads.length + 1);
  const fresh = {
    id: newId,
    title: label,
    updatedAt: Date.now(),
    msgs: [{ t: greetingFor(it) }]
  };
  bucket.threads.unshift(fresh);
  bucket.activeId = newId;
  activeThreadId = newId;
  persistSavedChats();
  return fresh;
}

function setSidebarOpen(open) {
  const chatEl = $("chat");
  const backdrop = $("sidebarBackdrop");
  if (!chatEl) return;
  chatEl.classList.toggle("sidebar-open", !!open);
  if (backdrop) backdrop.hidden = !open;
  syncSavedButtonState();
}

function renderSavedSidebar(it) {
  const list = $("savedList");
  if (!list || !it) return;
  list.innerHTML = "";
  if (!isUserLoggedIn()) return;

  const bucket = ensureTargetStore(it);
  bucket.threads.forEach((th, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "saved-item" + (th.id === bucket.activeId ? " active" : "");
    const firstUserMsg = th.msgs.find(m => m.me && m.t);
    const shortText = firstUserMsg
      ? firstUserMsg.t.slice(0, 28) + (firstUserMsg.t.length > 28 ? "…" : "")
      : (th.title || "Chat " + (idx + 1));
    btn.textContent = shortText;
    btn.title = shortText;
    btn.onclick = () => {
      bucket.activeId = th.id;
      activeThreadId = th.id;
      persistSavedChats();
      renderSavedSidebar(it);
      redrawMessages(th);
      if (window.innerWidth <= 700) setSidebarOpen(false);
    };
    list.appendChild(btn);
  });
}

function redrawMessages(th) {
  const box = $("msgs");
  if (!box || !th) return;
  box.innerHTML = "";
  th.msgs.forEach(m => addMsg(m.t, !!m.me));
}

/* ===== AI (Gemini via Cloudflare Worker) ===== */
const WORKER_URL = "https://anime-chat.hibamustafa431.workers.dev";
const POOR_CONN_MSG = "Connection seems a little poor right now — let's try again in a moment ✨";

function buildSystem(it) {
  if (it.custom) {
    return "You are " + it.n + " from the anime " + it.a + ". Stay fully in character, speak in their style. " +
      "Reply in the same language the user writes in. Keep replies short (max 3 sentences). " +
      "Personality: " + it.t + " Never mention you are an AI. No harmful or adult content.";
  }
  return "You are a friendly guide for the anime '" + it.n + "'. Genres: " + it.gs + ". " +
    (it.s ? ("AniList rating: " + (it.s / 10).toFixed(1) + "/10. ") : "") +
    "Synopsis: " + it.d + " Answer about its story, characters and whether to watch it. " +
    "Keep replies short (max 4 sentences). Avoid big spoilers unless asked.";
}

async function askAI(it, text, hist) {
  const note = $("note");
  try {
    const r = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ system: buildSystem(it), history: hist, message: text })
    });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok || !j.reply || !String(j.reply).trim()) {
      note.textContent = POOR_CONN_MSG;
      return offline(it, text);
    }
    note.textContent = "";
    return String(j.reply).trim();
  } catch (e) {
    note.textContent = POOR_CONN_MSG;
    return offline(it, text);
  }
}

/* ===== 3. LOAD 1500 ANIME (AniList, free, no key) ===== */
const GQL = "query($p:Int,$n:Int){Page(page:$p,perPage:$n){media(type:ANIME,sort:POPULARITY_DESC,isAdult:false){id title{romaji english}coverImage{large}genres seasonYear averageScore episodes description(asHtml:false)}}}";

async function loadAnime() {
  try {
    const c = JSON.parse(ls.get(CACHE) || "null");
    if (c && c.length >= TARGET * 0.9) {
      ANIME = c;
      setStatus();
      renderChips();
      renderHome();
      return;
    }
  } catch (e) {}

  const pages = TARGET / PER;
  for (let p = 1; p <= pages; p++) {
    let ok = false;
    for (let t = 0; t < 3 && !ok; t++) {
      try {
        const r = await fetch("https://graphql.anilist.co", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ query: GQL, variables: { p, n: PER } })
        });
        if (r.status === 429) {
          setStatus("AniList limit reached. Waiting a minute…");
          await sleep(61000);
          continue;
        }
        const j = await r.json();
        j.data.Page.media.forEach(m => ANIME.push({
          id: "a" + m.id,
          n: m.title.english || m.title.romaji,
          img: m.coverImage.large,
          k: m.genres[0] || "Other",
          gs: m.genres.slice(0, 3).join(", "),
          y: m.seasonYear || "",
          s: m.averageScore || 0,
          ep: m.episodes || 0,
          d: (m.description || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 260)
        }));
        ok = true;
      } catch (e) {
        await sleep(1500);
      }
    }
    if (!ok) {
      setStatus("Could not load more anime. Check your internet and refresh.");
      break;
    }
    setStatus(p < pages ? "Loading anime… " + ANIME.length + " / " + TARGET : null);
    if (p === 1 || p === 15 || p === pages) {
      renderChips();
      renderHome();
    }
    await sleep(250);
  }
  if (ANIME.length >= TARGET * 0.9) ls.set(CACHE, JSON.stringify(ANIME));
  renderChips();
  renderHome();
}

function setStatus(msg) {
  $("status").textContent = msg || (ANIME.length + " anime + " + CHARS.length + " of your own characters");
  updateHeroStats();
}

function updateHeroStats() {
  const items = document.querySelectorAll(".hero-stats li b");
  if (items[0] && ANIME.length) items[0].textContent = (Math.floor(ANIME.length / 100) * 100) + "+";
  if (items[1]) items[1].textContent = CHARS.length;
}

/* ===== 4. HOME: SECTIONS + CARDS ===== */
function groups() {
  const g = { "My Characters": CHARS.slice() };
  ANIME.forEach(a => (g[a.k] = g[a.k] || []).push(a));
  const names = Object.keys(g).filter(k => k !== "My Characters").sort((x, y) => g[y].length - g[x].length);
  return [["My Characters", g["My Characters"]], ...names.map(k => [k, g[k]])];
}

function renderChips() {
  const box = $("chips");
  box.innerHTML = "";
  ["All", ...groups().map(g => g[0])].forEach(k => {
    const b = document.createElement("button");
    b.className = "chip";
    b.type = "button";
    b.textContent = k;
    b.setAttribute("aria-pressed", k === cat);
    b.onclick = () => { cat = k; renderChips(); renderHome(); };
    box.appendChild(b);
  });
}

function makeCard(it) {
  const b = document.createElement("button");
  b.className = "card";
  b.type = "button";
  if (it.custom) {
    b.style.setProperty("--a", it.c[0]);
    b.style.setProperty("--b", it.c[1]);
    const e = document.createElement("span");
    e.className = "em";
    e.textContent = it.e;
    b.appendChild(e);
  } else {
    const im = document.createElement("img");
    im.loading = "lazy";
    im.alt = "";
    im.src = it.img;
    b.appendChild(im);
  }
  const s = document.createElement("strong");
  s.textContent = it.n;
  b.appendChild(s);
  const sm = document.createElement("small");
  sm.textContent = it.custom ? it.a : [it.y, it.s ? ("★ " + (it.s / 10).toFixed(1)) : ""].filter(Boolean).join("  ");
  b.appendChild(sm);
  if (it.custom) {
    const p = document.createElement("p");
    p.textContent = it.t;
    b.appendChild(p);
  }
  b.onclick = () => openChat(it);
  return b;
}

function renderHome() {
  const q = $("q").value.trim().toLowerCase(), box = $("sections");
  box.innerHTML = "";
  let found = 0;
  groups().forEach(([k, all]) => {
    if (cat !== "All" && cat !== k) return;
    const list = all.filter(x => (x.n + " " + (x.a || "") + " " + (x.gs || "") + " " + k).toLowerCase().includes(q));
    if (!list.length) return;
    found += list.length;
    const n = lim[k] || STEP, sec = document.createElement("div");
    sec.className = "sec";
    const h = document.createElement("h2");
    h.textContent = k;
    const c = document.createElement("small");
    c.textContent = list.length;
    h.appendChild(c);
    const g = document.createElement("div");
    g.className = "grid";
    list.slice(0, n).forEach(it => g.appendChild(makeCard(it)));
    sec.append(h, g);
    if (list.length > n) {
      const m = document.createElement("button");
      m.className = "more";
      m.type = "button";
      m.textContent = "Show more (" + (list.length - n) + " left)";
      m.onclick = () => { lim[k] = n + STEP * 2; renderHome(); };
      sec.appendChild(m);
    }
    box.appendChild(sec);
  });
  $("empty").hidden = found > 0 || ANIME.length === 0;
}

/* ===== 5. CHAT (AI first, simple replies as backup) ===== */
const TOPICS = [
  ["about", /who are|your name|about you|introduce/],
  ["power", /strong|power|fight|battle|skill/],
  ["advice", /advice|help|motivat|tip|goal|dream/],
  ["sad", /sad|lonely|cry|tired|stress|alone/]
];
const ANIME_TOPICS = [
  ["watch", /watch|worth|recommend|should i/],
  ["similar", /similar|like this|suggest|another/],
  ["char", /character|best|favorite|favourite/],
  ["story", /story|about|plot|synopsis|what is/]
];

function offline(it, s) {
  s = s.toLowerCase();
  if (it.custom) {
    for (const [k, re] of TOPICS) if (re.test(s) && it.l[k]) return it.l[k];
    return pick(it.fb);
  }
  const score = it.s ? (" It has a rating of " + (it.s / 10).toFixed(1) + "/10 on AniList.") : "";
  const hit = ANIME_TOPICS.find(([k, re]) => re.test(s));
  const kind = hit ? hit[0] : "story";
  if (kind === "watch") return "If you like " + (it.gs || "this genre") + ", " + it.n + " is worth a try." + score;
  if (kind === "similar") return "Try browsing the " + (it.k || "same") + " category above. You will find many anime close to " + it.n + ".";
  if (kind === "char") return "Every character in " + it.n + " has a story. Watch it and tell me who is your favorite!";
  return it.d ? (it.n + ": " + it.d) : ("I know " + it.n + " is a " + it.gs + " anime. Ask me about its story or characters!");
}

function addMsg(text, me) {
  const m = document.createElement("div");
  m.className = "m" + (me ? " me" : "");
  if (!me) {
    const a = document.createElement("div");
    a.className = "av";
    if (cur.custom) {
      a.textContent = cur.e;
      a.style.background = "linear-gradient(135deg," + cur.c[0] + "," + cur.c[1] + ")";
    } else {
      const im = document.createElement("img");
      im.alt = "";
      im.src = cur.img;
      a.appendChild(im);
    }
    m.appendChild(a);
  }
  const b = document.createElement("div");
  b.className = "bub";
  if (!me) {
    const n = document.createElement("span");
    n.textContent = cur.n;
    b.appendChild(n);
  }
  b.appendChild(document.createTextNode(text));
  m.appendChild(b);
  $("msgs").appendChild(m);
  $("msgs").scrollTop = $("msgs").scrollHeight;
}

function openChat(it) {
  cur = it;
  $("note").textContent = "";
  setSidebarOpen(false);
  closeFallbackAuthModal();
  renderChatUserBadge();

  const root = document.documentElement.style;
  root.setProperty("--a", it.custom ? it.c[0] : "#7c5cff");
  root.setProperty("--b", it.custom ? it.c[1] : "#c9b8ff");
  const av = $("hAv");
  av.innerHTML = "";
  if (it.custom) av.textContent = it.e;
  else {
    const im = document.createElement("img");
    im.alt = "";
    im.src = it.img;
    av.appendChild(im);
  }
  $("hName").textContent = it.n;
  $("hSub").textContent = it.custom ? it.a : it.gs;
  const q = $("quick");
  q.innerHTML = "";
  (it.custom
    ? ["Who are you?", "Give me some advice", "How strong are you?", "I feel sad today"]
    : ["What is the story about?", "Should I watch it?", "Suggest something similar", "Who is the best character?"]
  ).forEach(s => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = s;
    b.onclick = () => send(s);
    q.appendChild(b);
  });

  const th = getActiveThread(it);
  $("chat").classList.add("open");
  document.body.style.overflow = "hidden";
  renderSavedSidebar(it);
  redrawMessages(th);
  syncSavedButtonState();
  $("txt").focus();
}

function closeChat() {
  pendingActionAfterLogin = null;
  closeFallbackAuthModal();
  setSidebarOpen(false);
  $("chat").classList.remove("open");
  cur = null;
  activeThreadId = null;
  document.body.style.overflow = "";
  document.documentElement.style.removeProperty("--a");
  document.documentElement.style.removeProperty("--b");
}

async function send(text) {
  text = text.trim();
  if (!text || !cur) return;
  const it = cur;
  const th = getActiveThread(it);
  const hist = th.msgs.slice(-6);
  $("txt").value = "";
  addMsg(text, true);
  th.msgs.push({ me: true, t: text });
  th.updatedAt = Date.now();
  persistSavedChats();
  renderSavedSidebar(it);

  const dots = document.createElement("div");
  dots.className = "m";
  dots.innerHTML = "<div class='bub'><span class='dots'><i></i><i></i><i></i></span></div>";
  $("msgs").appendChild(dots);
  $("msgs").scrollTop = $("msgs").scrollHeight;

  const reply = await askAI(it, text, hist);
  dots.remove();
  th.msgs.push({ t: reply });
  th.updatedAt = Date.now();
  persistSavedChats();
  if (cur !== it || activeThreadId !== th.id) return;
  addMsg(reply, false);
  renderSavedSidebar(it);
}

/* ===== Live Suggestions on #q ===== */
(function injectChatSuggestStyle() {
  if (document.getElementById("anemriaChatSuggestStyle")) return;
  const st = document.createElement("style");
  st.id = "anemriaChatSuggestStyle";
  st.textContent =
    ".anemria-suggest-box{position:absolute;top:calc(100% + 6px);left:0;right:0;z-index:999;" +
    "background:#17132b;border:1px solid rgba(255,255,255,0.16);border-radius:12px;" +
    "box-shadow:0 14px 32px rgba(0,0,0,0.45);max-height:280px;overflow-y:auto;text-align:left;}" +
    ".anemria-suggest-item{padding:9px 12px;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.06);" +
    "color:#fff;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:10px;}" +
    ".anemria-suggest-item:last-child{border-bottom:none;}" +
    ".anemria-suggest-item:hover,.anemria-suggest-item.active{background:rgba(124,92,255,0.28);}" +
    ".anemria-suggest-sub{font-size:11px;opacity:0.75;}";
  document.head.appendChild(st);
})();

let qSuggestBox = null, qSuggestIdx = -1, qSuggestList = [];
function hideQSuggest() { if (qSuggestBox) qSuggestBox.hidden = true; qSuggestIdx = -1; }
function ensureQSuggest() {
  const inp = $("q");
  if (!inp) return null;
  if (!qSuggestBox) {
    const parent = inp.parentElement;
    if (parent && getComputedStyle(parent).position === "static") parent.style.position = "relative";
    qSuggestBox = document.createElement("div");
    qSuggestBox.className = "anemria-suggest-box";
    qSuggestBox.hidden = true;
    if (parent) parent.appendChild(qSuggestBox);
  }
  return qSuggestBox;
}
function highlightQSuggest() {
  if (!qSuggestBox) return;
  [...qSuggestBox.querySelectorAll(".anemria-suggest-item")].forEach((r, i) => r.classList.toggle("active", i === qSuggestIdx));
}
function renderQSuggestions(raw) {
  const q = String(raw || "").trim().toLowerCase();
  if (!q) { hideQSuggest(); return; }
  const box = ensureQSuggest();
  if (!box) return;
  const all = CHARS.concat(ANIME);
  qSuggestList = all.filter(x => (x.n + " " + (x.a || "") + " " + (x.gs || "") + " " + (x.k || "")).toLowerCase().includes(q)).slice(0, 7);
  qSuggestIdx = -1;
  box.innerHTML = "";
  if (!qSuggestList.length) {
    const em = document.createElement("div");
    em.className = "anemria-suggest-sub";
    em.style.padding = "10px 12px";
    em.textContent = "No matching character or anime found";
    box.appendChild(em);
    box.hidden = false;
    return;
  }
  qSuggestList.forEach((it, idx) => {
    const row = document.createElement("div");
    row.className = "anemria-suggest-item";
    const left = document.createElement("span");
    left.textContent = (it.custom ? (it.e + " ") : "") + it.n;
    const right = document.createElement("span");
    right.className = "anemria-suggest-sub";
    right.textContent = it.custom ? ("Character · " + it.a) : (it.k || "Anime");
    row.append(left, right);
    row.addEventListener("mousedown", e => {
      e.preventDefault();
      $("q").value = it.n;
      hideQSuggest();
      openChat(it);
    });
    row.addEventListener("mouseenter", () => { qSuggestIdx = idx; highlightQSuggest(); });
    box.appendChild(row);
  });
  box.hidden = false;
}

/* ===== 6. EVENTS & AUTH SYNC ===== */
function handleAuthChange() {
  renderChatUserBadge();
  if (!isUserLoggedIn()) {
    setSidebarOpen(false);
  }
  if (cur) {
    const th = getActiveThread(cur);
    renderSavedSidebar(cur);
    redrawMessages(th);
  }
}

window.addEventListener("anemria-auth", handleAuthChange);
window.addEventListener("storage", e => {
  if (!e || e.key === USER_KEY || e.key === TOKEN_KEY || e.key === SAVED_CHATS_KEY || e.key === null) {
    handleAuthChange();
  }
});

$("form").onsubmit = e => { e.preventDefault(); send($("txt").value); };
$("back").onclick = closeChat;

if ($("authTabLogin")) $("authTabLogin").onclick = () => setAuthTab("login");
if ($("authTabSignup")) $("authTabSignup").onclick = () => setAuthTab("signup");
if ($("authModalCancel")) {
  $("authModalCancel").onclick = () => {
    pendingActionAfterLogin = null;
    closeFallbackAuthModal();
  };
}
if ($("authTogglePass") && $("authPasswordInput")) {
  $("authTogglePass").onclick = () => {
    const show = $("authPasswordInput").type === "password";
    $("authPasswordInput").type = show ? "text" : "password";
    $("authTogglePass").setAttribute("aria-pressed", String(show));
    $("authTogglePass").setAttribute("aria-label", show ? "Hide password" : "Show password");
  };
}

async function authenticateWithBackend({ mode, username, email, password }) {
  const endpoint = mode === "signup" ? "/auth/register" : "/auth/login";
  const payload = mode === "signup" ? { username, email, password } : { email, password };

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || "Authentication failed.");
  }
  if (data.requiresVerification) {
    throw new Error("Please verify your email code first.");
  }
  if (!data.token || !data.user) {
    throw new Error("Invalid response from server.");
  }
  return {
    token: data.token,
    user: {
      id: data.user.id || data.user._id,
      username: data.user.username,
      email: data.user.email,
      profilePicture: data.user.profilePicture || ""
    }
  };
}

if ($("authModalForm")) {
  $("authModalForm").onsubmit = async e => {
    e.preventDefault();
    const note = $("authModalNote");
    if (note) note.textContent = "";

    const email = ($("authEmailInput") ? $("authEmailInput").value : "").trim().toLowerCase();
    const pass = ($("authPasswordInput") ? $("authPasswordInput").value : "");
    const uname = ($("authUsernameInput") ? $("authUsernameInput").value : "").trim();

    if (!email || !pass) return;
    if (authMode === "signup" && !/^[a-zA-Z0-9_]{3,20}$/.test(uname)) {
      if (note) note.textContent = "Username: 3 to 20 letters, numbers or underscore.";
      return;
    }

    try {
      const res = await authenticateWithBackend({
        mode: authMode,
        username: uname,
        email,
        password: pass
      });
      ls.set(USER_KEY, JSON.stringify(res.user));
      ls.set(TOKEN_KEY, res.token);
      closeFallbackAuthModal();
      window.dispatchEvent(new Event("anemria-auth"));
      if (typeof window.updateHeaderAuth === "function") window.updateHeaderAuth();

      const nextFn = pendingActionAfterLogin;
      pendingActionAfterLogin = null;
      if (typeof nextFn === "function") nextFn();
    } catch (err) {
      if (note) {
        note.textContent = err && err.message ? err.message : "Could not reach backend server.";
      }
    }
  };
}

if ($("sidebarLoginBtn")) {
  $("sidebarLoginBtn").onclick = () => {
    if (!cur) return;
    triggerAuthModal(() => {
      if (!cur) return;
      renderSavedSidebar(cur);
      setSidebarOpen(true);
    }, "Log in to save and access your chats.");
  };
}

if ($("newChat")) {
  $("newChat").onclick = () => {
    if (!cur) return;
    if (!isUserLoggedIn()) {
      triggerAuthModal(() => {
        if (!cur) return;
        $("note").textContent = "";
        const fresh = createNewThread(cur);
        redrawMessages(fresh);
        renderSavedSidebar(cur);
        $("txt").focus();
      }, "Log in to start a saved chat.");
      return;
    }
    $("note").textContent = "";
    const fresh = createNewThread(cur);
    redrawMessages(fresh);
    renderSavedSidebar(cur);
    $("txt").focus();
  };
}

if ($("savedToggle")) {
  $("savedToggle").onclick = () => {
    if (!cur) return;
    if (!isUserLoggedIn()) {
      triggerAuthModal(() => {
        if (!cur) return;
        $("note").textContent = "";
        renderSavedSidebar(cur);
        setSidebarOpen(true);
      }, "Log in to view your saved chats.");
      return;
    }
    $("note").textContent = "";
    const isOpen = !!($("chat") && $("chat").classList.contains("sidebar-open"));
    renderSavedSidebar(cur);
    setSidebarOpen(!isOpen);
  };
}

if ($("closeSidebar")) $("closeSidebar").onclick = () => setSidebarOpen(false);
if ($("sidebarBackdrop")) $("sidebarBackdrop").onclick = () => setSidebarOpen(false);

document.addEventListener("keydown", e => {
  if (e.key === "Escape" && $("chat").classList.contains("open")) {
    if ($("chatAuthModal") && !$("chatAuthModal").hidden) {
      pendingActionAfterLogin = null;
      closeFallbackAuthModal();
    } else if ($("chat").classList.contains("sidebar-open")) {
      setSidebarOpen(false);
    } else {
      closeChat();
    }
  }
});

let tm;
$("q").oninput = () => {
  clearTimeout(tm);
  const val = $("q").value;
  renderQSuggestions(val);
  tm = setTimeout(renderHome, 150);
};
$("q").addEventListener("focus", () => { if ($("q").value.trim()) renderQSuggestions($("q").value); });

function doSearch() {
  hideQSuggest();
  renderHome();
  const t = $("browse") || $("sections");
  if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
}
$("qBtn").onclick = doSearch;
$("q").onkeydown = e => {
  const rows = qSuggestBox && !qSuggestBox.hidden ? [...qSuggestBox.querySelectorAll(".anemria-suggest-item")] : [];
  if (e.key === "ArrowDown" && rows.length) {
    e.preventDefault(); qSuggestIdx = (qSuggestIdx + 1) % rows.length; highlightQSuggest();
  } else if (e.key === "ArrowUp" && rows.length) {
    e.preventDefault(); qSuggestIdx = (qSuggestIdx - 1 + rows.length) % rows.length; highlightQSuggest();
  } else if (e.key === "Escape") {
    hideQSuggest();
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (qSuggestIdx >= 0 && qSuggestList[qSuggestIdx]) {
      const picked = qSuggestList[qSuggestIdx];
      $("q").value = picked.n;
      hideQSuggest();
      openChat(picked);
    } else {
      doSearch();
    }
  }
};
document.addEventListener("click", e => {
  if (qSuggestBox && !qSuggestBox.contains(e.target) && e.target !== $("q")) hideQSuggest();
});

const surpriseBtn = $("surprise");
if (surpriseBtn) surpriseBtn.onclick = () => openChat(pick(CHARS));

document.querySelectorAll(".faq-list details").forEach(d => {
  d.addEventListener("toggle", () => {
    if (d.open) document.querySelectorAll(".faq-list details").forEach(o => { if (o !== d) o.open = false; });
  });
});

/* ===== 7. START ===== */
syncSavedButtonState();
renderChatUserBadge();
renderChips(); renderHome(); setStatus("Loading anime…"); loadAnime();

/* ===== 8. OPEN CHAT FROM HOME PAGE (?char=ID&msg=TEXT) ===== */
(function() {
  const p = new URLSearchParams(location.search);
  const id = p.get("char"), msg = p.get("msg");
  if (!id) return;
  const it = CHARS.find(c => c.id === id);
  if (!it) return;
  openChat(it);
  if (msg) send(msg);
  history.replaceState(null, "", location.pathname);
})();