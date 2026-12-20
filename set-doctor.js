// npm install firebase-admin
const admin = require('firebase-admin');

admin.initializeApp({
  credential: admin.credential.cert(require('./service-account-key.json')),
  storageBucket: 'YOUR_PROJECT.appspot.com' // ⚠️ replace
});
const db = admin.firestore();
const bucket = admin.storage().bucket();

(async () => {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const snap = await db.collection('assessments')
    .where('createdAt', '<', cutoff)
    .where('medicationPhotoCount', '>', 0)
    .get();

  let cleaned = 0;
  for (const doc of snap.docs) {
    const urls = doc.data().medicationPhotos || [];
    for (const url of urls) {
      const match = url.match(/assessments%2F([^?]+)/);
      if (match) {
        const path = 'assessments/' + decodeURIComponent(match[1]);
        await bucket.file(path).delete().catch(() => {});
      }
    }
    await doc.ref.update({ medicationPhotos: [], medicationPhotoCount: 0 });
    cleaned++;
  }
  console.log(`✅ Cleaned photos from ${cleaned} assessments (older than 30 days)`);
  process.exit(0);
})();
