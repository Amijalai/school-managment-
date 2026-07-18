import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyA93D6CXd3hp_t4e8aYPqWUgRRZTa2GBfE",
  authDomain: "school-managment-b52f6.firebaseapp.com",
  projectId: "school-managment-b52f6",
  storageBucket: "school-managment-b52f6.firebasestorage.app",
  messagingSenderId: "203692183120",
  appId: "1:203692183120:web:d8364c397a5adcaabb0b55",
  measurementId: "G-TDMTVRMWNC"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

// Add Google Workspace scopes for Google Drive, Sheets, Classroom, and Gmail
googleProvider.addScope("https://www.googleapis.com/auth/drive.readonly");
googleProvider.addScope("https://www.googleapis.com/auth/drive.file");
googleProvider.addScope("https://www.googleapis.com/auth/spreadsheets");
googleProvider.addScope("https://www.googleapis.com/auth/classroom.courses.readonly");
googleProvider.addScope("https://www.googleapis.com/auth/classroom.coursework.me.readonly");
googleProvider.addScope("https://www.googleapis.com/auth/classroom.announcements.readonly");
googleProvider.addScope("https://www.googleapis.com/auth/classroom.rosters.readonly");
googleProvider.addScope("https://www.googleapis.com/auth/gmail.modify");
googleProvider.addScope("https://www.googleapis.com/auth/gmail.send");

// In-memory access token cache for Google Workspace APIs
let cachedAccessToken: string | null = null;

export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

export const getCachedAccessToken = (): string | null => {
  return cachedAccessToken;
};
