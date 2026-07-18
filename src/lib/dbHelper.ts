import { db } from "./firebase";
import { 
  collection, 
  getDocs, 
  setDoc, 
  doc, 
  addDoc, 
  query, 
  where, 
  updateDoc, 
  deleteDoc, 
  getDoc,
  serverTimestamp
} from "firebase/firestore";
import { 
  UserProfile, 
  SchoolClass, 
  Schedule, 
  Enrollment, 
  Attendance, 
  Grade, 
  Fee, 
  Message 
} from "../types";

// Fallback Local Storage keys
const STORAGE_KEYS = {
  USERS: "school_users",
  CLASSES: "school_classes",
  SCHEDULES: "school_schedules",
  ENROLLMENTS: "school_enrollments",
  ATTENDANCES: "school_attendances",
  GRADES: "school_grades",
  FEES: "school_fees",
  MESSAGES: "school_messages",
};

// Initial Seed Data
const DEFAULT_USERS: UserProfile[] = [
  { id: "mock-admin", name: "Principal Sarah Connor", email: "admin@school.com", role: "admin", phone: "+1 (555) 123-4567", address: "100 Academy Dr, Austin, TX" },
  { id: "mock-teacher-1", name: "Prof. Charles Xavier", email: "xavier@school.com", role: "teacher", phone: "+1 (555) 987-6543", address: "X-Mansion, Westchester, NY" },
  { id: "mock-teacher-2", name: "Dr. Minerva McGonagall", email: "mcgonagall@school.com", role: "teacher", phone: "+1 (555) 765-4321", address: "Hogwarts Castle, Scotland" },
  { id: "mock-student-1", name: "Harry Potter", email: "potter@school.com", role: "student", phone: "+1 (555) 111-2222", address: "4 Privet Drive, Surrey" },
  { id: "mock-student-2", name: "Hermione Granger", email: "granger@school.com", role: "student", phone: "+1 (555) 333-4444", address: "London, UK" },
  { id: "mock-student-3", name: "Peter Parker", email: "parker@school.com", role: "student", phone: "+1 (555) 555-6666", address: "20 Ingram St, Queens, NY" }
];

const DEFAULT_CLASSES: SchoolClass[] = [
  { id: "class-math", name: "Grade 10-A", subject: "Algebra & Geometry", teacherId: "mock-teacher-1", roomNumber: "Room 101" },
  { id: "class-history", name: "Grade 11-B", subject: "World History", teacherId: "mock-teacher-2", roomNumber: "Room 204" }
];

const DEFAULT_SCHEDULES: Schedule[] = [
  { id: "sched-1", classId: "class-math", dayOfWeek: "Monday", startTime: "09:00", endTime: "10:30" },
  { id: "sched-2", classId: "class-math", dayOfWeek: "Wednesday", startTime: "09:00", endTime: "10:30" },
  { id: "sched-3", classId: "class-history", dayOfWeek: "Tuesday", startTime: "11:00", endTime: "12:30" },
  { id: "sched-4", classId: "class-history", dayOfWeek: "Thursday", startTime: "11:00", endTime: "12:30" }
];

const DEFAULT_ENROLLMENTS: Enrollment[] = [
  { id: "enr-1", studentId: "mock-student-1", classId: "class-math", enrollmentDate: "2026-02-01T08:00:00Z" },
  { id: "enr-2", studentId: "mock-student-1", classId: "class-history", enrollmentDate: "2026-02-01T08:00:00Z" },
  { id: "enr-3", studentId: "mock-student-2", classId: "class-math", enrollmentDate: "2026-02-01T08:00:00Z" },
  { id: "enr-4", studentId: "mock-student-2", classId: "class-history", enrollmentDate: "2026-02-01T08:00:00Z" },
  { id: "enr-5", studentId: "mock-student-3", classId: "class-math", enrollmentDate: "2026-02-01T08:00:00Z" }
];

