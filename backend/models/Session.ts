import mongoose, { Document, Schema } from "mongoose";

export interface ISession extends Document {
  sessionId: string;
  userName: string;
  language: string;
  mood: string;
  createdAt: Date;
  lastActive: Date;
}

const sessionSchema: Schema = new mongoose.Schema({
  sessionId: { type: String, required: true, unique: true },
  userName: { type: String, default: "Dear" },
  language: { type: String, default: "en" },
  mood: { type: String, default: "normal" },
  createdAt: { type: Date, default: Date.now },
  lastActive: { type: Date, default: Date.now }
});

export default mongoose.models.Session || mongoose.model<ISession>("Session", sessionSchema);
