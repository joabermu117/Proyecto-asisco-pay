// src/config/firebase.config.ts
import admin from 'firebase-admin';
import fs from 'node:fs';
import { ENV } from './env.config.js';

let firebaseApp: admin.app.App | null = null;
let isFirebaseInitialized = false;

try {
  if (ENV.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const serviceAccount = JSON.parse(ENV.FIREBASE_SERVICE_ACCOUNT_JSON);
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    isFirebaseInitialized = true;
    console.log('[ms-notifications] Firebase Admin initialized from environment JSON.');
  } else if (ENV.FIREBASE_SERVICE_ACCOUNT_PATH && fs.existsSync(ENV.FIREBASE_SERVICE_ACCOUNT_PATH)) {
    const serviceAccount = JSON.parse(
      fs.readFileSync(ENV.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf-8')
    );
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    isFirebaseInitialized = true;
    console.log('[ms-notifications] Firebase Admin initialized from file path.');
  } else {
    console.warn(
      '[ms-notifications] Firebase credentials not configured. Push notifications will run in MOCK/SIMULATION mode.'
    );
  }
} catch (error) {
  console.warn(
    '[ms-notifications] Failed to initialize Firebase Admin. Push notifications will run in MOCK mode:',
    error
  );
}

export { admin, firebaseApp, isFirebaseInitialized };
