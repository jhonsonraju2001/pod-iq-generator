import { initializeApp } from "firebase/app";
import { getAuth, browserLocalPersistence, setPersistence } from "firebase/auth";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyAFtSCvn7yoaFdvkJM9K2sJrpKnEFmHzN0",
  authDomain: "pond-iq-2.firebaseapp.com",
  databaseURL: "https://pond-iq-2-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "pond-iq-2",
  storageBucket: "pond-iq-2.firebasestorage.app",
  messagingSenderId: "633205767379",
  appId: "1:633205767379:web:222d2584f436a823466826",
  measurementId: "G-TF3BVEVT97"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence);
export const db = getDatabase(app);
