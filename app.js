// ============================================================
// app.js — Form logic (imports translations.js as ES module)
// ============================================================
import { translations } from './translations.js';

// ---------- Firebase ----------
const firebaseConfig = {
  // ⚠️ REPLACE WITH YOUR OWN FIREBASE CONFIG
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
db.enablePersistence({ synchronizeTabs: true }).catch(() => {});

// ---------- State ----------
const $ = (id) => document.getElementById(id);
const $$ = (sel) => document.querySelectorAll(sel);

let currentLang = localStorage.getItem('assess_lang') || 'ar';
if (!translations[currentLang]) currentLang = 'ar';

const STORAGE_DRAFT = 'assess_draft_v2';
const RTL_LANGS = ['ar', 'ur'];

// ============================================================
// i18n
// ============================================================
function applyLang(lang) {
  if (!translations[lang]) lang = 'ar';
  currentLang = lang;
  localStorage.setItem('assess_lang', lang);

  const t = translations[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL_LANGS.includes(lang) ? 'rtl' : 'ltr';

  // Text nodes
  $$('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (t[key] !== undefined) el.textContent = t[key];
  });

  // Active language pill
  $$('.lang-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.lang === lang);
  });

  // Dynamic text dependent on language
  $('successTitle').textContent = t.success;
  $('successMsg').textContent = t.success;
  updateBMI();
  updateASA();
  updateVitalsBadges();
  updateProgress();
}

// ============================================================
// BMI
// ============================================================
function updateBMI() {
  const w = parseFloat($('weight').value);
  const h = parseFloat($('height').value) / 100;
  const t = translations[currentLang];

  const valueEl = $('bmiValue');
  const descEl = $('bmiDesc');
  const warnEl = $('bmiWarn');

  warnEl.classList.remove('show');
  warnEl.textContent = '';

  if (!w || !h || h < 0.5 || h > 2.5) {
    valueEl.textContent = '—';
    descEl.textContent = '';
    return;
  }

  const bmi = w / (h * h);
  valueEl.textContent = bmi.toFixed(1);

  let key;
  if (bmi < 18.5) key = 'bmi-underweight';
  else if (bmi < 25) key = 'bmi-normal';
  else if (bmi < 30) key = 'bmi-overweight';
  else if (bmi < 40) key = 'bmi-obese';
  else key = 'bmi-morbid';

  descEl.textContent = t[key];

  // Airway risk warning for BMI >= 35
  if (bmi >= 35) {
    warnEl.textContent = t['bmi-airway'];
    warnEl.classList.add('show');
  }

  // Pop animation on value change
  valueEl.style.animation = 'none';
  void valueEl.offsetWidth;
  valueEl.style.animation = 'pop .35s ease';
}

// ============================================================
// ASA classification (auto-estimated)
// ============================================================
function updateASA() {
  const t = translations[currentLang];
  let asa = 1;

  $$('input[data-asa]:checked').forEach(el => {
    const level = el.dataset.asa;
    if (level === 'severe') asa = Math.max(asa, 4);
    else if (level === 'moderate') asa = Math.max(asa, 3);
    else if (level === 'mild') asa = Math.max(asa, 2);
  });

  $('asaValue').textContent = 'ASA ' + asa;
  $('asaDesc').textContent = t['asa-' + asa + '-desc'];
}

// ============================================================
// Vital signs status badges
// ============================================================
const VITAL_RANGES = {
  bpSystolic:  { low: 90,   high: 140,  critLow: 70,   critHigh: 180 },
  bpDiastolic: { low: 60,   high: 90,   critLow: 40,   critHigh: 120 },
  heartRate:   { low: 60,   high: 100,  critLow: 40,   critHigh: 140 },
  respRate:    { low: 12,   high: 20,   critLow: 8,    critHigh: 30  },
  spo2:        { low: 95,   high: 100,  critLow: 88,   critHigh: 101, inverse: true },
  temperature: { low: 36.5, high: 37.5, critLow: 35,   critHigh: 39  }
};

