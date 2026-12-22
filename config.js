// ============================================================
// config.js — SINGLE SOURCE OF TRUTH
// Every credential, email, route, collection, limit, and
// feature toggle lives here. No other file hardcodes config.
// ============================================================

export const CONFIG = {

  // ---------- Firebase ----------
  firebase: {
    apiKey:            "AIzaSyAfsIyKmv41o033skKL2CLpUsoX39L5a_g",
    authDomain:        "mywebsites-ibnoufme.firebaseapp.com",
    projectId:         "mywebsites-ibnoufme",
    storageBucket:     "mywebsites-ibnoufme.firebasestorage.app",
    messagingSenderId: "981810520926",
    appId:             "1:981810520926:web:d6184e61b458f10d9be5cf",
  },

  // ---------- Google Analytics 4 ----------
  ga4: {
    measurementId: "G-G6B99F0XNZ",
    enabled:       true,
  },

  // ---------- Cloudinary (free medication photo upload) ----------
  cloudinary: {
    cloudName:    "cayoqyqp",
    uploadPreset: "patient_meds",
    folder:       "assessments",
    enabled:      true,
  },

  // ---------- Doctor authorization ----------
  doctors: {
    allowedDomains: ["ibnouf.me", "gmail.com"],
    customClaim:    "doctor",
    // Always-approved emails (no custom claim or Firestore doc needed)
    defaultDoctors: [
      "abdulrhmanibnouf@gmail.com",
    ],
  },

  // ---------- Firestore collections ----------
  firestore: {
    assessments:    "assessments",
    doctors:        "doctors",       // optional allowlist collection
    dashboardLimit: 500,
  },

  // ---------- Photo / storage limits ----------
  storage: {
    photoLimit:    4,
    photoMaxDim:   1280,
    photoQuality:  0.82,
    photoMaxBytes: 2 * 1024 * 1024,
  },

  // ---------- Form behavior ----------
  form: {
    defaultLang:      "ar",
    rtlLanguages:     ["ar", "ur"],
    autosaveDelayMs:  400,
    autosaveToastMs:  1600,
    successOverlayMs: 2800,
    draftStorageKey:  "assess_draft_v2",
    langStorageKey:   "assess_lang",
  },

  // ---------- Vital signs ranges ----------
  vitals: {
    bpSystolic:  { low: 90,   high: 140,  critLow: 70,   critHigh: 180 },
    bpDiastolic: { low: 60,   high: 90,   critLow: 40,   critHigh: 120 },
    heartRate:   { low: 60,   high: 100,  critLow: 40,   critHigh: 140 },
    respRate:    { low: 12,   high: 20,   critLow: 8,    critHigh: 30  },
    spo2:        { low: 95,   high: 100,  critLow: 88,   critHigh: 101, inverse: true },
    temperature: { low: 36.5, high: 37.5, critLow: 35,   critHigh: 39  },
  },

  // ---------- Routes ----------
  routes: {
    patientForm: "/",
    doctorLogin: "/login.html",
    doctorDash:  "/dashboard.html",
  },

  // ---------- Feature flags ----------
  features: {
    photos:       true,
    printButton:  true,
    exportCSV:    true,
    realtimeLive: true,
  },

};

// ============================================================
// GA4 bootstrap helper
// ============================================================
export function bootAnalytics() {
  if (!CONFIG.ga4.enabled || !CONFIG.ga4.measurementId) return;
  const id = CONFIG.ga4.measurementId;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id);

  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.appendChild(s);
}

// ============================================================
// Firebase bootstrap helper
// ============================================================
export function bootFirebase({ withAuth = false, withFirestore = false } = {}) {
  if (!window.firebase) {
    throw new Error('Firebase SDK not loaded. Include the compat scripts in HTML.');
  }
  const app = window.firebase.apps?.length
    ? window.firebase.app()
    : window.firebase.initializeApp(CONFIG.firebase);

  const out = { app };
  if (withFirestore) out.db = window.firebase.firestore();
  if (withAuth)      out.auth = window.firebase.auth();
  return out;
}
