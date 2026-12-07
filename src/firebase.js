// firebase.js
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth"; // 👈 Ye missing tha

const firebaseConfig = {
  apiKey: "AIzaSyDCuV5u8SC9e8CofNVTROOBYwFf9FRdWA4",
  authDomain: "eccmission-a84dd.firebaseapp.com",
  projectId: "eccmission-a84dd",
  storageBucket: "eccmission-a84dd.firebasestorage.app",
  messagingSenderId: "797532567051",
  appId: "1:797532567051:web:5683d2085b0c9864c5390e",
  measurementId: "G-65VD4RFBZD"
};

const app = initializeApp(firebaseConfig);

// 👇 Teeno cheezein export karni zaroori hain
export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app); // 👈 Isko add kiya