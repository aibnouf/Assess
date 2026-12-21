// ============================================================
// script.js — Patient Form Logic
// Imports: translations.js, config.js
// ============================================================
import { translations } from './translations.js';
import { CONFIG, bootFirebase } from './config.js';

// ---------- Firebase (Firestore only — NO Storage) ----------
const { db } = bootFirebase({ withFirestore: true });
db.enablePersistence({ synchronizeTabs: true }).catch(() => {});

// ---------- Helpers ----------
const $  = (id)  => document.getElementById(id);
const $$ = (sel) => document.querySelectorAll(sel);

// ---------- Config Aliases ----------
const STORAGE_DRAFT  = CONFIG.form.draftStorageKey;
const STORAGE_LANG   = CONFIG.form.langStorageKey;
const RTL_LANGS      = CONFIG.form.rtlLanguages;
const DEFAULT_LANG   = CONFIG.form.defaultLang;
const AUTOSAVE_MS    = CONFIG.form.autosaveDelayMs;
const AUTOSAVE_TOAST = CONFIG.form.autosaveToastMs;
const SUCCESS_MS     = CONFIG.form.successOverlayMs;

const PHOTO_ENABLED  = CONFIG.features.photos && CONFIG.cloudinary.enabled;
const PHOTO_LIMIT    = CONFIG.storage.photoLimit;
const PHOTO_MAX_DIM  = CONFIG.storage.photoMaxDim;
const PHOTO_QUALITY  = CONFIG.storage.photoQuality;

const CLOUDINARY = CONFIG.cloudinary;

const ASSESS_COLL    = CONFIG.firestore.assessments;
const VITAL_RANGES   = CONFIG.vitals;

// ---------- State ----------
let currentLang = localStorage.getItem(STORAGE_LANG) || DEFAULT_LANG;
if (!translations[currentLang]) currentLang = DEFAULT_LANG;

const photos = []; // { file: Blob, previewUrl: string }

// ============================================================
// i18n
// ============================================================
function applyLang(lang) {
  if (!translations[lang]) lang = DEFAULT_LANG;
  currentLang = lang;
  localStorage.setItem(STORAGE_LANG, lang);

  const t = translations[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL_LANGS.includes(lang) ? 'rtl' : 'ltr';

  $$('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (t[key] !== undefined) el.textContent = t[key];
  });

  $$('.lang-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.lang === lang);
  });

  if ($('successTitle')) $('successTitle').textContent = t.success;
  if ($('successMsg'))   $('successMsg').textContent   = t.success;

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
  const descEl  = $('bmiDesc');
  const warnEl  = $('bmiWarn');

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
  if (bmi < 18.5)      key = 'bmi-underweight';
  else if (bmi < 25)   key = 'bmi-normal';
  else if (bmi < 30)   key = 'bmi-overweight';
  else if (bmi < 40)   key = 'bmi-obese';
  else                 key = 'bmi-morbid';

  descEl.textContent = t[key];

  if (bmi >= 35) {
    warnEl.textContent = t['bmi-airway'];
    warnEl.classList.add('show');
  }

  valueEl.style.animation = 'none';
  void valueEl.offsetWidth;
  valueEl.style.animation = 'pop .35s ease';
}

// ============================================================
// ASA classification
// ============================================================
function updateASA() {
  const t = translations[currentLang];
  let asa = 1;

  $$('input[data-asa]:checked').forEach(el => {
    const level = el.dataset.asa;
    if (level === 'severe')         asa = Math.max(asa, 4);
    else if (level === 'moderate')  asa = Math.max(asa, 3);
    else if (level === 'mild')      asa = Math.max(asa, 2);
  });

  $('asaValue').textContent = 'ASA ' + asa;
  $('asaDesc').textContent  = t['asa-' + asa + '-desc'];
}

// ============================================================
// Vital signs status badges
// ============================================================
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
      if (v < r.critLow)      { status = 'vital-critical'; cls = 'danger'; }
      else if (v < r.low)     { status = 'vital-low';      cls = 'warn'; }
      else                    { status = 'vital-normal';   cls = 'ok'; }
    } else {
      if (v < r.critLow || v > r.critHigh) { status = 'vital-critical'; cls = 'danger'; }
      else if (v < r.low)                  { status = 'vital-low';      cls = 'warn'; }
      else if (v > r.high)                 { status = 'vital-high';     cls = 'warn'; }
      else                                 { status = 'vital-normal';   cls = 'ok'; }
    }

    badge.textContent = t[status];
    badge.className   = 'vital-badge ' + cls;
  });
}

// ============================================================
// Progress Bar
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
  saveTimer = setTimeout(saveDraft, AUTOSAVE_MS);
}

