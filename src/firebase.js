import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC3Jgu5XCDHq12g2FWkvCt3t4hMNGlZqwo",
  authDomain: "women-safety-tracker-b6a4a.firebaseapp.com",
  projectId: "women-safety-tracker-b6a4a",
  storageBucket: "women-safety-tracker-b6a4a.firebasestorage.app",
  messagingSenderId: "539237462953",
  appId: "1:539237462953:web:79e01445fb3145a31f8ab8",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
