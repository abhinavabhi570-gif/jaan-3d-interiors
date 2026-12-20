// =========================================================================
// JAAN 3D & Interiors, Kollam — Core Application Engine
// =========================================================================

const IS_LIVE_FIREBASE =
  typeof JAAN_CONFIG !== "undefined" &&
  JAAN_CONFIG.firebase &&
  JAAN_CONFIG.firebase.apiKey !== "YOUR_FIREBASE_API_KEY" &&
  typeof firebase !== "undefined";

const IS_LIVE_CLOUDINARY =
  typeof JAAN_CONFIG !== "undefined" &&
  JAAN_CONFIG.cloudinary &&
  JAAN_CONFIG.cloudinary.cloudName !== "YOUR_CLOUD_NAME";

let auth = null;
let db = null;

if (IS_LIVE_FIREBASE) {
  if (!firebase.apps.length) {
    firebase.initializeApp(JAAN_CONFIG.firebase);
  }
  auth = firebase.auth();
  db = firebase.firestore();
}

// =========================================================================
// 1. HELPERS & SECURITY UTILITIES
// =========================================================================
function escapeHTML(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanPhone(p) {
  return String(p || "").replace(/\D/g, "").slice(-10);
}

function isAdminPhone(phone) {
  return cleanPhone(phone) === cleanPhone(JAAN_CONFIG.adminPhone);
}

function phoneToEmail(phone) {
  return `${cleanPhone(phone)}@jaan3d.app`;
}

function formatINR(num) {
  return "₹" + Math.round(Number(num) || 0).toLocaleString("en-IN");
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts === "number") return ts;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  return 0;
}

function getBasePageUrl() {
  return window.location.href.split("#")[0];
}

function showToast(msg, type = "info") {
  const box = document.getElementById("toastContainer");
  if (!box) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 300);
  }, 3600);
}

// Crisp architectural SVG generator for Demo Works (works 100% offline)
function makeArchSVG(title, subtitle, accentColor) {
  const safeTitle = escapeHTML(title);
  const safeSub = escapeHTML(subtitle);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0b1222"/>
        <stop offset="100%" stop-color="#17233a"/>
      </linearGradient>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${accentColor}" stop-opacity="0.9"/>
        <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.7"/>
      </linearGradient>
    </defs>
    <rect width="800" height="500" fill="url(#bg)"/>
    <g stroke="rgba(255,255,255,0.06)" stroke-width="1">
      <path d="M0 100 H800 M0 200 H800 M0 300 H800 M0 400 H800"/>
      <path d="M160 0 V500 M320 0 V500 M480 0 V500 M640 0 V500"/>
    </g>
    <polygon points="150,350 150,190 380,120 650,190 650,350" fill="rgba(212,175,55,0.08)" stroke="url(#g)" stroke-width="2.5"/>
    <rect x="210" y="210" width="140" height="140" fill="rgba(56,189,248,0.12)" stroke="${accentColor}" stroke-width="1.8"/>
    <rect x="380" y="185" width="210" height="165" fill="rgba(212,175,55,0.1)" stroke="#f6dc88" stroke-width="1.8"/>
    <line x1="90" y1="350" x2="710" y2="350" stroke="${accentColor}" stroke-width="2"/>
    <text x="400" y="410" fill="#f8fafc" font-family="sans-serif" font-size="24" font-weight="700" text-anchor="middle">${safeTitle}</text>
    <text x="400" y="442" fill="#94a3b8" font-family="sans-serif" font-size="14" text-anchor="middle">${safeSub}</text>
  </svg>`;
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

// =========================================================================
// 2. LOCAL PREVIEW DATABASE (Used automatically when Firebase keys are empty)
// =========================================================================
const LOCAL_KEY = "jaan_3d_interiors_db_v1";
const DEFAULT_FORM_FIELDS = [
  { id: "f_loc", label: "പ്രോജക്റ്റ് സ്ഥലം (Location / District)", type: "text", required: true, options: [] },
  { id: "f_style", label: "ഇഷ്ടമുള്ള ഡിസൈൻ സ്റ്റൈൽ", type: "select", required: true, options: ["Contemporary Modern", "Traditional Kerala", "Luxury Villa", "Commercial / Shop"] },
  { id: "f_sqft", label: "ഏകദേശ വിസ്തീർണ്ണം (Sq. Ft)", type: "number", required: true, options: [] },
  { id: "f_floors", label: "നിലകളുടെ എണ്ണം (Floors)", type: "select", required: true, options: ["Single Floor", "Double Floor", "3+ Floors", "Interior Only"] },
  { id: "f_notes", label: "പ്രത്യേക റിക്വയർമെന്റുകൾ (Requirements)", type: "textarea", required: false, options: [] }
];

function getSeedLocalDB() {
  const adminPhoneClean = cleanPhone(JAAN_CONFIG.adminPhone) || "9876543210";
  return {
    users: [
      { uid: "u_admin", name: "JAAN Studio Admin", phone: adminPhoneClean, password: "admin123", role: "admin" },
      { uid: "u_client1", name: "Arun Kumar (Demo Client)", phone: "9999999999", password: "client123", role: "client" }
    ],
    rates: { ...JAAN_CONFIG.defaultRates },
    formFields: [...DEFAULT_FORM_FIELDS],
    portfolio: [
      {
        id: "w_demo1",
        title: "Contemporary 2400 Sq.ft Villa — Kollam",
        category: "exterior",
        mediaType: "image",
        visibility: "public",
        description: "ഫ്ലാറ്റ് റൂഫ്, വാം എൽ.ഇ.ഡി എലിവേഷൻ ലൈറ്റിംഗ്, ലാൻഡ്‌സ്കേപ്പ് എന്നിവ ഉൾപ്പെടുത്തിയ മോഡേൺ 3D എലിവേഷൻ.",
        mediaUrl: makeArchSVG("CONTEMPORARY VILLA 3D", "JAAN 3D & Interiors • Kollam Exterior Render", "#d4af37"),
        createdAt: Date.now() - 300000
      },
      {
        id: "w_demo2",
        title: "Luxury Italian Kitchen & Living Interior",
        category: "interior",
        mediaType: "image",
        visibility: "private",
        description: "ഇറ്റാലിയൻ മാർബിൾ ഫിനിഷും ഹിഡൻ പ്രൊഫൈൽ ലൈറ്റിംഗും ചേർന്ന എക്സ്ക്ലൂസീവ് ഇന്റീരിയർ 3D ഡിസൈൻ (Members Only).",
        mediaUrl: makeArchSVG("LUXURY 3D INTERIOR", "Members Exclusive • Modular Kitchen & Living", "#38bdf8"),
        createdAt: Date.now() - 200000
      },
      {
        id: "w_demo3",
        title: "Traditional Kerala Nalukettu — 3D Concept",
        category: "video",
        mediaType: "image",
        visibility: "public",
        description: "ചരിഞ്ഞ മേൽക്കൂരയും മുറ്റവും ഉൾപ്പെടുന്ന കേരളീയ വാസ്തുവിദ്യാ 3D ഡിസൈൻ പ്രിവ്യൂ.",
        mediaUrl: makeArchSVG("KERALA TRADITIONAL 3D", "3D Walkthrough & Exterior Visualization", "#f59e0b"),
        createdAt: Date.now() - 100000
      }
    ],
    previews: [
      {
        id: "pv_demo1",
        clientPhone: "9999999999",
        title: "Arun Villa Front Elevation — Version 1",
        mediaType: "image",
        mediaUrl: makeArchSVG("ARUN VILLA — 3D ELEVATION V1", "Client Private 3D Render Preview", "#d4af37"),
        amount: 8500,
        adminNote: "ഫ്രണ്ട് സിറ്റ്-ഔട്ട് ലൈറ്റിംഗും വുഡൻ ക്ലാഡിംഗും ചേർത്തിട്ടുണ്ട്. പരിശോധിച്ച ശേഷം അഭിപ്രായം അറിയിക്കൂ.",
        viewed: false,
        paid: false,
        status: "pending",
        rating: 5,
        reviews: [],
        createdAt: Date.now() - 50000
      }
    ],
    enquiries: [
      {
        id: "enq_demo1",
        clientPhone: "9999999999",
        clientName: "Arun Kumar (Demo Client)",
        status: "3D Modeling",
        estimateSummary: "EXTERIOR • 1800 Sq.ft • 3 Images • 2 Views — Est: ₹17,650",
        answers: {
          "പ്രോജക്റ്റ് സ്ഥലം (Location / District)": "Kundara, Kollam",
          "ഇഷ്ടമുള്ള ഡിസൈൻ സ്റ്റൈൽ": "Contemporary Modern",
          "ഏകദേശ വിസ്തീർണ്ണം (Sq. Ft)": "1800"
        },
        fileUrl: "",
        createdAt: Date.now() - 90000
      }
    ],
    messages: [
      {
        id: "m_demo1",
        clientPhone: "9999999999",
        senderRole: "admin",
        senderName: "JAAN Studio Admin",
        text: "നമസ്കാരം! JAAN 3D & Interiors, കൊല്ലത്തിലേക്ക് സ്വാഗതം. നിങ്ങളുടെ 3D പ്രോജക്റ്റ് വിവരങ്ങൾ ഇവിടെ ചോദിക്കാവുന്നതാണ്.",
        createdAt: Date.now() - 80000
      }
    ],
    publicReviews: [
      {
        id: "rev_1",
        clientName: "Suresh Babu, Kollam",
        projectTitle: "2100 Sq.ft Contemporary Elevation",
        rating: 5,
        comment: "വളരെ കൃത്യതയുള്ള 3D റെൻഡറിംഗ്. പറഞ്ഞ മാറ്റങ്ങൾ വേഗത്തിൽ ചെയ്തു തന്നു!"
      },
      {
        id: "rev_2",
        clientName: "Meera Nair, Karunagappally",
        projectTitle: "Complete Home Interior 3D",
        rating: 5,
        comment: "കിച്ചനും ലിവിംഗ് റൂമും 3D-യിൽ കണ്ടത് പോലെ തന്നെ പണി പൂർത്തിയാക്കാൻ സാധിച്ചു."
      }
    ]
  };
}

function readLocalDB() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) {
      const seed = getSeedLocalDB();
      localStorage.setItem(LOCAL_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw);
  } catch (e) {
    return getSeedLocalDB();
  }
}

function writeLocalDB(data) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
  } catch (e) {
    showToast("ലോക്കൽ സ്റ്റോറേജ് പരിധി കഴിഞ്ഞു. വലിയ ഫയലുകൾക്ക് Cloudinary കീ ചേർക്കുക.", "error");
  }
}

// =========================================================================
// 3. APPLICATION STATE & MEDIA UPLOAD HELPER
// =========================================================================
const state = {
  currentUser: null,
  isAuthenticating: false,
  activeView: "home",
  portfolioFilter: "all",
  rates: { ...JAAN_CONFIG.defaultRates },
  formFields: [...DEFAULT_FORM_FIELDS],
  portfolio: [],
  previews: [],
  enquiries: [],
  publicReviews: [],
  activePreviewId: null,
  activePreviewUnlockedThisSession: false,
  reviewRating: 5,
  selectedAdminChatPhone: null,
  unsubClientChat: null,
  unsubAdminChat: null
};

async function uploadMediaFile(file, fallbackUrl = "") {
  if (!file) return fallbackUrl || "";

  if (IS_LIVE_CLOUDINARY) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("upload_preset", JAAN_CONFIG.cloudinary.uploadPreset);
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${JAAN_CONFIG.cloudinary.cloudName}/auto/upload`,
      { method: "POST", body: fd }
    );
    if (!res.ok) throw new Error("Cloudinary upload failed. Upload Preset 'Unsigned' ആണോ എന്ന് പരിശോധിക്കുക.");
    const data = await res.json();
    return data.secure_url;
  }

  // Video without Cloudinary in Live Firebase cannot be saved as a temporary blob URL
  if (file.type.startsWith("video/")) {
    if (IS_LIVE_FIREBASE) {
      throw new Error("വീഡിയോ അപ്‌ലോഡ് ചെയ്യാൻ js/config.js-ൽ Cloudinary Cloud Name ചേർക്കുക, അല്ലെങ്കിൽ നേരിട്ട് Video URL നൽകുക.");
    }
    showToast("Demo Mode: വീഡിയോ ഈ സെഷനിൽ പ്രവർത്തിക്കും. സ്ഥിരമായി സൂക്ഷിക്കാൻ Cloudinary കീ നൽകുക.", "info");
    return URL.createObjectURL(file);
  }

  // PDF without Cloudinary in Live Firebase — enforce safe 600KB Firestore limit
  if (file.type === "application/pdf" && IS_LIVE_FIREBASE && file.size > 600000) {
    throw new Error("വലിയ PDF ഫയലുകൾ അപ്‌ലോഡ് ചെയ്യാൻ js/config.js-ൽ Cloudinary സെറ്റ് ചെയ്യുക.");
  }

  // Compress images safely below Firestore 1MB doc limit when Cloudinary isn't set
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (file.type.startsWith("image/") && file.size > 250000) {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const scale = Math.min(1, 960 / Math.max(img.width, 1));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          let out = canvas.toDataURL("image/jpeg", 0.74);
          if (out.length > 720000) {
            out = canvas.toDataURL("image/jpeg", 0.52);
          }
          resolve(out);
        };
        img.onerror = () => resolve(reader.result);
        img.src = reader.result;
      } else {
        resolve(reader.result);
      }
    };
    reader.onerror = () => reject(new Error("ഫയൽ റീഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല."));
    reader.readAsDataURL(file);
  });
}

