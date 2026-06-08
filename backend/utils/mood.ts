export default function detectMood(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("sad") || text.includes("depressed")) {
    return "sad";
  }
  if (text.includes("happy") || text.includes("excited")) {
    return "happy";
  }
  if (text.includes("angry")) {
    return "angry";
  }
  return "normal";
}
