import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Lazy initialize GoogleGenAI to prevent crash if key is missing on startup
let ai: GoogleGenAI | null = null;
function getGemini() {
  if (!ai) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is missing");
    }
    ai = new GoogleGenAI({ apiKey });
  }
  return ai;
}

// API Routes
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, userContext } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Invalid messages array" });
    }

    const gemini = getGemini();

    // Prepare system instructions based on user role and context
    let systemInstruction = "You are School Assistant AI, an intelligent chatbot inside a School Management System website. You are polite, professional, and incredibly helpful.";
    if (userContext) {
      const { role, name, classes, gpa, attendance } = userContext;
      systemInstruction += ` You are talking to ${name || 'a user'}, who is logged in as a ${role || 'User'}.`;
      if (role === 'student') {
        systemInstruction += ` Their current GPA is ${gpa || 'N/A'}, overall attendance is ${attendance || 'N/A'}%. Answer their questions about their schedule, studies, and how to improve.`;
      } else if (role === 'teacher') {
        systemInstruction += ` They teach classes. Help them draft parent emails, design lesson plans, and write grading feedback.`;
      } else if (role === 'admin') {
        systemInstruction += ` They are an administrator. Help them draft announcements, summarize reports, and coordinate school activities.`;
      }
    }

    // Format messages for the @google/genai client
    const contents = messages.map((m: any) => ({
      role: m.role === 'assistant' ? 'model' : m.role,
      parts: [{ text: m.content }]
    }));

    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash",
      contents,
      config: {
        systemInstruction: systemInstruction,
      }
    });

    const reply = response.text || "I'm sorry, I could not generate a response.";
    res.json({ reply });
  } catch (error: any) {
    console.error("Error calling Gemini API:", error);
    res.status(500).json({ error: error.message || "Failed to communicate with AI" });
  }
});

// Specialized AI Endpoints

// 1. Student Academic Strategy & Schedule Analyzer (Complex Task - Thinking Level: HIGH)
app.post("/api/ai/analyze-student", async (req, res) => {
  try {
    const { studentName, gpa, attendance, grades, classes } = req.body;
    const gemini = getGemini();

    const prompt = `You are an elite Academic Dean and Student Advisor. Analyze this student's academic status and provide an incredibly detailed, tailored Study Strategy & GPA Improvement Plan.
Student Name: ${studentName}
Current GPA: ${gpa}
Attendance: ${attendance}%
Enrolled Classes: ${JSON.stringify(classes)}
Recent Grades: ${JSON.stringify(grades)}

Your analysis should include:
1. Executive Summary of academic health.
2. Direct, actionable steps to improve/maintain GPA based on their classes and scores.
3. Tailored daily and weekly study timetable suggestions.
4. Specific, highly structured advice matching their weak subject areas.
Format the output elegantly with Markdown.`;

    const response = await gemini.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingBudget: 2048,
        },
      }
    });

    res.json({ analysis: response.text });
  } catch (error: any) {
    console.error("Analyze student error:", error);
    res.status(500).json({ error: error.message || "Analysis failed" });
  }
});

// 2. Teacher Constructive Feedback Planner (Complex Task - Thinking Level: HIGH)
app.post("/api/ai/draft-feedback", async (req, res) => {
  try {
    const { studentName, assignmentName, score, totalMarks, subject } = req.body;
    const gemini = getGemini();

    const prompt = `You are a dedicated, high-empathy school teacher. Draft a highly constructive, customized, professional feedback comment to be placed on a student's report card or assignment sheet.
Student Name: ${studentName}
Subject: ${subject}
Assignment: ${assignmentName}
Score: ${score} / ${totalMarks} (Percentage: ${Math.round((score / totalMarks) * 100)}%)

Your feedback must:
1. Praise their specific effort and positive highlights.
2. Address errors or weak areas with high-empathy, concrete coaching advice.
3. Keep the tone encouraging, professional, and clear.
Provide 2 different options: Option A (Direct and Warm), Option B (Detailed and Coaching-oriented).
Format the output elegantly with Markdown.`;

    const response = await gemini.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingBudget: 2048,
        },
      }
    });

    res.json({ feedback: response.text });
  } catch (error: any) {
    console.error("Draft feedback error:", error);
    res.status(500).json({ error: error.message || "Drafting feedback failed" });
  }
});

// 3. Teacher Lesson & Curriculum Designer (General Task - Model: gemini-3.5-flash)
app.post("/api/ai/generate-lesson-plan", async (req, res) => {
  try {
    const { subject, topic, gradeLevel, duration } = req.body;
    const gemini = getGemini();

    const prompt = `You are an expert curriculum designer. Draft a comprehensive, modern Lesson Plan.
Subject: ${subject}
Topic: ${topic}
Grade Level: ${gradeLevel}
Duration: ${duration}

Include:
1. Lesson Objectives (aligned with Bloom's Taxonomy).
2. Materials & Preparation required.
3. Warm-up Activity (5-10 mins).
4. Direct Instruction & Main Activities with timing breakdown.
5. Guided Practice and Independent Practice tasks.
6. Assessment & Exit Ticket suggestions.
Format the output elegantly with Markdown. Keep it extremely clear, highly structured, and ready to teach!`;

    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    res.json({ lessonPlan: response.text });
  } catch (error: any) {
    console.error("Generate lesson plan error:", error);
    res.status(500).json({ error: error.message || "Generating lesson plan failed" });
  }
});

// 4. Parent Email Generator (Low-Latency Task - Model: gemini-3.1-flash-lite)
app.post("/api/ai/quick-parent-email", async (req, res) => {
  try {
    const { parentName, studentName, notes } = req.body;
    const gemini = getGemini();

    const prompt = `You are a school educator. Instantly draft a professional, polite, and concise email to a student's parent/guardian.
Parent Name: ${parentName}
Student Name: ${studentName}
Core notes/topic to communicate: ${notes}

Ensure the email has a professional subject line, warm opening, clear call-to-action or status update, and polite closing. Keep it concise.`;

    const response = await gemini.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
    });

    res.json({ emailDraft: response.text });
  } catch (error: any) {
    console.error("Quick email error:", error);
    res.status(500).json({ error: error.message || "Email drafting failed" });
  }
});

// 5. Quick Homework Hint / Concept Tutor (Low-Latency Task - Model: gemini-3.1-flash-lite)
app.post("/api/ai/quick-homework-hint", async (req, res) => {
  try {
    const { question, subject } = req.body;
    const gemini = getGemini();

    const prompt = `You are a friendly, encouraging school tutor. Answer the student's question with an instant, clear, step-by-step hint or explanation.
Subject: ${subject}
Question: ${question}

Do not just give the final answer immediately if it's a math or science problem. Guide them through the concept so they learn. Keep it short, helpful, and readable.`;

    const response = await gemini.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
    });

    res.json({ hint: response.text });
  } catch (error: any) {
    console.error("Homework hint error:", error);
    res.status(500).json({ error: error.message || "Quick hint failed" });
  }
});

// Serve frontend assets
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

start();
