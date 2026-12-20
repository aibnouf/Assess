// npm install firebase-admin
const admin = require('firebase-admin');

admin.initializeApp({
  credential: admin.credential.cert(require('./service-account-key.json')),
});

const DOCTOR_EMAIL = 'your.email@ibnouf.me'; // ⚠️ replace

admin.auth().getUserByEmail(DOCTOR_EMAIL)
  .then(user => admin.auth().setCustomUserClaims(user.uid, { doctor: true }))
  .then(() => { console.log('✅ Doctor claim set. Sign out and back in.'); process.exit(0); })
  .catch(err => { console.error(err); process.exit(1); });
