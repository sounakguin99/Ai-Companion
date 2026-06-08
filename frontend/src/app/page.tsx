"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";

const API = "http://localhost:5000";

const LANGUAGES = [
  { code: "en", name: "English", native: "English" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "ta", name: "Tamil", native: "தமிழ்" },
  { code: "te", name: "Telugu", native: "తెలుగు" },
  { code: "mr", name: "Marathi", native: "मराठी" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", native: "മലയാളം" },
  { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "or", name: "Odia", native: "ଓଡ଼ିଆ" },
  { code: "as", name: "Assamese", native: "অসমীয়া" },
  { code: "ur", name: "Urdu", native: "اردو" },
  { code: "ne", name: "Nepali", native: "नेपाली" },
  { code: "mai", name: "Maithili", native: "मैथिली" },
  { code: "sa", name: "Sanskrit", native: "संस्कृतम्" },
  { code: "kok", name: "Konkani", native: "कोंकणी" },
  { code: "doi", name: "Dogri", native: "डोगरी" },
  { code: "brx", name: "Bodo", native: "बड़ो" },
  { code: "mni", name: "Manipuri", native: "মৈতৈলোন্" },
  { code: "sat", name: "Santali", native: "ᱥᱟᱱᱛᱟᱲᱤ" },
  { code: "sd", name: "Sindhi", native: "سنڌي" },
  { code: "ks", name: "Kashmiri", native: "कॉशुर" },
];

function formatTime(date) {
  return new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function Home() {
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState("en");
  const [isTyping, setIsTyping] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [lightboxImg, setLightboxImg] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [userName, setUserName] = useState("Dear");
  const [loadingVoice, setLoadingVoice] = useState(null);
  const [started, setStarted] = useState(false);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  // Initialize session
  useEffect(() => {
    const sid = localStorage.getItem("aura_session_id");
    const savedLang = localStorage.getItem("aura_language");
    const savedName = localStorage.getItem("aura_username");
    const savedStarted = localStorage.getItem("aura_started");

    if (savedLang) setLanguage(savedLang);
    if (savedName) setUserName(savedName);
    if (savedStarted === "true") setStarted(true);

    if (sid) {
      setSessionId(sid);
      loadMessages(sid);
    }
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, isTyping, scrollToBottom]);

  const loadMessages = async (sid) => {
    try {
      const res = await axios.get(`${API}/api/messages/${sid}`);
      setMessages(res.data);
    } catch (e) {
      console.error("Failed to load messages:", e);
    }
  };

  const startChat = async () => {
    try {
      const res = await axios.post(`${API}/api/session`, { userName, language });
      const sid = res.data.sessionId;
      setSessionId(sid);
      localStorage.setItem("aura_session_id", sid);
      localStorage.setItem("aura_language", language);
      localStorage.setItem("aura_username", userName);
      localStorage.setItem("aura_started", "true");
      setStarted(true);

      // Send initial greeting
      setIsTyping(true);
      const chatRes = await axios.post(`${API}/api/chat`, {
        sessionId: sid,
        message: `Hey! My name is ${userName}. Say hi to me in a cute way!`,
        language,
      });
      setMessages([chatRes.data.userMessage, chatRes.data.aiMessage]);
      setIsTyping(false);
    } catch (e) {
      console.error("Failed to start chat:", e);
      setIsTyping(false);
    }
  };

  const sendMessage = async () => {
    if ((!input.trim() && !imageFile) || !sessionId) return;

    if (imageFile) {
      await sendImage();
      return;
    }

    const text = input.trim();
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "42px";

    // Optimistic user message
    const tempUser = { _id: "temp-" + Date.now(), role: "user", type: "text", content: text, timestamp: new Date() };
    setMessages((prev) => [...prev, tempUser]);
    setIsTyping(true);

    try {
      const res = await axios.post(`${API}/api/chat`, { sessionId, message: text, language });
      setMessages((prev) => {
        const filtered = prev.filter((m) => m._id !== tempUser._id);
        return [...filtered, res.data.userMessage, res.data.aiMessage];
      });
    } catch (e) {
      console.error("Send error:", e);
    } finally {
      setIsTyping(false);
    }
  };

  const sendImage = async () => {
    if (!imageFile || !sessionId) return;

    const formData = new FormData();
    formData.append("file", imageFile);
    formData.append("sessionId", sessionId);
    formData.append("language", language);

    setImagePreview(null);
    setImageFile(null);
    setIsTyping(true);

    try {
      const res = await axios.post(`${API}/api/upload`, formData);
      setMessages((prev) => [...prev, res.data.userMessage, res.data.aiMessage]);
    } catch (e) {
      console.error("Upload error:", e);
    } finally {
      setIsTyping(false);
    }
  };

  const playVoice = async (msg) => {
    if (loadingVoice === msg._id) return;
    setLoadingVoice(msg._id);
    try {
      const res = await axios.post(`${API}/api/voice`, {
        text: msg.content,
        language: msg.language || language,
        sessionId,
        messageId: msg._id,
      });
      const audio = new Audio(`${API}${res.data.voiceUrl}`);
      audio.play();
      audio.onended = () => setLoadingVoice(null);
    } catch (e) {
      console.error("Voice error:", e);
      setLoadingVoice(null);
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const autoResizeTextarea = (e) => {
    e.target.style.height = "42px";
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
  };

  const clearChat = async () => {
    if (!sessionId) return;
    try {
      await axios.delete(`${API}/api/messages/${sessionId}`);
      setMessages([]);
    } catch (e) {
      console.error("Clear error:", e);
    }
  };

  const saveSettings = async () => {
    localStorage.setItem("aura_language", language);
    localStorage.setItem("aura_username", userName);
    if (sessionId) {
      try {
        await axios.put(`${API}/api/session/${sessionId}`, { userName, language });
      } catch (e) { console.error(e); }
    }
    setShowSettings(false);
  };

  // Welcome Screen
  if (!started) {
    return (
      <div className="app-container">
        <div className="welcome-screen" style={{ flex: 1 }}>
          <div className="bg-particles">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="particle" style={{
                left: `${10 + i * 12}%`, top: `${15 + (i % 3) * 25}%`,
                animationDelay: `${i * 0.5}s`, animationDuration: `${4 + i}s`,
              }} />
            ))}
          </div>
          <img src="/avatar.png" alt="Aura" className="welcome-avatar animate-float" />
          <h1>Meet Aura 💜</h1>
          <p>Your AI companion who chats, talks, and understands you in 24 languages. Share photos, hear her voice, and feel a real connection.</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 280, marginTop: 10 }}>
            <input
              type="text"
              placeholder="Your name..."
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              style={{
                padding: "12px 16px", background: "var(--bg-card)", border: "1px solid var(--border-color)",
                borderRadius: 12, color: "var(--text-primary)", fontSize: 14, fontFamily: "Inter, sans-serif",
                outline: "none", textAlign: "center",
              }}
            />
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="lang-select">
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.native} — {l.name}</option>
              ))}
            </select>
          </div>
          <button className="start-btn" onClick={startChat}>Start Chatting ✨</button>
        </div>
      </div>
    );
  }

  // Main Chat UI
  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="avatar-wrap"><img src="/avatar.png" alt="Aura" /></div>
          <div className="info">
            <h2>Aura 💜</h2>
            <p>Online now</p>
          </div>
        </div>

        <div className="lang-section">
          <label>Chat Language</label>
          <select value={language} onChange={(e) => { setLanguage(e.target.value); localStorage.setItem("aura_language", e.target.value); }} className="lang-select">
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.native} — {l.name}</option>
            ))}
          </select>
        </div>

        <div className="quick-actions">
          <button className="quick-action-btn" onClick={() => setShowSettings(true)}>
            <span className="icon">⚙️</span> Settings
          </button>
          <button className="quick-action-btn" onClick={() => fileInputRef.current?.click()}>
            <span className="icon">📷</span> Share Photo
          </button>
          <button className="quick-action-btn" onClick={clearChat}>
            <span className="icon">🗑️</span> Clear Chat
          </button>
        </div>

        <div className="sidebar-footer">
          <p>Aura speaks {LANGUAGES.length} languages</p>
          <p style={{ marginTop: 4 }}>Powered by AI ✨</p>
        </div>
      </aside>

      {/* Chat Area */}
      <main className="chat-area">
        <div className="chat-header">
          <div className="chat-header-left">
            <img src="/avatar.png" alt="Aura" className="avatar-sm" />
            <div className="name-area">
              <h3>Aura 💜</h3>
              <span className="status">{isTyping ? "typing..." : "Online"}</span>
            </div>
          </div>
          <div className="chat-header-actions">
            <button className="header-btn" onClick={() => setShowSettings(true)} title="Settings">⚙️</button>
          </div>
        </div>

        {/* Messages */}
        <div className="messages-area">
          {messages.map((msg) => (
            <div key={msg._id} className={`message-row ${msg.role}`}>
              <div className="message-bubble">
                {msg.imageUrl && (
                  <img
                    src={`${API}${msg.imageUrl}`}
                    alt="Shared"
                    className="msg-image"
                    onClick={() => setLightboxImg(`${API}${msg.imageUrl}`)}
                  />
                )}
                {msg.content && msg.content !== "[shared an image]" && <div>{msg.content}</div>}
                {msg.role === "ai" && msg.content && (
                  <button className="voice-btn-inline" onClick={() => playVoice(msg)} disabled={loadingVoice === msg._id}>
                    {loadingVoice === msg._id ? "⏳" : "🔊"} {loadingVoice === msg._id ? "Loading..." : "Listen"}
                  </button>
                )}
                <div className="msg-time">{formatTime(msg.timestamp)}</div>
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="message-row ai">
              <div className="message-bubble">
                <div className="typing-indicator">
                  <span /><span /><span />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Image preview */}
        {imagePreview && (
          <div className="image-preview-bar">
            <img src={imagePreview} alt="Preview" />
            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>Ready to send</span>
            <button className="remove-preview" onClick={() => { setImagePreview(null); setImageFile(null); }}>✕</button>
          </div>
        )}

        {/* Input */}
        <div className="input-area">
          <div className="input-actions">
            <button className="input-icon-btn" onClick={() => fileInputRef.current?.click()} title="Share image">📷</button>
            <input type="file" ref={fileInputRef} accept="image/*" onChange={handleImageSelect} hidden />
          </div>
          <div className="input-wrap">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => { setInput(e.target.value); autoResizeTextarea(e); }}
              onKeyDown={handleKeyDown}
              placeholder={`Message Aura in ${LANGUAGES.find((l) => l.code === language)?.name || "English"}...`}
              rows={1}
            />
          </div>
          <button className="send-btn" onClick={sendMessage} disabled={!input.trim() && !imageFile}>➤</button>
        </div>
      </main>

      {/* Settings Modal */}
      {showSettings && (
        <div className="modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Settings ⚙️</h2>
            <div className="modal-field">
              <label>Your Name</label>
              <input value={userName} onChange={(e) => setUserName(e.target.value)} placeholder="Enter your name" />
            </div>
            <div className="modal-field">
              <label>Chat Language</label>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="lang-select">
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.native} — {l.name}</option>
                ))}
              </select>
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setShowSettings(false)}>Cancel</button>
              <button className="btn-save" onClick={saveSettings}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxImg && (
        <div className="lightbox" onClick={() => setLightboxImg(null)}>
          <img src={lightboxImg} alt="Full view" />
        </div>
      )}
    </div>
  );
}
