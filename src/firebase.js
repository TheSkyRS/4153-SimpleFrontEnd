import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  getIdToken,
  getIdTokenResult,
} from "firebase/auth";

// 👉 my config (yhl)
const firebaseConfig = {
  apiKey: "AIzaSyDMxn_2KddRiVTt2NXmi7GKUi5sJrV7Fdw",
  authDomain: "cloud-computing-478420.firebaseapp.com",
  projectId: "cloud-computing-478420",
  storageBucket: "cloud-computing-478420.firebasestorage.app",
  messagingSenderId: "730071231868",
  appId: "1:730071231868:web:528607e99a2160edce48f9"
};

// init FireBase
const app = initializeApp(firebaseConfig);

// Init Auth and Google Provider
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

export {
  auth,
  provider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  getIdToken,
  getIdTokenResult,
};
