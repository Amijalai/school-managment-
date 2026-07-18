import React, { useState, useEffect } from "react";
import { 
  GraduationCap, Calendar, Clock, MapPin, Users, CheckCircle, 
  PlusCircle, Mail, Send, Phone, Home, Sparkles, Check, ClipboardCheck, X
} from "lucide-react";
import { UserProfile, SchoolClass, Schedule, Attendance, Grade, Enrollment, Message } from "../types";
import { 
  getClasses, getSchedules, getEnrollments, getAttendances, 
  getGrades, getUsers, saveAttendance, saveGrade, saveMessage, saveUser
} from "../lib/dbHelper";
import GoogleWorkspaceHub from "./GoogleWorkspaceHub";

interface TeacherDashboardProps {
  teacher: UserProfile;
  onLogout: () => void;
}

export default function TeacherDashboard({ teacher, onLogout }: TeacherDashboardProps) {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [attendances, setAttendances] = useState<Attendance[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [students, setStudents] = useState<UserProfile[]>([]);

  // Selection states
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"attendance" | "grades" | "messages" | "profile" | "workspace">("attendance");

  // Attendance logging state
  const [attendanceDate, setAttendanceDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, "Present" | "Absent" | "Late">>({});
  const [attendanceSuccess, setAttendanceSuccess] = useState(false);

  // Grading Form State
  const [gradeStudentId, setGradeStudentId] = useState("");
  const [assignmentName, setAssignmentName] = useState("");
  const [marksObtained, setMarksObtained] = useState<number>(0);
  const [totalMarks, setTotalMarks] = useState<number>(100);
  const [gradingSuccess, setGradingSuccess] = useState(false);

  // Class Messaging State
  const [messageContent, setMessageContent] = useState("");
  const [messagingSuccess, setMessagingSuccess] = useState(false);

  // Profile Form States
  const [phone, setPhone] = useState(teacher.phone || "");
  const [address, setAddress] = useState(teacher.address || "");
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);

  // Load datasets
  useEffect(() => {
    async function loadTeacherData() {
      const allUsers = await getUsers();
      const classList = await getClasses();
      const scheduleList = await getSchedules();
      const enrollList = await getEnrollments();
      const attendanceList = await getAttendances();
      const gradeList = await getGrades();

      // Filter classes taught by this teacher
      const teacherClasses = classList.filter(c => c.teacherId === teacher.id);
      setClasses(teacherClasses);

      if (teacherClasses.length > 0) {
        setSelectedClassId(teacherClasses[0].id);
      }

      // Filter schedules
      const classIds = teacherClasses.map(c => c.id);
      setSchedules(scheduleList.filter(s => classIds.includes(s.classId)));

      // Enrolled students lookup
      setEnrollments(enrollList);
      setAttendances(attendanceList);
      setGrades(gradeList);

      // Store student profiles
      setStudents(allUsers.filter(u => u.role === "student"));
    }
    loadTeacherData();
  }, [teacher.id]);

  // Find students enrolled in the currently selected class
  const classEnrollments = enrollments.filter(e => e.classId === selectedClassId);
  const classStudentIds = classEnrollments.map(e => e.studentId);
  const enrolledStudents = students.filter(s => classStudentIds.includes(s.id));

  // Initialize attendance records when class or date changes
  useEffect(() => {
    if (enrolledStudents.length > 0) {
      const initialRecords: Record<string, "Present" | "Absent" | "Late"> = {};
      enrolledStudents.forEach(s => {
        // Look up if attendance is already marked for this date/class
        const existing = attendances.find(
          a => a.studentId === s.id && a.classId === selectedClassId && a.date === attendanceDate
        );
        initialRecords[s.id] = existing ? existing.status : "Present";
      });
      setAttendanceRecords(initialRecords);
    }
  }, [selectedClassId, attendanceDate, enrolledStudents.length, attendances]);

  // Handle saving attendance
  const handleSaveAttendance = async () => {
    try {
      for (const studentId of Object.keys(attendanceRecords)) {
        const status = attendanceRecords[studentId];
        const recordId = `att-${selectedClassId}-${studentId}-${attendanceDate}`;
        const newRecord: Attendance = {
          id: recordId,
          studentId,
          classId: selectedClassId,
          date: attendanceDate,
          status
        };
        await saveAttendance(newRecord);
      }
      // Refresh local attendances list
      const updatedList = await getAttendances();
      setAttendances(updatedList);
      
      setAttendanceSuccess(true);
      setTimeout(() => setAttendanceSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to save attendance:", err);
    }
  };

  // Handle grade submission
  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeStudentId || !assignmentName.trim()) return;

    try {
      const gradeId = `grade-${Date.now()}`;
      const newGrade: Grade = {
        id: gradeId,
        studentId: gradeStudentId,
        classId: selectedClassId,
        assignmentName: assignmentName.trim(),
        marksObtained,
        totalMarks
      };
      await saveGrade(newGrade);
      
      // Refresh grades list
      const updatedGrades = await getGrades();
      setGrades(updatedGrades);

      setAssignmentName("");
      setMarksObtained(0);
      setGradingSuccess(true);
      setTimeout(() => setGradingSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  // Handle sending class announcement
  const handleSendClassAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageContent.trim()) return;

    try {
      const selectedClass = classes.find(c => c.id === selectedClassId);
      const newMsg: Message = {
        id: `msg-${Date.now()}`,
        senderId: teacher.id,
        senderName: teacher.name,
        senderRole: teacher.role,
        recipientId: selectedClassId, // Tag message with classId so students can read it
        content: `[Class Announcement for ${selectedClass?.name || ""}] ${messageContent.trim()}`,
        timestamp: new Date().toISOString()
      };
      await saveMessage(newMsg);
      setMessageContent("");
      setMessagingSuccess(true);
      setTimeout(() => setMessagingSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  // Handle profile save
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    try {
      const updatedProfile: UserProfile = {
        ...teacher,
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

  // Active schedules taught today
  const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const currentDay = daysOfWeek[new Date().getDay()];
  const todayClasses = schedules.filter(s => s.dayOfWeek.toLowerCase() === currentDay.toLowerCase() || s.dayOfWeek === "Monday"); // Fallback to Monday for consistent demo

  // Count ungraded elements (simulated)
  const ungradedCount = Math.max(classEnrollments.length * 2 - grades.filter(g => g.classId === selectedClassId).length, 0);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="flex h-screen w-full bg-slate-50 font-sans text-slate-900 overflow-hidden" id="teacher-dashboard-root">
      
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
                <span className="text-[9px] text-brand-rajah font-bold tracking-wider uppercase">Faculty Portal</span>
              </div>
            </div>
            {/* Mobile close button */}
            <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden text-slate-400 hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation Links (Workspace Tab Toggles) */}
          <nav className="flex-1 px-4 space-y-1.5 mt-6">
            <button 
              onClick={() => { setActiveTab("attendance"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "attendance" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              📋 Take Attendance
            </button>
            <button 
              onClick={() => { setActiveTab("grades"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "grades" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              ✏️ Gradebook Input
            </button>
            <button 
              onClick={() => { setActiveTab("messages"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "messages" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              ✉️ Class Messaging
            </button>
            <button 
              onClick={() => { setActiveTab("workspace"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "workspace" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              🌐 Google Sync Hub
            </button>
            <button 
              onClick={() => { setActiveTab("profile"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "profile" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              ⚙️ Faculty Profile
            </button>
          </nav>
        </div>

        {/* Sidebar Footer Profile */}
        <div className="p-6 border-t border-slate-800/60 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-brand-mulberry/40 text-brand-rajah flex items-center justify-center font-bold font-display uppercase shrink-0 border border-brand-rajah/25">
              {teacher.name.charAt(0)}
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="text-sm text-white font-medium truncate">{teacher.name}</span>
              <span className="text-[10px] text-brand-rajah font-bold uppercase tracking-wider">Faculty Member</span>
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
            <button onClick={() => setIsMobileMenuOpen(true)} className="md:hidden text-slate-600 hover:text-slate-900 cursor-pointer p-1">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h2 className="text-lg md:text-xl font-bold text-slate-800 font-display">Faculty Dashboard</h2>
          </div>
          
          <div className="flex items-center gap-4">
            {classes.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs text-slate-500 font-bold uppercase">Active Class:</span>
                <select
                  value={selectedClassId}
                  onChange={e => setSelectedClassId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>{c.name} - {c.subject}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full">Fall Semester 2024</div>
          </div>
        </header>

        {/* Scrollable Content Container */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 bg-slate-50">
          
          {/* Grid structure: Top stats cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            
            {/* Today's Classes Taught */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Lectures Scheduled Today</span>
                <span className="font-mono text-3xl font-bold text-slate-800">{todayClasses.length}</span>
                <p className="text-xs text-slate-500">
                  {todayClasses.map((t, idx) => {
                    const cls = classes.find(c => c.id === t.classId);
                    return `${cls?.name || "Lecture"} (${t.startTime})`;
                  }).join(", ") || "None"}
                </p>
              </div>
              <Calendar className="h-10 w-10 text-blue-600/20 shrink-0" />
            </div>

            {/* Pending Grading Counter */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Pending Grading Task</span>
                <span className="font-mono text-3xl font-bold text-amber-600">{ungradedCount}</span>
                <p className="text-xs text-slate-500">Submissions waiting evaluation</p>
              </div>
              <Sparkles className="h-10 w-10 text-amber-600/20 shrink-0 animate-pulse" />
            </div>

            {/* Enrolled Students */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Students Roster Size</span>
                <span className="font-mono text-3xl font-bold text-slate-800">{enrolledStudents.length}</span>
                <p className="text-xs text-slate-500">Actively enrolled in selection</p>
              </div>
              <Users className="h-10 w-10 text-blue-600/20 shrink-0" />
            </div>

          </div>

          {/* ACTIVE TAB WORKSPACE PANEL */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="teacher-workspace-panel">
            
            {activeTab === "attendance" && (
              <div className="lg:col-span-8 space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 border-b border-slate-100 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-800 font-display">Mark Classroom Attendance</h3>
                      <p className="text-xs text-slate-500">Record students presence for current session</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 font-semibold uppercase">Session Date:</span>
                      <input
                        type="date"
                        value={attendanceDate}
                        onChange={e => setAttendanceDate(e.target.value)}
                        className="rounded-xl border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {enrolledStudents.length > 0 ? (
                    <div className="space-y-4">
                      <div className="divide-y divide-slate-100">
                        {enrolledStudents.map((student, idx) => (
                          <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between py-3.5 gap-3">
                            <div>
                              <p className="font-bold text-slate-800 text-sm">{student.name}</p>
                              <p className="text-xs text-slate-400">{student.email}</p>
                            </div>
                            <div className="flex gap-2">
                              {(["Present", "Absent", "Late"] as const).map(status => (
                                <button
                                  key={status}
                                  onClick={() => setAttendanceRecords(prev => ({ ...prev, [student.id]: status }))}
                                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                                    attendanceRecords[student.id] === status
                                      ? status === "Present"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-300 font-bold"
                                        : status === "Absent"
                                        ? "bg-red-50 text-red-700 border-red-300 font-bold"
                                        : "bg-amber-50 text-amber-700 border-amber-300 font-bold"
                                      : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                                  }`}
                                >
                                  {status}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>

                      {attendanceSuccess && (
                        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 border border-emerald-100 text-sm text-emerald-700">
                          <CheckCircle className="h-5 w-5 text-emerald-600" />
                          <span>Class attendance logs committed and synchronized successfully!</span>
                        </div>
                      )}

                      <button
                        onClick={handleSaveAttendance}
                        className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm px-6 py-3 transition-colors shadow-sm cursor-pointer"
                      >
                        <CheckCircle className="h-5 w-5" />
                        Submit Attendance List
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                      <Users className="mx-auto h-10 w-10 text-slate-400" />
                      <p className="mt-2 text-sm text-slate-600">No students are currently enrolled in this class roster.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "grades" && (
              <div className="lg:col-span-8 space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-800 mb-1.5 font-display">Evaluate & Input Marks</h3>
                  <p className="text-xs text-slate-500 border-b border-slate-100 pb-4 mb-5">Record assignment score points for students</p>

                  {enrolledStudents.length > 0 ? (
                    <form onSubmit={handleSaveGrade} className="space-y-4">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-500 uppercase">Select Student</label>
                          <select
                            required
                            value={gradeStudentId}
                            onChange={e => setGradeStudentId(e.target.value)}
                            className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none cursor-pointer bg-white"
                          >
                            <option value="">-- Choose student --</option>
                            {enrolledStudents.map(s => (
                              <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-500 uppercase">Assignment Name</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Unit Quiz 1, Midterm Exam"
                            value={assignmentName}
                            onChange={e => setAssignmentName(e.target.value)}
                            className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-500 uppercase">Marks Obtained</label>
                          <input
                            type="number"
                            required
                            min="0"
                            value={marksObtained}
                            onChange={e => setMarksObtained(Number(e.target.value))}
                            className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-500 uppercase">Total Marks</label>
                          <input
                            type="number"
                            required
                            min="1"
                            value={totalMarks}
                            onChange={e => setTotalMarks(Number(e.target.value))}
                            className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      {gradingSuccess && (
                        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 border border-emerald-100 text-sm text-emerald-700">
                          <CheckCircle className="h-5 w-5 text-emerald-600" />
                          <span>Marks logged and calculated for GPA!</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm px-6 py-2.5 transition-colors shadow-sm cursor-pointer"
                      >
                        <PlusCircle className="h-5 w-5" />
                        Record Grade
                      </button>
                    </form>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                      <Users className="mx-auto h-10 w-10 text-slate-400" />
                      <p className="mt-2 text-sm text-slate-600">No students are currently enrolled in this class roster.</p>
                    </div>
                  )}
                </div>

                {/* List of previously graded assignments */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 mb-3 uppercase tracking-wider">Class Grade Records</h3>
                  {grades.filter(g => g.classId === selectedClassId).length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 font-semibold text-slate-500">
                            <th className="pb-2">Student</th>
                            <th className="pb-2">Assignment</th>
                            <th className="pb-2">Score</th>
                            <th className="pb-2 text-right">Percentage</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {grades.filter(g => g.classId === selectedClassId).map((g, idx) => {
                            const s = students.find(user => user.id === g.studentId);
                            const pct = Math.round((g.marksObtained / g.totalMarks) * 100);
                            return (
                              <tr key={idx}>
                                <td className="py-2.5 font-medium text-slate-800">{s?.name || "Student"}</td>
                                <td className="py-2.5 text-slate-600">{g.assignmentName}</td>
                                <td className="py-2.5 font-mono text-slate-700">{g.marksObtained} / {g.totalMarks}</td>
                                <td className="py-2.5 text-right font-semibold text-blue-600">{pct}%</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No grade records registered yet for this course selection.</p>
                  )}
                </div>
              </div>
            )}

            {activeTab === "messages" && (
              <div className="lg:col-span-8 space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-800 mb-1.5 font-display">Class-wide Announcements</h3>
                  <p className="text-xs text-slate-500 border-b border-slate-100 pb-4 mb-5">Broadcast announcements or notifications directly to all students enrolled in this course</p>

                  <form onSubmit={handleSendClassAnnouncement} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Announcement Description</label>
                      <textarea
                        required
                        rows={4}
                        placeholder="Provide assignment reminders, lesson syllabus overviews, or session changes here..."
                        value={messageContent}
                        onChange={e => setMessageContent(e.target.value)}
                        className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>

                    {messagingSuccess && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-lg p-3">
                        <Check className="h-4 w-4 animate-bounce" />
                        <span>Announcement published! All enrolled students can now view this in their inbox.</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={!messageContent.trim()}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-6 py-2.5 transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                      Publish Broadcast
                    </button>
                  </form>
                </div>
              </div>
            )}

            {activeTab === "workspace" && (
              <div className="lg:col-span-12">
                <GoogleWorkspaceHub userRole="teacher" />
              </div>
            )}

            {activeTab === "profile" && (
              <div className="lg:col-span-8 space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-800 mb-1.5 font-display">Faculty Profile Credentials</h3>
                  <p className="text-xs text-slate-500 border-b border-slate-100 pb-4 mb-5">Review and update contact credentials</p>

                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase">Full Name</label>
                        <input
                          type="text"
                          disabled
                          value={teacher.name}
                          className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-400 cursor-not-allowed"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase">Email Address</label>
                        <input
                          type="email"
                          disabled
                          value={teacher.email}
                          className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-400 cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase">Faculty Mobile</label>
                        <div className="relative mt-1">
                          <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            placeholder="+1 (555) 123-4567"
                            value={phone}
                            onChange={e => setPhone(e.target.value)}
                            className="block w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase">Campus / Residential Office Address</label>
                        <div className="relative mt-1">
                          <Home className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            placeholder="Room 101, Science Building"
                            value={address}
                            onChange={e => setAddress(e.target.value)}
                            className="block w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                    </div>

                    {profileSuccess && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-lg p-3">
                        <Check className="h-4 w-4" />
                        <span>Faculty details updated!</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isUpdatingProfile}
                      className="rounded-xl bg-slate-800 hover:bg-slate-950 text-white font-semibold text-sm px-6 py-2.5 transition-colors cursor-pointer"
                    >
                      {isUpdatingProfile ? "Saving Profile..." : "Update Credentials"}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* Workspace Sidebar with Class list for quick emails */}
            {activeTab !== "workspace" && (
              <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit space-y-4">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-blue-600" />
                  Class Roster Directory
                </h3>
                <p className="text-xs text-slate-500">Quick contact information of students enrolled in selected class</p>
                
                {enrolledStudents.length > 0 ? (
                  <div className="space-y-3.5 pt-1">
                    {enrolledStudents.map((s, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 border-b border-slate-50 pb-2 last:border-0 last:pb-0">
                        <div>
                          <span className="font-bold text-xs text-slate-800 leading-none block">{s.name}</span>
                          <span className="text-[10px] text-slate-400 block mt-0.5">{s.email}</span>
                        </div>
                        <a
                          href={`mailto:${s.email}`}
                          className="rounded-lg bg-blue-50 hover:bg-blue-100 p-1.5 text-blue-600 transition-colors cursor-pointer"
                          title={`Email ${s.name}`}
                        >
                          <Mail className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">Roster list is empty.</p>
                )}
              </div>
            )}

          </div>

        </div>
      </main>
    </div>
  );
}