function updateVitalsBadges() {
  const t = translations[currentLang];

  Object.entries(VITAL_RANGES).forEach(([id, r]) => {
    const input = $(id);
    const badge = $(id + 'Badge');
    if (!input || !badge) return;

    const v = parseFloat(input.value);
    if (isNaN(v)) {
      badge.className = 'vital-badge';
      badge.textContent = '';
      return;
    }

    let status, cls;
    if (r.inverse) {
      // SpO2 — lower is worse
      if (v < r.critLow) { status = 'vital-critical'; cls = 'danger'; }
      else if (v < r.low) { status = 'vital-low'; cls = 'warn'; }
      else { status = 'vital-normal'; cls = 'ok'; }
    } else {
      if (v < r.critLow || v > r.critHigh) { status = 'vital-critical'; cls = 'danger'; }
      else if (v < r.low) { status = 'vital-low'; cls = 'warn'; }
      else if (v > r.high) { status = 'vital-high'; cls = 'warn'; }
      else { status = 'vital-normal'; cls = 'ok'; }
    }

    badge.textContent = t[status];
    badge.className = 'vital-badge ' + cls;
  });
}

// ============================================================
// Progress (5 milestones)
// ============================================================
function updateProgress() {
  const items = [
    !!$('fullName').value.trim(),
    !!$('age').value.trim(),
    !!$('sex').value,
    $$('input[data-asa]:checked').length > 0 || $('noSymptoms').checked,
    $('consent').checked
  ];
  const pct = Math.round(items.filter(Boolean).length / items.length * 100);
  $('progressFill').style.width = pct + '%';
  $('progressPercent').textContent = pct + '%';
}

// ============================================================
// Autosave (localStorage)
// ============================================================
let saveTimer;
function scheduleAutosave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDraft, 400);
}

function saveDraft() {
  const data = collectForm();
  try {
    localStorage.setItem(STORAGE_DRAFT, JSON.stringify(data));
    const ind = $('autosaveIndicator');
    ind.classList.add('show');
    setTimeout(() => ind.classList.remove('show'), 1600);
  } catch (e) { /* quota exceeded, ignore */ }
}

function collectForm() {
  const data = {};
  $$('#assessForm input, #assessForm select, #assessForm textarea').forEach(el => {
    if (!el.name) return;
    if (el.type === 'checkbox') {
      data[el.name] = el.checked;
    } else {
      data[el.name] = el.value;
    }
  });
  return data;
}

function restoreDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_DRAFT) || 'null');
    if (!saved) return;
    Object.entries(saved).forEach(([key, val]) => {
      const el = document.querySelector(`[name="${key}"]`);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = !!val;
      else el.value = val;
    });
  } catch (e) { /* ignore */ }
}

// ============================================================
// "No symptoms" ⇄ individual symptoms coordination
// ============================================================
$('noSymptoms').addEventListener('change', (e) => {
  if (e.target.checked) {
    $$('.symptom').forEach(s => { s.checked = false; });
  }
  updateProgress();
  scheduleAutosave();
});
$$('.symptom').forEach(s => {
  s.addEventListener('change', () => {
    if (s.checked) $('noSymptoms').checked = false;
    updateProgress();
    scheduleAutosave();
  });
});

// ============================================================
// Live bindings
// ============================================================
['weight', 'height'].forEach(id => {
  $(id).addEventListener('input', updateBMI);
});

['bpSystolic', 'bpDiastolic', 'heartRate', 'respRate', 'spo2', 'temperature'].forEach(id => {
  $(id).addEventListener('input', updateVitalsBadges);
});

$$('input[data-asa]').forEach(el => {
  el.addEventListener('change', updateASA);
});

// Word count for medications
$('medications').addEventListener('input', () => {
  const wc = $('medications').value.trim().split(/\s+/).filter(Boolean).length;
  $('medsWordCount').textContent = wc;
});

// Global input listener for autosave + progress
$('assessForm').addEventListener('input', () => {
  updateProgress();
  scheduleAutosave();
});
$('assessForm').addEventListener('change', () => {
  updateProgress();
  scheduleAutosave();
});