// =========================================================================
// 4. INITIALIZATION & NAVIGATION
// =========================================================================
async function initApp() {
  if (typeof setLanguage === "function") setLanguage(currentLang, false);
  // Close Lightbox on Escape & deter Ctrl+S / Ctrl+P inside View-Once Preview
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeWorkModal();
    if (state.activeView === "preview" && (e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "s" || e.key.toLowerCase() === "p")) {
      e.preventDefault();
      showToast(t("toast_no_save"), "error");
    }
  });

  if (!IS_LIVE_FIREBASE) {
    document.getElementById("demoModeStrip").classList.remove("hidden");
    document.getElementById("authDemoHint").classList.remove("hidden");
    const savedUser = sessionStorage.getItem("jaan_demo_user");
    if (savedUser) {
      try { state.currentUser = JSON.parse(savedUser); } catch (e) {}
    }
    await refreshAllData();
    handleHashRoute();
  } else {
    auth.onAuthStateChanged(async (fbUser) => {
      if (state.isAuthenticating) return;
      if (fbUser) {
        try {
          const doc = await db.collection("users").doc(fbUser.uid).get();
          const phone = cleanPhone(fbUser.email.split("@")[0]);
          const role = isAdminPhone(phone) ? "admin" : "client";
          state.currentUser = doc.exists
            ? { uid: fbUser.uid, ...doc.data(), phone, role }
            : { uid: fbUser.uid, name: "User", phone, role };
        } catch (err) {
          const phone = cleanPhone(fbUser.email.split("@")[0]);
          state.currentUser = { uid: fbUser.uid, name: "User", phone, role: isAdminPhone(phone) ? "admin" : "client" };
        }
      } else {
        state.currentUser = null;
      }
      await refreshAllData();
      handleHashRoute();
    });
  }
  window.addEventListener("hashchange", handleHashRoute);
}

async function refreshAllData() {
  if (!IS_LIVE_FIREBASE) {
    const ldb = readLocalDB();
    state.rates = { ...JAAN_CONFIG.defaultRates, ...(ldb.rates || {}) };
    state.formFields = Array.isArray(ldb.formFields) ? ldb.formFields : [...DEFAULT_FORM_FIELDS];
    state.portfolio = (ldb.portfolio || []).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    state.previews = (ldb.previews || []).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    state.enquiries = (ldb.enquiries || []).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    state.publicReviews = ldb.publicReviews || [];
  } else {
    try {
      const [rateDoc, formDoc, pfSnap, revSnap] = await Promise.all([
        db.collection("settings").doc("rates").get(),
        db.collection("settings").doc("enquiryForm").get(),
        db.collection("portfolio").orderBy("createdAt", "desc").get(),
        db.collection("publicReviews").orderBy("createdAt", "desc").limit(9).get()
      ]);
      if (rateDoc.exists) state.rates = { ...JAAN_CONFIG.defaultRates, ...rateDoc.data() };
      if (formDoc.exists && Array.isArray(formDoc.data().fields)) state.formFields = formDoc.data().fields;
      state.portfolio = pfSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      state.publicReviews = revSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      if (state.currentUser) {
        if (state.currentUser.role === "admin") {
          const [pvSnap, enqSnap] = await Promise.all([
            db.collection("previews").orderBy("createdAt", "desc").get(),
            db.collection("enquiries").orderBy("createdAt", "desc").get()
          ]);
          state.previews = pvSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
          state.enquiries = enqSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        } else {
          const [pvSnap, enqSnap] = await Promise.all([
            db.collection("previews").where("clientPhone", "==", cleanPhone(state.currentUser.phone)).get(),
            db.collection("enquiries").where("clientPhone", "==", cleanPhone(state.currentUser.phone)).get()
          ]);
          state.previews = pvSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
          state.enquiries = enqSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        }
      } else {
        state.previews = [];
        state.enquiries = [];
      }
    } catch (err) {
      console.error(err);
      showToast("ഡാറ്റ ലോഡ് ചെയ്യുന്നതിൽ പിശക്: " + err.message, "error");
    }
  }

  renderNavbar();
  renderPortfolio();
  calculateFee();
  renderPublicReviews();
}

function handleHashRoute() {
  const hash = window.location.hash || "";
  if (hash.startsWith("#preview=")) {
    const id = decodeURIComponent(hash.replace("#preview=", ""));
    if (state.activeView === "preview" && state.activePreviewId === id) return;
    openSecurePreview(id);
    return;
  }
  if (state.activeView === "client" && state.currentUser) {
    renderClientDashboard();
  } else if (state.activeView === "admin" && state.currentUser && state.currentUser.role === "admin") {
    renderAdminDashboard();
  } else {
    navigateTo("home");
  }
}

