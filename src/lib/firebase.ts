import { initializeApp } from "firebase/app";
import { getAuth, browserLocalPersistence, setPersistence } from "firebase/auth";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyAPqYXxU_3AhpEIDCQBtK1Om_48ViwMROs",
  authDomain: "iot-aquaculture-monitoring.firebaseapp.com",
  databaseURL: "https://iot-aquaculture-monitoring-default-rtdb.firebaseio.com",
  projectId: "iot-aquaculture-monitoring",
  storageBucket: "iot-aquaculture-monitoring.firebasestorage.app",
  messagingSenderId: "351930959006",
  appId: "1:351930959006:web:f7621fedd09ecd981da78f",
  measurementId: "G-572L6F8VRC",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence);
export const db = getDatabase(app);
