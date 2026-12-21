// ============================================================
// config.js — SINGLE SOURCE OF TRUTH
// Edit only this file when credentials or limits change.
// Every module (patient form, login, dashboard) imports it.
// ============================================================

export const CONFIG = {

  // ---------- Firebase ----------
  // Copy from Firebase Console → Project settings → General → Web app
  firebase: {
    apiKey:            "AIzaSyAfsIyKmv41o033skKL2CLpUsoX39L5a_g",
    authDomain:        "mywebsites-ibnoufme.firebaseapp.com",
    projectId:         "mywebsites-ibnoufme",
    storageBucket:     "mywebsites-ibnoufme.firebasestorage.app",
    messagingSenderId: "981810520926",
    appId:             "1:981810520926:web:d6184e61b458f10d9be5cf",
  },

  // ---------- Google Analytics 4 ----------
  // Admin → Data Streams → Web → Measurement ID (starts with G-)
  ga4: {
    measurementId: "G-G6B99F0XNZ",
    enabled:       true,   // set false to disable tracking globally
  },

  // ---------- Doctor authorization ----------
  doctors: {
    // Emails allowed to sign in — used only as an extra client-side guard.
    // Real enforcement is Firestore custom claim `doctor: true`.
    allowedDomains: ["ibnouf.me"],
    customClaim:    "doctor",      // name of the custom claim on Firebase Auth
  },

  // ---------- Firestore collections ----------
  firestore: {
    assessments:    "assessments",       // patient assessments collection
    dashboardLimit: 500,                 // max docs loaded in dashboard (real-time)
  },

  // ---------- Cloud Storage ----------
  storage: {
    photoPathPrefix: "assessments",      // storage/assessments/{docId}/med-1.jpg
    photoLimit:      4,                  // max photos per patient
    photoMaxDim:     1280,               // longest side in px after resize
    photoQuality:    0.82,               // JPEG quality (0–1)
    photoMaxBytes:   2 * 1024 * 1024,    // hard cap per upload (2 MB)
  },

  // ---------- Form behavior ----------
  form: {
    defaultLang:       "ar",             // one of: ar,en,ur,hi,bn,ne,fr,es,id
    rtlLanguages:      ["ar","ur"],
    autosaveDelayMs:   400,              // debounce before localStorage save
    autosaveToastMs:   1600,             // how long "Auto-saved" toast shows
    successOverlayMs:  2800,             // kiosk auto-reset after success
    draftStorageKey:   "assess_draft_v2",
    langStorageKey:    "assess_lang",
  },

  // ---------- Vital signs ranges (used for status badges) ----------
  vitals: {
    bpSystolic:  { low: 90,   high: 140,  critLow: 70,   critHigh: 180 },
    bpDiastolic: { low: 60,   high: 90,   critLow: 40,   critHigh: 120 },
    heartRate:   { low: 60,   high: 100,  critLow: 40,   critHigh: 140 },
    respRate:    { low: 12,   high: 20,   critLow: 8,    critHigh: 30  },
    spo2:        { low: 95,   high: 100,  critLow: 88,   critHigh: 101, inverse: true },
    temperature: { low: 36.5, high: 37.5, critLow: 35,   critHigh: 39  },
  },

  // ---------- Routes (relative to site root) ----------
  routes: {
    patientForm: "/",           // or "/index.html"
    doctorLogin: "/login.html",
    doctorDash:  "/dashboard.html",
  },

  // ---------- Feature flags ----------
  features: {
    photos:       true,          // medication photo upload
    printButton:  true,          // bottom-bar print button
    exportCSV:    true,          // dashboard CSV export
    realtimeLive: true,          // dashboard live listener (onSnapshot)
  },

};

// ============================================================
// GA4 bootstrap — injects the gtag snippet with CONFIG.ga4.measurementId
// Call once per page (via a small inline script in <head>).
// ============================================================
export function bootAnalytics() {
  if (!CONFIG.ga4.enabled || !CONFIG.ga4.measurementId) return;
  const id = CONFIG.ga4.measurementId;

  // gtag global
  window.dataLayer = window.dataLayer || [];
  window.gtag = function(){ window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id);

  // Load the gtag library
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.appendChild(s);
}

// ============================================================
// Firebase bootstrap helper
// Returns { app, db, storage, auth } using CONFIG.firebase
// (Firebase compat SDK must already be loaded via <script> tag)
// ============================================================
export function bootFirebase({ withAuth = false, withFirestore = false, withStorage = false } = {}) {
  if (!window.firebase) {
    throw new Error('Firebase SDK not loaded. Include the compat scripts in HTML.');
  }
  const app = window.firebase.apps?.length
    ? window.firebase.app()
    : window.firebase.initializeApp(CONFIG.firebase);

  const out = { app };
  if (withFirestore) out.db = window.firebase.firestore();
  if (withStorage)   out.storage = window.firebase.storage();
  if (withAuth)      out.auth = window.firebase.auth();
  return out;
};
