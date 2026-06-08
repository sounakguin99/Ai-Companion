import axios from "axios";
import fs from "fs";
import path from "path";

// Load the girlfriend prompt
const girlfriendPrompt = fs.readFileSync(
  path.join(__dirname, "../../prompts/girlfriendPrompt.txt"),
  "utf-8"
);

// Language name mapping for system prompt context
const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  as: "Assamese",
  bn: "Bengali",
  brx: "Bodo",
  doi: "Dogri",
  gu: "Gujarati",
  hi: "Hindi",
  kn: "Kannada",
  ks: "Kashmiri",
  kok: "Konkani",
  mai: "Maithili",
  ml: "Malayalam",
  mni: "Manipuri",
  mr: "Marathi",
  ne: "Nepali",
  or: "Odia",
  pa: "Punjabi",
  sa: "Sanskrit",
  sat: "Santali",
  sd: "Sindhi",
  ta: "Tamil",
  te: "Telugu",
  ur: "Urdu",
};

/**
 * Generate AI reply with conversation history and language support
 */
export default async function generateReply(userMessage: string, conversationHistory: any[] = [], language: string = "en", mood: string = "normal"): Promise<string> {
  const langName = LANGUAGE_NAMES[language] || "English";

  let systemPrompt = girlfriendPrompt;

  // Add language instruction
  if (language !== "en") {
    systemPrompt += `\n\nLANGUAGE INSTRUCTION:\n- The user wants to chat in ${langName}.\n- You MUST reply ONLY in ${langName} script/language.\n- Use natural ${langName} texting style.\n- If user sends message in ${langName}, reply in ${langName}.\n- Mix some English words naturally if that's how people text in ${langName}.`;
  }

  // Add mood context
  if (mood && mood !== "normal") {
    systemPrompt += `\n\nCURRENT MOOD: The user seems ${mood} right now. Adjust your tone accordingly.`;
  }

  // Build messages array with history
  const messages: any[] = [
    { role: "system", content: systemPrompt }
  ];

  // Add conversation history (last 20 messages for context)
  const recentHistory = conversationHistory.slice(-20);
  for (const msg of recentHistory) {
    messages.push({
      role: msg.role === "user" ? "user" : "assistant",
      content: msg.content || "[shared an image]"
    });
  }

  // Add current message
  messages.push({ role: "user", content: userMessage });

  const response = await axios.post(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      model: "deepseek/deepseek-chat",
      messages,
      max_tokens: 1000,
      temperature: 0.85,
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
    }
  );

  return response.data.choices[0].message.content;
}