// ============================================================
// Language buttons
// ============================================================
$('langBar').addEventListener('click', (e) => {
  const btn = e.target.closest('.lang-btn');
  if (!btn) return;
  applyLang(btn.dataset.lang);
  gtag('event', 'language_changed', { language: btn.dataset.lang });
});

// ============================================================
// OCR (medication photo → text) — lazy-loaded Tesseract.js
// ============================================================
let tesseractLoaded = false;

async function loadTesseract() {
  if (tesseractLoaded) return;
  await new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
  tesseractLoaded = true;
}

$('ocrBtn').addEventListener('click', () => {
  $('ocrInput').click();
});

$('ocrInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  const t = translations[currentLang];
  const btn = $('ocrBtn');
  const icon = $('ocrIcon');
  const label = $('ocrLabel');

  btn.disabled = true;
  icon.innerHTML = '<span class="spin"></span>';
  label.textContent = t.ocr_processing;

  try {
    await loadTesseract();
    const { data: { text } } = await Tesseract.recognize(file, 'eng', {
      logger: () => {} // silence progress
    });

    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (cleaned) {
      const medsField = $('medications');
      medsField.value = (medsField.value ? medsField.value + '\n' : '') + cleaned;
      medsField.dispatchEvent(new Event('input', { bubbles: true }));
      gtag('event', 'ocr_success');
    } else {
      gtag('event', 'ocr_failed');
    }
  } catch (err) {
    console.error('OCR failed', err);
    gtag('event', 'ocr_failed');
  } finally {
    btn.disabled = false;
    icon.textContent = '📷';
    label.textContent = t['scan-btn-text'];
    $('ocrInput').value = '';
  }
});

// ============================================================
// Print
// ============================================================
$('printBtn').addEventListener('click', () => {
  window.print();
});

// ============================================================
// Submit
// ============================================================
$('assessForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const t = translations[currentLang];

  // Validation
  if (!$('fullName').value.trim()) {
    alert(t['error-name']);
    $('fullName').focus();
    return;
  }
  if (!$('age').value.trim()) {
    alert(t['error-age']);
    $('age').focus();
    return;
  }
  if (!$('consent').checked) {
    $('consent').focus();
    return;
  }

  const btn = $('submitBtn');
  const label = $('submitLabel');
  btn.disabled = true;
  label.innerHTML = '<span class="spinner"></span> ' + t['status-submitting'];

  // Collect data
  const data = collectForm();
  data.lang = currentLang;
  data.bmi = parseFloat($('bmiValue').textContent) || null;
  data.asaClass = $('asaValue').textContent.replace('ASA ', '');
  data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
  data.userAgent = navigator.userAgent.slice(0, 200);
  data.pageUrl = location.href;

  try {
    await db.collection('assessments').add(data);

    // GA4 conversion
    gtag('event', 'assessment_submitted', {
      language: currentLang,
      asa_class: data.asaClass
    });

    // Clear draft
    localStorage.removeItem(STORAGE_DRAFT);

    // Show success
    $('successOverlay').classList.add('show');
    // Re-trigger checkmark animation
    $$('.check circle, .check path').forEach(el => {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    });

    // Auto-close for kiosk flow (2.5 s)
    setTimeout(() => {
      $('successOverlay').classList.remove('show');
      resetForNextPatient();
    }, 2800);

  } catch (err) {
    console.error(err);
    alert(t.error);
  } finally {
    btn.disabled = false;
    label.textContent = t['submit-btn'];
  }
});

function resetForNextPatient() {
  $('assessForm').reset();
  $('medsWordCount').textContent = '0';
  // Keep language and assessment date
  $('assessmentDate').valueAsDate = new Date();
  updateBMI();
  updateASA();
  updateVitalsBadges();
  updateProgress();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================
// Init
// ============================================================
$('assessmentDate').valueAsDate = new Date();
restoreDraft();
applyLang(currentLang);
updateBMI();
updateASA();
updateVitalsBadges();
updateProgress();

// Track form start (first interaction)
let formStarted = false;
$('assessForm').addEventListener('focusin', () => {
  if (!formStarted) {
    formStarted = true;
    gtag('event', 'form_start', { form: 'pre_anesthesia' });
  }
}, { once: true });
