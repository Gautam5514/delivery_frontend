import { getApps, initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  browserPopupRedirectResolver,
  inMemoryPersistence,
  initializeAuth,
  signInWithPopup,
} from "firebase/auth";

// These values identify the Firebase project and are public by design. Access is
// controlled by the authorized domains list and by our backend.
const firebaseConfig = {
  apiKey: "AIzaSyBYQ_6TFaCSssreHV-ZzdxXk3v2FFXMR0w",
  authDomain: "qrscan-b8a44.firebaseapp.com",
  projectId: "qrscan-b8a44",
  appId: "1:163466647301:web:d944d8be8bc7974f7b096c",
};

let auth;
const getGoogleAuth = () => {
  if (!auth) {
    const app = getApps()[0] || initializeApp(firebaseConfig);
    // Our own session cookie keeps people signed in, so Firebase stores nothing.
    auth = initializeAuth(app, {
      persistence: inMemoryPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  }
  return auth;
};

const DISMISSED = ["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"];
const MESSAGES = {
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/network-request-failed": "Could not reach Google. Check your connection and try again.",
  "auth/unauthorized-domain": "Google sign-in is not enabled for this website address.",
};

/** Load what the popup needs ahead of the tap: Safari blocks popups that open late. */
export const prepareGoogleSignIn = () => { getGoogleAuth(); };

/** Opens Google's account chooser. Returns the chosen account, or null if it was closed. */
export const getGoogleAccount = async () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const { user } = await signInWithPopup(getGoogleAuth(), provider);
    return {
      email: user.email,
      name: user.displayName || user.email.split("@")[0],
      getIdToken: () => user.getIdToken(), // renews itself after an hour
    };
  } catch (error) {
    if (DISMISSED.includes(error.code)) return null;
    console.error("Google sign-in failed:", error.code || error.message);
    throw new Error(MESSAGES[error.code] || "Google sign-in did not work. Please try again.");
  }
};

/** As above, but only the ID token. */
export const getGoogleIdToken = async () => (await getGoogleAccount())?.getIdToken() ?? null;
