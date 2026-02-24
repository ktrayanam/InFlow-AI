import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import {
  Send,
  Upload,
  FileText,
  Bot,
  User,
  Database,
  Loader2,
  Lock,
  LogOut,
  UserPlus,
  Briefcase,
  ShieldAlert,
} from "lucide-react";

const API_BASE = "http://localhost:8000";

function App() {
  // --- AUTHENTICATION STATE ---
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [username, setUsername] = useState("");
  const [userDept, setUserDept] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);

  // --- REGISTRATION / LOGIN UI STATE ---
  const [isRegistering, setIsRegistering] = useState(false);
  const [password, setPassword] = useState("");
  const [regDept, setRegDept] = useState("GENERAL");
  const [authError, setAuthError] = useState("");

  // --- CORE APP STATE ---
  const [question, setQuestion] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadCategory, setUploadCategory] = useState("GENERAL");

  const chatEndRef = useRef(null);

  // Parse JWT Token to establish User Identity automatically
  useEffect(() => {
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split(".")[1]));
        setUsername(payload.sub);
        const dept = payload.department || "GENERAL";
        setUserDept(dept);
        setIsAdmin(payload.sub.toLowerCase() === "admin" || dept === "ADMIN");
        fetchDocuments();
      } catch (e) {
        handleLogout();
      }
    }
  }, [token]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isLoading]);

  // --- API FUNCTIONS ---
  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    try {
      const res = await axios.post(`${API_BASE}/login`, { username, password });
      localStorage.setItem("token", res.data.token);
      setToken(res.data.token);
    } catch {
      setAuthError("Invalid credentials. Please try again.");
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError("");
    try {
      await axios.post(`${API_BASE}/register`, {
        username,
        password,
        department: regDept,
      });
      alert(`Account created for ${regDept}! Please sign in.`);
      setIsRegistering(false);
      setPassword("");
    } catch {
      setAuthError("Registration failed. Username may exist.");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setChatHistory([]);
    setUsername("");
    setUserDept("");
    setIsAdmin(false);
  };

  const fetchDocuments = async () => {
    try {
      const res = await axios.get(`${API_BASE}/documents`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDocuments(res.data.documents || []);
    } catch (e) {
      console.error("Could not fetch documents", e);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    formData.append("category", uploadCategory);
    setUploading(true);
    try {
      await axios.post(`${API_BASE}/upload`, formData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchDocuments();
      alert(`Successfully uploaded to ${uploadCategory}`);
    } catch {
      alert("Upload failed. Ensure backend is running.");
    }
    setUploading(false);
  };

  const handleChat = async (e) => {
    e.preventDefault();
    if (!question.trim() || isLoading) return;

    setChatHistory((prev) => [...prev, { role: "user", text: question }]);
    const currentQ = question;
    setQuestion("");
    setIsLoading(true);

    try {
      const res = await axios.post(
        `${API_BASE}/chat`,
        {
          question: currentQ,
          category: isAdmin ? null : userDept, // Admin searches global; Employee searches dept
          role: isAdmin ? "ADMIN" : "EMPLOYEE",
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setChatHistory((prev) => [
        ...prev,
        {
          role: "bot",
          text: res.data.answer,
          source: res.data.source,
        },
      ]);
    } catch {
      setChatHistory((prev) => [
        ...prev,
        { role: "bot", text: "Session error. Please log in again." },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // --- AUTH UI ---
  if (!token) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0F172A] font-sans">
        <div className="w-full max-w-md bg-[#1E293B] p-10 rounded-3xl border border-slate-700 shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <div className="bg-blue-600 p-4 rounded-2xl mb-4 shadow-lg shadow-blue-500/20">
              {isRegistering ? (
                <UserPlus size={32} className="text-white" />
              ) : (
                <Lock size={32} className="text-white" />
              )}
            </div>
            <h1 className="text-3xl font-bold text-white tracking-tight">
              InfoFlow AI
            </h1>
            <p className="text-slate-400 text-sm mt-2">
              {isRegistering
                ? "Register New Staff"
                : "Secure Internal Knowledge Access"}
            </p>
          </div>

          <form
            onSubmit={isRegistering ? handleRegister : handleLogin}
            className="space-y-5"
          >
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 p-4 rounded-xl text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all"
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 p-4 rounded-xl text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all"
              required
            />

            {isRegistering && (
              <div className="space-y-2 animate-in fade-in duration-500">
                <label className="text-xs font-bold text-slate-500 uppercase px-1">
                  Assign Department
                </label>
                <select
                  value={regDept}
                  onChange={(e) => setRegDept(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 p-4 rounded-xl text-white outline-none text-sm"
                >
                  <option value="ADMIN">System Administrator</option>
                  <option value="HR">HR Department</option>
                  <option value="IT">IT Support</option>
                  <option value="FINANCE">Finance</option>
                  <option value="GENERAL">General/Operations</option>
                </select>
              </div>
            )}

            {authError && (
              <p className="text-red-400 text-xs italic bg-red-400/10 p-3 rounded-lg border border-red-400/20">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-xl transition-all shadow-xl active:scale-95"
            >
              {isRegistering ? "Create Account" : "Sign In"}
            </button>
          </form>

          <button
            onClick={() => {
              setIsRegistering(!isRegistering);
              setAuthError("");
            }}
            className="w-full mt-6 text-sm text-blue-400 hover:text-blue-300 transition"
          >
            {isRegistering
              ? "Already registered? Login"
              : "New hire? Create an Account"}
          </button>
        </div>
      </div>
    );
  }

  // --- MAIN DASHBOARD UI ---
  return (
    <div className="flex h-screen bg-[#0F172A] text-slate-200 font-sans overflow-hidden">
      {/* SIDEBAR */}
      <aside className="w-80 bg-[#1E293B] border-r border-slate-700 flex flex-col shadow-2xl">
        <div className="p-6 overflow-y-auto flex-1">
          <div className="flex items-center justify-between mb-10">
            <div className="flex items-center gap-2">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Bot size={22} className="text-white" />
              </div>
              <h1 className="text-xl font-bold tracking-tight">
                InfoFlow <span className="text-blue-500">AI</span>
              </h1>
            </div>
            <button
              onClick={handleLogout}
              className="text-slate-400 hover:text-red-400 transition"
              title="Logout"
            >
              <LogOut size={20} />
            </button>
          </div>

          <div className="space-y-8">
            {/* USER PROFILE PANEL */}
            <div className="bg-slate-800/50 p-5 rounded-2xl border border-slate-700 shadow-inner">
              <div className="flex items-center gap-3 mb-1">
                {isAdmin ? (
                  <ShieldAlert size={18} className="text-blue-400" />
                ) : (
                  <Briefcase size={18} className="text-blue-400" />
                )}
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">
                  Profile Identity
                </p>
              </div>
              <p className="text-lg font-bold text-white capitalize">
                {username}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Department:{" "}
                <span className="text-blue-400 font-bold">{userDept}</span>
              </p>
            </div>

            {/* ADMIN ONLY: KNOWLEDGE INGESTION */}
            {isAdmin && (
              <div className="animate-in slide-in-from-left duration-500">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">
                  <Upload size={14} /> Master Data Ingestion
                </label>
                <div className="space-y-3">
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-xs p-3 rounded-xl outline-none"
                  >
                    <option value="GENERAL">General (Public)</option>
                    <option value="HOLIDAYS">Holidays/Calendar</option>
                    <option value="HR">HR Policies</option>
                    <option value="IT">IT Support</option>
                    <option value="FINANCE">Finance Docs</option>
                  </select>
                  <label
                    className={`flex items-center justify-center gap-2 w-full py-3 bg-blue-600 rounded-xl cursor-pointer hover:bg-blue-500 transition shadow-lg ${uploading ? "opacity-50" : ""}`}
                  >
                    <span className="text-sm font-bold">
                      {uploading ? "Ingesting..." : "Upload Master File"}
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={handleUpload}
                      disabled={uploading}
                    />
                  </label>
                </div>
              </div>
            )}

            <hr className="border-slate-700/50" />

            {/* DYNAMIC ACCESSIBLE FILES */}
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
                <Database size={14} /> Knowledge Base
              </label>
              <div className="space-y-2">
                {documents.length > 0 ? (
                  documents.map((d, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 p-3 text-[11px] text-slate-400 bg-slate-900/40 rounded-xl border border-slate-700/50 hover:border-blue-500/50 transition-all truncate group"
                    >
                      <FileText
                        size={14}
                        className="text-blue-500 group-hover:scale-110 transition-transform"
                      />
                      <span className="truncate font-medium">{d}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-[10px] italic text-slate-600 ml-2">
                    No accessible files found.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* CHAT AREA */}
      <main className="flex-1 flex flex-col relative bg-[#0F172A]">
        <div className="flex-1 overflow-y-auto p-10 space-y-8">
          {chatHistory.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-40">
              <div className="w-24 h-24 bg-slate-800 rounded-[2.5rem] flex items-center justify-center border border-slate-700 mb-6 shadow-2xl">
                <Bot size={48} className="text-blue-500" />
              </div>
              <h2 className="text-3xl font-bold text-white">System Ready</h2>
              <p className="max-w-xs mt-3 text-slate-400 text-sm leading-relaxed">
                Your account is limited to{" "}
                <span className="text-blue-400 font-bold">{userDept}</span>,{" "}
                <span className="text-blue-400 font-bold">General</span>, and{" "}
                <span className="text-blue-400 font-bold">Holiday</span>{" "}
                contexts.
              </p>
            </div>
          )}

          {chatHistory.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} animate-in slide-in-from-bottom-4 duration-300`}
            >
              <div
                className={`flex gap-4 max-w-[80%] ${msg.role === "user" ? "flex-row-reverse" : ""}`}
              >
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg ${msg.role === "user" ? "bg-blue-600" : "bg-slate-700 border border-slate-600"}`}
                >
                  {msg.role === "user" ? <User size={20} /> : <Bot size={20} />}
                </div>
                <div className="space-y-2">
                  <div
                    className={`p-5 rounded-2xl shadow-xl text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-blue-600 text-white rounded-tr-none"
                        : "bg-slate-800 border border-slate-700 rounded-tl-none text-slate-200 whitespace-pre-line"
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.source && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {msg.source.split(",").map((s, idx) => (
                        <span
                          key={idx}
                          className="bg-slate-800 text-blue-400 text-[10px] px-3 py-1 rounded-full border border-slate-700 font-bold tracking-tight"
                        >
                          SOURCE: {s.trim()}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start animate-pulse">
              <div className="flex gap-4 items-center bg-slate-800/50 p-4 rounded-2xl border border-slate-700">
                <Loader2 size={18} className="animate-spin text-blue-500" />
                <span className="text-xs text-slate-400 font-medium">
                  Cross-referencing {userDept} records...
                </span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* INPUT FORM */}
        <div className="p-10 bg-gradient-to-t from-[#0F172A] via-[#0F172A] to-transparent">
          <form
            onSubmit={handleChat}
            className="max-w-4xl mx-auto relative group"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={`Query ${isAdmin ? "all departments" : userDept.toLowerCase()} documents...`}
              className="w-full p-5 pr-20 bg-slate-800/80 border border-slate-700 rounded-[1.5rem] outline-none focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xl placeholder:text-slate-600"
              disabled={isLoading}
            />
            <button
              disabled={!question.trim() || isLoading}
              className="absolute right-3 top-3 bottom-3 px-6 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl transition-all shadow-lg flex items-center justify-center active:scale-95 disabled:bg-slate-700"
            >
              <Send size={20} />
            </button>
          </form>
          <div className="max-w-4xl mx-auto mt-4 px-2 flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-[0.1em]">
            <span>Secure Session: {username}</span>
            <span>Ref: InfoFlow RAG Engine v2.0</span>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
