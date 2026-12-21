# Pre‑Anesthetic Screening System

A multilingual, mobile-first pre‑anesthetic assessment form for patients, paired with a secure real-time doctor dashboard.

- **Patient Form:** `https://assess.ibnouf.me/` (no login required)
- **Doctor Login:** `https://assess.ibnouf.me/login.html`
- **Doctor Dashboard:** `https://assess.ibnouf.me/dashboard.html`

Designed for high-throughput clinics (100–200+ patients/day) while running entirely on **free tiers with no credit card required**.

---

## Architecture

```text
Patient (no login)                     Doctor (Google Sign-In)
https://assess.ibnouf.me/       -->    https://assess.ibnouf.me/login.html
        |                                       |
        v                                       v
Cloudinary (unsigned photo upload)      Firebase Auth (Google)
        |                                       |
        v                                       v
Firestore `assessments`  <----------  Doctor Dashboard (real-time)
(write-only for patients)             (read-only for `doctor: true` claim)
        |
        v
Google Analytics 4 (anonymous behavioral events only)
```

---

## File Structure

```text
assess.ibnouf.me/
├── index.html          # Patient assessment form (no login)
├── style.css           # Card-based responsive design + animations + RTL + print
├── config.js           # Single source of truth (Firebase, GA4, Cloudinary, thresholds)
├── translations.js     # 9-language dictionary (ES module)
├── script.js           # Patient form logic (imports config.js + translations.js)
├── login.html          # Doctor Google Sign-In
└── dashboard.html      # Doctor real-time dashboard + CSV export
```

Optional local admin script (never uploaded to GitHub):

```text
set-doctor.js           # Grants `doctor: true` custom claim via Firebase Admin SDK
```

---

## Features

### Patient Form (`/`)
- **9 languages:** Arabic (default), English, Urdu, Hindi, Bengali, Nepali, French, Spanish, Indonesian
- **Automatic RTL** for Arabic and Urdu
- **Card-based UI** with progress bar, smooth animations, and mobile-first layout
- **Medical history chips:** cardiac, neurological, respiratory, renal/liver/blood, metabolic
- **Current symptoms** with automatic `No Symptoms` coordination
- **Medications & allergies** with word count
- **Medication photos:** up to 4 photos, compressed in-browser (max 1280px, JPEG ~0.82) and uploaded to Cloudinary
- **Vital signs:** BP systolic/diastolic, heart rate, respiratory rate, SpO₂, temperature — with automatic `normal / high / low / critical` badges
- **Automatic calculations:** BMI classification, airway risk warning, estimated ASA class
- **Autosave** to `localStorage` (draft recovery if the tab is closed)
- **Print-friendly** stylesheet
- **Research consent checkbox** (anonymized data for medical research, without mentioning the patient’s name)
- **Kiosk flow:** animated success overlay → auto-reset after 2.8 seconds for the next patient
- **No login required**

### Doctor Login (`/login.html`)
- Google Sign-In via Firebase Authentication
- Enforces custom claim `doctor: true`
- Unauthorized accounts are immediately signed out

### Doctor Dashboard (`/dashboard.html`)
- Real-time Firestore listener (`onSnapshot`) with live indicator
- Summary stats: Today, Total, Consent Given, With Photos
- Search by name, medications, medical history, or allergies
- Responsive table (collapses to cards on mobile)
- Full patient detail modal including medication photo thumbnails
- CSV export (UTF-8 with BOM — opens correctly in Excel with Arabic text)
- Logout

---

## Technology Stack

- **Hosting:** GitHub Pages — Free
- **Database:** Firebase Cloud Firestore — Spark (Free)
- **Auth:** Firebase Authentication (Google) — Spark (Free)
- **Photo Storage:** Cloudinary (unsigned upload preset) — Free tier, no card
- **Analytics:** Google Analytics 4 — Free
- **Fonts:** Google Fonts (Inter + Noto Sans Arabic) — Free

> **Why Cloudinary instead of Firebase Storage?**
> Firebase Cloud Storage now requires upgrading to the pay-as-you-go Blaze plan (credit card required). Cloudinary offers a free tier with direct unsigned browser uploads, keeping the project 100% free with no payment method attached.

---

## Free‑Tier Capacity (100–200 Patients/Day)

- **Firestore writes:** ~200/day vs 20,000/day free limit (~1%)
- **Firestore reads (real-time dashboard):** ~200–4,000/day vs 50,000/day free limit (<8%)
- **Cloudinary photos:** ~300 compressed images/day (~60 MB/day) — fits within free credits with periodic cleanup
- **GitHub Pages bandwidth:** minimal static files vs 100 GB/month free (<1%)

> Never enable Firebase Blaze or Cloud Functions. Everything runs on the Spark plan.

---

## Setup Guide

### 1. Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com) → Create project.
2. **Authentication → Sign-in method → Google → Enable**.
3. **Authentication → Settings → Authorized domains** — add:
   - `assess.ibnouf.me`
   - `YOUR_GITHUB_USERNAME.github.io`
4. **Firestore Database → Create database → Production mode**.
5. Copy your web app Firebase config values into `config.js`.

