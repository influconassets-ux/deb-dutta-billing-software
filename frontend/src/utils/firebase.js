import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Without a configured API key, getAuth() throws synchronously at import time,
// which breaks the whole app render (blank page) instead of just disabling OTP.
// Initialize only when configured; `auth` is used solely inside event handlers
// (phone OTP / reCAPTCHA), so a null value does not affect rendering.
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey);

let auth = null;

if (isFirebaseConfigured) {
  try {
    auth = getAuth(initializeApp(firebaseConfig));
  } catch (error) {
    console.error("Firebase initialization error:", error);
  }
} else {
  console.warn(
    "Firebase is not configured: set the VITE_FIREBASE_* variables in frontend/.env. " +
    "Phone OTP sign-in and OTP-based verification are disabled; password login still works."
  );
}

export { auth };