const DEFAULT_ATTENDANCES: Attendance[] = [
  { id: "att-1", studentId: "mock-student-1", classId: "class-math", date: "2026-07-13", status: "Present" },
  { id: "att-2", studentId: "mock-student-1", classId: "class-math", date: "2026-07-15", status: "Absent" },
  { id: "att-3", studentId: "mock-student-2", classId: "class-math", date: "2026-07-13", status: "Present" },
  { id: "att-4", studentId: "mock-student-2", classId: "class-math", date: "2026-07-15", status: "Present" },
  { id: "att-5", studentId: "mock-student-3", classId: "class-math", date: "2026-07-13", status: "Present" },
  { id: "att-6", studentId: "mock-student-3", classId: "class-math", date: "2026-07-15", status: "Late" },
  { id: "att-7", studentId: "mock-student-1", classId: "class-history", date: "2026-07-14", status: "Present" },
  { id: "att-8", studentId: "mock-student-2", classId: "class-history", date: "2026-07-14", status: "Present" }
];

const DEFAULT_GRADES: Grade[] = [
  { id: "grade-1", studentId: "mock-student-1", classId: "class-math", assignmentName: "Midterm Exam", marksObtained: 85, totalMarks: 100 },
  { id: "grade-2", studentId: "mock-student-1", classId: "class-math", assignmentName: "Homework 1", marksObtained: 9, totalMarks: 10 },
  { id: "grade-3", studentId: "mock-student-2", classId: "class-math", assignmentName: "Midterm Exam", marksObtained: 100, totalMarks: 100 },
  { id: "grade-4", studentId: "mock-student-2", classId: "class-math", assignmentName: "Homework 1", marksObtained: 10, totalMarks: 10 },
  { id: "grade-5", studentId: "mock-student-3", classId: "class-math", assignmentName: "Midterm Exam", marksObtained: 78, totalMarks: 100 },
  { id: "grade-6", studentId: "mock-student-1", classId: "class-history", assignmentName: "Historical Essay", marksObtained: 92, totalMarks: 100 },
  { id: "grade-7", studentId: "mock-student-2", classId: "class-history", assignmentName: "Historical Essay", marksObtained: 98, totalMarks: 100 }
];

const DEFAULT_FEES: Fee[] = [
  { id: "fee-1", studentId: "mock-student-1", amount: 1500, dueDate: "2026-09-01", status: "Paid" },
  { id: "fee-2", studentId: "mock-student-2", amount: 1500, dueDate: "2026-09-01", status: "Paid" },
  { id: "fee-3", studentId: "mock-student-3", amount: 1500, dueDate: "2026-09-01", status: "Pending" }
];

const DEFAULT_MESSAGES: Message[] = [
  { id: "msg-1", senderId: "mock-admin", senderName: "Principal Sarah Connor", senderRole: "admin", recipientId: "all", content: "Welcome to the new academic term! Please ensure your schedules are updated and fees are reviewed.", timestamp: "2026-07-16T10:00:00Z" },
  { id: "msg-2", senderId: "mock-teacher-1", senderName: "Prof. Charles Xavier", senderRole: "teacher", recipientId: "class-math", content: "Reminder for Grade 10-A: Homework 2 has been posted and is due this Friday.", timestamp: "2026-07-17T09:00:00Z" }
];

