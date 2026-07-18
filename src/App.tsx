import React, { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, setCachedAccessToken } from "./lib/firebase";
import { getUsers, seedDatabase } from "./lib/dbHelper";
import LoginScreen from "./components/LoginScreen";
import StudentDashboard from "./components/StudentDashboard";
import TeacherDashboard from "./components/TeacherDashboard";
import AdminDashboard from "./components/AdminDashboard";
import AIChatbot from "./components/AIChatbot";
import { UserProfile } from "./types";
import { Loader2, GraduationCap } from "lucide-react";

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // Trigger Seeding and check Session state on mount
  useEffect(() => {
    async function initializeApplication() {
      try {
        // Seed database if empty (will seed local storage fallback + Firestore)
        await seedDatabase();

        // Check if there is a saved local session (for demo accounts)
        const cachedUser = localStorage.getItem("current_logged_user");
        if (cachedUser) {
          setCurrentUser(JSON.parse(cachedUser));
        }

        // Listen for standard Firebase Google Auth changes
        onAuthStateChanged(auth, async (firebaseUser) => {
          if (firebaseUser) {
            const users = await getUsers();
            const matchingProfile = users.find(u => u.id === firebaseUser.uid);
            if (matchingProfile) {
              setCurrentUser(matchingProfile);
              localStorage.setItem("current_logged_user", JSON.stringify(matchingProfile));
            }
          }
        });
      } catch (err) {
        console.error("Initialization error:", err);
      } finally {
        setIsInitializing(false);
      }
    }

    initializeApplication();
  }, []);

  const handleLoginSuccess = (profile: UserProfile) => {
    setCurrentUser(profile);
    localStorage.setItem("current_logged_user", JSON.stringify(profile));
  };

  const handleLogout = async () => {
    await auth.signOut();
    setCachedAccessToken(null);
    setCurrentUser(null);
    localStorage.removeItem("current_logged_user");
  };

  if (isInitializing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 gap-4 font-sans">
        <div className="rounded-2xl bg-brand-mulberry p-4 text-brand-rajah shadow-xl animate-bounce">
          <GraduationCap className="h-10 w-10" />
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Loader2 className="h-5 w-5 animate-spin text-brand-mulberry" />
          <span>Synchronizing University Academic Portal...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-800 selection:bg-blue-100 selection:text-blue-900 transition-colors">
      
      {/* Primary Dashboard Switcher */}
      <main>
        {!currentUser ? (
          <LoginScreen onLoginSuccess={handleLoginSuccess} />
        ) : currentUser.role === "student" ? (
          <StudentDashboard student={currentUser} onLogout={handleLogout} />
        ) : currentUser.role === "teacher" ? (
          <TeacherDashboard teacher={currentUser} onLogout={handleLogout} />
        ) : (
          <AdminDashboard admin={currentUser} onLogout={handleLogout} />
        )}
      </main>

      {/* Google Gemini Chatbot floating assist widget */}
      {currentUser && (
        <AIChatbot 
          currentUser={currentUser} 
          extraContext={{
            attendance: currentUser.role === "student" ? 88 : undefined,
            gpa: currentUser.role === "student" ? 3.78 : undefined
          }}
        />
      )}
    </div>
  );
}
