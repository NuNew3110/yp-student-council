import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore, initializeFirestore } from "firebase/firestore";

export const readOnlyPreview = process.env.NEXT_PUBLIC_SCYP_READ_ONLY === "1";
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(Boolean) &&
  (!readOnlyPreview || (firebaseConfig.projectId === "yp-students-council" &&
    firebaseConfig.authDomain === "yp-students-council.firebaseapp.com"));

const app = isFirebaseConfigured
  ? getApps().some(a => a.name === "[DEFAULT]")
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const firebaseApp = app;
export const auth = app ? getAuth(app) : null;

// Use long-polling in the browser to avoid realtime listener connections being
// held up by restrictive proxies or network middleware. Keep the default
// Firestore initialization on the server, where browser transport settings
// are not applicable.
function createFirestoreInstance() {
  if (!app) return null;
  if (typeof window === "undefined") return null;

  // The preview login is separate. Public queries must never inherit an admin ID token.
  const reader = readOnlyPreview
    ? getApps().find(a => a.name === "scyp-public") ?? initializeApp(firebaseConfig, "scyp-public")
    : app;
  try {
    return initializeFirestore(reader, { experimentalForceLongPolling: true });
  } catch {
    // Next.js development refreshes can re-evaluate this module while the
    // Firebase app and its Firestore instance remain alive. Reuse that
    // existing instance instead of crashing every page that imports Firebase.
    return getFirestore(reader);
  }
}

export const db = createFirestoreInstance();

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
