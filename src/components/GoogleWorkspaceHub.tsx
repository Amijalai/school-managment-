import React, { useState, useEffect } from "react";
import { 
  Folder, FileSpreadsheet, BookOpen, Plus, Search, RefreshCw, 
  Trash2, ExternalLink, Lock, Check, CheckCircle2, Loader2, AlertCircle, Sparkles,
  Mail, Send, Eye, MailOpen, Tag, CheckSquare, X
} from "lucide-react";
import { signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { auth, googleProvider, getCachedAccessToken, setCachedAccessToken } from "../lib/firebase";
import { 
  fetchDriveFiles, createDriveFile, deleteDriveFile, GoogleDriveFile,
  fetchSpreadsheetData, updateSpreadsheetData, createSpreadsheet, SpreadsheetData,
  fetchClassroomCourses, fetchClassroomCourseWork, fetchClassroomAnnouncements, ClassroomCourse, ClassroomCourseWork, ClassroomAnnouncement
} from "../lib/googleApi";
import {
  listGmailMessages,
  composeAndSendGmail,
  trashGmailMessage,
  modifyGmailLabels,
  GmailMessageDetail
} from "../lib/gmailService";

interface GoogleWorkspaceHubProps {
  userRole: "student" | "teacher" | "admin";
}

export default function GoogleWorkspaceHub({ userRole }: GoogleWorkspaceHubProps) {
  const [token, setToken] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<"drive" | "sheets" | "classroom" | "gmail">("classroom");

  // Loading states
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [isLoadingSheets, setIsLoadingSheets] = useState(false);
  const [isLoadingClassroom, setIsLoadingClassroom] = useState(false);
  const [isLoadingGmail, setIsLoadingGmail] = useState(false);

  // Drive state
  const [driveFiles, setDriveFiles] = useState<GoogleDriveFile[]>([]);
  const [driveSearch, setDriveSearch] = useState("");
  const [newFileName, setNewFileName] = useState("");
  const [newFileContent, setNewFileContent] = useState("");
  const [fileCreationSuccess, setFileCreationSuccess] = useState(false);

  // Sheets state
  const [sheetId, setSheetId] = useState("");
  const [sheetsList, setSheetsList] = useState<GoogleDriveFile[]>([]);
  const [activeSpreadsheet, setActiveSpreadsheet] = useState<SpreadsheetData | null>(null);
  const [editingSheetValues, setEditingSheetValues] = useState<string[][]>([]);
  const [sheetUpdateSuccess, setSheetUpdateSuccess] = useState(false);
  const [newSheetTitle, setNewSheetTitle] = useState("");
  const [sheetCreationSuccess, setSheetCreationSuccess] = useState(false);

  // Classroom state
  const [courses, setCourses] = useState<ClassroomCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [courseWork, setCourseWork] = useState<ClassroomCourseWork[]>([]);
  const [announcements, setAnnouncements] = useState<ClassroomAnnouncement[]>([]);

  // Gmail state
  const [gmailMessages, setGmailMessages] = useState<GmailMessageDetail[]>([]);
  const [selectedGmailMessage, setSelectedGmailMessage] = useState<GmailMessageDetail | null>(null);
  const [gmailSearchQuery, setGmailSearchQuery] = useState("");
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [emailSuccess, setEmailSuccess] = useState(false);

  // Check memory cache on mount
  useEffect(() => {
    const cached = getCachedAccessToken();
    if (cached) {
      setToken(cached);
    }
  }, []);

  // When token is set, pre-fetch default views
  useEffect(() => {
    if (token) {
      loadClassroom();
      loadDriveFiles();
      loadGmailMessages();
    }
  }, [token]);

  // Handle live Google popup authorization
  const handleConnectGoogle = async () => {
    setIsConnecting(true);
    setErrorMessage(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setCachedAccessToken(credential.accessToken);
        setToken(credential.accessToken);
      } else {
        throw new Error("No Access Token was retrieved from Google Popup Auth.");
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Failed to establish a Google Connection. Ensure popups are allowed.");
    } finally {
      setIsConnecting(false);
    }
  };

  // --- DRIVE ACTIONS ---
  const loadDriveFiles = async () => {
    if (!token) return;
    setIsLoadingDrive(true);
    try {
      const files = await fetchDriveFiles(token);
      setDriveFiles(files);
      
      // Filter spreadsheet files for Sheets tab
      const spreadsheets = files.filter(
        f => f.mimeType === "application/vnd.google-apps.spreadsheet"
      );
      setSheetsList(spreadsheets);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoadingDrive(false);
    }
  };

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newFileName.trim()) return;

    try {
      setIsLoadingDrive(true);
      await createDriveFile(
        token,
        newFileName.trim(),
        "text/plain",
        newFileContent.trim() || "Created via ScholarSync Platform"
      );
      setNewFileName("");
      setNewFileContent("");
      setFileCreationSuccess(true);
      setTimeout(() => setFileCreationSuccess(false), 3000);
      await loadDriveFiles();
    } catch (err: any) {
      console.error(err);
      alert("Error creating file: " + err.message);
    } finally {
      setIsLoadingDrive(false);
    }
  };

  const handleDeleteFile = async (id: string, name: string) => {
    if (!token) return;
    const confirmed = window.confirm(
      `Are you sure you want to delete "${name}" from Google Drive? This action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      setIsLoadingDrive(true);
      await deleteDriveFile(token, id);
      await loadDriveFiles();
    } catch (err: any) {
      console.error(err);
      alert("Failed to delete file: " + err.message);
    } finally {
      setIsLoadingDrive(false);
    }
  };

  // --- SHEETS ACTIONS ---
  const loadSpreadsheet = async (spreadsheetId: string) => {
    if (!token) return;
    setIsLoadingSheets(true);
    try {
      const data = await fetchSpreadsheetData(token, spreadsheetId, "Sheet1!A1:G15");
      setActiveSpreadsheet(data);
      
      // Pad empty grid cells for interactive rendering (15 rows, 7 cols)
      const rows = data.values || [];
      const padded: string[][] = [];
      for (let r = 0; r < 15; r++) {
        const rowData = rows[r] || [];
        const paddedRow: string[] = [];
        for (let c = 0; c < 7; c++) {
          paddedRow.push(rowData[c] || "");
        }
        padded.push(paddedRow);
      }
      setEditingSheetValues(padded);
      setSheetId(spreadsheetId);
    } catch (err: any) {
      console.error(err);
      alert("Error loading spreadsheet data: " + err.message);
    } finally {
      setIsLoadingSheets(false);
    }
  };

  const handleCreateSpreadsheetFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newSheetTitle.trim()) return;

    try {
      setIsLoadingSheets(true);
      const res = await createSpreadsheet(token, newSheetTitle.trim());
      setNewSheetTitle("");
      setSheetCreationSuccess(true);
      setTimeout(() => setSheetCreationSuccess(false), 3000);
      await loadDriveFiles();
      if (res.spreadsheetId) {
        await loadSpreadsheet(res.spreadsheetId);
      }
    } catch (err: any) {
      console.error(err);
      alert("Spreadsheet creation failed: " + err.message);
    } finally {
      setIsLoadingSheets(false);
    }
  };

  const handleCellChange = (r: number, c: number, value: string) => {
    setEditingSheetValues(prev => {
      const copy = prev.map(row => [...row]);
      copy[r][c] = value;
      return copy;
    });
  };

  const handleSyncSheetChanges = async () => {
    if (!token || !sheetId || !activeSpreadsheet) return;
    
    const confirmed = window.confirm(
      `Are you sure you want to write these cellular updates back to "${activeSpreadsheet.title}" on Google Sheets?`
    );
    if (!confirmed) return;

    setIsLoadingSheets(true);
    try {
      // Find maximum non-empty dimensions to avoid bloating sheet
      const prunedValues = editingSheetValues.map(row => [...row]);
      await updateSpreadsheetData(token, sheetId, "Sheet1!A1:G15", prunedValues);
      setSheetUpdateSuccess(true);
      setTimeout(() => setSheetUpdateSuccess(false), 3000);
    } catch (err: any) {
      console.error(err);
      alert("Failed to sync sheet cells: " + err.message);
    } finally {
      setIsLoadingSheets(false);
    }
  };

  // --- CLASSROOM ACTIONS ---
  const loadClassroom = async () => {
    if (!token) return;
    setIsLoadingClassroom(true);
    try {
      const activeCourses = await fetchClassroomCourses(token);
      setCourses(activeCourses);
      if (activeCourses.length > 0) {
        handleSelectCourse(activeCourses[0].id);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoadingClassroom(false);
    }
  };

  const handleSelectCourse = async (courseId: string) => {
    if (!token) return;
    setSelectedCourseId(courseId);
    setIsLoadingClassroom(true);
    try {
      const [work, ann] = await Promise.all([
        fetchClassroomCourseWork(token, courseId),
        fetchClassroomAnnouncements(token, courseId)
      ]);
      setCourseWork(work);
      setAnnouncements(ann);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoadingClassroom(false);
    }
  };

  // --- GMAIL ACTIONS ---
  const loadGmailMessages = async () => {
    if (!token) return;
    setIsLoadingGmail(true);
    try {
      const messages = await listGmailMessages(token, {
        maxResults: 15,
        q: gmailSearchQuery.trim() || undefined
      });
      setGmailMessages(messages);
      // Reset expanded message if it's no longer in the list or keep it
      if (selectedGmailMessage) {
        const found = messages.find(m => m.id === selectedGmailMessage.id);
        if (found) {
          setSelectedGmailMessage(found);
        }
      }
    } catch (err: any) {
      console.error("Error loading Gmail messages:", err);
    } finally {
      setIsLoadingGmail(false);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !emailTo.trim() || !emailSubject.trim() || !emailBody.trim()) return;

    setIsLoadingGmail(true);
    try {
      await composeAndSendGmail(token, emailTo.trim(), emailSubject.trim(), emailBody.trim());
      setEmailTo("");
      setEmailSubject("");
      setEmailBody("");
      setEmailSuccess(true);
      setTimeout(() => setEmailSuccess(false), 3000);
      await loadGmailMessages();
    } catch (err: any) {
      console.error("Error sending Gmail email:", err);
      alert("Error sending email: " + err.message);
    } finally {
      setIsLoadingGmail(false);
    }
  };

  const handleDeleteEmail = async (messageId: string, subject: string) => {
    if (!token) return;
    const confirmed = window.confirm(`Move "${subject || 'No Subject'}" to your Gmail Trash?`);
    if (!confirmed) return;

    setIsLoadingGmail(true);
    try {
      await trashGmailMessage(token, messageId);
      if (selectedGmailMessage?.id === messageId) {
        setSelectedGmailMessage(null);
      }
      await loadGmailMessages();
    } catch (err: any) {
      console.error("Error trashing email:", err);
      alert("Failed to delete email: " + err.message);
    } finally {
      setIsLoadingGmail(false);
    }
  };

  const handleToggleReadStatus = async (msg: GmailMessageDetail) => {
    if (!token) return;
    const isUnread = msg.labels.includes("UNREAD");
    const addLabelIds = isUnread ? [] : ["UNREAD"];
    const removeLabelIds = isUnread ? ["UNREAD"] : [];

    try {
      await modifyGmailLabels(token, msg.id, addLabelIds, removeLabelIds);
      // Update local state
      setGmailMessages(prev => prev.map(m => {
        if (m.id === msg.id) {
          const newLabels = isUnread 
            ? m.labels.filter(l => l !== "UNREAD")
            : [...m.labels, "UNREAD"];
          const updated = { ...m, labels: newLabels };
          if (selectedGmailMessage?.id === msg.id) {
            setSelectedGmailMessage(updated);
          }
          return updated;
        }
        return m;
      }));
    } catch (err: any) {
      console.error("Failed to modify read status:", err);
    }
  };

  const getColHeader = (index: number) => {
    return String.fromCharCode(65 + index); // A, B, C, D...
  };

  // Filter drive files
  const filteredDriveFiles = driveFiles.filter(f => 
    f.name.toLowerCase().includes(driveSearch.toLowerCase())
  );

  // Render unauthorized view
  if (!token) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm max-w-2xl mx-auto space-y-6" id="g-workspace-connect-view">
        <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
          <Sparkles className="h-8 w-8 text-blue-600 animate-pulse" />
        </div>
        
        <div className="space-y-2">
          <h3 className="text-xl font-bold text-slate-800 font-display">Unleash Academic Workspace Sync</h3>
          <p className="text-sm text-slate-500 leading-relaxed max-w-md mx-auto">
            Connect Google Classroom, Google Sheets, and Google Drive directly to your ScholarSync account to sync live assignments, roster grades, and study directories.
          </p>
        </div>

        {errorMessage && (
          <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3.5 text-xs text-red-600 border border-red-100 max-w-md mx-auto text-left">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex justify-center pt-2">
          <button 
            onClick={handleConnectGoogle}
            disabled={isConnecting}
            className="flex items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:border-slate-300 transition-all cursor-pointer active:scale-[0.98]"
          >
            {isConnecting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                <span>Connecting...</span>
              </>
            ) : (
              <>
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
                <span>Authorize Google Workspace</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden" id="google-workspace-hub-container">
      {/* Tab Navigation header */}
      <div className="bg-slate-900 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-blue-600 rounded-lg text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide font-display">GOOGLE WORKSPACE CORE SYNC</h3>
            <p className="text-[10px] text-emerald-400 font-mono tracking-wider flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping"></span>
              SECURE GOOGLE ACCESS GRANTED
            </p>
          </div>
        </div>

        {/* Workspace core navigation buttons */}
        <div className="flex gap-1">
          <button
            onClick={() => setActiveSubTab("classroom")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
              activeSubTab === "classroom" 
                ? "bg-blue-600 text-white shadow-sm" 
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Classroom
          </button>
          <button
            onClick={() => setActiveSubTab("drive")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
              activeSubTab === "drive" 
                ? "bg-blue-600 text-white shadow-sm" 
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Folder className="h-3.5 w-3.5" />
            Drive
          </button>
          <button
            onClick={() => setActiveSubTab("sheets")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
              activeSubTab === "sheets" 
                ? "bg-blue-600 text-white shadow-sm" 
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Sheets
          </button>
          <button
            onClick={() => setActiveSubTab("gmail")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
              activeSubTab === "gmail" 
                ? "bg-blue-600 text-white shadow-sm" 
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Gmail
          </button>
        </div>
      </div>

      {/* WORKSPACE VIEWS */}
      <div className="p-6">
        
        {/* VIEW 1: GOOGLE CLASSROOM */}
        {activeSubTab === "classroom" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-bold text-slate-800 text-base font-display">Classroom Roster & Assignments</h4>
                <p className="text-xs text-slate-500">Live feeds mapped from your Google Classroom course portals</p>
              </div>
              <button 
                onClick={loadClassroom}
                disabled={isLoadingClassroom}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 transition-colors hover:text-blue-600"
                title="Reload Classroom Data"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingClassroom ? "animate-spin" : ""}`} />
              </button>
            </div>

            {isLoadingClassroom && courses.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Syncing Coursework...</span>
              </div>
            ) : courses.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Courses selector list */}
                <div className="lg:col-span-4 space-y-2 border-r border-slate-100 pr-2">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Registered Courses</span>
                  {courses.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => handleSelectCourse(c.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex flex-col text-xs font-semibold cursor-pointer ${
                        selectedCourseId === c.id
                          ? "bg-blue-50/50 border-blue-200 text-blue-800 shadow-sm"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span className="font-bold text-sm leading-tight text-slate-800 mb-0.5">{c.name}</span>
                      {c.section && <span className="text-[10px] text-slate-500 font-mono">Section: {c.section}</span>}
                      {c.room && <span className="text-[10px] text-slate-400">Room: {c.room}</span>}
                    </button>
                  ))}
                </div>

                {/* Course Work and Announcements view */}
                <div className="lg:col-span-8 space-y-6">
                  {/* Coursework list */}
                  <div>
                    <h5 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-3 font-display">Assignments ({courseWork.length})</h5>
                    {courseWork.length > 0 ? (
                      <div className="space-y-2.5">
                        {courseWork.map((w) => (
                          <div key={w.id} className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                            <div className="space-y-1">
                              <span className="text-sm font-bold text-slate-800 block leading-tight">{w.title}</span>
                              {w.maxPoints && (
                                <span className="inline-block rounded bg-amber-50 text-amber-700 text-[10px] px-1.5 py-0.5 border border-amber-100 font-bold uppercase">
                                  {w.maxPoints} pts
                                </span>
                              )}
                              {w.dueDate && (
                                <span className="text-[10px] text-slate-500 block">
                                  Due: {w.dueDate.year}-{w.dueDate.month}-{w.dueDate.day}
                                </span>
                              )}
                            </div>
                            {w.alternateLink && (
                              <a
                                href={w.alternateLink}
                                target="_blank"
                                rel="noreferrer referrer"
                                className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer shrink-0"
                              >
                                View Assignment
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic bg-slate-50 p-4 rounded-xl border border-dashed border-slate-200">No coursework recorded for this syllabus selection.</p>
                    )}
                  </div>

                  {/* Course announcements */}
                  <div>
                    <h5 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-3 font-display">Syllabus Announcements ({announcements.length})</h5>
                    {announcements.length > 0 ? (
                      <div className="space-y-2.5">
                        {announcements.map((a) => (
                          <div key={a.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                            <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">{a.text}</p>
                            {a.alternateLink && (
                              <a
                                href={a.alternateLink}
                                target="_blank"
                                rel="noreferrer referrer"
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 hover:underline mt-2 cursor-pointer"
                              >
                                View Announcement
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic">No board announcements published here yet.</p>
                    )}
                  </div>

                </div>

              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center max-w-md mx-auto">
                <BookOpen className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                <h5 className="text-sm font-bold text-slate-700">No Classroom Courses Found</h5>
                <p className="text-xs text-slate-500 mt-1">We couldn't locate active classes in your classroom account roster.</p>
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: GOOGLE DRIVE */}
        {activeSubTab === "drive" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3 gap-3">
              <div>
                <h4 className="font-bold text-slate-800 text-base font-display">Classroom Directories & Study Guides</h4>
                <p className="text-xs text-slate-500">Live storage file browser connected directly to Google Drive</p>
              </div>
              <div className="flex gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search folder content..."
                    value={driveSearch}
                    onChange={(e) => setDriveSearch(e.target.value)}
                    className="rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 w-44"
                  />
                </div>
                <button 
                  onClick={loadDriveFiles}
                  disabled={isLoadingDrive}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 transition-colors"
                  title="Refresh Drive Files"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoadingDrive ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* File Upload/Creation Box */}
              <div className="lg:col-span-4 rounded-xl bg-slate-50 p-4 border border-slate-200 h-fit">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3 font-display">Create Class Document</h5>
                <form onSubmit={handleCreateFile} className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Document Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Physics_Notes_Week_1.txt"
                      value={newFileName}
                      onChange={(e) => setNewFileName(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase">Document Contents</label>
                    <textarea
                      rows={4}
                      placeholder="Type study summaries, checklist reminders, or outline points here..."
                      value={newFileContent}
                      onChange={(e) => setNewFileContent(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs focus:outline-none"
                    />
                  </div>

                  {fileCreationSuccess && (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 rounded-lg p-2.5 border border-emerald-100">
                      <Check className="h-4 w-4" />
                      <span>Document created successfully in Google Drive!</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoadingDrive || !newFileName.trim()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Save to Google Drive
                  </button>
                </form>
              </div>

              {/* Files list table */}
              <div className="lg:col-span-8">
                {isLoadingDrive && driveFiles.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 gap-3">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                    <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Loading Directory...</span>
                  </div>
                ) : filteredDriveFiles.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
                          <th className="p-3">File Asset Name</th>
                          <th className="p-3">Mime Type</th>
                          <th className="p-3">Modified</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredDriveFiles.map((f) => (
                          <tr key={f.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="p-3 font-semibold text-slate-800 max-w-[200px] truncate">
                              <span className="flex items-center gap-2">
                                {f.mimeType.includes("spreadsheet") ? (
                                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                ) : (
                                  <Folder className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                )}
                                {f.name}
                              </span>
                            </td>
                            <td className="p-3 text-slate-400 font-mono text-[10px] max-w-[120px] truncate">
                              {f.mimeType.replace("application/vnd.google-apps.", "")}
                            </td>
                            <td className="p-3 text-slate-500">
                              {f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString() : "N/A"}
                            </td>
                            <td className="p-3 text-right">
                              <div className="flex justify-end gap-2">
                                {f.webViewLink && (
                                  <a
                                    href={f.webViewLink}
                                    target="_blank"
                                    rel="noreferrer referrer"
                                    className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                                    title="Open Link"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                )}
                                <button
                                  onClick={() => handleDeleteFile(f.id, f.name)}
                                  className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                  title="Delete File Asset"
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
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                    <Folder className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-xs text-slate-500 italic">No files matching filter found in connected folder.</p>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* VIEW 3: GOOGLE SHEETS */}
        {activeSubTab === "sheets" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3 gap-3">
              <div>
                <h4 className="font-bold text-slate-800 text-base font-display">Gradebook & Tuition Spreadsheet Editor</h4>
                <p className="text-xs text-slate-500">Live data cell grids synced directly with your Google Sheets files</p>
              </div>
              
              <button 
                onClick={loadDriveFiles}
                disabled={isLoadingSheets}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 transition-colors sm:self-end"
                title="Refresh Sheets Directory"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingSheets ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Spreadsheet selectors and creation panel */}
              <div className="lg:col-span-3 space-y-4">
                
                {/* Create Spreadsheet */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5 font-display">Create Spreadsheet</h5>
                  <form onSubmit={handleCreateSpreadsheetFile} className="space-y-2">
                    <input
                      type="text"
                      required
                      placeholder="e.g. Physics Gradebook"
                      value={newSheetTitle}
                      onChange={(e) => setNewSheetTitle(e.target.value)}
                      className="block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:outline-none"
                    />
                    {sheetCreationSuccess && (
                      <div className="text-[10px] text-emerald-600 bg-emerald-50 p-2 rounded">
                        Spreadsheet initialized successfully!
                      </div>
                    )}
                    <button
                      type="submit"
                      className="w-full flex items-center justify-center gap-1 bg-emerald-600 text-white rounded-lg py-1.5 text-xs font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      Create Sheet
                    </button>
                  </form>
                </div>

                {/* Sheets files list */}
                <div>
                  <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">My Spreadsheets ({sheetsList.length})</span>
                  {sheetsList.length > 0 ? (
                    <div className="space-y-1.5 max-h-[250px] overflow-y-auto">
                      {sheetsList.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => loadSpreadsheet(s.id)}
                          className={`w-full text-left p-2.5 rounded-lg border transition-all text-xs font-semibold flex items-center gap-2 truncate cursor-pointer ${
                            sheetId === s.id
                              ? "bg-emerald-50 border-emerald-300 text-emerald-800 font-bold"
                              : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{s.name}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic">No spreadsheets detected in storage.</p>
                  )}
                </div>

              </div>

              {/* Spreadsheets cells grid editor */}
              <div className="lg:col-span-9 space-y-4">
                {activeSpreadsheet ? (
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-2">
                        <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
                        <div>
                          <h5 className="font-bold text-sm text-slate-800">{activeSpreadsheet.title}</h5>
                          <span className="text-[10px] text-slate-400 font-mono">{activeSpreadsheet.spreadsheetId}</span>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        {sheetUpdateSuccess && (
                          <div className="flex items-center gap-1 text-xs text-emerald-600 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg">
                            <Check className="h-3.5 w-3.5" />
                            <span>Cells updated!</span>
                          </div>
                        )}
                        <button
                          onClick={handleSyncSheetChanges}
                          disabled={isLoadingSheets}
                          className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <RefreshCw className={`h-3 w-3 ${isLoadingSheets ? "animate-spin" : ""}`} />
                          Sync Grid Changes
                        </button>
                      </div>
                    </div>

                    {/* Interactive table grid */}
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="border-collapse table-fixed text-xs text-left w-full min-w-[650px]">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase">
                            <th className="p-2 border-r border-slate-200 text-center bg-slate-100 w-8"></th>
                            {editingSheetValues[0]?.map((_, colIdx) => (
                              <th key={colIdx} className="p-2 border-r border-slate-200 text-center w-28 bg-slate-50/50">
                                {getColHeader(colIdx)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono">
                          {editingSheetValues.map((row, rowIdx) => (
                            <tr key={rowIdx}>
                              <td className="p-1 text-center bg-slate-100 border-r border-slate-200 font-sans font-bold text-[10px] text-slate-400 w-8">
                                {rowIdx + 1}
                              </td>
                              {row.map((cellValue, colIdx) => (
                                <td key={colIdx} className="p-0.5 border-r border-slate-200">
                                  <input
                                    type="text"
                                    value={cellValue}
                                    onChange={(e) => handleCellChange(rowIdx, colIdx, e.target.value)}
                                    className="w-full h-full px-2 py-1 bg-transparent hover:bg-slate-50/50 focus:bg-white focus:outline-none text-[11px] font-mono font-medium text-slate-700"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <p className="text-[10px] text-slate-400 italic">
                      💡 Tip: Click inside any cell to edit details (e.g., student name, marks, subject, balance). Click 'Sync Grid Changes' to commit the live updates to your Google Sheets document.
                    </p>

                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center max-w-md mx-auto my-6">
                    <FileSpreadsheet className="h-10 w-10 text-slate-400 mx-auto mb-2" />
                    <h5 className="font-bold text-slate-700 text-sm">Spreadsheet Grid Reader</h5>
                    <p className="text-xs text-slate-500 mt-1">Select an active spreadsheet from your list or create a new one to initialize the grid editor.</p>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* VIEW 4: GMAIL CLIENT */}
        {activeSubTab === "gmail" && (
          <div className="space-y-6" id="gmail-inbox-compose-sync">
            {/* Header with quick refresh and status */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3 gap-3">
              <div>
                <h4 className="font-bold text-slate-800 text-base font-display flex items-center gap-2">
                  <Mail className="h-5 w-5 text-blue-600" />
                  Academic Mailing & Interactive Gmail Desk
                </h4>
                <p className="text-xs text-slate-500">View inbox, search mail, compose, reply, and manage labels directly in your dashboard</p>
              </div>
              <div className="flex items-center gap-2">
                {selectedGmailMessage && (
                  <button
                    onClick={() => setSelectedGmailMessage(null)}
                    className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    Back to List
                  </button>
                )}
                <button 
                  onClick={loadGmailMessages}
                  disabled={isLoadingGmail}
                  className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 transition-colors cursor-pointer"
                  title="Sync Inbox"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingGmail ? "animate-spin" : ""}`} />
                  Sync Inbox
                </button>
              </div>
            </div>

            {/* Live Search & Filter Desk */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Query search: e.g. 'subject:Math' or 'from:principal' or keyword..."
                  value={gmailSearchQuery}
                  onChange={(e) => setGmailSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && loadGmailMessages()}
                  className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800"
                />
              </div>
              <button
                onClick={loadGmailMessages}
                disabled={isLoadingGmail}
                className="w-full md:w-auto px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                Apply Search Query
              </button>
              {gmailSearchQuery && (
                <button
                  onClick={() => {
                    setGmailSearchQuery("");
                    setTimeout(() => loadGmailMessages(), 50);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 font-medium cursor-pointer shrink-0"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left/Middle Column: Compose and View email details */}
              <div className="lg:col-span-5 space-y-6">
                {/* Compose Form */}
                <div className="rounded-xl bg-slate-50 p-5 border border-slate-200 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div className="flex items-center gap-2">
                      <Send className="h-4 w-4 text-blue-600" />
                      <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 font-display">Compose Mail</h5>
                    </div>
                    {emailTo && (
                      <button
                        type="button"
                        onClick={() => {
                          setEmailTo("");
                          setEmailSubject("");
                          setEmailBody("");
                        }}
                        className="text-[10px] text-rose-500 hover:underline"
                      >
                        Reset Compose
                      </button>
                    )}
                  </div>
                  
                  <form onSubmit={handleSendEmail} className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase">To (Recipient Email Address)</label>
                      <input
                        type="email"
                        required
                        placeholder="recipient@example.com"
                        value={emailTo}
                        onChange={(e) => setEmailTo(e.target.value)}
                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase">Subject</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. ScholarSync Student Progress Update"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase">Message Body</label>
                      <textarea
                        rows={6}
                        required
                        placeholder="Type your official classroom announcement, grade update, or progress summary here..."
                        value={emailBody}
                        onChange={(e) => setEmailBody(e.target.value)}
                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 leading-relaxed font-sans"
                      />
                    </div>

                    {emailSuccess && (
                      <div className="flex items-center gap-2 text-xs text-emerald-600 bg-emerald-50 rounded-lg p-3 border border-emerald-100">
                        <Check className="h-4 w-4" />
                        <span>Email successfully dispatched via Google Gmail!</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isLoadingGmail || !emailTo.trim() || !emailSubject.trim() || !emailBody.trim()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-40 cursor-pointer active:scale-[0.99]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send Message via Gmail
                    </button>
                  </form>
                </div>
              </div>

              {/* Right Column: Mail Inbox List & Reader Desk */}
              <div className="lg:col-span-7 space-y-4">
                {selectedGmailMessage ? (
                  /* Expanded Detailed View */
                  <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-sm space-y-4 animate-fadeIn">
                    <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex rounded bg-blue-100 px-2 py-0.5 text-[9px] font-bold text-blue-700 uppercase tracking-wider">
                            Opened Message
                          </span>
                          {selectedGmailMessage.labels.map((label, lIdx) => (
                            <span key={lIdx} className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 text-[8px] font-semibold text-slate-600">
                              {label}
                            </span>
                          ))}
                        </div>
                        <h4 className="font-bold text-sm text-slate-900 leading-snug">{selectedGmailMessage.subject}</h4>
                        <div className="text-xs text-slate-500">
                          <p className="font-medium">From: <span className="text-slate-800">{selectedGmailMessage.from}</span></p>
                          <p>To: <span className="text-slate-700">{selectedGmailMessage.to}</span></p>
                          <p className="text-[10px] text-slate-400 mt-0.5 font-mono">Sent on: {selectedGmailMessage.date}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleToggleReadStatus(selectedGmailMessage)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
                          title={selectedGmailMessage.labels.includes("UNREAD") ? "Mark as Read" : "Mark as Unread"}
                        >
                          {selectedGmailMessage.labels.includes("UNREAD") ? (
                            <MailOpen className="h-4 w-4 text-blue-600" />
                          ) : (
                            <Mail className="h-4 w-4 text-slate-400" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDeleteEmail(selectedGmailMessage.id, selectedGmailMessage.subject)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                          title="Trash Message"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setSelectedGmailMessage(null)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 transition-colors"
                          title="Close Panel"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Format / render message body parsed safely */}
                    <div className="bg-slate-50 border border-slate-150 rounded-xl p-4 text-xs text-slate-700 leading-relaxed max-h-[300px] overflow-y-auto whitespace-pre-line font-sans">
                      {selectedGmailMessage.body || selectedGmailMessage.snippet || "(No content in body)"}
                    </div>

                    {/* Inline Quick Action Desk */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                      <span className="text-slate-400">Interact with sender</span>
                      <button
                        onClick={() => {
                          // Extract email address from Sender string "Name <email@domain.com>"
                          const match = selectedGmailMessage.from.match(/<([^>]+)>/);
                          const emailAddress = match ? match[1] : selectedGmailMessage.from;
                          setEmailTo(emailAddress);
                          setEmailSubject(`Re: ${selectedGmailMessage.subject}`);
                          setEmailBody(`\n\n--- On ${selectedGmailMessage.date}, ${selectedGmailMessage.from} wrote:\n> ${selectedGmailMessage.snippet}`);
                          // Scroll to compose form nicely
                          document.getElementById("gmail-inbox-compose-sync")?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
                      >
                        <Send className="h-3 w-3" />
                        Draft Reply
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Standard Inbox Feed List */
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Latest Sync Messages</span>
                      <span className="text-[10px] text-slate-400 font-mono">Max 15 results</span>
                    </div>

                    {isLoadingGmail && gmailMessages.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-16 gap-3 border border-slate-100 rounded-xl bg-slate-50">
                        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                        <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Loading Inbox Feed...</span>
                      </div>
                    ) : gmailMessages.length > 0 ? (
                      <div className="space-y-3.5 max-h-[500px] overflow-y-auto pr-1">
                        {gmailMessages.map((msg) => {
                          const isUnread = msg.labels.includes("UNREAD");
                          return (
                            <div 
                              key={msg.id} 
                              className={`p-4 rounded-xl border ${
                                isUnread ? "border-blue-200 bg-blue-50/20" : "border-slate-200 bg-white"
                              } hover:border-blue-400 shadow-sm transition-all duration-200 space-y-2.5 relative`}
                            >
                              <div className="flex justify-between items-start gap-4">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] text-slate-500 font-semibold truncate max-w-[200px]">
                                      From: {msg.from}
                                    </span>
                                    {isUnread && (
                                      <span className="inline-flex h-2 w-2 rounded-full bg-blue-600" title="Unread" />
                                    )}
                                  </div>
                                  <h5 className={`text-xs leading-tight ${isUnread ? "font-bold text-slate-900" : "font-semibold text-slate-800"}`}>
                                    {msg.subject}
                                  </h5>
                                </div>
                                <span className="text-[10px] text-slate-400 font-mono shrink-0">
                                  {msg.date ? new Date(msg.date).toLocaleDateString() : "N/A"}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 italic">
                                {msg.snippet || "(No snippet preview available)"}
                              </p>
                              
                              <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                                <div className="flex flex-wrap items-center gap-1">
                                  {msg.labels.slice(0, 3).map((lbl, idx) => (
                                    <span key={idx} className="inline-block bg-slate-100 rounded px-1 text-[8px] font-medium text-slate-500">
                                      {lbl}
                                    </span>
                                  ))}
                                </div>
                                
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => handleToggleReadStatus(msg)}
                                    className="text-slate-500 hover:text-blue-600 transition-colors text-[10px] font-semibold cursor-pointer"
                                    title={isUnread ? "Mark as Read" : "Mark as Unread"}
                                  >
                                    {isUnread ? "Mark Read" : "Mark Unread"}
                                  </button>
                                  <button
                                    onClick={() => setSelectedGmailMessage(msg)}
                                    className="flex items-center gap-1 text-blue-600 hover:text-blue-700 transition-colors text-[10px] font-semibold cursor-pointer"
                                  >
                                    <Eye className="h-3 w-3" />
                                    View full body
                                  </button>
                                  <button
                                    onClick={() => handleDeleteEmail(msg.id, msg.subject)}
                                    className="text-rose-500 hover:text-rose-700 transition-colors text-[10px] cursor-pointer"
                                    title="Trash email"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center">
                        <Mail className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                        <h5 className="font-bold text-slate-700 text-xs">No Emails Found</h5>
                        <p className="text-xs text-slate-500 mt-1">We couldn't find any messages in your primary Gmail Inbox matching your query.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
