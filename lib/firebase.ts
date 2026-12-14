import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore, initializeFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(Boolean);

const app = isFirebaseConfigured
  ? getApps().length
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const firebaseApp = app;
export const auth = app ? getAuth(app) : null;
export const firebaseFunctions = app ? getFunctions(app, "asia-southeast1") : null;

// Use long-polling in the browser to avoid realtime listener connections being
// held up by restrictive proxies or network middleware. Keep the default
// Firestore initialization on the server, where browser transport settings
// are not applicable.
function createFirestoreInstance() {
  if (!app) return null;
  if (typeof window === "undefined") return getFirestore(app);

  try {
    return initializeFirestore(app, { experimentalForceLongPolling: true });
  } catch {
    // Next.js development refreshes can re-evaluate this module while the
    // Firebase app and its Firestore instance remain alive. Reuse that
    // existing instance instead of crashing every page that imports Firebase.
    return getFirestore(app);
  }
}

export const db = createFirestoreInstance();

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
