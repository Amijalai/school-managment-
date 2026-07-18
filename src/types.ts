export type UserRole = "student" | "teacher" | "admin";

export interface UserProfile {
  id: string; // Map to Firestore Auth UID or custom ID for mock users
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
}

export interface SchoolClass {
  id: string;
  name: string; // e.g. Grade 10-A
  subject: string; // e.g. Mathematics 101
  teacherId: string; // Links to users.id where role = 'teacher'
  roomNumber: string;
}

export interface Schedule {
  id: string;
  classId: string;
  dayOfWeek: string; // e.g. Monday, Tuesday, etc.
  startTime: string; // e.g. 09:00
  endTime: string; // e.g. 10:30
}

export interface Enrollment {
  id: string;
  studentId: string; // Links to users.id where role = 'student'
  classId: string; // Links to classes.id
  enrollmentDate: string; // ISO date string
}

export interface Attendance {
  id: string;
  studentId: string;
  classId: string;
  date: string; // YYYY-MM-DD
  status: "Present" | "Absent" | "Late";
}

export interface Grade {
  id: string;
  studentId: string;
  classId: string;
  assignmentName: string;
  marksObtained: number;
  totalMarks: number;
}

export interface Fee {
  id: string;
  studentId: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  status: "Paid" | "Pending";
}

export interface Message {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  recipientId: string; // "all", "teachers", "students", or individual user ID
  content: string;
  timestamp: any; // Firestore Timestamp or string
}