// Helper to check if a collection exists and is not empty, otherwise seed it
export async function seedDatabase() {
  try {
    // 1. Setup LocalStorage defaults first (makes it instantly fast and serves as reliable fallback)
    Object.entries(STORAGE_KEYS).forEach(([key, storageKey]) => {
      if (!localStorage.getItem(storageKey)) {
        let initialData: any[] = [];
        if (storageKey === STORAGE_KEYS.USERS) initialData = DEFAULT_USERS;
        else if (storageKey === STORAGE_KEYS.CLASSES) initialData = DEFAULT_CLASSES;
        else if (storageKey === STORAGE_KEYS.SCHEDULES) initialData = DEFAULT_SCHEDULES;
        else if (storageKey === STORAGE_KEYS.ENROLLMENTS) initialData = DEFAULT_ENROLLMENTS;
        else if (storageKey === STORAGE_KEYS.ATTENDANCES) initialData = DEFAULT_ATTENDANCES;
        else if (storageKey === STORAGE_KEYS.GRADES) initialData = DEFAULT_GRADES;
        else if (storageKey === STORAGE_KEYS.FEES) initialData = DEFAULT_FEES;
        else if (storageKey === STORAGE_KEYS.MESSAGES) initialData = DEFAULT_MESSAGES;
        
        localStorage.setItem(storageKey, JSON.stringify(initialData));
      }
    });

    // 2. Seed Firestore
    const usersSnapshot = await getDocs(collection(db, "users"));
    if (usersSnapshot.empty) {
      console.log("Seeding Firestore database with default records...");
      
      // Seed Users
      for (const user of DEFAULT_USERS) {
        await setDoc(doc(db, "users", user.id), user);
      }
      
      // Seed Classes
      for (const cls of DEFAULT_CLASSES) {
        await setDoc(doc(db, "classes", cls.id), cls);
      }
      
      // Seed Schedules
      for (const sched of DEFAULT_SCHEDULES) {
        await setDoc(doc(db, "schedules", sched.id), sched);
      }
      
      // Seed Enrollments
      for (const enr of DEFAULT_ENROLLMENTS) {
        await setDoc(doc(db, "enrollments", enr.id), enr);
      }
      
      // Seed Attendances
      for (const att of DEFAULT_ATTENDANCES) {
        await setDoc(doc(db, "attendances", att.id), att);
      }
      
      // Seed Grades
      for (const grade of DEFAULT_GRADES) {
        await setDoc(doc(db, "grades", grade.id), grade);
      }
      
      // Seed Fees
      for (const fee of DEFAULT_FEES) {
        await setDoc(doc(db, "fees", fee.id), fee);
      }
      
      // Seed Messages
      for (const msg of DEFAULT_MESSAGES) {
        await setDoc(doc(db, "messages", msg.id), msg);
      }
      
      console.log("Firestore database seeded successfully!");
    }
  } catch (err) {
    console.warn("Firestore seeding failed or skipped (usually due to cold database or rule configuration), relying on localStorage:", err);
  }
}

// Low-level generic helpers that try Firestore first, then fall back to LocalStorage
async function fetchData<T>(collectionName: string, storageKey: string, defaultVal: T[]): Promise<T[]> {
  try {
    const snapshot = await getDocs(collection(db, collectionName));
    if (!snapshot.empty) {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as T));
      // Update local storage so they stay in sync
      localStorage.setItem(storageKey, JSON.stringify(list));
      return list;
    }
  } catch (err) {
    console.warn(`Firestore read failed for ${collectionName}, reading from localStorage fallback:`, err);
  }
  
  const local = localStorage.getItem(storageKey);
  return local ? JSON.parse(local) : defaultVal;
}

async function saveData<T extends { id: string }>(
  collectionName: string, 
  storageKey: string, 
  item: T
): Promise<void> {
  // Save to LocalStorage
  const local = localStorage.getItem(storageKey);
  const list: T[] = local ? JSON.parse(local) : [];
  const index = list.findIndex(i => i.id === item.id);
  if (index >= 0) {
    list[index] = item;
  } else {
    list.push(item);
  }
  localStorage.setItem(storageKey, JSON.stringify(list));

  // Try saving to Firestore
  try {
    await setDoc(doc(db, collectionName, item.id), item);
  } catch (err) {
    console.warn(`Firestore write failed for ${collectionName}, relying on LocalStorage:`, err);
  }
}

