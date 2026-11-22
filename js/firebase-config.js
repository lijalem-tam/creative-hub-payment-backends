import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

// Firebase Web Configuration
const firebaseConfig = {
  apiKey: "AIzaSyD0LWTJh24hOwRHTvPVwO62bwGkE1RUZJ4",
  authDomain: "ethiopian-creative-hub.firebaseapp.com",
  projectId: "ethiopian-creative-hub",
  storageBucket: "ethiopian-creative-hub.firebasestorage.app",
  messagingSenderId: "583271414546",
  appId: "1:583271414546:web:f6b0cbba5df0cd1a6611cb",
  measurementId: "G-N45VJLZNF2"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Firebase services
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };