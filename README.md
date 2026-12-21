# Pre-Anesthetic Screening System

Multilingual patient assessment form + secure doctor dashboard, running 100% free on GitHub Pages, Firebase Spark, and Cloudinary.

- **Patient Form:** https://assess.ibnouf.me/
- **Doctor Login:** https://assess.ibnouf.me/login.html
- **Doctor Dashboard:** https://assess.ibnouf.me/dashboard.html

---

## Files

- `index.html` — Patient form (no login)
- `style.css` — Design, animations, RTL, print styles
- `config.js` — All credentials and settings in one place
- `translations.js` — 9 languages (AR, EN, UR, HI, BN, NE, FR, ES, ID)
- `script.js` — Patient form logic
- `login.html` — Doctor Google Sign-In
- `dashboard.html` — Real-time patient table + CSV export

---

## Stack (100% Free, No Credit Card)

- **Hosting:** GitHub Pages
- **Database:** Firebase Firestore (Spark plan)
- **Login:** Firebase Auth (Google)
- **Medication Photos:** Cloudinary (unsigned upload preset)
- **Analytics:** Google Analytics 4
- **Fonts:** Google Fonts

> Do not upgrade Firebase to Blaze and do not use Firebase Storage.

---

## Quick Setup

### 1. Firebase
1. Enable **Google** sign-in in Authentication.
2. Add `assess.ibnouf.me` to **Authorized domains**.
3. Create **Firestore Database** in Production mode.

### 2. Firestore Rules
Paste in **Firestore → Rules** and publish:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /assessments/{docId} {
      allow create: if request.resource.data.size() <= 60
        && request.resource.data.keys().hasAll(['fullName','age','consent','createdAt','lang'])
        && request.resource.data.fullName is string
        && request.resource.data.fullName.size() < 200
        && request.resource.data.consent is bool
        && request.resource.data.lang in ['ar','en','es','ur','hi','bn','ne','fr','id'];

      allow read, update, delete: if request.auth != null
        && request.auth.token.doctor == true;
    }
  }
}
```

### 3. Cloudinary
Create a free account and add an **Unsigned** upload preset:
- Preset name: `patient_meds`
- Folder: `assessments`

### 4. `config.js`
Edit `config.js` and fill in your Firebase, GA4, and Cloudinary values.

### 5. Authorize a Doctor
1. Sign in once at `/login.html` with the doctor’s Google email.
2. Locally install `firebase-admin` and place your Firebase service account key as `service-account-key.json` (never commit this file).
3. Run `set-doctor.js` for that email:

```javascript
const admin = require('firebase-admin');
admin.initializeApp({
  credential: admin.credential.cert(require('./service-account-key.json')),
});

const EMAIL = 'doctor@example.com';

admin.auth().getUserByEmail(EMAIL)
  .then((user) => admin.auth().setCustomUserClaims(user.uid, { doctor: true }))
  .then(() => console.log('Done. Sign out and back in.'))
  .catch((err) => console.error(err.message));
```

4. Sign out and sign back in on `/login.html`.

---

## Security Notes

- Patient data is protected by Firestore rules (`doctor: true` claim required to read).
- The Firebase API key in `config.js` is public by design. GitHub secret scanning warnings can be dismissed.
- Never upload `service-account-key.json` to GitHub.
- GA4 tracks anonymous events only — never patient names or medical text.

---

## Medical Disclaimer

This tool assists with pre-anesthetic data collection only and does not replace professional clinical evaluation.
