import React, { useState, useEffect } from "react";
import { 
  GraduationCap, Calendar, Clock, MapPin, Award, CheckCircle2, 
  AlertCircle, AlertTriangle, ArrowDownToLine, Phone, Home, Mail, Send, Check, X,
  Brain, Sparkles, Loader2
} from "lucide-react";
import { UserProfile, SchoolClass, Schedule, Attendance, Grade, Fee, Message } from "../types";
import { 
  getClasses, getSchedules, getEnrollments, getAttendances, 
  getGrades, getFees, getMessages, saveUser, saveFee, saveMessage, getUsers
} from "../lib/dbHelper";
import GoogleWorkspaceHub from "./GoogleWorkspaceHub";

// Elegant custom markdown parser that formats headers, lists, and bold text beautifully
function renderMarkdown(text: string) {
  if (!text) return null;
  return text.split("\n").map((line, i) => {
    if (line.startsWith("### ")) {
      return <h4 key={i} className="text-sm font-bold text-slate-800 mt-4 mb-2 font-display">{line.replace("### ", "")}</h4>;
    }
    if (line.startsWith("## ")) {
      return <h3 key={i} className="text-base font-bold text-slate-900 mt-5 mb-3 font-display border-b border-slate-100 pb-1">{line.replace("## ", "")}</h3>;
    }
    if (line.startsWith("# ")) {
      return <h2 key={i} className="text-lg font-bold text-slate-900 mt-6 mb-4 font-display">{line.replace("# ", "")}</h2>;
    }
    if (line.trim().startsWith("- ") || line.trim().startsWith("* ")) {
      return <li key={i} className="text-xs text-slate-600 ml-4 list-disc mb-1.5">{line.trim().substring(2)}</li>;
    }
    // Bold parser
    if (line.includes("**")) {
      const parts = line.split("**");
      return (
        <p key={i} className="text-xs text-slate-600 leading-relaxed mb-2">
          {parts.map((part, idx) => idx % 2 === 1 ? <strong key={idx} className="font-semibold text-slate-800">{part}</strong> : part)}
        </p>
      );
    }
    return <p key={i} className="text-xs text-slate-600 leading-relaxed mb-2 min-h-[12px]">{line}</p>;
  });
}

interface StudentDashboardProps {
  student: UserProfile;
  onLogout: () => void;
}