### 2. Firestore Security Rules
Publish these in **Firestore → Rules**:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /assessments/{docId} {
      // Patients: create only (no login), validated fields
      allow create: if request.resource.data.size() <= 60
        && request.resource.data.keys().hasAll(['fullName','age','consent','createdAt','lang'])
        && request.resource.data.fullName is string
        && request.resource.data.fullName.size() < 200
        && request.resource.data.consent is bool
        && request.resource.data.lang in ['ar','en','es','ur','hi','bn','ne','fr','id'];

      // Doctors only: read / update / delete
      allow read, update, delete: if request.auth != null
        && request.auth.token.doctor == true;
    }
  }
}
```

### 3. Cloudinary Setup (Medication Photos)
1. Create a free account at [cloudinary.com](https://cloudinary.com) (no credit card).
2. Note your **Cloud Name** from the dashboard.
3. Go to **Settings → Upload → Upload presets → Add upload preset**:
   - **Upload preset name:** `patient_meds`
   - **Signing mode:** `Unsigned`
   - **Asset folder:** `assessments`
   - Save.
4. Put the values into `config.js` under `cloudinary`.

### 4. `config.js`
Edit the existing `config.js` file in your repo and replace the credentials:

```javascript
export const CONFIG = {
  firebase: {
    apiKey:            "YOUR_API_KEY",
    authDomain:        "YOUR_PROJECT.firebaseapp.com",
    projectId:         "YOUR_PROJECT_ID",
    storageBucket:     "YOUR_PROJECT.firebasestorage.app",
    messagingSenderId: "YOUR_SENDER_ID",
    appId:             "YOUR_APP_ID",
  },

  ga4: {
    measurementId: "G-XXXXXXXXXX",
    enabled:       true,
  },

  cloudinary: {
    cloudName:    "YOUR_CLOUD_NAME",
    uploadPreset: "patient_meds",
    folder:       "assessments",
    enabled:      true,
  },

  doctors: {
    allowedDomains: ["ibnouf.me", "gmail.com"],
    customClaim:    "doctor",
  },

  firestore: {
    assessments:    "assessments",
    dashboardLimit: 500,
  },
  // ... keep the rest of your existing CONFIG object unchanged
};
```

### 5. Authorize a Doctor (One-Time, Local Machine)

**Important order:**
1. Open `/login.html` and sign in once with the doctor’s Google account.  
   This creates the user in Firebase Authentication (even if it shows “not authorized” — that is expected at this step).
2. Then run the script below to grant the claim.

```bash
npm init -y
npm install firebase-admin
```

Download the service account key from **Firebase Project settings → Service accounts → Generate new private key**, save it as `service-account-key.json` locally, and **never commit it to GitHub**.

Create `set-doctor.js`:

```javascript
const admin = require('firebase-admin');

admin.initializeApp({
  credential: admin.credential.cert(require('./service-account-key.json')),
});

const DOCTOR_EMAIL = 'your.email@gmail.com';

admin.auth().getUserByEmail(DOCTOR_EMAIL)
  .then((user) => admin.auth().setCustomUserClaims(user.uid, { doctor: true }))
  .then(() => {
    console.log('✅ Doctor claim set. Sign out and back in.');
    process.exit(0);
  })
  .catch((err) => {
    if (err.code === 'auth/user-not-found') {
      console.error('❌ Sign in once via /login.html first, then re-run this script.');
    } else {
      console.error('❌ Error:', err.message);
    }
    process.exit(1);
  });
```

Run:

```bash
node set-doctor.js
```

Then sign out and sign back in on `/login.html`.

### 6. Deploy to GitHub Pages
1. Push `index.html`, `style.css`, `config.js`, `translations.js`, `script.js`, `login.html`, `dashboard.html` to a public repository.
2. Go to **Settings → Pages** → Source: `main` branch, `/root`.
3. Point your custom domain (`assess.ibnouf.me`) via CNAME if desired.

---

## Security & Privacy Notes

- **Patient data is never readable without a `doctor: true` token.** Firestore rules enforce this server-side.
- **Firebase Web API key is public by design.** GitHub secret scanning may flag it; this is a false positive. Access control is enforced by Firestore rules and custom claims.
- **Never commit** `service-account-key.json` or admin credentials to GitHub.
- **Cloudinary unsigned preset:** restrict allowed formats to `jpg,png` and set a max file size in the preset settings. If abuse occurs, rotate the preset name and update `config.js`.
- **GA4 only tracks anonymous events** (`form_start`, `assessment_submitted`, `language_changed`) — never patient names, ages, or medical text.
- **Research consent** is recorded per assessment (`consent: true/false`) for anonymized medical research use.

---

## Maintenance

- **Cloudinary cleanup (optional):** Periodically delete old assets under `assessments/` in the Cloudinary Media Library to stay comfortably within the free tier.
- **Adding a new doctor:** Have them sign in once on `/login.html`, then run `set-doctor.js` with their email.
- **Changing credentials/limits:** Edit only `config.js`.

---

## License & Medical Disclaimer

This software is provided for clinical data collection assistance only. It does not replace professional medical evaluation. Always verify patient information and clinical values before anesthesia administration.