function navigateTo(viewName, scrollToId = null) {
  ["home", "auth", "client", "preview", "admin"].forEach((v) => {
    document.getElementById(`view-${v}`).classList.add("hidden");
  });

  if (viewName === "client" && !state.currentUser) viewName = "auth";
  if (viewName === "admin" && (!state.currentUser || state.currentUser.role !== "admin")) viewName = "auth";

  state.activeView = viewName;
  document.getElementById(`view-${viewName}`).classList.remove("hidden");

  if (viewName !== "preview" && window.location.hash.startsWith("#preview=")) {
    try {
      history.replaceState(null, "", getBasePageUrl());
    } catch (e) {
      window.location.hash = "";
    }
  }

  if (viewName === "client") renderClientDashboard();
  if (viewName === "admin") renderAdminDashboard();

  if (scrollToId) {
    setTimeout(() => {
      const el = document.getElementById(scrollToId);
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }, 60);
  } else {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function toggleMobileMenu(forceState) {
  const drawer = document.getElementById("mobileDrawer");
  if (typeof forceState === "boolean") {
    drawer.classList.toggle("open", forceState);
  } else {
    drawer.classList.toggle("open");
  }
}

function renderNavbar() {
  const area = document.getElementById("navAuthArea");
  if (!state.currentUser) {
    area.innerHTML = `<button class="btn btn-gold btn-sm" onclick="navigateTo('auth')">${escapeHTML(t("nav_login"))}</button>`;
    return;
  }
  const isAdmin = state.currentUser.role === "admin";
  area.innerHTML = `
    <button class="btn btn-gold btn-sm" onclick="navigateTo('${isAdmin ? "admin" : "client"}')">
      ${escapeHTML(isAdmin ? t("nav_admin") : t("nav_dashboard"))}
    </button>
    <button class="btn btn-outline btn-sm" onclick="logoutUser()">${escapeHTML(t("nav_logout"))}</button>
  `;
}

function handleQuickEnquiry() {
  if (!state.currentUser) {
    showToast(t("toast_login_first"), "info");
    navigateTo("auth");
  } else if (state.currentUser.role === "admin") {
    navigateTo("admin");
  } else {
    navigateTo("client");
    switchClientTab("enquiry");
  }
}

// =========================================================================
// 5. PORTFOLIO, LIGHTBOX & FEE CALCULATOR
// =========================================================================
function setPortfolioFilter(filter, btnEl) {
  state.portfolioFilter = filter;
  document.querySelectorAll("#portfolioFilterBar .filter-btn").forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  renderPortfolio();
}

function renderPortfolio() {
  const grid = document.getElementById("portfolioGrid");
  const list = state.portfolioFilter === "all"
    ? state.portfolio
    : state.portfolio.filter((w) => w.category === state.portfolioFilter || w.mediaType === state.portfolioFilter);

  if (!list.length) {
    grid.innerHTML = `<div class="glass-panel" style="grid-column:1/-1; text-align:center; color:var(--text-muted);">${escapeHTML(t("no_works"))}</div>`;
    return;
  }

  grid.innerHTML = list.map((item) => {
    const isLocked = item.visibility === "private" && !state.currentUser;
    const badgeClass = item.visibility === "private" ? "badge-warning" : "badge-gold";
    const badgeText = item.visibility === "private" ? t("badge_private") : t("badge_public");
    const mediaTag = item.mediaType === "video"
      ? `<video class="media-content" src="${escapeHTML(item.mediaUrl)}" muted loop playsinline></video>`
      : `<img class="media-content" src="${escapeHTML(item.mediaUrl)}" alt="${escapeHTML(item.title)}" loading="lazy" />`;

    return `
      <article class="work-card ${isLocked ? "is-locked" : ""}">
        <div class="media-box" oncontextmenu="return false;">
          <span class="badge ${badgeClass} media-badge">${badgeText}</span>
          ${mediaTag}
          ${isLocked ? `
            <div class="lock-overlay">
              <div style="font-size:1.8rem;">🔒</div>
              <span>${escapeHTML(t("locked_msg"))}</span>
              <button class="btn btn-gold btn-sm" onclick="navigateTo('auth')">${escapeHTML(t("nav_login"))}</button>
            </div>
          ` : ""}
        </div>
        <div class="work-body">
          <div class="work-meta">
            <span>${escapeHTML(item.category)}</span>
            <span>${escapeHTML(item.mediaType === "video" ? t("type_video") : t("type_render"))}</span>
          </div>
          <h3>${escapeHTML(item.title)}</h3>
          <p>${escapeHTML(item.description || "")}</p>
          ${!isLocked ? `<button class="btn btn-outline btn-sm" style="width:100%;" onclick="openWorkModal('${escapeHTML(item.id)}')">${escapeHTML(t("btn_view_large"))}</button>` : ""}
        </div>
      </article>
    `;
  }).join("");
}

function openWorkModal(id) {
  const item = state.portfolio.find((w) => w.id === id);
  if (!item) return;
  document.getElementById("modalMeta").textContent = `${item.category.toUpperCase()} • ${item.mediaType.toUpperCase()}`;
  document.getElementById("modalTitle").textContent = item.title;
  document.getElementById("modalDesc").textContent = item.description || "";
  const box = document.getElementById("modalMedia");
  box.innerHTML = item.mediaType === "video"
    ? `<video src="${escapeHTML(item.mediaUrl)}" controls controlsList="nodownload" style="width:100%; max-height:66vh;"></video>`
    : `<img src="${escapeHTML(item.mediaUrl)}" style="width:100%; max-height:66vh; object-fit:contain;" />`;
  document.getElementById("workModal").classList.add("open");
}

function handleModalBackdropClick(e) {
  if (e.target && e.target.id === "workModal") closeWorkModal();
}

function closeWorkModal() {
  document.getElementById("workModal").classList.remove("open");
  document.getElementById("modalMedia").innerHTML = "";
}

function calculateFee() {
  const type = document.getElementById("calcType").value;
  const sqFt = Math.max(0, Number(document.getElementById("calcSqFt").value) || 0);
  const images = Math.max(0, Number(document.getElementById("calcImages").value) || 0);
  const views = Math.max(0, Number(document.getElementById("calcViews").value) || 0);
  const hasVideo = document.getElementById("calcVideo").checked;

  let mult = 1;
  if (type === "interior") mult = Number(state.rates.interiorMultiplier) || 1.25;
  if (type === "both") mult = Number(state.rates.comboMultiplier) || 1.6;

  const areaCost = sqFt * (Number(state.rates.perSqFt) || 0) * mult;
  const imgCost = images * (Number(state.rates.perImage) || 0);
  const viewCost = views * (Number(state.rates.perView) || 0);
  const vidCost = hasVideo ? (Number(state.rates.walkthroughFee) || 0) : 0;
  const total = areaCost + imgCost + viewCost + vidCost;

  document.getElementById("totalEstimate").textContent = formatINR(total);
  document.getElementById("rateSummaryBadge").textContent = `₹${state.rates.perSqFt}/Sq.ft • ₹${state.rates.perImage}/Image • ₹${state.rates.perView}/View`;
  document.getElementById("estimateBreakdown").innerHTML = `
    <li><span>${escapeHTML(t("bd_area"))} (${sqFt} Sq.ft • ${type.toUpperCase()})</span> <strong>${formatINR(areaCost)}</strong></li>
    <li><span>${escapeHTML(t("bd_images"))} (${images})</span> <strong>${formatINR(imgCost)}</strong></li>
    <li><span>${escapeHTML(t("bd_views"))} (${views})</span> <strong>${formatINR(viewCost)}</strong></li>
    ${hasVideo ? `<li><span>${escapeHTML(t("bd_video"))}</span> <strong>${formatINR(vidCost)}</strong></li>` : ""}
  `;
  return { type, sqFt, images, views, hasVideo, total: Math.round(total) };
}

function carryEstimateToEnquiry() {
  const est = calculateFee();
  const summary = `${est.type.toUpperCase()} • ${est.sqFt} Sq.ft • ${est.images} Images • ${est.views} Views${est.hasVideo ? " + 3D Video" : ""} — Est: ${formatINR(est.total)}`;
  sessionStorage.setItem("jaan_pending_estimate", summary);
  if (!state.currentUser) {
    showToast(t("toast_est_saved"), "success");
    navigateTo("auth");
  } else if (state.currentUser.role === "admin") {
    showToast("ഇത് അഡ്മിൻ അക്കൗണ്ടാണ്. ക്ലയന്റ് അക്കൗണ്ടിൽ നിന്നാണ് എൻക്വയറി അയക്കേണ്ടത്.", "info");
  } else {
    navigateTo("client");
    switchClientTab("enquiry");
  }
}

function renderPublicReviews() {
  const grid = document.getElementById("publicReviewsGrid");
  if (!state.publicReviews.length) {
    grid.innerHTML = `<div class="glass-panel" style="color:var(--text-muted);">${escapeHTML(t("no_reviews"))}</div>`;
    return;
  }
  grid.innerHTML = state.publicReviews.map((r) => `
    <div class="glass-panel" style="padding:20px;">
      <div style="color:var(--gold-light); letter-spacing:2px; margin-bottom:8px;">${"★".repeat(Math.min(5, Math.max(1, r.rating || 5)))}</div>
      <p style="font-size:0.9rem; margin-bottom:14px;">"${escapeHTML(r.comment)}"</p>
      <strong style="font-size:0.86rem;">${escapeHTML(r.clientName)}</strong>
      <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHTML(r.projectTitle || "JAAN 3D Client")}</div>
    </div>
  `).join("");
}

// =========================================================================
// 6. AUTHENTICATION (Phone Number + Password)
// =========================================================================
function switchAuthTab(mode) {
  const isLogin = mode === "login";
  document.getElementById("authTabLogin").classList.toggle("active", isLogin);
  document.getElementById("authTabRegister").classList.toggle("active", !isLogin);
  document.getElementById("loginForm").classList.toggle("hidden", !isLogin);
  document.getElementById("registerForm").classList.toggle("hidden", isLogin);
}

async function handleLogin(e) {
  e.preventDefault();
  const phone = cleanPhone(document.getElementById("loginPhone").value);
  const pass = document.getElementById("loginPass").value;
  if (phone.length !== 10) return showToast(t("toast_phone_err"), "error");

  const btn = document.getElementById("loginSubmitBtn");
  btn.disabled = true;
  btn.textContent = t("btn_logging_in");

  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      const found = ldb.users.find((u) => cleanPhone(u.phone) === phone && u.password === pass);
      if (!found) {
        showToast(t("toast_login_err"), "error");
        return;
      }
      state.currentUser = { uid: found.uid, name: found.name, phone: cleanPhone(found.phone), role: found.role };
      sessionStorage.setItem("jaan_demo_user", JSON.stringify(state.currentUser));
      await refreshAllData();
      showToast(t("toast_login_ok"), "success");
      navigateTo(found.role === "admin" ? "admin" : "client");
      return;
    }

    state.isAuthenticating = true;
    const cred = await auth.signInWithEmailAndPassword(phoneToEmail(phone), pass);
    const doc = await db.collection("users").doc(cred.user.uid).get();
    const role = isAdminPhone(phone) ? "admin" : "client";
    state.currentUser = doc.exists
      ? { uid: cred.user.uid, ...doc.data(), phone, role }
      : { uid: cred.user.uid, name: "User", phone, role };
    await refreshAllData();
    showToast(t("toast_login_ok"), "success");
    navigateTo(role === "admin" ? "admin" : "client");
  } catch (err) {
    showToast(t("toast_login_err"), "error");
  } finally {
    state.isAuthenticating = false;
    btn.disabled = false;
    btn.textContent = t("btn_login");
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById("regName").value.trim();
  const phone = cleanPhone(document.getElementById("regPhone").value);
  const pass = document.getElementById("regPass").value;
  if (phone.length !== 10) return showToast(t("toast_phone_err"), "error");

  const btn = document.getElementById("regSubmitBtn");
  btn.disabled = true;
  btn.textContent = t("btn_registering");

  const role = isAdminPhone(phone) ? "admin" : "client";

  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      if (ldb.users.some((u) => cleanPhone(u.phone) === phone)) {
        showToast(t("toast_reg_exists"), "error");
        return;
      }
      const newUser = { uid: makeId("u"), name, phone, password: pass, role };
      ldb.users.push(newUser);
      writeLocalDB(ldb);
      state.currentUser = { uid: newUser.uid, name, phone, role };
      sessionStorage.setItem("jaan_demo_user", JSON.stringify(state.currentUser));
      await refreshAllData();
      showToast(t("toast_reg_ok"), "success");
      navigateTo(role === "admin" ? "admin" : "client");
      return;
    }

    state.isAuthenticating = true;
    const cred = await auth.createUserWithEmailAndPassword(phoneToEmail(phone), pass);
    await db.collection("users").doc(cred.user.uid).set({
      name, phone, role, createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    state.currentUser = { uid: cred.user.uid, name, phone, role };
    await refreshAllData();
    showToast(t("toast_reg_ok"), "success");
    navigateTo(role === "admin" ? "admin" : "client");
  } catch (err) {
    if (err && err.code === "auth/email-already-in-use") {
      showToast(t("toast_reg_exists"), "error");
    } else {
      showToast("രജിസ്ട്രേഷൻ പിശക്: " + (err.message || err), "error");
    }
  } finally {
    state.isAuthenticating = false;
    btn.disabled = false;
    btn.textContent = t("btn_register");
  }
}

async function logoutUser() {
  if (state.unsubClientChat) { state.unsubClientChat(); state.unsubClientChat = null; }
  if (state.unsubAdminChat) { state.unsubAdminChat(); state.unsubAdminChat = null; }
  if (IS_LIVE_FIREBASE && auth) {
    await auth.signOut();
  } else {
    sessionStorage.removeItem("jaan_demo_user");
    state.currentUser = null;
    await refreshAllData();
  }
  showToast(t("toast_logout"), "info");
  navigateTo("home");
}

// =========================================================================
// 7. CLIENT DASHBOARD (Previews, Dynamic Enquiry Form, Live Messenger)
// =========================================================================
function renderClientDashboard() {
  if (!state.currentUser) return;
  document.getElementById("clientWelcomeTitle").textContent = `${t("welcome_prefix")}, ${state.currentUser.name} (${state.currentUser.phone})`;
  renderClientPreviews();
  renderDynamicEnquiryForm();
  renderClientEnquiries();
  loadClientChat();
}

function switchClientTab(tab) {
  ["previews", "enquiry", "messenger"].forEach((t) => {
    document.getElementById(`cTab-${t}`).classList.toggle("hidden", t !== tab);
    document.getElementById(`cTabBtn-${t}`).classList.toggle("active", t === tab);
  });
  if (tab === "messenger") loadClientChat();
}

function renderClientPreviews() {
  const box = document.getElementById("clientPreviewsList");
  const myPreviews = state.previews.filter((p) => cleanPhone(p.clientPhone) === cleanPhone(state.currentUser.phone));
  if (!myPreviews.length) {
    box.innerHTML = `<p style="color:var(--text-muted); font-size:0.9rem;">${escapeHTML(t("no_client_pv"))}</p>`;
    return;
  }

  box.innerHTML = myPreviews.map((p) => {
    let badge = `<span class="badge badge-cyan">👁️ 1 View Available</span>`;
    if (p.paid) badge = `<span class="badge badge-success">✅ Paid • HD Unlocked</span>`;
    else if (p.viewed) badge = `<span class="badge badge-danger">🔒 View-Once Used</span>`;

    const statusBadge = p.status === "approved"
      ? `<span class="badge badge-success">Work OK</span>`
      : p.status === "changes_needed"
        ? `<span class="badge badge-warning">Changes Requested</span>`
        : `<span class="badge badge-gold">Review Pending</span>`;

    return `
      <div class="item-card">
        <div class="item-card-top">
          <div>
            <strong>${escapeHTML(p.title)}</strong>
            <div style="font-size:0.8rem; color:var(--text-muted); margin-top:3px;">${escapeHTML(p.adminNote || "")}</div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">${badge} ${statusBadge}</div>
        </div>
        <div class="action-row">
          <button class="btn btn-gold btn-sm" onclick="openSecurePreview('${escapeHTML(p.id)}')">
            ${escapeHTML(p.paid ? t("btn_open_hd") : p.viewed ? t("btn_give_review") : t("btn_open_once"))}
          </button>
        </div>
      </div>
    `;
  }).join("");
}

function renderDynamicEnquiryForm() {
  const wrap = document.getElementById("dynamicEnquiryFields");
  const est = sessionStorage.getItem("jaan_pending_estimate");
  const banner = document.getElementById("pendingEstimateBanner");
  if (est) {
    banner.innerHTML = `<strong>${escapeHTML(t("selected_estimate"))}:</strong> ${escapeHTML(est)}`;
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }

  if (!state.formFields.length) {
    wrap.innerHTML = `<p style="color:var(--text-muted); font-size:0.84rem; margin-bottom:14px;">നിലവിൽ ഫോം ഫീൽഡുകൾ സെറ്റ് ചെയ്തിട്ടില്ല.</p>`;
    return;
  }

  wrap.innerHTML = state.formFields.map((f, idx) => {
    const fid = `dynField_${idx}`;
    const reqAttr = f.required ? "required" : "";
    let inputHtml = "";
    if (f.type === "textarea") {
      inputHtml = `<textarea id="${fid}" data-label="${escapeHTML(f.label)}" rows="3" ${reqAttr}></textarea>`;
    } else if (f.type === "select") {
      const opts = (f.options || []).map((o) => `<option value="${escapeHTML(o)}">${escapeHTML(o)}</option>`).join("");
      inputHtml = `<select id="${fid}" data-label="${escapeHTML(f.label)}" ${reqAttr}>${opts}</select>`;
    } else {
      inputHtml = `<input type="${escapeHTML(f.type)}" id="${fid}" data-label="${escapeHTML(f.label)}" ${reqAttr} />`;
    }
    return `
      <div class="input-group">
        <label for="${fid}">${escapeHTML(f.label)} ${f.required ? "<span style='color:var(--gold)'>*</span>" : ""}</label>
        ${inputHtml}
      </div>
    `;
  }).join("");
}

async function submitClientEnquiry(e) {
  e.preventDefault();
  const btn = document.getElementById("submitEnquiryBtn");
  btn.disabled = true;
  btn.textContent = t("btn_sending");

  try {
    const answers = {};
    state.formFields.forEach((f, idx) => {
      const el = document.getElementById(`dynField_${idx}`);
      if (el) answers[f.label] = el.value;
    });

    const fileInput = document.getElementById("clientReqFile");
    const fileUrl = fileInput.files[0] ? await uploadMediaFile(fileInput.files[0]) : "";
    const estimateSummary = sessionStorage.getItem("jaan_pending_estimate") || "Direct Enquiry";

    const record = {
      clientPhone: cleanPhone(state.currentUser.phone),
      clientName: state.currentUser.name,
      status: "New",
      estimateSummary,
      answers,
      fileUrl,
      createdAt: Date.now()
    };

    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      record.id = makeId("enq");
      ldb.enquiries.unshift(record);
      writeLocalDB(ldb);
    } else {
      await db.collection("enquiries").add({
        ...record,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }

    sessionStorage.removeItem("jaan_pending_estimate");
    document.getElementById("clientEnquiryForm").reset();
    await refreshAllData();
    renderDynamicEnquiryForm();
    renderClientEnquiries();
    showToast(t("toast_enq_ok"), "success");
  } catch (err) {
    showToast("എൻക്വയറി അയക്കാൻ കഴിഞ്ഞില്ല: " + err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = t("btn_submit_enq");
  }
}

function renderClientEnquiries() {
  const box = document.getElementById("clientEnquiriesHistory");
  const mine = state.enquiries.filter((e) => cleanPhone(e.clientPhone) === cleanPhone(state.currentUser.phone));
  if (!mine.length) {
    box.innerHTML = `<p style="color:var(--text-muted); font-size:0.86rem;">${escapeHTML(t("no_client_enq"))}</p>`;
    return;
  }
  box.innerHTML = mine.map((enq) => `
    <div class="item-card">
      <div class="item-card-top">
        <strong style="font-size:0.88rem;">${escapeHTML(enq.estimateSummary)}</strong>
        <span class="badge badge-cyan">${escapeHTML(enq.status)}</span>
      </div>
      <div style="font-size:0.8rem; color:var(--text-muted);">
        ${Object.entries(enq.answers || {}).map(([k, v]) => `<div><strong>${escapeHTML(k)}:</strong> ${escapeHTML(v)}</div>`).join("")}
      </div>
      ${enq.fileUrl ? `<div style="margin-top:8px;"><a href="${escapeHTML(enq.fileUrl)}" target="_blank" class="btn btn-outline btn-sm">${escapeHTML(t("btn_uploaded_file"))}</a></div>` : ""}
    </div>
  `).join("");
}

function loadClientChat() {
  if (!state.currentUser) return;
  const phone = cleanPhone(state.currentUser.phone);
  const box = document.getElementById("clientChatMessages");

  if (!IS_LIVE_FIREBASE) {
    const ldb = readLocalDB();
    const msgs = (ldb.messages || []).filter((m) => cleanPhone(m.clientPhone) === phone);
    renderChatBubbles(box, msgs, "client");
    return;
  }

  if (state.unsubClientChat) state.unsubClientChat();
  state.unsubClientChat = db.collection("chats").doc(phone).collection("messages")
    .orderBy("createdAt", "asc")
    .onSnapshot(
      (snap) => {
        const msgs = snap.docs.map((d) => d.data());
        renderChatBubbles(box, msgs, "client");
      },
      (err) => {
        showToast("ചാറ്റ് ലോഡ് ചെയ്യുന്നതിൽ പിശക്: " + err.message, "error");
      }
    );
}

async function sendClientMessage(e) {
  e.preventDefault();
  const input = document.getElementById("clientChatInput");
  const text = input.value.trim();
  if (!text || !state.currentUser) return;
  input.value = "";

  const phone = cleanPhone(state.currentUser.phone);
  const msg = {
    id: makeId("m"),
    clientPhone: phone,
    senderRole: "client",
    senderName: state.currentUser.name,
    text,
    createdAt: Date.now()
  };

  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      ldb.messages.push(msg);
      writeLocalDB(ldb);
      loadClientChat();
    } else {
      const chatRef = db.collection("chats").doc(phone);
      await chatRef.set({
        clientPhone: phone,
        clientName: state.currentUser.name,
        lastMessage: text,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      await chatRef.collection("messages").add({
        ...msg,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
  } catch (err) {
    showToast("മെസ്സേജ് അയക്കാൻ കഴിഞ്ഞില്ല: " + err.message, "error");
  }
}

function renderChatBubbles(container, msgs, viewerRole) {
  if (!msgs.length) {
    container.innerHTML = `<p style="color:var(--text-muted); text-align:center; margin:auto; font-size:0.86rem;">${escapeHTML(t("no_messages"))}</p>`;
    return;
  }
  container.innerHTML = msgs.map((m) => {
    const isMe = m.senderRole === viewerRole;
    const ms = toMillis(m.createdAt) || Date.now();
    const ts = new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return `
      <div class="msg-bubble ${isMe ? "msg-me" : "msg-other"}">
        <div>${escapeHTML(m.text)}</div>
        <span class="msg-meta">${escapeHTML(m.senderName || m.senderRole)} • ${ts}</span>
      </div>
    `;
  }).join("");
  container.scrollTop = container.scrollHeight;
}

// =========================================================================
// 8. SECURE VIEW-ONCE PREVIEW, WATERMARK & CLIENT REVIEW SYSTEM
// =========================================================================
async function fetchPreviewById(id) {
  if (!IS_LIVE_FIREBASE) {
    const ldb = readLocalDB();
    return (ldb.previews || []).find((p) => p.id === id) || null;
  }
  const doc = await db.collection("previews").doc(id).get();
  return doc.exists ? { id: doc.id, ...doc.data() } : null;
}

async function openSecurePreview(id) {
  let pv = null;
  try {
    pv = await fetchPreviewById(id);
  } catch (err) {
    showToast("പ്രിവ്യൂ ലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല: " + err.message, "error");
    return;
  }

  if (!pv) {
    showToast("ഈ പ്രിവ്യൂ ലിങ്ക് കണ്ടെത്താനായില്ല.", "error");
    navigateTo("home");
    return;
  }

  state.activePreviewId = id;
  state.activePreviewUnlockedThisSession = false;
  window.location.hash = `preview=${encodeURIComponent(id)}`;

  ["home", "auth", "client", "admin"].forEach((v) => document.getElementById(`view-${v}`).classList.add("hidden"));
  document.getElementById("view-preview").classList.remove("hidden");
  state.activeView = "preview";

  renderPreviewScreen(pv);
}

function renderPreviewScreen(pv) {
  document.getElementById("pvTitle").textContent = pv.title;
  document.getElementById("pvVersionInfo").textContent = `Client: ${pv.clientPhone} • Type: ${pv.mediaType.toUpperCase()}`;
  document.getElementById("pvAdminNote").textContent = pv.adminNote ? `Studio Note: ${pv.adminNote}` : "";
  document.getElementById("pvPaymentInfoBox").innerHTML = `
    <strong>Balance Fee:</strong> ${pv.amount ? formatINR(pv.amount) : "As discussed"}<br />
    <strong>Payment:</strong> ${escapeHTML(state.rates.upiInfo || JAAN_CONFIG.defaultRates.upiInfo)}
  `;

  const badges = document.getElementById("pvBadges");
  badges.innerHTML = `
    ${pv.paid ? `<span class="badge badge-success">✅ Paid • Full HD Unlocked</span>` : pv.viewed ? `<span class="badge badge-danger">🔒 View-Once Locked</span>` : `<span class="badge badge-cyan">👁️ 1 View Remaining</span>`}
    ${pv.status === "approved" ? `<span class="badge badge-success">Work OK</span>` : pv.status === "changes_needed" ? `<span class="badge badge-warning">Changes Requested</span>` : `<span class="badge badge-gold">Awaiting Client Review</span>`}
  `;

  const gate = document.getElementById("pvGateBox");
  const stage = document.getElementById("pvMediaStage");
  const expired = document.getElementById("pvExpiredBox");
  const paidBar = document.getElementById("pvPaidBar");
  const wmLayer = document.getElementById("pvWatermarkLayer");

  gate.classList.add("hidden");
  stage.classList.add("hidden");
  expired.classList.add("hidden");
  paidBar.classList.add("hidden");
  wmLayer.classList.add("hidden");

  const isAdminViewing = state.currentUser && state.currentUser.role === "admin";

  if (pv.paid || isAdminViewing) {
    mountPreviewMedia(pv, false);
    stage.classList.remove("hidden");
    if (pv.paid) {
      paidBar.classList.remove("hidden");
      document.getElementById("pvDownloadBtn").href = pv.mediaUrl;
    }
  } else if (state.activePreviewUnlockedThisSession) {
    mountPreviewMedia(pv, true);
    stage.classList.remove("hidden");
    wmLayer.classList.remove("hidden");
  } else if (!pv.viewed) {
    gate.classList.remove("hidden");
  } else {
    expired.classList.remove("hidden");
  }

  renderPreviewReviewHistory(pv);
}

function mountPreviewMedia(pv, withWatermark) {
  const container = document.getElementById("pvMediaContainer");
  if (pv.mediaType === "video") {
    container.innerHTML = `<video src="${escapeHTML(pv.mediaUrl)}" controls controlsList="nodownload" disablePictureInPicture oncontextmenu="return false;"></video>`;
  } else {
    container.innerHTML = `<img src="${escapeHTML(pv.mediaUrl)}" draggable="false" oncontextmenu="return false;" alt="${escapeHTML(pv.title)}" />`;
  }

  if (withWatermark) {
    const wm = document.getElementById("pvWatermarkLayer");
    const stampText = `JAAN 3D &amp; INTERIORS • KOLLAM<br/>UNPAID PREVIEW • ${escapeHTML(pv.clientPhone)}`;
    wm.innerHTML = Array.from({ length: 12 }, () => `<div class="watermark-stamp">${stampText}</div>`).join("");
  }
}

async function unlockAndConsumePreview() {
  const id = state.activePreviewId;
  const pv = await fetchPreviewById(id);
  if (!pv || pv.viewed) {
    showToast(t("toast_pv_expired"), "error");
    if (pv) renderPreviewScreen(pv);
    return;
  }

  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      const target = ldb.previews.find((p) => p.id === id);
      if (target) {
        target.viewed = true;
        writeLocalDB(ldb);
      }
    } else {
      await db.collection("previews").doc(id).update({
        viewed: true,
        viewedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }

    pv.viewed = true;
    state.activePreviewUnlockedThisSession = true;
    renderPreviewScreen(pv);
    showToast(t("toast_pv_unlocked"), "info");
  } catch (err) {
    showToast("പ്രിവ്യൂ തുറക്കാൻ കഴിഞ്ഞില്ല: " + err.message, "error");
  }
}

function setReviewRating(val) {
  state.reviewRating = val;
  document.querySelectorAll("#reviewStarRow .star-btn").forEach((btn, i) => {
    btn.classList.toggle("active", i < val);
  });
}

async function submitPreviewReview(e) {
  e.preventDefault();
  const id = state.activePreviewId;
  const decision = document.querySelector('input[name="workDecision"]:checked').value;
  const comment = document.getElementById("pvCommentInput").value.trim();
  if (!comment) return;

  const reviewEntry = {
    decision,
    rating: state.reviewRating,
    comment,
    by: state.currentUser ? state.currentUser.name : "Client",
    createdAt: Date.now()
  };

  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      const pv = ldb.previews.find((p) => p.id === id);
      if (!pv) return;
      pv.status = decision;
      pv.rating = state.reviewRating;
      pv.reviews = pv.reviews || [];
      pv.reviews.unshift(reviewEntry);

      if (decision === "approved" && state.reviewRating >= 4) {
        ldb.publicReviews.unshift({
          id: makeId("rev"),
          clientName: reviewEntry.by,
          projectTitle: pv.title,
          rating: state.reviewRating,
          comment
        });
      }
      writeLocalDB(ldb);
    } else {
      const pvRef = db.collection("previews").doc(id);
      await pvRef.update({
        status: decision,
        rating: state.reviewRating,
        reviews: firebase.firestore.FieldValue.arrayUnion(reviewEntry)
      });
      if (decision === "approved" && state.reviewRating >= 4) {
        const pv = await fetchPreviewById(id);
        await db.collection("publicReviews").add({
          clientName: reviewEntry.by,
          projectTitle: pv ? pv.title : "JAAN 3D Project",
          rating: state.reviewRating,
          comment,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      }
    }

    document.getElementById("pvCommentInput").value = "";
    await refreshAllData();
    const updated = await fetchPreviewById(id);
    if (updated) renderPreviewScreen(updated);
    showToast(decision === "approved" ? t("toast_rev_ok") : t("toast_rev_chg"), "success");
  } catch (err) {
    showToast("റിവ്യൂ സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല: " + err.message, "error");
  }
}

function renderPreviewReviewHistory(pv) {
  const box = document.getElementById("pvReviewHistory");
  const list = [...(pv.reviews || [])].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  if (!list.length) {
    box.innerHTML = "";
    return;
  }
  box.innerHTML = `<h4 style="font-size:0.9rem; margin-bottom:10px; color:var(--gold-light);">${escapeHTML(t("rev_history_title"))}</h4>` +
    list.map((r) => `
      <div class="item-card" style="padding:12px;">
        <div class="item-card-top" style="margin-bottom:4px;">
          <strong>${escapeHTML(r.by || "Client")} • ${"★".repeat(Math.min(5, Math.max(1, r.rating || 5)))}</strong>
          <span class="badge ${r.decision === "approved" ? "badge-success" : "badge-warning"}">
            ${r.decision === "approved" ? "Work OK" : "Changes Needed"}
          </span>
        </div>
        <p style="font-size:0.86rem; color:var(--text-muted);">${escapeHTML(r.comment)}</p>
      </div>
    `).join("");
}

function exitPreviewView() {
  state.activePreviewUnlockedThisSession = false;
  if (state.currentUser) {
    navigateTo(state.currentUser.role === "admin" ? "admin" : "client");
  } else {
    navigateTo("home");
  }
}

// =========================================================================
// 9. ADMIN PANEL (All 6 Modules)
// =========================================================================
function renderAdminDashboard() {
  renderAdminPortfolioList();
  renderAdminPreviewsList();
  renderAdminEnquiriesList();
  renderAdminFormFieldsList();
  populateAdminRatesForm();
  renderAdminChatThreads();
}

function switchAdminTab(tab) {
  ["portfolio", "previews", "enquiries", "formbuilder", "rates", "messenger"].forEach((t) => {
    document.getElementById(`aTab-${t}`).classList.toggle("hidden", t !== tab);
    document.getElementById(`aTabBtn-${t}`).classList.toggle("active", t === tab);
  });
  if (tab === "messenger") renderAdminChatThreads();
}

// --- 9A. Admin Portfolio ---
async function adminAddPortfolio(e) {
  e.preventDefault();
  const btn = document.getElementById("pfSubmitBtn");
  btn.disabled = true;
  btn.textContent = t("btn_uploading");

  try {
    const title = document.getElementById("pfTitle").value.trim();
    const category = document.getElementById("pfCategory").value;
    const mediaType = document.getElementById("pfMediaType").value;
    const visibility = document.getElementById("pfVisibility").value;
    const description = document.getElementById("pfDesc").value.trim();
    const file = document.getElementById("pfFile").files[0];
    const urlInput = document.getElementById("pfUrl").value.trim();

    let mediaUrl = await uploadMediaFile(file, urlInput);
    if (!mediaUrl) {
      mediaUrl = makeArchSVG(title.toUpperCase().slice(0, 26), "JAAN 3D & Interiors • Kollam", "#d4af37");
    }

    const item = { title, category, mediaType, visibility, description, mediaUrl, createdAt: Date.now() };
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      item.id = makeId("w");
      ldb.portfolio.unshift(item);
      writeLocalDB(ldb);
    } else {
      await db.collection("portfolio").add({ ...item, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    }

    document.getElementById("adminPortfolioForm").reset();
    await refreshAllData();
    renderAdminPortfolioList();
    showToast("പുതിയ 3D വർക്ക് അപ്‌ലോഡ് ചെയ്തു!", "success");
  } catch (err) {
    showToast("അപ്‌ലോഡ് പിശക്: " + err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = t("btn_upload");
  }
}

function renderAdminPortfolioList() {
  const box = document.getElementById("adminPortfolioList");
  if (!state.portfolio.length) {
    box.innerHTML = `<p style="color:var(--text-muted);">വർക്കുകൾ ഒന്നും അപ്‌ലോഡ് ചെയ്തിട്ടില്ല.</p>`;
    return;
  }
  box.innerHTML = state.portfolio.map((w) => `
    <div class="item-card">
      <div class="item-card-top">
        <div>
          <strong>${escapeHTML(w.title)}</strong>
          <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHTML(w.category.toUpperCase())} • ${escapeHTML(w.mediaType.toUpperCase())}</div>
        </div>
        <span class="badge ${w.visibility === "private" ? "badge-warning" : "badge-gold"}">
          ${w.visibility === "private" ? "🔒 Members Only" : "🌍 Public"}
        </span>
      </div>
      <div class="action-row">
        <button class="btn btn-outline btn-sm" onclick="adminToggleVisibility('${escapeHTML(w.id)}', '${w.visibility === "public" ? "private" : "public"}')">
          ${w.visibility === "public" ? "Members Only ആക്കുക" : "Public ആക്കുക"}
        </button>
        <button class="btn btn-danger btn-sm" onclick="adminDeletePortfolio('${escapeHTML(w.id)}')">Remove</button>
      </div>
    </div>
  `).join("");
}

async function adminToggleVisibility(id, nextVis) {
  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      const item = ldb.portfolio.find((w) => w.id === id);
      if (item) item.visibility = nextVis;
      writeLocalDB(ldb);
    } else {
      await db.collection("portfolio").doc(id).update({ visibility: nextVis });
    }
    await refreshAllData();
    renderAdminPortfolioList();
    showToast(`Visibility ${nextVis === "public" ? "Public" : "Members Only"} ആക്കി മാറ്റി.`, "success");
  } catch (err) {
    showToast("മാറ്റാൻ കഴിഞ്ഞില്ല: " + err.message, "error");
  }
}

async function adminDeletePortfolio(id) {
  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      ldb.portfolio = ldb.portfolio.filter((w) => w.id !== id);
      writeLocalDB(ldb);
    } else {
      await db.collection("portfolio").doc(id).delete();
    }
    await refreshAllData();
    renderAdminPortfolioList();
    showToast("വർക്ക് നീക്കം ചെയ്തു.", "info");
  } catch (err) {
    showToast("ഡിലീറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല: " + err.message, "error");
  }
}

// --- 9B. Admin View-Once Previews ---
async function adminCreatePreview(e) {
  e.preventDefault();
  const btn = document.getElementById("apSubmitBtn");
  btn.disabled = true;
  btn.textContent = "തയ്യാറാക്കുന്നു...";

  try {
    const clientPhone = cleanPhone(document.getElementById("apClientPhone").value);
    if (clientPhone.length !== 10) throw new Error("10 അക്ക ക്ലയന്റ് ഫോൺ നമ്പർ നൽകുക.");

    const title = document.getElementById("apTitle").value.trim();
    const mediaType = document.getElementById("apMediaType").value;
    const amount = Number(document.getElementById("apAmount").value) || 0;
    const adminNote = document.getElementById("apNote").value.trim();
    const file = document.getElementById("apFile").files[0];
    const urlInput = document.getElementById("apUrl").value.trim();

    let mediaUrl = await uploadMediaFile(file, urlInput);
    if (!mediaUrl) {
      mediaUrl = makeArchSVG(title.toUpperCase().slice(0, 26), `Client Preview • ${clientPhone}`, "#d4af37");
    }

    const pv = {
      clientPhone, title, mediaType, mediaUrl, amount, adminNote,
      viewed: false, paid: false, status: "pending", rating: 5, reviews: [], createdAt: Date.now()
    };

    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      pv.id = makeId("pv");
      ldb.previews.unshift(pv);
      writeLocalDB(ldb);
    } else {
      await db.collection("previews").add({ ...pv, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    }

    document.getElementById("adminPreviewForm").reset();
    await refreshAllData();
    renderAdminPreviewsList();
    showToast("View-Once പ്രിവ്യൂ ലിങ്ക് തയ്യാറായി!", "success");
  } catch (err) {
    showToast("പിശക്: " + err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "View-Once പ്രിവ്യൂ നിർമ്മിക്കുക";
  }
}

function renderAdminPreviewsList() {
  const box = document.getElementById("adminPreviewsList");
  if (!state.previews.length) {
    box.innerHTML = `<p style="color:var(--text-muted);">View-Once പ്രിവ്യൂകൾ ഒന്നും ഇല്ല.</p>`;
    return;
  }
  box.innerHTML = state.previews.map((p) => {
    const latestRev = [...(p.reviews || [])].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))[0];
    return `
      <div class="item-card">
        <div class="item-card-top">
          <div>
            <strong>${escapeHTML(p.title)}</strong>
            <div style="font-size:0.78rem; color:var(--text-muted);">Client: ${escapeHTML(p.clientPhone)} • Balance: ${formatINR(p.amount)}</div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <span class="badge ${p.paid ? "badge-success" : p.viewed ? "badge-danger" : "badge-cyan"}">
              ${p.paid ? "Paid &amp; Unlocked" : p.viewed ? "Viewed (Locked)" : "Not Viewed"}
            </span>
            <span class="badge ${p.status === "approved" ? "badge-success" : p.status === "changes_needed" ? "badge-warning" : "badge-gold"}">
              ${p.status === "approved" ? "Work OK" : p.status === "changes_needed" ? "Changes Needed" : "Pending"}
            </span>
          </div>
        </div>

        ${latestRev ? `
          <div style="padding:10px; border-radius:8px; background:rgba(255,255,255,0.03); font-size:0.82rem; margin-top:8px;">
            <strong>Client Comment (${"★".repeat(Math.min(5, Math.max(1, latestRev.rating || 5)))}):</strong> ${escapeHTML(latestRev.comment)}
          </div>
        ` : ""}

        <div class="action-row">
          <button class="btn btn-cyan btn-sm" onclick="copyPreviewLink('${escapeHTML(p.id)}')">🔗 Share Link കോപ്പി</button>
          <button class="btn btn-outline btn-sm" onclick="openSecurePreview('${escapeHTML(p.id)}')">👁️ കാണുക</button>
          ${!p.paid ? `<button class="btn btn-outline btn-sm" onclick="adminResetPreviewView('${escapeHTML(p.id)}')">↻ Reset 1-View</button>` : ""}
          ${!p.paid ? `<button class="btn btn-success btn-sm" onclick="adminMarkPreviewPaid('${escapeHTML(p.id)}')">✅ Payment Received (Unlock HD)</button>` : ""}
          <button class="btn btn-danger btn-sm" onclick="adminDeletePreview('${escapeHTML(p.id)}')">Delete</button>
        </div>
      </div>
    `;
  }).join("");
}

function copyPreviewLink(id) {
  const shareUrl = `${getBasePageUrl()}#preview=${encodeURIComponent(id)}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(shareUrl)
      .then(() => showToast(t("toast_link_copied"), "success"))
      .catch(() => showToast("Share Link: " + shareUrl, "info"));
  } else {
    showToast("Share Link: " + shareUrl, "info");
  }
}

async function adminResetPreviewView(id) {
  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      const pv = ldb.previews.find((p) => p.id === id);
      if (pv) pv.viewed = false;
      writeLocalDB(ldb);
    } else {
      await db.collection("previews").doc(id).update({ viewed: false });
    }
    await refreshAllData();
    renderAdminPreviewsList();
    showToast("ക്ലയന്റിന് 1 തവണ കൂടി കാണാൻ അനുവാദം നൽകി!", "success");
  } catch (err) {
    showToast("റീസെറ്റ് പിശക്: " + err.message, "error");
  }
}

async function adminMarkPreviewPaid(id) {
  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      const pv = ldb.previews.find((p) => p.id === id);
      if (pv) pv.paid = true;
      writeLocalDB(ldb);
    } else {
      await db.collection("previews").doc(id).update({ paid: true });
    }
    await refreshAllData();
    renderAdminPreviewsList();
    showToast("പേയ്‌മെന്റ് അപ്‌ഡേറ്റ് ചെയ്തു! വാട്ടർമാർക്ക് ഇല്ലാത്ത HD ഫയൽ അൺലോക്ക് ആയി.", "success");
  } catch (err) {
    showToast("അപ്‌ഡേറ്റ് പിശക്: " + err.message, "error");
  }
}

async function adminDeletePreview(id) {
  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      ldb.previews = ldb.previews.filter((p) => p.id !== id);
      writeLocalDB(ldb);
    } else {
      await db.collection("previews").doc(id).delete();
    }
    await refreshAllData();
    renderAdminPreviewsList();
    showToast("പ്രിവ്യൂ നീക്കം ചെയ്തു.", "info");
  } catch (err) {
    showToast("ഡിലീറ്റ് പിശക്: " + err.message, "error");
  }
}

// --- 9C. Admin Enquiries ---
function renderAdminEnquiriesList() {
  const box = document.getElementById("adminEnquiriesList");
  if (!state.enquiries.length) {
    box.innerHTML = `<p style="color:var(--text-muted);">പുതിയ എൻക്വയറികൾ ഒന്നും ലഭിച്ചിട്ടില്ല.</p>`;
    return;
  }
  box.innerHTML = state.enquiries.map((e) => `
    <div class="item-card">
      <div class="item-card-top">
        <div>
          <strong>${escapeHTML(e.clientName)} (${escapeHTML(e.clientPhone)})</strong>
          <div style="font-size:0.8rem; color:var(--gold-light); margin-top:2px;">${escapeHTML(e.estimateSummary)}</div>
        </div>
        <select style="padding:6px 10px; border-radius:8px; background:var(--bg-input); color:var(--text-main); border:1px solid var(--border-glass);" onchange="adminUpdateEnquiryStatus('${escapeHTML(e.id)}', this.value)">
          ${["New", "In Discussion", "3D Modeling", "Preview Sent", "Completed"].map((st) =>
            `<option value="${st}" ${e.status === st ? "selected" : ""}>${st}</option>`
          ).join("")}
        </select>
      </div>
      <div style="font-size:0.84rem; color:var(--text-muted); margin-top:8px;">
        ${Object.entries(e.answers || {}).map(([k, v]) => `<div><strong>${escapeHTML(k)}:</strong> ${escapeHTML(v)}</div>`).join("")}
      </div>
      <div class="action-row">
        ${e.fileUrl ? `<a href="${escapeHTML(e.fileUrl)}" target="_blank" class="btn btn-outline btn-sm">📎 റിക്വയർമെന്റ് ഫയൽ</a>` : ""}
        <button class="btn btn-cyan btn-sm" data-phone="${escapeHTML(e.clientPhone)}" data-name="${escapeHTML(e.clientName)}" onclick="jumpToAdminChat(this.dataset.phone, this.dataset.name)">💬 ചാറ്റ് ചെയ്യുക</button>
      </div>
    </div>
  `).join("");
}

async function adminUpdateEnquiryStatus(id, status) {
  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      const item = ldb.enquiries.find((e) => e.id === id);
      if (item) item.status = status;
      writeLocalDB(ldb);
    } else {
      await db.collection("enquiries").doc(id).update({ status });
    }
    await refreshAllData();
    renderAdminEnquiriesList();
    showToast(`സ്റ്റാറ്റസ് '${status}' ആക്കി അപ്‌ഡേറ്റ് ചെയ്തു.`, "success");
  } catch (err) {
    showToast("സ്റ്റാറ്റസ് അപ്‌ഡേറ്റ് പിശക്: " + err.message, "error");
  }
}

// --- 9D. Admin Dynamic Form Builder ---
function toggleFbOptions() {
  const isSelect = document.getElementById("fbType").value === "select";
  document.getElementById("fbOptionsWrap").classList.toggle("hidden", !isSelect);
}

async function adminAddFormField(e) {
  e.preventDefault();
  const label = document.getElementById("fbLabel").value.trim();
  const type = document.getElementById("fbType").value;
  const required = document.getElementById("fbRequired").checked;
  const options = type === "select"
    ? document.getElementById("fbOptions").value.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  if (type === "select" && !options.length) {
    return showToast("Dropdown ഓപ്ഷനുകൾ കോമ ഇട്ട് നൽകുക.", "error");
  }

  const newField = { id: makeId("f"), label, type, required, options };
  const updated = [...state.formFields, newField];

  await saveFormFields(updated);
  document.getElementById("formBuilderForm").reset();
  toggleFbOptions();
  showToast("പുതിയ എൻക്വയറി ഫീൽഡ് ചേർത്തു!", "success");
}

async function adminDeleteFormField(index) {
  const updated = state.formFields.filter((_, i) => i !== index);
  await saveFormFields(updated);
  showToast("ഫീൽഡ് നീക്കം ചെയ്തു.", "info");
}

async function adminResetDefaultFormFields() {
  await saveFormFields([...DEFAULT_FORM_FIELDS]);
  showToast("ഡിഫോൾട്ട് എൻക്വയറി ഫീൽഡുകൾ പുനഃസ്ഥാപിച്ചു.", "success");
}

async function saveFormFields(fields) {
  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      ldb.formFields = fields;
      writeLocalDB(ldb);
    } else {
      await db.collection("settings").doc("enquiryForm").set({ fields });
    }
    state.formFields = fields;
    renderAdminFormFieldsList();
  } catch (err) {
    showToast("ഫോം സേവ് പിശക്: " + err.message, "error");
  }
}

function renderAdminFormFieldsList() {
  const box = document.getElementById("adminFormFieldsList");
  if (!state.formFields.length) {
    box.innerHTML = `<p style="color:var(--text-muted); font-size:0.85rem;">ഫീൽഡുകൾ ഒന്നും ഇല്ല. പുതിയത് ചേർക്കുകയോ Default Reset ചെയ്യുകയോ ചെയ്യുക.</p>`;
    return;
  }
  box.innerHTML = state.formFields.map((f, i) => `
    <div class="item-card" style="padding:13px;">
      <div class="item-card-top" style="margin-bottom:0; align-items:center;">
        <div>
          <strong>${escapeHTML(f.label)}</strong>
          <div style="font-size:0.75rem; color:var(--text-muted);">
            Type: ${escapeHTML(f.type.toUpperCase())} ${f.required ? "• Required" : "• Optional"}
            ${f.options && f.options.length ? `• [${escapeHTML(f.options.join(", "))}]` : ""}
          </div>
        </div>
        <button class="btn btn-danger btn-sm" onclick="adminDeleteFormField(${i})">Remove</button>
      </div>
    </div>
  `).join("");
}

// --- 9E. Admin Rate Card Editor ---
function populateAdminRatesForm() {
  document.getElementById("rateSqFt").value = state.rates.perSqFt;
  document.getElementById("rateImage").value = state.rates.perImage;
  document.getElementById("rateView").value = state.rates.perView;
  document.getElementById("rateVideo").value = state.rates.walkthroughFee;
  document.getElementById("rateInteriorMult").value = state.rates.interiorMultiplier;
  document.getElementById("rateComboMult").value = state.rates.comboMultiplier;
  document.getElementById("rateUpi").value = state.rates.upiInfo || "";
}

async function adminSaveRates(e) {
  e.preventDefault();
  const updated = {
    perSqFt: Number(document.getElementById("rateSqFt").value) || 0,
    perImage: Number(document.getElementById("rateImage").value) || 0,
    perView: Number(document.getElementById("rateView").value) || 0,
    walkthroughFee: Number(document.getElementById("rateVideo").value) || 0,
    interiorMultiplier: Number(document.getElementById("rateInteriorMult").value) || 1.25,
    comboMultiplier: Number(document.getElementById("rateComboMult").value) || 1.6,
    upiInfo: document.getElementById("rateUpi").value.trim()
  };

  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      ldb.rates = updated;
      writeLocalDB(ldb);
    } else {
      await db.collection("settings").doc("rates").set(updated, { merge: true });
    }
    state.rates = updated;
    calculateFee();
    showToast(t("toast_rates_saved"), "success");
  } catch (err) {
    showToast("സേവ് പിശക്: " + err.message, "error");
  }
}

// --- 9F. Admin Messenger Inbox ---
async function renderAdminChatThreads() {
  const listEl = document.getElementById("adminChatThreadList");
  let threads = [];

  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      const clients = ldb.users.filter((u) => u.role !== "admin");
      threads = clients.map((c) => {
        const msgs = ldb.messages.filter((m) => cleanPhone(m.clientPhone) === cleanPhone(c.phone));
        const last = msgs[msgs.length - 1];
        return { phone: c.phone, name: c.name, lastMessage: last ? last.text : "ചാറ്റ് തുടങ്ങുക..." };
      });
    } else {
      const snap = await db.collection("chats").orderBy("updatedAt", "desc").get();
      threads = snap.docs.map((d) => ({ phone: d.id, ...d.data() }));
    }
  } catch (err) {
    listEl.innerHTML = `<div style="padding:18px; color:#fca5a5; font-size:0.84rem;">ചാറ്റ് ലിസ്റ്റ് ലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല.</div>`;
    return;
  }

  if (!threads.length) {
    listEl.innerHTML = `<div style="padding:18px; color:var(--text-muted); font-size:0.84rem;">ക്ലയന്റ് ചാറ്റുകൾ ഒന്നും ഇല്ല.</div>`;
    return;
  }

  listEl.innerHTML = threads.map((t) => `
    <div class="chat-thread-item ${state.selectedAdminChatPhone === t.phone ? "active" : ""}" data-phone="${escapeHTML(t.phone)}" data-name="${escapeHTML(t.name || t.clientName || t.phone)}" onclick="selectAdminChat(this.dataset.phone, this.dataset.name)">
      <strong style="font-size:0.88rem; display:block;">${escapeHTML(t.name || t.clientName || "Client")}</strong>
      <div style="font-size:0.74rem; color:var(--cyan);">${escapeHTML(t.phone)}</div>
      <div style="font-size:0.76rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHTML(t.lastMessage || "")}</div>
    </div>
  `).join("");
}

function jumpToAdminChat(phone, name) {
  switchAdminTab("messenger");
  selectAdminChat(phone, name);
}

function selectAdminChat(phone, name) {
  const cleaned = cleanPhone(phone);
  state.selectedAdminChatPhone = cleaned;
  document.getElementById("adminActiveChatName").textContent = name;
  const phoneBadge = document.getElementById("adminActiveChatPhone");
  phoneBadge.textContent = cleaned;
  phoneBadge.classList.remove("hidden");
  document.getElementById("adminChatInput").disabled = false;
  document.getElementById("adminChatSendBtn").disabled = false;
  renderAdminChatThreads();

  const msgBox = document.getElementById("adminChatMessages");
  if (!IS_LIVE_FIREBASE) {
    const ldb = readLocalDB();
    const msgs = ldb.messages.filter((m) => cleanPhone(m.clientPhone) === cleaned);
    renderChatBubbles(msgBox, msgs, "admin");
    return;
  }

  if (state.unsubAdminChat) state.unsubAdminChat();
  state.unsubAdminChat = db.collection("chats").doc(cleaned).collection("messages")
    .orderBy("createdAt", "asc")
    .onSnapshot(
      (snap) => {
        const msgs = snap.docs.map((d) => d.data());
        renderChatBubbles(msgBox, msgs, "admin");
      },
      (err) => {
        showToast("ചാറ്റ് ലോഡ് ചെയ്യുന്നതിൽ പിശക്: " + err.message, "error");
      }
    );
}

async function sendAdminMessage(e) {
  e.preventDefault();
  const phone = cleanPhone(state.selectedAdminChatPhone);
  const input = document.getElementById("adminChatInput");
  const text = input.value.trim();
  if (!phone || !text) return;
  input.value = "";

  const msg = {
    id: makeId("m"),
    clientPhone: phone,
    senderRole: "admin",
    senderName: "JAAN Studio Admin",
    text,
    createdAt: Date.now()
  };

  try {
    if (!IS_LIVE_FIREBASE) {
      const ldb = readLocalDB();
      ldb.messages.push(msg);
      writeLocalDB(ldb);
      selectAdminChat(phone, document.getElementById("adminActiveChatName").textContent);
    } else {
      const chatRef = db.collection("chats").doc(phone);
      await chatRef.set({
        clientPhone: phone,
        lastMessage: text,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      await chatRef.collection("messages").add({
        ...msg,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
  } catch (err) {
    showToast("മറുപടി അയക്കാൻ കഴിഞ്ഞില്ല: " + err.message, "error");
  }
}

function autoDetectMediaType(fileInput, selectId) {
  const file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) return;
  const sel = document.getElementById(selectId);
  if (!sel) return;
  if (file.type.startsWith("video/")) sel.value = "video";
  else if (file.type.startsWith("image/")) sel.value = "image";
}

// Boot Application
window.addEventListener("DOMContentLoaded", initApp);