async function removeData(collectionName: string, storageKey: string, itemId: string): Promise<void> {
  // Remove from LocalStorage
  const local = localStorage.getItem(storageKey);
  if (local) {
    const list: any[] = JSON.parse(local);
    const filtered = list.filter(i => i.id !== itemId);
    localStorage.setItem(storageKey, JSON.stringify(filtered));
  }

  // Try removing from Firestore
  try {
    await deleteDoc(doc(db, collectionName, itemId));
  } catch (err) {
    console.warn(`Firestore delete failed for ${collectionName}, relying on LocalStorage:`, err);
  }
}

// EXPORTED SERVICES
export async function getUsers(): Promise<UserProfile[]> {
  return fetchData<UserProfile>("users", STORAGE_KEYS.USERS, DEFAULT_USERS);
}

export async function saveUser(user: UserProfile): Promise<void> {
  await saveData<UserProfile>("users", STORAGE_KEYS.USERS, user);
}

export async function deleteUser(userId: string): Promise<void> {
  await removeData("users", STORAGE_KEYS.USERS, userId);
}

export async function getClasses(): Promise<SchoolClass[]> {
  return fetchData<SchoolClass>("classes", STORAGE_KEYS.CLASSES, DEFAULT_CLASSES);
}

export async function saveClass(cls: SchoolClass): Promise<void> {
  await saveData<SchoolClass>("classes", STORAGE_KEYS.CLASSES, cls);
}

export async function deleteClass(classId: string): Promise<void> {
  await removeData("classes", STORAGE_KEYS.CLASSES, classId);
}

export async function getSchedules(): Promise<Schedule[]> {
  return fetchData<Schedule>("schedules", STORAGE_KEYS.SCHEDULES, DEFAULT_SCHEDULES);
}

export async function saveSchedule(schedule: Schedule): Promise<void> {
  await saveData<Schedule>("schedules", STORAGE_KEYS.SCHEDULES, schedule);
}

export async function deleteSchedule(scheduleId: string): Promise<void> {
  await removeData("schedules", STORAGE_KEYS.SCHEDULES, scheduleId);
}

export async function getEnrollments(): Promise<Enrollment[]> {
  return fetchData<Enrollment>("enrollments", STORAGE_KEYS.ENROLLMENTS, DEFAULT_ENROLLMENTS);
}

export async function saveEnrollment(enrollment: Enrollment): Promise<void> {
  await saveData<Enrollment>("enrollments", STORAGE_KEYS.ENROLLMENTS, enrollment);
}

export async function deleteEnrollment(enrollmentId: string): Promise<void> {
  await removeData("enrollments", STORAGE_KEYS.ENROLLMENTS, enrollmentId);
}

export async function getAttendances(): Promise<Attendance[]> {
  return fetchData<Attendance>("attendances", STORAGE_KEYS.ATTENDANCES, DEFAULT_ATTENDANCES);
}

export async function saveAttendance(attendance: Attendance): Promise<void> {
  await saveData<Attendance>("attendances", STORAGE_KEYS.ATTENDANCES, attendance);
}

export async function getGrades(): Promise<Grade[]> {
  return fetchData<Grade>("grades", STORAGE_KEYS.GRADES, DEFAULT_GRADES);
}

export async function saveGrade(grade: Grade): Promise<void> {
  await saveData<Grade>("grades", STORAGE_KEYS.GRADES, grade);
}

export async function getFees(): Promise<Fee[]> {
  return fetchData<Fee>("fees", STORAGE_KEYS.FEES, DEFAULT_FEES);
}

export async function saveFee(fee: Fee): Promise<void> {
  await saveData<Fee>("fees", STORAGE_KEYS.FEES, fee);
}

export async function getMessages(): Promise<Message[]> {
  return fetchData<Message>("messages", STORAGE_KEYS.MESSAGES, DEFAULT_MESSAGES);
}

export async function saveMessage(message: Message): Promise<void> {
  await saveData<Message>("messages", STORAGE_KEYS.MESSAGES, message);
}
