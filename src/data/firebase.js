// Connects the app to the MealHub Firebase project.
// These values identify the project; they are not passwords.
import { initializeApp } from "firebase/app";
import { browserSessionPersistence, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// The MealHub project on Firebase
// exported so the Admin's Add driver can make a second connection to the same project (see store.js)
export const firebaseConfig = {
  apiKey: "AIzaSyCJTRrIbFNKaUVnMyw0voRVFp3pMVAhHpw",
  authDomain: "mealhub-uow-submission-2026.firebaseapp.com",
  projectId: "mealhub-uow-submission-2026",
  storageBucket: "mealhub-uow-submission-2026.firebasestorage.app",
  messagingSenderId: "1008296571092",
  appId: "1:1008296571092:web:38ec758a046c2f83784b41",
};

const app = initializeApp(firebaseConfig);

// The login is remembered per browser tab (session), so two tabs
// can be logged in as two different accounts during a demo
export const auth = initializeAuth(app, {
  persistence: browserSessionPersistence,
});
export const db = getFirestore(app);
