import React, { useState, useEffect } from "react";
import { 
  Users, Landmark, ClipboardList, CheckCircle, PlusCircle, Trash2, 
  UserPlus, Award, Send, RefreshCw, GraduationCap, Calendar, 
  MapPin, ShieldAlert, Sparkles, Check, DollarSign, Mail, FileSpreadsheet, X, Menu
} from "lucide-react";
import { UserProfile, SchoolClass, Enrollment, Fee, Message, UserRole } from "../types";
import { 
  getUsers, getClasses, getEnrollments, getFees, getMessages, 
  saveUser, deleteUser, saveClass, deleteClass, saveEnrollment, deleteEnrollment, 
  saveFee, saveMessage 
} from "../lib/dbHelper";
import GoogleWorkspaceHub from "./GoogleWorkspaceHub";

interface AdminDashboardProps {
  admin: UserProfile;
  onLogout: () => void;
}

export default function AdminDashboard({ admin, onLogout }: AdminDashboardProps) {
  // Datasets
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [fees, setFees] = useState<Fee[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  // Tab State
  const [activeTab, setActiveTab] = useState<"users" | "classes" | "enrollments" | "fees" | "broadcasts" | "approvals" | "workspace">("users");

  // Mobile menu toggle
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // User CRUD Forms
  const [userForm, setUserForm] = useState({
    id: "",
    name: "",
    email: "",
    role: "student" as UserRole,
    phone: "",
    address: ""
  });
  const [userSuccess, setUserSuccess] = useState<string | null>(null);

  // Class CRUD Forms
  const [classForm, setClassForm] = useState({
    id: "",
    name: "",
    subject: "",
    teacherId: "",
    roomNumber: ""
  });
  const [classSuccess, setClassSuccess] = useState<string | null>(null);

  // Enrollment Form
  const [enrollForm, setEnrollForm] = useState({
    studentId: "",
    classId: ""
  });
  const [enrollSuccess, setEnrollSuccess] = useState<string | null>(null);

  // Fee Creation Form
  const [feeForm, setFeeForm] = useState({
    studentId: "",
    amount: 1500,
    dueDate: new Date().toISOString().split("T")[0]
  });
  const [feeSuccess, setFeeSuccess] = useState<string | null>(null);

  // Broadcast Form
  const [broadcastForm, setBroadcastForm] = useState({
    recipientId: "all" as "all" | "students" | "teachers",
    content: ""
  });
  const [broadcastSuccess, setBroadcastSuccess] = useState<string | null>(null);

  // Bulk Promotion State
  const [isPromoting, setIsPromoting] = useState(false);
  const [promotionSuccess, setPromotionSuccess] = useState(false);

  // Leave Approvals / Admission approvals state
  const [approvals, setApprovals] = useState([
    { id: "app-1", applicant: "James Logan", type: "Admission Application", details: "Applied for Grade 10-A, transfer student from Xavier Academy.", status: "Pending" },
    { id: "app-2", applicant: "Prof. Charles Xavier", type: "Leave Request", details: "Requested leave on Monday July 20th for academic conference.", status: "Pending" }
  ]);

  // Load all data
  useEffect(() => {
    async function loadAdminData() {
      const uList = await getUsers();
      const cList = await getClasses();
      const eList = await getEnrollments();
      const fList = await getFees();
      const mList = await getMessages();

      setUsers(uList);
      setClasses(cList);
      setEnrollments(eList);
      setFees(fList);
      setMessages(mList);
    }
    loadAdminData();
  }, []);

  // Filter lists
  const studentsList = users.filter(u => u.role === "student");
  const teachersList = users.filter(u => u.role === "teacher");

  // Sum Revenue
  const totalRevenueThisMonth = fees
    .filter(f => f.status === "Paid")
    .reduce((acc, curr) => acc + curr.amount, 0);

  // Handlers for User CRUD
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const isNew = !userForm.id;
      const id = userForm.id || `user-${Date.now()}`;
      const newUser: UserProfile = {
        id,
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        role: userForm.role,
        phone: userForm.phone.trim(),
        address: userForm.address.trim()
      };
      await saveUser(newUser);
      setUsers(prev => {
        const index = prev.findIndex(u => u.id === id);
        if (index >= 0) {
          const list = [...prev];
          list[index] = newUser;
          return list;
        }
        return [...prev, newUser];
      });

      setUserForm({ id: "", name: "", email: "", role: "student", phone: "", address: "" });
      setUserSuccess(isNew ? "User profile registered successfully!" : "User profile details updated!");
      setTimeout(() => setUserSuccess(null), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditUser = (u: UserProfile) => {
    setUserForm({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      phone: u.phone || "",
      address: u.address || ""
    });
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm("Are you sure you want to delete this user profile?")) return;
    try {
      await deleteUser(userId);
      setUsers(prev => prev.filter(u => u.id !== userId));
    } catch (err) {
      console.error(err);
    }
  };

  // Handlers for Classes CRUD
  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const id = classForm.id || `class-${Date.now()}`;
      const newClass: SchoolClass = {
        id,
        name: classForm.name.trim(),
        subject: classForm.subject.trim(),
        teacherId: classForm.teacherId,
        roomNumber: classForm.roomNumber.trim()
      };
      await saveClass(newClass);
      setClasses(prev => {
        const index = prev.findIndex(c => c.id === id);
        if (index >= 0) {
          const list = [...prev];
          list[index] = newClass;
          return list;
        }
        return [...prev, newClass];
      });

      setClassForm({ id: "", name: "", subject: "", teacherId: "", roomNumber: "" });
      setClassSuccess("School class registered/updated successfully!");
      setTimeout(() => setClassSuccess(null), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteClass = async (classId: string) => {
    if (!window.confirm("Are you sure you want to delete this class?")) return;
    try {
      await deleteClass(classId);
      setClasses(prev => prev.filter(c => c.id !== classId));
    } catch (err) {
      console.error(err);
    }
  };

  // Handlers for Enrollments
  const handleSaveEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollForm.studentId || !enrollForm.classId) return;

    try {
      // Check if student is already enrolled in this class
      const exists = enrollments.find(
        en => en.studentId === enrollForm.studentId && en.classId === enrollForm.classId
      );
      if (exists) {
        alert("This student is already enrolled in this class!");
        return;
      }

      const enrollmentId = `enr-${Date.now()}`;
      const newEnrollment: Enrollment = {
        id: enrollmentId,
        studentId: enrollForm.studentId,
        classId: enrollForm.classId,
        enrollmentDate: new Date().toISOString()
      };
      await saveEnrollment(newEnrollment);
      setEnrollments(prev => [...prev, newEnrollment]);
      setEnrollForm({ studentId: "", classId: "" });
      setEnrollSuccess("Student successfully mapped to class enrollment roster!");
      setTimeout(() => setEnrollSuccess(null), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteEnrollment = async (enrollId: string) => {
    try {
      await deleteEnrollment(enrollId);
      setEnrollments(prev => prev.filter(e => e.id !== enrollId));
    } catch (err) {
      console.error(err);
    }
  };

  // Handlers for Fees Creation
  const handleSaveFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feeForm.studentId) return;

    try {
      const feeId = `fee-${Date.now()}`;
      const newFee: Fee = {
        id: feeId,
        studentId: feeForm.studentId,
        amount: feeForm.amount,
        dueDate: feeForm.dueDate,
        status: "Pending"
      };
      await saveFee(newFee);
      setFees(prev => [...prev, newFee]);
      setFeeForm({ studentId: "", amount: 1500, dueDate: new Date().toISOString().split("T")[0] });
      setFeeSuccess("Outstanding tuition billing profile generated for student!");
      setTimeout(() => setFeeSuccess(null), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  // Handlers for Broadcast Sending
  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastForm.content.trim()) return;

    try {
      const messageId = `msg-${Date.now()}`;
      const newMsg: Message = {
        id: messageId,
        senderId: admin.id,
        senderName: admin.name,
        senderRole: admin.role,
        recipientId: broadcastForm.recipientId,
        content: `[School Admin Announcement] ${broadcastForm.content.trim()}`,
        timestamp: new Date().toISOString()
      };
      await saveMessage(newMsg);
      setMessages(prev => [newMsg, ...prev]);
      setBroadcastForm({ recipientId: "all", content: "" });
      setBroadcastSuccess("School broadcast dispatched and placed in inboxes!");
      setTimeout(() => setBroadcastSuccess(null), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  // Bulk Promote Students year-end Action
  const handleBulkPromote = () => {
    setIsPromoting(true);
    setPromotionSuccess(false);

    setTimeout(async () => {
      try {
        const promotedClasses = classes.map(c => {
          let nextName = c.name;
          if (c.name.includes("Grade 10")) nextName = c.name.replace("Grade 10", "Grade 11");
          else if (c.name.includes("Grade 11")) nextName = c.name.replace("Grade 11", "Grade 12");
          return { ...c, name: nextName };
        });

        for (const c of promotedClasses) {
          await saveClass(c);
        }
        setClasses(promotedClasses);
        setIsPromoting(false);
        setPromotionSuccess(true);
        setTimeout(() => setPromotionSuccess(false), 4000);
      } catch (err) {
        console.error(err);
        setIsPromoting(false);
      }
    }, 2000);
  };

  // Action approval controllers
  const handleApprove = (id: string, isApproved: boolean) => {
    setApprovals(prev => prev.map(a => a.id === id ? { ...a, status: isApproved ? "Approved" : "Rejected" } : a));
  };

  // Helper getters
  const getUserName = (userId: string) => {
    const u = users.find(user => user.id === userId);
    return u ? u.name : "User Profile";
  };

  const getClassName = (classId: string) => {
    const c = classes.find(cls => cls.id === classId);
    return c ? `${c.name} - ${c.subject}` : "Class Profile";
  };

  return (
    <div className="flex h-screen w-full bg-slate-50 font-sans text-slate-900 overflow-hidden" id="admin-dashboard-root">
      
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
                <span className="text-[9px] text-brand-rajah font-bold tracking-wider uppercase">HQ Admin Portal</span>
              </div>
            </div>
            {/* Mobile close button */}
            <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden text-slate-400 hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-4 space-y-1.5 mt-6">
            <button 
              onClick={() => { setActiveTab("users"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "users" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              👥 User Accounts CRUD
            </button>
            <button 
              onClick={() => { setActiveTab("classes"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "classes" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              📚 Class Courses CRUD
            </button>
            <button 
              onClick={() => { setActiveTab("enrollments"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "enrollments" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              📋 Enrollments
            </button>
            <button 
              onClick={() => { setActiveTab("fees"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "fees" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              💵 Tuition Fees
            </button>
            <button 
              onClick={() => { setActiveTab("broadcasts"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "broadcasts" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              📣 Broadcasts
            </button>
            <button 
              onClick={() => { setActiveTab("approvals"); setIsMobileMenuOpen(false); }} 
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left font-medium transition-all text-xs uppercase tracking-wider cursor-pointer ${
                activeTab === "approvals" 
                  ? "bg-brand-mulberry text-white shadow-md border-l-2 border-brand-rajah" 
                  : "text-slate-400 hover:text-white hover:bg-brand-mulberry/15"
              }`}
            >
              🔄 Requests & Approvals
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
          </nav>
        </div>

        {/* Sidebar Footer Profile */}
        <div className="p-6 border-t border-slate-800/60 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-brand-mulberry/40 text-brand-rajah flex items-center justify-center font-bold font-display uppercase shrink-0 border border-brand-rajah/25">
              {admin.name.charAt(0)}
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="text-sm text-white font-medium truncate">{admin.name}</span>
              <span className="text-[10px] text-brand-rajah font-bold uppercase tracking-wider">Super Administrator</span>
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
              <Menu className="w-6 h-6" />
            </button>
            <h2 className="text-lg md:text-xl font-bold text-slate-800 font-display">Administrative Headquarters</h2>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full">HQ Terminal</div>
          </div>
        </header>

        {/* Scrollable Content Container */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 bg-slate-50">
          
          {/* Grid structure: Top stats cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            
            {/* Count Students */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Enrolled Students</span>
                <span className="font-mono text-3xl font-bold text-slate-800">{studentsList.length}</span>
                <p className="text-xs text-slate-500">Active pupil accounts</p>
              </div>
              <Users className="h-10 w-10 text-blue-600/20 shrink-0" />
            </div>

            {/* Count Teachers */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Faculty & Instructors</span>
                <span className="font-mono text-3xl font-bold text-slate-800">{teachersList.length}</span>
                <p className="text-xs text-slate-500">Academic educators</p>
              </div>
              <Users className="h-10 w-10 text-blue-600/20 shrink-0" />
            </div>

            {/* Count Revenue */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between">
              <div className="space-y-1">
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tuition Revenue</span>
                <span className="font-mono text-3xl font-bold text-blue-600">${totalRevenueThisMonth}</span>
                <p className="text-xs text-slate-500">From paid tuitions</p>
              </div>
              <DollarSign className="h-10 w-10 text-emerald-600/20 shrink-0" />
            </div>

            {/* Bulk Action Promo trigger */}
            <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/50 p-5 shadow-sm flex flex-col justify-between">
              <div>
                <span className="block text-[10px] font-bold text-blue-600 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  Year-End Term Promotion
                </span>
                <p className="text-[11px] text-slate-600 mt-0.5">Advance all students to next class level.</p>
              </div>
              <button
                onClick={handleBulkPromote}
                disabled={isPromoting}
                className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 px-3 transition-colors disabled:opacity-40 cursor-pointer"
              >
                {isPromoting ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  "Promote Roster Level"
                )}
              </button>
            </div>

          </div>

          {promotionSuccess && (
            <div className="flex items-center gap-3 rounded-2xl bg-blue-50 p-4 border border-blue-150 text-sm text-blue-800 animate-fade-in">
              <Sparkles className="h-5 w-5 text-blue-600 shrink-0" />
              <div>
                <span className="font-bold block text-xs uppercase tracking-wider">Academic Promotion Complete!</span>
                <span className="text-xs text-blue-700">All class configurations have been incremented (e.g. Grade 10 to Grade 11) successfully!</span>
              </div>
            </div>
          )}

          {/* ACTIVE TAB WORKSPACE PANEL */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="admin-workspace-panel">
            
            {/* Tab: Workspace Hub */}
            {activeTab === "workspace" && (
              <div className="lg:col-span-12">
                <GoogleWorkspaceHub userRole="admin" />
              </div>
            )}

            {/* Tab: Users CRUD */}
            {activeTab === "users" && (
              <>
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
                  <h3 className="text-lg font-bold text-slate-800 mb-1.5 font-display">
                    {userForm.id ? "Edit User Account" : "Register New Account"}
                  </h3>
                  <p className="text-xs text-slate-500 border-b border-slate-100 pb-4 mb-5">
                    Register administrative, teacher, or student profile records.
                  </p>

                  <form onSubmit={handleSaveUser} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Full Name</label>
                      <input
                        type="text"
                        required
                        placeholder="Enter full name"
                        value={userForm.name}
                        onChange={e => setUserForm(prev => ({ ...prev, name: e.target.value }))}
                        className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Email Address</label>
                      <input
                        type="email"
                        required
                        placeholder="name@school.com"
                        value={userForm.email}
                        onChange={e => setUserForm(prev => ({ ...prev, email: e.target.value }))}
                        className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase">System Role</label>
                        <select
                          value={userForm.role}
                          onChange={e => setUserForm(prev => ({ ...prev, role: e.target.value as UserRole }))}
                          className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs focus:border-blue-500 focus:outline-none cursor-pointer"
                        >
                          <option value="student">Student</option>
                          <option value="teacher">Teacher</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase">Phone Number</label>
                        <input
                          type="text"
                          placeholder="+1 (555) 123-4567"
                          value={userForm.phone}
                          onChange={e => setUserForm(prev => ({ ...prev, phone: e.target.value }))}
                          className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Residential Address</label>
                      <input
                        type="text"
                        placeholder="Street, City, State"
                        value={userForm.address}
                        onChange={e => setUserForm(prev => ({ ...prev, address: e.target.value }))}
                        className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    {userSuccess && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                        <Check className="h-4 w-4" />
                        <span>{userSuccess}</span>
                      </div>
                    )}

                    <div className="flex gap-2 pt-2">
                      <button
                        type="submit"
                        className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2.5 transition-colors cursor-pointer"
                      >
                        {userForm.id ? "Update Account" : "Add Account"}
                      </button>
                      {userForm.id && (
                        <button
                          type="button"
                          onClick={() => setUserForm({ id: "", name: "", email: "", role: "student", phone: "", address: "" })}
                          className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
                  <h3 className="text-xs font-bold text-slate-800 mb-4 uppercase tracking-wider">Registered School Accounts</h3>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                        <th className="pb-3">Name</th>
                        <th className="pb-3">Role</th>
                        <th className="pb-3">Contact</th>
                        <th className="pb-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users.map((u, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3">
                            <span className="font-bold text-slate-800 leading-snug block">{u.name}</span>
                            <span className="text-xs text-slate-400 block">{u.email}</span>
                          </td>
                          <td className="py-3">
                            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                              u.role === "admin" 
                                ? "bg-slate-100 text-slate-800" 
                                : u.role === "teacher" 
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-100" 
                                : "bg-blue-50 text-blue-800 border border-blue-100"
                            }`}>
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3 text-xs text-slate-500 font-mono">
                            {u.phone || "No phone"}
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => handleEditUser(u)}
                                className="rounded-lg border border-slate-200 hover:bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u.id)}
                                className="rounded-lg border border-red-100 hover:bg-red-50 p-1.5 text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Tab: Classes CRUD */}
            {activeTab === "classes" && (
              <>
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
                  <h3 className="text-lg font-bold text-slate-800 mb-1.5 font-display">Create Class Course</h3>
                  <p className="text-xs text-slate-500 border-b border-slate-100 pb-4 mb-5">Create educational classroom groups and courses.</p>

                  <form onSubmit={handleSaveClass} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Class Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Grade 10-A, Grade 11-B"
                        value={classForm.name}
                        onChange={e => setClassForm(prev => ({ ...prev, name: e.target.value }))}
                        className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Course Subject</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Physics 101, World History"
                        value={classForm.subject}
                        onChange={e => setClassForm(prev => ({ ...prev, subject: e.target.value }))}
                        className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase">Assign Teacher</label>
                        <select
                          required
                          value={classForm.teacherId}
                          onChange={e => setClassForm(prev => ({ ...prev, teacherId: e.target.value }))}
                          className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs focus:border-blue-500 focus:outline-none cursor-pointer"
                        >
                          <option value="">-- Choose faculty --</option>
                          {teachersList.map(t => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase">Room Number</label>
                        <input
                          type="text"
                          required
                          placeholder="Room 101"
                          value={classForm.roomNumber}
                          onChange={e => setClassForm(prev => ({ ...prev, roomNumber: e.target.value }))}
                          className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {classSuccess && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                        <Check className="h-4 w-4" />
                        <span>{classSuccess}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2.5 transition-colors cursor-pointer"
                    >
                      Save Course Class
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
                  <h3 className="text-xs font-bold text-slate-800 mb-4 uppercase tracking-wider">Active Course Classes</h3>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                        <th className="pb-3">Class Group</th>
                        <th className="pb-3">Course Subject</th>
                        <th className="pb-3">Teacher</th>
                        <th className="pb-3">Location</th>
                        <th className="pb-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {classes.map((c, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 font-bold text-slate-800">{c.name}</td>
                          <td className="py-3 text-slate-600">{c.subject}</td>
                          <td className="py-3 text-blue-600 font-medium text-xs">{getUserName(c.teacherId)}</td>
                          <td className="py-3 text-xs text-slate-500 font-mono">{c.roomNumber}</td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => handleDeleteClass(c.id)}
                              className="rounded-lg border border-red-100 hover:bg-red-50 p-1.5 text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Tab: Enrollments */}
            {activeTab === "enrollments" && (
              <>
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
                  <h3 className="text-lg font-bold text-slate-800 mb-1.5 font-display">Enroll Student in Class</h3>
                  <p className="text-xs text-slate-500 border-b border-slate-100 pb-4 mb-5">Assign students into course class groups.</p>

                  <form onSubmit={handleSaveEnrollment} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Select Student</label>
                      <select
                        required
                        value={enrollForm.studentId}
                        onChange={e => setEnrollForm(prev => ({ ...prev, studentId: e.target.value }))}
                        className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none cursor-pointer"
                      >
                        <option value="">-- Choose student --</option>
                        {studentsList.map(s => (
                          <option key={s.id} value={s.id}>{s.name} ({s.email})</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Select Target Class</label>
                      <select
                        required
                        value={enrollForm.classId}
                        onChange={e => setEnrollForm(prev => ({ ...prev, classId: e.target.value }))}
                        className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none cursor-pointer"
                      >
                        <option value="">-- Choose class group --</option>
                        {classes.map(c => (
                          <option key={c.id} value={c.id}>{c.name} - {c.subject}</option>
                        ))}
                      </select>
                    </div>

                    {enrollSuccess && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                        <Check className="h-4 w-4" />
                        <span>{enrollSuccess}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2.5 transition-colors cursor-pointer"
                    >
                      Map Class Enrollment
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
                  <h3 className="text-xs font-bold text-slate-800 mb-4 uppercase tracking-wider">Active Student Enrollments</h3>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                        <th className="pb-3">Student Name</th>
                        <th className="pb-3">Enrolled Class</th>
                        <th className="pb-3">Enrollment Date</th>
                        <th className="pb-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {enrollments.map((e, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 font-bold text-slate-800">{getUserName(e.studentId)}</td>
                          <td className="py-3 text-slate-600">{getClassName(e.classId)}</td>
                          <td className="py-3 text-xs text-slate-400 font-mono">
                            {new Date(e.enrollmentDate).toLocaleDateString()}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => handleDeleteEnrollment(e.id)}
                              className="rounded-lg border border-red-100 hover:bg-red-50 p-1.5 text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Tab: Fees */}
            {activeTab === "fees" && (
              <>
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
                  <h3 className="text-lg font-bold text-slate-800 mb-1.5 font-display">Tuition Fee Billing</h3>
                  <p className="text-xs text-slate-500 border-b border-slate-100 pb-4 mb-5">Create term-based billing invoices for students.</p>

                  <form onSubmit={handleSaveFee} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Select Target Student</label>
                      <select
                        required
                        value={feeForm.studentId}
                        onChange={e => setFeeForm(prev => ({ ...prev, studentId: e.target.value }))}
                        className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none cursor-pointer"
                      >
                        <option value="">-- Choose student --</option>
                        {studentsList.map(s => (
                          <option key={s.id} value={s.id}>{s.name} ({s.email})</option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase">Billing Amount ($)</label>
                        <input
                          type="number"
                          required
                          min="1"
                          value={feeForm.amount}
                          onChange={e => setFeeForm(prev => ({ ...prev, amount: Number(e.target.value) }))}
                          className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase">Due Date</label>
                        <input
                          type="date"
                          required
                          value={feeForm.dueDate}
                          onChange={e => setFeeForm(prev => ({ ...prev, dueDate: e.target.value }))}
                          className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {feeSuccess && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                        <Check className="h-4 w-4" />
                        <span>{feeSuccess}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2.5 transition-colors cursor-pointer"
                    >
                      Generate Tuition Invoice
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
                  <h3 className="text-xs font-bold text-slate-800 mb-4 uppercase tracking-wider">Tuition Billings & Balances</h3>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                        <th className="pb-3">Student Name</th>
                        <th className="pb-3">Invoice Amount</th>
                        <th className="pb-3">Due Date</th>
                        <th className="pb-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fees.map((f, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 font-bold text-slate-800">{getUserName(f.studentId)}</td>
                          <td className="py-3 font-mono font-semibold text-slate-700">${f.amount}</td>
                          <td className="py-3 text-xs text-slate-400 font-mono">{f.dueDate}</td>
                          <td className="py-3 text-right">
                            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                              f.status === "Paid" ? "bg-emerald-100 text-emerald-800 animate-pulse" : "bg-red-100 text-red-800 font-bold"
                            }`}>
                              {f.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Tab: Broadcast announcements */}
            {activeTab === "broadcasts" && (
              <div className="lg:col-span-8 space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-800 mb-1.5 font-display">Broadcast School Announcement</h3>
                  <p className="text-xs text-slate-500 border-b border-slate-100 pb-4 mb-5">Dispatch notices directly into system user inboxes.</p>

                  <form onSubmit={handleSendBroadcast} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Target Audience</label>
                      <select
                        value={broadcastForm.recipientId}
                        onChange={e => setBroadcastForm(prev => ({ ...prev, recipientId: e.target.value as any }))}
                        className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none cursor-pointer"
                      >
                        <option value="all">Everyone (All students, teachers, admins)</option>
                        <option value="students">Students Only</option>
                        <option value="teachers">Teachers Only</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase">Notice Content</label>
                      <textarea
                        required
                        rows={4}
                        placeholder="Enter campus notices, upcoming vacation dates, holidays, or emergency broadcasts here..."
                        value={broadcastForm.content}
                        onChange={e => setBroadcastForm(prev => ({ ...prev, content: e.target.value }))}
                        className="mt-1 block w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>

                    {broadcastSuccess && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                        <Check className="h-4 w-4 animate-bounce" />
                        <span>{broadcastSuccess}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={!broadcastForm.content.trim()}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-6 py-2.5 transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                      Broadcast Notice
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* Tab: Requests and Leave Approvals */}
            {activeTab === "approvals" && (
              <div className="lg:col-span-8 space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-800 mb-1.5 font-display">Pending Leave & Admission Requests</h3>
                  <p className="text-xs text-slate-500 border-b border-slate-100 pb-4 mb-5">Review admission files and faculty absence requests.</p>

                  <div className="space-y-4">
                    {approvals.map((app, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 p-4 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div className="space-y-1">
                          <span className="inline-block rounded bg-blue-100 px-2 py-0.5 text-[9px] font-bold text-blue-700 uppercase tracking-wider">
                            {app.type}
                          </span>
                          <h4 className="font-bold text-slate-800 text-sm">{app.applicant}</h4>
                          <p className="text-xs text-slate-600 leading-relaxed">{app.details}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {app.status === "Pending" ? (
                            <>
                              <button
                                onClick={() => handleApprove(app.id, true)}
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-1.5 px-3 transition-colors cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleApprove(app.id, false)}
                                className="rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold py-1.5 px-3 transition-colors cursor-pointer"
                              >
                                Decline
                              </button>
                            </>
                          ) : (
                            <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider ${
                              app.status === "Approved" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-400"
                            }`}>
                              {app.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

          </div>

        </div>
      </main>
    </div>
  );
}
