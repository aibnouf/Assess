// ============================================================
// config.js — SINGLE SOURCE OF TRUTH
// ============================================================

export const CONFIG = {

  firebase: {
    apiKey:            "AIzaSyAfsIyKmv41o033skKL2CLpUsoX39L5a_g",
    authDomain:        "mywebsites-ibnoufme.firebaseapp.com",
    projectId:         "mywebsites-ibnoufme",
    storageBucket:     "mywebsites-ibnoufme.firebasestorage.app",
    messagingSenderId: "981810520926",
    appId:             "1:981810520926:web:d6184e61b458f10d9be5cf",
  },

  ga4: {
    measurementId: "G-G6B99F0XNZ",
    enabled:       true,
  },

  cloudinary: {
    cloudName:    "ghpeg2hm",
    uploadPreset: "patient_meds",
    folder:       "assessments",
    enabled:      true,
  },

  // ---------- Email notifications (admin approval) ----------
  notifications: {
    // Get a free access key at https://web3forms.com — no card needed
    // The email you enter there is the ADMIN email that receives notifications
    web3formsKey: "8661e5f2-8682-49f5-b0a2-e13612482f8e",
    enabled:      true,
    // Emails sent to this address; used for reply-to in notifications
    adminEmail:   "support@ibnouf.me",
    // Base URL used to build approve/reject links in email
    siteUrl:      "https://assess.ibnouf.me/",
  },

  // ---------- Doctor authorization ----------
  doctors: {
    allowedDomains: ["ibnouf.me", "gmail.com"],
    customClaim:    "doctor",
    defaultDoctors: [
      "abdulrhmanibnouf@gmail.com",
      "administration@ibnouf.me",
      "support@ibnouf.me",
    ],
    adminEmails: [
      "abdulrhmanibnouf@gmail.com",
      "administration@ibnouf.me",
      "support@ibnouf.me",
    ],
  },

  firestore: {
    assessments:    "assessments",
    doctors:        "doctors",
    accessRequests: "accessRequests",
    dashboardLimit: 500,
  },

  storage: {
    photoLimit:    4,
    photoMaxDim:   1280,
    photoQuality:  0.82,
    photoMaxBytes: 2 * 1024 * 1024,
  },

  form: {
  defaultLang:        "ar",
  supportedLanguages: ["ar","en","ur","hi","bn","ne","fr","es","id","tl"],
  rtlLanguages:       ["ar", "ur"],
  autosaveDelayMs:    400,
  autosaveToastMs:    1600,
  successOverlayMs:   2800,
  draftStorageKey:    "assess_draft_v2",
  langStorageKey:     "assess_lang",
},

  vitals: {
    bpSystolic:  { low: 90,   high: 140,  critLow: 70,   critHigh: 180 },
    bpDiastolic: { low: 60,   high: 90,   critLow: 40,   critHigh: 120 },
    heartRate:   { low: 60,   high: 100,  critLow: 40,   critHigh: 140 },
    respRate:    { low: 12,   high: 20,   critLow: 8,    critHigh: 30  },
    spo2:        { low: 95,   high: 100,  critLow: 88,   critHigh: 101, inverse: true },
    temperature: { low: 36.5, high: 37.5, critLow: 35,   critHigh: 39  },
  },

  routes: {
    patientForm: "/",
    doctorLogin: "/login.html",
    doctorDash:  "/dashboard.html",
    review:      "/review.html",
  },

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
  if (!window.firebase) throw new Error('Firebase SDK not loaded.');
  const app = window.firebase.apps?.length
    ? window.firebase.app()
    : window.firebase.initializeApp(CONFIG.firebase);

  const out = { app };
  if (withFirestore) out.db = window.firebase.firestore();
  if (withAuth)      out.auth = window.firebase.auth();
  return out;
}
