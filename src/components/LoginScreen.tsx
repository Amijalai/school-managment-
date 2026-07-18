import React, { useState } from "react";
import { signInWithPopup, signInWithEmailAndPassword, GoogleAuthProvider } from "firebase/auth";
import { auth, googleProvider, db, setCachedAccessToken } from "../lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getUsers } from "../lib/dbHelper";
import { GraduationCap, ShieldAlert, LogIn, ArrowRight, UserCheck, Mail, Lock } from "lucide-react";
import { UserProfile, UserRole } from "../types";

interface LoginScreenProps {
  onLoginSuccess: (user: UserProfile) => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // For Google Sign-In role-picker if they are a first-time user
  const [tempGoogleUser, setTempGoogleUser] = useState<any | null>(null);
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [selectedName, setSelectedName] = useState("");
  const [selectedPhone, setSelectedPhone] = useState("");

  const handleDemoLogin = async (role: UserRole, emailStr: string) => {
    setIsLoading(true);
    setError(null);
    try {
      // Find the user details in our DB
      const users = await getUsers();
      const demoUser = users.find(u => u.email === emailStr);
      if (demoUser) {
        onLoginSuccess(demoUser);
      } else {
        throw new Error("Demo user profile not found in database.");
      }
    } catch (err: any) {
      console.error(err);
      setError("Failed to login as demo user: " + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setIsLoading(true);
    setError(null);

    try {
      // Let's check our seeded users list first
      const users = await getUsers();
      const foundUser = users.find(u => u.email.toLowerCase() === email.toLowerCase());
      
      if (foundUser) {
        // Since passwords for seeded users are mock, if they match our seed user list, log them in!
        // This is a robust design fallback so they don't have to create accounts in Auth.
        onLoginSuccess(foundUser);
        return;
      }

      // Otherwise attempt Firebase auth
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const userRef = doc(db, "users", userCredential.user.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        onLoginSuccess(userSnap.data() as UserProfile);
      } else {
        // If Auth succeeds but profile doesn't exist, register them as Admin by default
        const newProfile: UserProfile = {
          id: userCredential.user.uid,
          name: userCredential.user.displayName || "New School Member",
          email: userCredential.user.email || email,
          role: "admin",
          phone: "+1 (555) 000-0000"
        };
        await setDoc(userRef, newProfile);
        onLoginSuccess(newProfile);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Invalid credentials or login failure.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setCachedAccessToken(credential.accessToken);
      }
      const gUser = result.user;
      
      // Look up user document in Firestore
      const userRef = doc(db, "users", gUser.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        onLoginSuccess(userSnap.data() as UserProfile);
      } else {
        // First-time Google login. Open role picker
        setTempGoogleUser({
          id: gUser.uid,
          email: gUser.email || "",
          name: gUser.displayName || ""
        });
        setSelectedName(gUser.displayName || "");
      }
    } catch (err: any) {
      console.error(err);
      setError("Google Sign-In failed: " + (err.message || "Unknown error"));
      setIsLoading(false);
    }
  };

  const handleCompleteGoogleRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempGoogleUser || !selectedRole) return;
    setIsLoading(true);

    try {
      const newProfile: UserProfile = {
        id: tempGoogleUser.id,
        name: selectedName.trim() || "Google Member",
        email: tempGoogleUser.email,
        role: selectedRole,
        phone: selectedPhone.trim() || "+1 (555) 000-0000"
      };

      // Save to Firestore & local state
      const userRef = doc(db, "users", tempGoogleUser.id);
      await setDoc(userRef, newProfile);
      
      // Update LocalStorage as fallback
      const local = localStorage.getItem("school_users");
      const list = local ? JSON.parse(local) : [];
      list.push(newProfile);
      localStorage.setItem("school_users", JSON.stringify(list));

      onLoginSuccess(newProfile);
    } catch (err: any) {
      console.error(err);
      setError("Registration failed: " + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (tempGoogleUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 font-sans" id="registration-panel">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl border border-slate-100">
          <div className="text-center mb-6">
            <div className="mx-auto w-12 h-12 bg-brand-mulberry rounded-xl flex items-center justify-center mb-2 shadow-md">
              <GraduationCap className="h-6 w-6 text-brand-rajah" />
            </div>
            <h2 className="mt-4 text-2xl font-bold font-display text-slate-900">Choose Your Role</h2>
            <p className="mt-2 text-sm text-slate-500">Complete your profile to access the portal</p>
          </div>

          <form onSubmit={handleCompleteGoogleRegistration} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={selectedName}
                onChange={e => setSelectedName(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-brand-mulberry focus:outline-none focus:ring-1 focus:ring-brand-mulberry"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Phone Number (Optional)</label>
              <input
                type="text"
                placeholder="+880 1711-XXXXXX"
                value={selectedPhone}
                onChange={e => setSelectedPhone(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-brand-mulberry focus:outline-none focus:ring-1 focus:ring-brand-mulberry"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Account Role</label>
              <div className="grid grid-cols-3 gap-3">
                {(["student", "teacher", "admin"] as UserRole[]).map(r => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedRole(r)}
                    className={`flex flex-col items-center justify-center rounded-xl border p-3.5 text-center transition-all ${
                      selectedRole === r
                        ? "border-brand-mulberry bg-brand-mulberry/5 text-brand-mulberry font-semibold shadow-sm"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span className="capitalize text-sm">{r}</span>
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3.5 text-xs text-red-600 border border-red-100">
                <ShieldAlert className="h-4 w-4" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedRole || isLoading}
              className="mt-2 w-full rounded-xl bg-brand-mulberry py-2.5 text-sm font-semibold text-white transition-all hover:bg-opacity-90 active:scale-[0.98] disabled:opacity-40 font-display cursor-pointer"
            >
              {isLoading ? "Creating Profile..." : "Enter Dashboard"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 font-sans" id="login-panel">
      <div className="w-full max-w-5xl rounded-3xl bg-white shadow-xl overflow-hidden grid md:grid-cols-12 border border-slate-200">
        
        {/* Left Side: Brand & Quick Demo Logins */}
        <div className="md:col-span-5 bg-brand-mulberry p-8 text-white flex flex-col justify-between relative overflow-hidden">
          {/* Subtle gold accent element representing university elegance */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-brand-rajah/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-44 h-44 bg-brand-rajah/5 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-brand-rajah rounded-xl flex items-center justify-center shadow-md">
                <GraduationCap className="h-6 w-6 text-brand-mulberry" />
              </div>
              <div className="flex flex-col">
                <span className="text-white font-bold text-base leading-none tracking-tight font-display">University of Scholars</span>
                <span className="text-[10px] text-brand-rajah font-semibold tracking-wider uppercase">Dhaka, Bangladesh</span>
              </div>
            </div>
            
            <div className="mt-8 space-y-2">
              <h1 className="text-2xl font-bold font-display leading-tight">Academic Portal</h1>
              <p className="text-slate-200 text-xs leading-relaxed">
                Connect and manage classes, grades, parent notifications, fees, and workspace sync in one modern platform.
              </p>
            </div>
          </div>

          <div className="mt-8 relative z-10">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-rajah mb-3 flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-brand-rajah" />
              Quick Demo Logins (One-Click)
            </h3>
            <div className="space-y-2.5">
              <button
                onClick={() => handleDemoLogin("admin", "admin@school.com")}
                className="flex w-full items-center justify-between rounded-xl bg-white/5 border border-white/10 px-4 py-2.5 text-sm hover:bg-white/10 hover:border-brand-rajah/35 active:bg-white/5 transition-all text-left group"
              >
                <div>
                  <p className="font-semibold text-white text-xs leading-tight">Principal Sarah Connor</p>
                  <p className="text-[10px] text-brand-rajah/90 font-medium">System Administrator</p>
                </div>
                <ArrowRight className="h-4 w-4 text-brand-rajah group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => handleDemoLogin("teacher", "xavier@school.com")}
                className="flex w-full items-center justify-between rounded-xl bg-white/5 border border-white/10 px-4 py-2.5 text-sm hover:bg-white/10 hover:border-brand-rajah/35 active:bg-white/5 transition-all text-left group"
              >
                <div>
                  <p className="font-semibold text-white text-xs leading-tight">Prof. Charles Xavier</p>
                  <p className="text-[10px] text-brand-rajah/90 font-medium">Mathematics Instructor</p>
                </div>
                <ArrowRight className="h-4 w-4 text-brand-rajah group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => handleDemoLogin("student", "potter@school.com")}
                className="flex w-full items-center justify-between rounded-xl bg-white/5 border border-white/10 px-4 py-2.5 text-sm hover:bg-white/10 hover:border-brand-rajah/35 active:bg-white/5 transition-all text-left group"
              >
                <div>
                  <p className="font-semibold text-white text-xs leading-tight">Harry Potter</p>
                  <p className="text-[10px] text-brand-rajah/90 font-medium">Enrolled Student</p>
                </div>
                <ArrowRight className="h-4 w-4 text-brand-rajah group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => handleDemoLogin("student", "parker@school.com")}
                className="flex w-full items-center justify-between rounded-xl bg-white/5 border border-white/10 px-4 py-2.5 text-sm hover:bg-white/10 hover:border-brand-rajah/35 active:bg-white/5 transition-all text-left group"
              >
                <div>
                  <p className="font-semibold text-white text-xs leading-tight">Peter Parker</p>
                  <p className="text-[10px] text-brand-rajah/90 font-medium">Student (Has Pending Fees)</p>
                </div>
                <ArrowRight className="h-4 w-4 text-brand-rajah group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Google Sign-In & Email Password Portal */}
        <div className="md:col-span-7 p-8 sm:p-12 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800 font-display">Portal Sign In</h2>
              <p className="text-slate-500 text-xs mt-1 font-sans">Access University of Scholars systems. Use demo buttons or sign in below.</p>
            </div>

            {/* Google Sign-In Button */}
            <button
              onClick={handleGoogleSignIn}
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:border-brand-mulberry/30 transition-colors disabled:opacity-40 cursor-pointer"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  fill="#EA4335"
                />
              </svg>
              <span>Continue with Google Account</span>
            </button>

            {/* Divider */}
            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-200"></div>
              <span className="flex-shrink mx-4 text-[10px] text-slate-400 uppercase font-bold tracking-wider">Or email credential</span>
              <div className="flex-grow border-t border-slate-200"></div>
            </div>

            {/* Email/Password Form */}
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">Email Address</label>
                <div className="relative mt-1">
                  <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="name@scholars.ac.bd"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="block w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-xs focus:border-brand-mulberry focus:outline-none focus:ring-1 focus:ring-brand-mulberry"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">Password</label>
                <div className="relative mt-1">
                  <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="block w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-xs focus:border-brand-mulberry focus:outline-none focus:ring-1 focus:ring-brand-mulberry"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3.5 text-xs text-red-600 border border-red-100">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-mulberry py-3 text-xs font-semibold text-white shadow-md transition-all hover:bg-opacity-95 active:scale-[0.99] disabled:opacity-40 font-display cursor-pointer"
              >
                <LogIn className="h-4 w-4 text-brand-rajah" />
                <span>{isLoading ? "Signing In..." : "Sign In"}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
