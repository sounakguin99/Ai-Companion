import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import { EdgeTTS } from "node-edge-tts";

// Voice mapping for different languages
const VOICE_MAP: Record<string, string> = {
  en: "en-US-JennyNeural",
  hi: "hi-IN-SwaraNeural",
  bn: "bn-IN-TanishaaNeural",
  ta: "ta-IN-PallaviNeural",
  te: "te-IN-ShrutiNeural",
  mr: "mr-IN-AarohiNeural",
  gu: "gu-IN-DhwaniNeural",
  kn: "kn-IN-SapnaNeural",
  ml: "ml-IN-SobhanaNeural",
  pa: "pa-IN-GurleenNeural",
  or: "or-IN-SubhasiniNeural",
  ur: "ur-IN-GulNeural",
  as: "en-US-JennyNeural",
  brx: "en-US-JennyNeural",
  doi: "hi-IN-SwaraNeural",
  kok: "en-US-JennyNeural",
  mai: "hi-IN-SwaraNeural",
  mni: "en-US-JennyNeural",
  ne: "ne-NP-HemkalaNeural",
  sa: "hi-IN-SwaraNeural",
  sat: "en-US-JennyNeural",
  sd: "en-US-JennyNeural",
  ks: "en-US-JennyNeural",
};

/**
 * Generate TTS audio for a text message
 */
export async function generateVoice(text: string, language: string = "en"): Promise<string> {
  const voice = VOICE_MAP[language] || VOICE_MAP["en"];
  const filename = `voice_${uuidv4()}.mp3`;
  const outputDir = path.join(__dirname, "../uploads/voices");

  // Ensure directory exists
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputPath = path.join(outputDir, filename);

  // Strip emojis and special characters that TTS can't pronounce
  const safeText = text.replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{200D}\u{20E3}\u{FE0F}]/gu, "").trim();

  if (!safeText) {
    throw new Error("No speakable text after stripping emojis");
  }

  const lang = voice.split("-").slice(0, 2).join("-");
  const tts = new EdgeTTS({
    voice: voice,
    lang: lang,
    outputFormat: "audio-24khz-48kbitrate-mono-mp3"
  });
  
  await tts.ttsPromise(safeText, outputPath);

  return `/uploads/voices/${filename}`;
}