function saveDraft() {
  const data = collectForm();
  try {
    localStorage.setItem(STORAGE_DRAFT, JSON.stringify(data));
    const ind = $('autosaveIndicator');
    if (ind) {
      ind.classList.add('show');
      setTimeout(() => ind.classList.remove('show'), AUTOSAVE_TOAST);
    }
  } catch (e) { /* quota exceeded */ }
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
// "No symptoms" ⇄ individual symptoms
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

$('medications').addEventListener('input', () => {
  const wc = $('medications').value.trim().split(/\s+/).filter(Boolean).length;
  $('medsWordCount').textContent = wc;
});

$('assessForm').addEventListener('input', () => {
  updateProgress();
  scheduleAutosave();
});

$('assessForm').addEventListener('change', () => {
  updateProgress();
  scheduleAutosave();
});

// ============================================================
// Language switching
// ============================================================
$('langBar').addEventListener('click', (e) => {
  const btn = e.target.closest('.lang-btn');
  if (!btn) return;
  applyLang(btn.dataset.lang);
  if (window.gtag) gtag('event', 'language_changed', { language: btn.dataset.lang });
});

// ============================================================
// Medication Photos — compress, preview, upload to Cloudinary
// ============================================================
const photoGrid     = $('photoGrid');
const photoInput    = $('photoInput');
const photoAddLabel = document.querySelector('label.photo-add');

function updatePhotoAddState() {
  if (!photoAddLabel || !photoInput) return;
  const full = photos.length >= PHOTO_LIMIT;
  photoAddLabel.classList.toggle('disabled', full);
  photoInput.disabled = full;
}

if (PHOTO_ENABLED && photoInput) {
  photoInput.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';

    for (const file of files) {
      if (photos.length >= PHOTO_LIMIT) {
        alert(translations[currentLang]['photo-limit']);
        break;
      }
      if (!file.type.startsWith('image/')) continue;

      try {
        const blob = await compressImage(file);
        const url  = URL.createObjectURL(blob);
        photos.push({ file: blob, previewUrl: url });
        renderPhotos();
      } catch (err) {
        console.error('Image compress failed, using original', err);
        try {
          const url = URL.createObjectURL(file);
          photos.push({ file, previewUrl: url });
          renderPhotos();
        } catch (e2) { /* give up */ }
      }
    }
    updatePhotoAddState();
  });
}

function renderPhotos() {
  if (!photoGrid) return;
  photoGrid.innerHTML = '';
  photos.forEach((p, idx) => {
    const item = document.createElement('div');
    item.className = 'photo-item';

    const img = document.createElement('img');
    img.src      = p.previewUrl;
    img.alt      = '';
    img.width    = 100;
    img.height   = 100;
    img.decoding = 'async';
    img.loading  = 'lazy';

    const btn = document.createElement('button');
    btn.type      = 'button';
    btn.className = 'photo-remove';
    btn.dataset.idx = idx;
    btn.setAttribute('aria-label', 'Remove');
    btn.textContent = '✕';

    item.appendChild(img);
    item.appendChild(btn);
    photoGrid.appendChild(item);
  });
}

if (photoGrid) {
  photoGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.photo-remove');
    if (!btn) return;
    const idx = parseInt(btn.dataset.idx, 10);
    URL.revokeObjectURL(photos[idx].previewUrl);
    photos.splice(idx, 1);
    renderPhotos();
    updatePhotoAddState();
  });
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const scale = Math.min(1, PHOTO_MAX_DIM / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width  = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Canvas toBlob returned null'));
        }, 'image/jpeg', PHOTO_QUALITY);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image load failed'));
    };
    img.src = url;
  });
}

function clearPhotos() {
  photos.forEach(p => URL.revokeObjectURL(p.previewUrl));
  photos.length = 0;
  renderPhotos();
  updatePhotoAddState();
}

// ============================================================
// Cloudinary upload
// ============================================================
async function uploadToCloudinary(blob) {
  const formData = new FormData();
  formData.append('file', blob);
  formData.append('upload_preset', CLOUDINARY.uploadPreset);
  if (CLOUDINARY.folder) formData.append('folder', CLOUDINARY.folder);

  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/image/upload`;
  const res = await fetch(endpoint, { method: 'POST', body: formData });
  const json = await res.json();

  if (!res.ok || json.error) {
    throw new Error(json.error?.message || 'Cloudinary upload failed');
  }
  return json.secure_url;
}

// ============================================================
// Print
// ============================================================
if ($('printBtn') && CONFIG.features.printButton) {
  $('printBtn').addEventListener('click', () => window.print());
}

// ============================================================
// Submit
// ============================================================
$('assessForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const t = translations[currentLang];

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

  const btn   = $('submitBtn');
  const label = $('submitLabel');
  btn.disabled = true;
  label.innerHTML = '<span class="spinner"></span> ' + t['status-submitting'];

  const data = collectForm();
  data.lang       = currentLang;
  data.bmi        = parseFloat($('bmiValue').textContent) || null;
  data.asaClass   = $('asaValue').textContent.replace('ASA ', '');
  data.createdAt  = firebase.firestore.FieldValue.serverTimestamp();
  data.userAgent  = navigator.userAgent.slice(0, 200);
  data.pageUrl    = location.href;

  try {
    // 1) Upload photos to Cloudinary first (if any)
    let photoUrls = [];
    if (PHOTO_ENABLED && photos.length > 0) {
      photoUrls = await Promise.all(
        photos.map(async (p) => uploadToCloudinary(p.file))
      );
      data.medicationPhotos     = photoUrls;
      data.medicationPhotoCount = photoUrls.length;
    }

    // 2) Save assessment document to Firestore
    await db.collection(ASSESS_COLL).add(data);

    // 3) GA4 conversion event
    if (window.gtag) {
      gtag('event', 'assessment_submitted', {
        language:    currentLang,
        asa_class:   data.asaClass,
        photo_count: photoUrls.length
      });
    }

    // 4) Clear local state
    localStorage.removeItem(STORAGE_DRAFT);
    clearPhotos();

    // 5) Success overlay
    $('successOverlay').classList.add('show');
    $$('.check circle, .check path').forEach(el => {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    });

    // 6) Auto-reset for kiosk
    setTimeout(() => {
      $('successOverlay').classList.remove('show');
      resetForNextPatient();
    }, SUCCESS_MS);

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
  clearPhotos();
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

let formStarted = false;
$('assessForm').addEventListener('focusin', () => {
  if (!formStarted) {
    formStarted = true;
    if (window.gtag) gtag('event', 'form_start', { form: 'pre_anesthesia' });
  }
}, { once: true });