export default function StudentDashboard({ student, onLogout }: StudentDashboardProps) {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [attendances, setAttendances] = useState<Attendance[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [fees, setFees] = useState<Fee[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [teachers, setTeachers] = useState<UserProfile[]>([]);

  // Profile Form States
  const [phone, setPhone] = useState(student.phone || "");
  const [address, setAddress] = useState(student.address || "");
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);

  // New message form
  const [newMessage, setNewMessage] = useState("");
  const [recipientTeacherId, setRecipientTeacherId] = useState("");
  const [isSendingMessage, setIsSendingMessage] = useState(false);

  // AI Advisor States (Complex Task / Thinking Mode)
  const [isAdvisorOpen, setIsAdvisorOpen] = useState(false);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [advisorPlan, setAdvisorPlan] = useState<string | null>(null);
  const [advisorError, setAdvisorError] = useState<string | null>(null);

  // AI Homework Hint States (Low-Latency Task)
  const [homeworkQuestion, setHomeworkQuestion] = useState("");
  const [homeworkSubject, setHomeworkSubject] = useState("");
  const [homeworkHint, setHomeworkHint] = useState<string | null>(null);
  const [isGeneratingHint, setIsGeneratingHint] = useState(false);
  const [homeworkError, setHomeworkError] = useState<string | null>(null);

  // Load data
  useEffect(() => {
    async function loadStudentData() {
      const allUsers = await getUsers();
      const classList = await getClasses();
      const scheduleList = await getSchedules();
      const enrollList = await getEnrollments();
      const attendanceList = await getAttendances();
      const gradeList = await getGrades();
      const feeList = await getFees();
      const messageList = await getMessages();

      // Find teacher users
      const teacherUsers = allUsers.filter(u => u.role === "teacher");
      setTeachers(teacherUsers);

      // Student's enrolled classes
      const studentEnrollments = enrollList.filter(e => e.studentId === student.id);
      const enrolledClassIds = studentEnrollments.map(e => e.classId);
      const studentClasses = classList.filter(c => enrolledClassIds.includes(c.id));
      setClasses(studentClasses);

      // Student's class schedules
      const studentSchedules = scheduleList.filter(s => enrolledClassIds.includes(s.classId));
      setSchedules(studentSchedules);

      // Filter other data for this student
      setAttendances(attendanceList.filter(a => a.studentId === student.id));
      setGrades(gradeList.filter(g => g.studentId === student.id));
      setFees(feeList.filter(f => f.studentId === student.id));
      
      // Filter messages (to 'all', to 'students', or directly to this student ID)
      const visibleMsgs = messageList.filter(m => 
        m.recipientId === "all" || 
        m.recipientId === "students" || 
        m.recipientId === student.id ||
        m.senderId === student.id
      );
      // Sort messages newest first
      visibleMsgs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setMessages(visibleMsgs);
    }
    loadStudentData();
  }, [student.id]);

  // Handle profile update
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    setProfileSuccess(false);
    try {
      const updatedProfile: UserProfile = {
        ...student,
        phone,
        address
      };
      await saveUser(updatedProfile);
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  // Handle message sending
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !recipientTeacherId) return;
    setIsSendingMessage(true);

    try {
      const teacher = teachers.find(t => t.id === recipientTeacherId);
      const newMsg: Message = {
        id: `msg-${Date.now()}`,
        senderId: student.id,
        senderName: student.name,
        senderRole: student.role,
        recipientId: recipientTeacherId,
        content: newMessage.trim(),
        timestamp: new Date().toISOString()
      };
      await saveMessage(newMsg);
      setMessages(prev => [newMsg, ...prev]);
      setNewMessage("");
    } catch (err) {
      console.error(err);
    } finally {
      setIsSendingMessage(false);
    }
  };

  // Status computation
  const unpaidFee = fees.find(f => f.status === "Pending");
  const hasYellowAlert = grades.some(g => (g.marksObtained / g.totalMarks) < 0.6) || schedules.length === 0;

  let alertStatus: "red" | "yellow" | "green" = "green";
  let alertMessage = "All clear! You are fully registered, and all your schedules are in order.";

  if (unpaidFee) {
    alertStatus = "red";
    alertMessage = `Registration Hold: You have an outstanding tuition balance of $${unpaidFee.amount}. Please settle your dues.`;
  } else if (hasYellowAlert) {
    alertStatus = "yellow";
    alertMessage = "Assignment Alert: Check recent grades. You have assignments with warning scores, or a light course schedule.";
  }

  // Today's classes
  const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const currentDay = daysOfWeek[new Date().getDay()];
  const todaySchedules = schedules.filter(s => s.dayOfWeek.toLowerCase() === currentDay.toLowerCase() || s.dayOfWeek === "Monday"); // Fallback to Monday for visual demo consistency if weekend

  // GPA Calculation
  const totalGPAPoints = grades.reduce((acc, curr) => {
    const ratio = curr.marksObtained / curr.totalMarks;
    let point = 4.0;
    if (ratio < 0.6) point = 1.0;
    else if (ratio < 0.7) point = 2.0;
    else if (ratio < 0.8) point = 3.0;
    else if (ratio < 0.9) point = 3.5;
    return acc + point;
  }, 0);
  const currentGPA = grades.length > 0 ? Number((totalGPAPoints / grades.length).toFixed(2)) : 3.85;
  const cumulativeGPA = 3.78; // Hardcoded cumulative CGPA

  // Attendance Calculation
  const totalClasses = attendances.length;
  const presentClasses = attendances.filter(a => a.status === "Present" || a.status === "Late").length;
  const attendancePct = totalClasses > 0 ? Math.round((presentClasses / totalClasses) * 100) : 88;

  // Manual payment Simulation
  const handlePayFee = async (feeId: string) => {
    const feeToPay = fees.find(f => f.id === feeId);
    if (!feeToPay) return;
    const updatedFee: Fee = { ...feeToPay, status: "Paid" };
    await saveFee(updatedFee);
    setFees(prev => prev.map(f => f.id === feeId ? updatedFee : f));
  };

  // Generate downloadable schedule
  const handleDownloadSchedule = () => {
    const scheduleText = schedules.map(s => {
      const cls = classes.find(c => c.id === s.classId);
      return `${s.dayOfWeek} ${s.startTime}-${s.endTime} | ${cls?.subject || "Unknown"} (${cls?.name || ""}) | Room: ${cls?.roomNumber || "N/A"}`;
    }).join("\n");
    
    const fileContent = `TIMETABLE FOR ${student.name.toUpperCase()}\n\n${scheduleText || "No classes scheduled."}`;
    const element = document.createElement("a");
    const file = new Blob([fileContent], { type: "text/plain" });
    element.href = URL.createObjectURL(file);
    element.download = `${student.name.replace(/\s+/g, "_")}_schedule.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  // Handle AI Academic Advising & Plan Generation (Thinking Mode)
  const handleGenerateAdvisorPlan = async () => {
    setIsAdvisorOpen(true);
    setIsGeneratingPlan(true);
    setAdvisorError(null);
    setAdvisorPlan(null);
    try {
      const response = await fetch("/api/ai/analyze-student", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: student.name,
          gpa: currentGPA,
          attendance: attendancePct,
          grades: grades.map(g => ({
            assignmentName: g.assignmentName,
            marks: `${g.marksObtained}/${g.totalMarks}`,
            classId: g.classId
          })),
          classes: classes.map(c => ({
            name: c.name,
            subject: c.subject,
            room: c.roomNumber
          }))
        })
      });

      if (!response.ok) throw new Error("Could not fetch advice plan.");
      const data = await response.json();
      setAdvisorPlan(data.analysis);
    } catch (err: any) {
      setAdvisorError(err.message || "Failed to generate plan.");
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  // Handle Quick Homework Hint (Low-latency)
  const handleGetHomeworkHint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeworkQuestion.trim() || !homeworkSubject) return;
    setIsGeneratingHint(true);
    setHomeworkError(null);
    setHomeworkHint(null);
    try {
      const response = await fetch("/api/ai/quick-homework-hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: homeworkQuestion.trim(),
          subject: homeworkSubject
        })
      });

      if (!response.ok) throw new Error("Tutor hint request failed.");
      const data = await response.json();
      setHomeworkHint(data.hint);
    } catch (err: any) {
      setHomeworkError(err.message || "Failed to generate instant hint.");
    } finally {
      setIsGeneratingHint(false);
    }
  };

  // Get teacher name
  const getTeacherName = (teacherId: string) => {
    const t = teachers.find(user => user.id === teacherId);
    return t ? t.name : "Professor";
  };

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="flex h-screen w-full bg-slate-50 font-sans text-slate-900 overflow-hidden" id="student-dashboard-root">
      
      {/* Sidebar Navigation */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-950 flex flex-col shrink-0 justify-between transform ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 md:static transition-transform duration-300 ease-in-out border-r border-slate-800/30`}>
        <div className="flex flex-col flex-1">
          {/* Sidebar Brand Header */}
          <div className="p-6 flex items-center justify-between border-b border-slate-800/40">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-brand-mulberry rounded-lg flex items-center justify-center text-white shadow-md">
                <GraduationCap className="h-5.5 w-5.5 text-brand-rajah" />
              </div>
              <div className="flex flex-col">
                <span className="text-white font-bold text-sm tracking-tight font-display leading-tight">U. of Scholars</span>
                <span className="text-[9px] text-brand-rajah font-bold tracking-wider uppercase">Dhaka Campus</span>
              </div>
            </div>
            {/* Mobile close button */}
            <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden text-slate-400 hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-4 space-y-1 mt-6">
            <button 
              onClick={() => scrollToSection("alert-banner")} 
              className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-brand-mulberry/20 hover:border-l-2 hover:border-brand-rajah rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer"
            >
              <span>🔔 Overview</span>
            </button>
            <button 
              onClick={() => scrollToSection("google-workspace-hub")} 
              className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-brand-mulberry/20 hover:border-l-2 hover:border-brand-rajah rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer"
            >
              <span>🌐 Google Sync Hub</span>
            </button>
            <button 
              onClick={() => scrollToSection("today-schedule")} 
              className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-brand-mulberry/20 hover:border-l-2 hover:border-brand-rajah rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer"
            >
              <span>📅 Class Schedule</span>
            </button>
            <button 
              onClick={() => scrollToSection("grades-table")} 
              className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-brand-mulberry/20 hover:border-l-2 hover:border-brand-rajah rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer"
            >
              <span>🎓 Assignments & Grades</span>
            </button>
            <button 
              onClick={() => scrollToSection("portal-inbox")} 
              className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-brand-mulberry/20 hover:border-l-2 hover:border-brand-rajah rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer"
            >
              <span>✉️ School Messages</span>
            </button>
            <button 
              onClick={() => scrollToSection("academic-progress")} 
              className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-brand-mulberry/20 hover:border-l-2 hover:border-brand-rajah rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer"
            >
              <span>📊 GPA & Progress</span>
            </button>
            <button 
              onClick={() => scrollToSection("financial-account")} 
              className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-brand-mulberry/20 hover:border-l-2 hover:border-brand-rajah rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer"
            >
              <span>💳 Fees & Financials</span>
            </button>
            <button 
              onClick={() => scrollToSection("profile-settings")} 
              className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-brand-mulberry/20 hover:border-l-2 hover:border-brand-rajah rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer"
            >
              <span>⚙️ Profile Settings</span>
            </button>
          </nav>
        </div>

        {/* Sidebar Footer Profile */}
        <div className="p-6 border-t border-slate-800/60 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-brand-mulberry/40 text-brand-rajah flex items-center justify-center font-bold font-display uppercase shrink-0 border border-brand-rajah/25">
              {student.name.charAt(0)}
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="text-sm text-white font-medium truncate">{student.name}</span>
              <span className="text-xs text-brand-rajah font-mono truncate">ID: {student.id.substring(0, 8)}</span>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-semibold text-slate-200 hover:bg-brand-mulberry hover:text-white hover:border-brand-mulberry transition-colors text-center cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Backdrop for mobile sidebar */}
      {isMobileMenuOpen && (
        <div onClick={() => setIsMobileMenuOpen(false)} className="fixed inset-0 z-40 bg-slate-900/50 md:hidden" />
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Header bar */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 md:px-8 shrink-0 shadow-sm z-10">
          <div className="flex items-center gap-3">
            <button onClick={() => setIsMobileMenuOpen(true)} className="md:hidden text-slate-600 hover:text-slate-900 cursor-pointer">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h2 className="text-lg md:text-xl font-bold text-slate-800 font-display">Student Portal</h2>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="relative">
              <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-red-500 rounded-full"></span>
              <div className="text-slate-400 hover:text-slate-600 cursor-pointer">🔔</div>
            </div>
            <div className="text-xs md:text-sm font-medium text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full">Fall Semester 2024</div>
          </div>
        </header>

        {/* Scrollable Content Container */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 bg-slate-50">
          
          {/* 1. Alert Banner Status Bar */}
          <div 
            id="alert-banner"
            className={`flex items-start gap-4 rounded-2xl border p-5 shadow-sm transition-all duration-300 ${
              alertStatus === "red" 
                ? "border-red-200 bg-red-50/70 text-red-800" 
                : alertStatus === "yellow"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {alertStatus === "red" ? (
                <AlertCircle className="h-5 w-5 text-red-600" />
              ) : alertStatus === "yellow" ? (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              )}
            </div>
            <div className="flex-1">
              <h4 className="font-bold text-sm leading-tight uppercase tracking-wider font-display mb-1">
                {alertStatus === "red" ? "Action Required" : alertStatus === "yellow" ? "Notice" : "Status Clear"}
              </h4>
              <p className="text-sm opacity-95 leading-relaxed">{alertMessage}</p>
            </div>
          </div>

          {/* 1.5 Google Workspace Integration Hub */}
          <div id="google-workspace-hub" className="transition-all duration-300">
            <GoogleWorkspaceHub userRole="student" />
          </div>

          {/* Grid: 2 columns (Main content + Sidebar) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left Column (8-span): Schedule, Grades, Messages */}
            <div className="lg:col-span-8 space-y-6">
              
              {/* Today's Schedule */}
              <div id="today-schedule" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800 font-display">Today's Class Schedule</h3>
                    <p className="text-xs text-slate-500">Scheduled lectures for {currentDay}</p>
                  </div>
                  <button
                    onClick={handleDownloadSchedule}
                    className="flex items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                    Download Timetable
                  </button>
                </div>

                {todaySchedules.length > 0 ? (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {todaySchedules.map((s, idx) => {
                      const cls = classes.find(c => c.id === s.classId);
                      return (
                        <div key={idx} className="flex gap-4 rounded-xl bg-slate-50 p-4 border border-slate-100 hover:bg-slate-100/50 transition-colors">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-mono text-xs font-bold">
                            {s.startTime}
                          </div>
                          <div className="space-y-1">
                            <span className="inline-block rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700 uppercase tracking-wider">
                              {cls?.name || "Grade 10"}
                            </span>
                            <h4 className="font-bold text-slate-800 text-sm leading-snug">{cls?.subject || "Lecture"}</h4>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {s.startTime} - {s.endTime}
                              </span>
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {cls?.roomNumber || "Lab"}
                              </span>
                            </div>
                            <p className="text-xs text-blue-600 pt-1 font-medium">Instructor: {cls ? getTeacherName(cls.teacherId) : "Professor"}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                    <Calendar className="mx-auto h-8 w-8 text-slate-400" />
                    <p className="mt-2 text-sm text-slate-600">No classes scheduled for today. Enjoy your day off!</p>
                  </div>
                )}
              </div>

              {/* Recent Grades table */}
              <div id="grades-table" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-lg font-bold text-slate-800 mb-4 font-display">Recent Assignments & Grades</h3>
                {grades.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                          <th className="pb-3 font-semibold">Subject</th>
                          <th className="pb-3 font-semibold">Assignment Name</th>
                          <th className="pb-3 font-semibold">Marks Obtained</th>
                          <th className="pb-3 font-semibold text-right">Performance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {grades.slice(0, 4).map((g, idx) => {
                          const cls = classes.find(c => c.id === g.classId);
                          const ratio = g.marksObtained / g.totalMarks;
                          let ratingColor = "bg-emerald-100 text-emerald-800";
                          let ratingText = "Excellent";
                          if (ratio < 0.6) {
                            ratingColor = "bg-red-100 text-red-800";
                            ratingText = "Needs Work";
                          } else if (ratio < 0.8) {
                            ratingColor = "bg-amber-100 text-amber-800";
                            ratingText = "Satisfactory";
                          }

                          return (
                            <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                              <td className="py-3 font-medium text-slate-800">{cls?.subject || "Course"}</td>
                              <td className="py-3 text-slate-600">{g.assignmentName}</td>
                              <td className="py-3 font-mono font-semibold text-slate-800">
                                {g.marksObtained} / {g.totalMarks}
                              </td>
                              <td className="py-3 text-right">
                                <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${ratingColor}`}>
                                  {ratingText}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                    <Award className="mx-auto h-8 w-8 text-slate-400" />
                    <p className="mt-2 text-sm text-slate-600">No grades posted yet for this semester.</p>
                  </div>
                )}
              </div>

              {/* Inbox / Messages Feed */}
              <div id="portal-inbox" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-lg font-bold text-slate-800 mb-4 font-display">Portal Inbox</h3>
                <div className="grid md:grid-cols-12 gap-6">
                  
                  {/* Message List */}
                  <div className="md:col-span-7 space-y-3.5 max-h-[350px] overflow-y-auto pr-1">
                    {messages.length > 0 ? (
                      messages.map((m, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 p-4 hover:border-blue-200 transition-colors bg-white">
                          <div className="flex items-center justify-between mb-1.5">
                            <div>
                              <span className="font-bold text-slate-800 text-sm leading-none block">{m.senderName}</span>
                              <span className="inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600 uppercase tracking-wider mt-1">
                                {m.senderRole}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {new Date(m.timestamp).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed pt-1 whitespace-pre-line">{m.content}</p>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                        <Mail className="mx-auto h-8 w-8 text-slate-400" />
                        <p className="mt-2 text-sm text-slate-600">Your school inbox is empty.</p>
                      </div>
                    )}
                  </div>

                  {/* Quick message Composer (To Teachers) */}
                  <div className="md:col-span-5 rounded-xl bg-slate-50 p-4 border border-slate-100">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3 font-display">Email Class Instructor</h4>
                    <form onSubmit={handleSendMessage} className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 uppercase">Select Instructor</label>
                        <select
                          required
                          value={recipientTeacherId}
                          onChange={e => setRecipientTeacherId(e.target.value)}
                          className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs focus:border-blue-500 focus:outline-none"
                        >
                          <option value="">-- Choose teacher --</option>
                          {teachers.map(t => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 uppercase">Message Content</label>
                        <textarea
                          required
                          rows={3}
                          placeholder="Hi Professor, I had a question regarding..."
                          value={newMessage}
                          onChange={e => setNewMessage(e.target.value)}
                          className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isSendingMessage || !recipientTeacherId || !newMessage.trim()}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-40 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Send Message
                      </button>
                    </form>
                  </div>

                </div>
              </div>

            </div>

            {/* Right Column (4-span): Progress Ring, GPA stats, Profile updates, Fees */}
            <div className="lg:col-span-4 space-y-6">
              
              {/* Attendance progress Ring & GPA View */}
              <div id="academic-progress" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col items-center text-center">
                <h3 className="text-md font-bold text-slate-800 mb-5 font-display w-full text-left border-b border-slate-100 pb-2">Academic Progress</h3>
                
                {/* SVG Attendance circle */}
                <div className="relative h-28 w-28 mb-3" id="attendance-visual-ring">
                  <svg className="h-full w-full transform -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-slate-100"
                      strokeWidth="3"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className="text-blue-600 transition-all duration-1000 ease-out"
                      strokeDasharray={`${attendancePct}, 100`}
                      strokeWidth="3"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-xl font-bold text-slate-800">{attendancePct}%</span>
                    <span className="text-[10px] text-slate-400 font-semibold uppercase">Attendance</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 w-full mt-4 border-t border-slate-100 pt-4">
                  <div className="text-left bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Semester GPA</span>
                    <span className="font-mono text-lg font-bold text-blue-600">{currentGPA}</span>
                  </div>
                  <div className="text-left bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Overall CGPA</span>
                    <span className="font-mono text-lg font-bold text-slate-700">{cumulativeGPA}</span>
                  </div>
                </div>
              </div>

              {/* Fee Management */}
              <div id="financial-account" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-md font-bold text-slate-800 mb-3 font-display border-b border-slate-100 pb-2">Financial Account</h3>
                {fees.length > 0 ? (
                  fees.map((f, idx) => (
                    <div key={idx} className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="block text-xs font-semibold text-slate-400 uppercase">Outstanding Balance</span>
                          <span className="font-mono text-2xl font-bold text-slate-800">${f.amount}</span>
                        </div>
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          f.status === "Paid" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                        }`}>
                          {f.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        Due Date: <span className="font-semibold text-slate-700">{f.dueDate}</span>
                      </div>
                      {f.status === "Pending" && (
                        <button
                          onClick={() => handlePayFee(f.id)}
                          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors shadow-sm cursor-pointer"
                        >
                          Pay via Cash/Check Simulation
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No tuition billing profiles loaded.</p>
                )}
              </div>

              {/* Profile Settings (P1 Profile Details) */}
              <div id="profile-settings" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-md font-bold text-slate-800 mb-3.5 font-display border-b border-slate-100 pb-2">Profile & Address</h3>
                <form onSubmit={handleUpdateProfile} className="space-y-3.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Email Address</label>
                    <input
                      type="email"
                      disabled
                      value={student.email}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400 cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Mobile Phone</label>
                    <div className="relative mt-1">
                      <Phone className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="+1 (555) 123-4567"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        className="block w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Home Address</label>
                    <div className="relative mt-1">
                      <Home className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="123 Main St, City"
                        value={address}
                        onChange={e => setAddress(e.target.value)}
                        className="block w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {profileSuccess && (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-lg p-2.5">
                      <Check className="h-4 w-4" />
                      <span>Profile updated successfully!</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isUpdatingProfile}
                    className="w-full rounded-lg bg-slate-800 py-2.5 text-xs font-semibold text-white hover:bg-slate-900 transition-colors cursor-pointer font-display"
                  >
                    {isUpdatingProfile ? "Saving Changes..." : "Save Settings"}
                  </button>
                </form>
              </div>

            </div>

          </div>

        </div>
      </main>
    </div>
  );
}
