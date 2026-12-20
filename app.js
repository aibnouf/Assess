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
const storage = firebase.storage();
db.enablePersistence({ synchronizeTabs: true }).catch(() => {});

// ---------- Helpers ----------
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

  $$('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (t[key] !== undefined) el.textContent = t[key];
  });

  $$('.lang-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.lang === lang);
  });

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
// Progress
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
  gtag('event', 'language_changed', { language: btn.dataset.lang });
});

// ============================================================
// Medication Photos — compress, preview, upload to Storage
// ============================================================
const PHOTO_LIMIT = 4;
const PHOTO_MAX_DIM = 1280;
const PHOTO_QUALITY = 0.82;
const photos = []; // { file: Blob, previewUrl: string }

const photoGrid = $('photoGrid');
const photoInput = $('photoInput');
const photoAddLabel = document.querySelector('label.photo-add');

function updatePhotoAddState() {
  const full = photos.length >= PHOTO_LIMIT;
  photoAddLabel.classList.toggle('disabled', full);
  photoInput.disabled = full;
}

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
      const url = URL.createObjectURL(blob);
      photos.push({ file: blob, previewUrl: url });
      renderPhotos();
    } catch (err) {
      console.error('Image compress failed', err);
    }
  }
  updatePhotoAddState();
});

function renderPhotos() {
  photoGrid.innerHTML = '';
  photos.forEach((p, idx) => {
    const item = document.createElement('div');
    item.className = 'photo-item';
    item.innerHTML = `
      <img src="${p.previewUrl}" alt="">
      <button type="button" class="photo-remove" data-idx="${idx}" aria-label="Remove">✕</button>
    `;
    photoGrid.appendChild(item);
  });
}

photoGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.photo-remove');
  if (!btn) return;
  const idx = parseInt(btn.dataset.idx, 10);
  URL.revokeObjectURL(photos[idx].previewUrl);
  photos.splice(idx, 1);
  renderPhotos();
  updatePhotoAddState();
});

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, PHOTO_MAX_DIM / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas toBlob failed'));
      }, 'image/jpeg', PHOTO_QUALITY);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')); };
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

  const data = collectForm();
  data.lang = currentLang;
  data.bmi = parseFloat($('bmiValue').textContent) || null;
  data.asaClass = $('asaValue').textContent.replace('ASA ', '');
  data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
  data.userAgent = navigator.userAgent.slice(0, 200);
  data.pageUrl = location.href;

  try {
    // 1) Create the assessment doc
    const docRef = await db.collection('assessments').add(data);

    // 2) Upload photos if any
    if (photos.length > 0) {
      const uploads = photos.map(async (p, idx) => {
        const path = `assessments/${docRef.id}/med-${idx + 1}.jpg`;
        const ref = storage.ref(path);
        await ref.put(p.file, { contentType: 'image/jpeg' });
        return ref.getDownloadURL();
      });
      const urls = await Promise.all(uploads);

      await docRef.update({
        medicationPhotos: urls,
        medicationPhotoCount: urls.length
      });
    }

    // 3) GA4 conversion
    gtag('event', 'assessment_submitted', {
      language: currentLang,
      asa_class: data.asaClass,
      photo_count: photos.length
    });

    localStorage.removeItem(STORAGE_DRAFT);
    clearPhotos();

    // 4) Success overlay
    $('successOverlay').classList.add('show');
    $$('.check circle, .check path').forEach(el => {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    });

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
    gtag('event', 'form_start', { form: 'pre_anesthesia' });
  }
}, { once: true });
