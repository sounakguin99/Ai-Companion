import * as dotenv from "dotenv";
dotenv.config();
import express, { Request, Response } from "express";
import mongoose from "mongoose";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";
import path from "path";
import multer from "multer";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";

import generateReply from "./services/ai";
import { generateVoice } from "./services/tts";
import detectMood from "./utils/mood";
import Message from "./models/Message";
import Session from "./models/Session";

const app = express();
const server = http.createServer(app);

// Socket.IO setup with CORS
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:3000", "http://localhost:3001"],
    methods: ["GET", "POST"],
  },
});

// Middleware
app.use(cors({ origin: ["http://localhost:3000", "http://localhost:3001"] }));
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Serve uploaded files
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(path.join(uploadsDir, "images"))) fs.mkdirSync(path.join(uploadsDir, "images"));
if (!fs.existsSync(path.join(uploadsDir, "voices"))) fs.mkdirSync(path.join(uploadsDir, "voices"));
if (!fs.existsSync(path.join(uploadsDir, "screenshots"))) fs.mkdirSync(path.join(uploadsDir, "screenshots"));

app.use("/uploads", express.static(uploadsDir));

// Multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const type = file.mimetype.startsWith("image/") ? "images" : "screenshots";
    cb(null, path.join(uploadsDir, type));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// Connect to MongoDB
if (process.env.MONGODB_URI) {
  mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => console.log("✅ Connected to MongoDB"))
    .catch((err) => console.error("❌ MongoDB connection error:", err));
}

// ==================== REST API ====================

// Create or get session
app.post("/api/session", async (req: Request, res: Response) => {
  try {
    const { sessionId, userName, language } = req.body;
    let session = await Session.findOne({ sessionId });
    if (!session) {
      session = await Session.create({
        sessionId: sessionId || uuidv4(),
        userName: userName || "Dear",
        language: language || "en",
      });
    }
    res.json(session);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update session settings
app.put("/api/session/:sessionId", async (req: Request, res: Response) => {
  try {
    const { userName, language } = req.body;
    const session = await Session.findOneAndUpdate(
      { sessionId: req.params.sessionId },
      { userName, language, lastActive: new Date() },
      { new: true }
    );
    res.json(session);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get chat history
app.get("/api/messages/:sessionId", async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const messages = await Message.find({ sessionId: req.params.sessionId })
      .sort({ timestamp: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    res.json(messages.reverse());
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Send text message
app.post("/api/chat", async (req: Request, res: Response): Promise<void> => {
  try {
    const { sessionId, message, language = "en" } = req.body;

    if (!sessionId || !message) {
      res.status(400).json({ error: "sessionId and message required" });
      return;
    }

    // Detect mood
    const mood = detectMood(message);

    // Save user message
    const userMsg = await Message.create({
      sessionId,
      role: "user",
      type: "text",
      content: message,
      language,
    });

    // Get conversation history
    const history = await Message.find({ sessionId })
      .sort({ timestamp: -1 })
      .limit(20);

    // Generate AI reply
    const reply = await generateReply(message, history.reverse(), language, mood);

    // Save AI message
    const aiMsg = await Message.create({
      sessionId,
      role: "ai",
      type: "text",
      content: reply,
      language,
    });

    // Update session
    await Session.findOneAndUpdate(
      { sessionId },
      { mood, lastActive: new Date() }
    );

    // Emit via socket
    io.to(sessionId).emit("new-message", aiMsg);

    res.json({ userMessage: userMsg, aiMessage: aiMsg });
  } catch (err: any) {
    console.error("Chat error:", err?.response?.data || err.message);
    res.status(500).json({ error: "Failed to generate reply" });
  }
});

// Generate voice for a message
app.post("/api/voice", async (req: Request, res: Response): Promise<void> => {
  try {
    const { text, language = "en", sessionId, messageId } = req.body;

    if (!text) {
      res.status(400).json({ error: "text is required" });
      return;
    }

    const voiceUrl = await generateVoice(text, language);

    // Optionally update message with voice URL
    if (messageId) {
      await Message.findByIdAndUpdate(messageId, { voiceUrl });
    }

    res.json({ voiceUrl });
  } catch (err: any) {
    console.error("Voice error:", err.message);
    res.status(500).json({ error: "Failed to generate voice" });
  }
});

// Upload image/screenshot
app.post("/api/upload", upload.single("file"), async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }

    const { sessionId, language = "en" } = req.body;
    const isImage = req.file.mimetype.startsWith("image/");
    const fileUrl = `/uploads/${isImage ? "images" : "screenshots"}/${req.file.filename}`;

    // Save user image message
    const userMsg = await Message.create({
      sessionId,
      role: "user",
      type: "image",
      content: "[shared an image]",
      imageUrl: fileUrl,
      language,
    });

    // Generate AI reply about the image
    const history = await Message.find({ sessionId })
      .sort({ timestamp: -1 })
      .limit(10);

    const reply = await generateReply(
      "I just shared a photo/screenshot with you. React naturally like a girlfriend would - be curious, comment on it, or ask about it! Keep it short and sweet.",
      history.reverse(),
      language,
      "normal"
    );

    const aiMsg = await Message.create({
      sessionId,
      role: "ai",
      type: "text",
      content: reply,
      language,
    });

    io.to(sessionId).emit("new-message", aiMsg);

    res.json({ userMessage: userMsg, aiMessage: aiMsg });
  } catch (err: any) {
    console.error("Upload error:", err.message);
    res.status(500).json({ error: "Failed to process upload" });
  }
});

// Clear chat history
app.delete("/api/messages/:sessionId", async (req: Request, res: Response) => {
  try {
    await Message.deleteMany({ sessionId: req.params.sessionId });
    res.json({ message: "Chat history cleared" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== SOCKET.IO ====================

io.on("connection", (socket) => {
  console.log("🔌 Client connected:", socket.id);

  socket.on("join-session", (sessionId: string) => {
    socket.join(sessionId);
    console.log(`📱 Joined session: ${sessionId}`);
  });

  socket.on("typing", (sessionId: string) => {
    socket.to(sessionId).emit("ai-typing", true);
  });

  socket.on("stop-typing", (sessionId: string) => {
    socket.to(sessionId).emit("ai-typing", false);
  });

  socket.on("disconnect", () => {
    console.log("❌ Client disconnected:", socket.id);
  });
});

// ==================== START SERVER ====================

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`\n🚀 AI Girlfriend API running on http://localhost:${PORT}`);
  console.log(`📡 Socket.IO ready for real-time chat\n`);
});
