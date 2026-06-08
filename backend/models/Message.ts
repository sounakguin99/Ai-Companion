import mongoose, { Document, Schema } from "mongoose";

export interface IMessage extends Document {
  sessionId: string;
  role: "user" | "ai";
  type: "text" | "image" | "voice";
  content: string;
  imageUrl: string | null;
  voiceUrl: string | null;
  language: string;
  timestamp: Date;
}

const messageSchema: Schema = new mongoose.Schema({
  sessionId: { type: String, required: true, index: true },
  role: { type: String, enum: ["user", "ai"], required: true },
  type: { type: String, enum: ["text", "image", "voice"], default: "text" },
  content: { type: String, default: "" },
  imageUrl: { type: String, default: null },
  voiceUrl: { type: String, default: null },
  language: { type: String, default: "en" },
  timestamp: { type: Date, default: Date.now }
});

export default mongoose.models.Message || mongoose.model<IMessage>("Message", messageSchema);
