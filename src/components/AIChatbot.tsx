import React, { useState, useRef, useEffect } from "react";
import { MessageSquare, X, Send, Bot, User, Sparkles, Loader2 } from "lucide-react";
import { UserProfile } from "../types";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface AIChatbotProps {
  currentUser: UserProfile | null;
  extraContext?: any; // e.g. GPA, attendance percentage, classes
}

export default function AIChatbot({ currentUser, extraContext }: AIChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [hasNewMsg, setHasNewMsg] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize with a friendly greeting
  useEffect(() => {
    if (messages.length === 0 && currentUser) {
      const name = currentUser.name;
      const role = currentUser.role;
      let greet = `Hello ${name}! I'm your School Assistant AI. `;
      
      if (role === "student") {
        greet += "I can help you review your schedule, suggest study tips to improve your GPA, or discuss your courses. What's on your mind today?";
      } else if (role === "teacher") {
        greet += "I can assist you in drafting emails to your classes, planning interactive lesson structures, or drafting feedback comments for students. How can I help you teach today?";
      } else {
        greet += "I am ready to help you compose school-wide announcements, draft reports, or coordinate school administration tasks. What can I do for you?";
      }
      
      setMessages([{ role: "assistant", content: greet }]);
    }
  }, [currentUser, messages.length]);

  // Scroll to bottom on new message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  // Flash icon if chat is closed and we get a message
  useEffect(() => {
    if (!isOpen && messages.length > 1) {
      setHasNewMsg(true);
    }
  }, [messages.length, isOpen]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    const newMessages = [...messages, { role: "user" as const, content: userMessage }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      // Prepare user context to enrich Gemini's response
      const userContext = {
        role: currentUser?.role,
        name: currentUser?.name,
        email: currentUser?.email,
        ...extraContext
      };

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages,
          userContext
        })
      });

      if (!response.ok) {
        throw new Error("Failed to connect to AI assistant.");
      }

      const data = await response.json();
      setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
    } catch (error: any) {
      console.error("Chat error:", error);
      setMessages(prev => [
        ...prev, 
        { role: "assistant", content: "I'm having trouble connecting to the school servers. Let me try again shortly!" }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleChat = () => {
    setIsOpen(!isOpen);
    if (!isOpen) setHasNewMsg(false);
  };

  if (!currentUser) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 font-sans" id="ai-chatbot-widget">
      {/* Floating Action Button */}
      <button
        onClick={toggleChat}
        id="ai-chatbot-toggle-btn"
        className={`flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg transition-transform hover:scale-110 active:scale-95 ${
          isOpen 
            ? "bg-slate-700 hover:bg-slate-800" 
            : "bg-blue-600 hover:bg-blue-700"
        } relative cursor-pointer`}
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <>
            <MessageSquare className="h-6 w-6" />
            <Sparkles className="absolute -top-1 -right-1 h-5 w-5 text-amber-400 animate-pulse" />
            {hasNewMsg && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </span>
            )}
          </>
        )}
      </button>

      {/* Chat Window */}
      {isOpen && (
        <div 
          id="ai-chatbot-window"
          className="absolute bottom-16 right-0 flex h-[500px] w-80 sm:w-96 flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden transition-all duration-300"
        >
          {/* Header */}
          <div className="flex items-center gap-3 bg-blue-600 px-4 py-3.5 text-white">
            <div className="rounded-lg bg-blue-500 p-1.5">
              <Bot className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h3 className="font-semibold text-sm leading-tight font-display flex items-center gap-1.5">
                School AI Assistant
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 animate-pulse" title="System Online"></span>
              </h3>
              <p className="text-xs text-blue-100">Powered by Gemini AI</p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto bg-slate-50 p-4 space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-2.5 ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.role === "assistant" && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600 mt-0.5">
                    <Bot className="h-4 w-4" />
                  </div>
                )}
                <div
                  className={`max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
                    msg.role === "user"
                      ? "bg-blue-600 text-white rounded-br-none"
                      : "bg-white text-slate-800 border border-slate-150 rounded-bl-none"
                  }`}
                >
                  {msg.content}
                </div>
                {msg.role === "user" && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white mt-0.5">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}
            {isLoading && (
              <div className="flex gap-2.5 justify-start">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600 mt-0.5">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="bg-white border border-slate-100 max-w-[75%] rounded-2xl rounded-bl-none px-3.5 py-3 text-slate-500 flex items-center gap-2 text-sm shadow-sm">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  <span>AI is thinking...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Form */}
          <form onSubmit={handleSend} className="border-t border-slate-100 bg-white p-3 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask about grades, classes, schedules..."
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="rounded-xl bg-blue-600 p-2 text-white transition-colors hover:bg-blue-700 active:bg-blue-800 disabled:opacity-40 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
