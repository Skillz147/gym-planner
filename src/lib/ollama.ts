import {
  getOllamaBaseUrl,
  getServerEnv,
  isOllamaConfigured,
} from "@/lib/env";
import { readFileSync } from "fs";
import path from "path";

export function loadBuddySystemPrompt(): string {
  try {
    const p = path.join(process.cwd(), "ollama", "buddy-system-prompt.txt");
    return readFileSync(p, "utf-8");
  } catch {
    return "You are a supportive, evidence-based gym buddy. Prioritize safety, progressive overload, and realistic scheduling.";
  }
}

function ollamaHeaders(): Record<string, string> {
  const env = getServerEnv();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (env.OLLAMA_API_KEY) headers.Authorization = `Bearer ${env.OLLAMA_API_KEY}`;
  return headers;
}

export async function ollamaChatStream(
  messages: { role: string; content: string }[],
  options?: { model?: string },
): Promise<Response> {
  if (!isOllamaConfigured()) {
    return new Response("Ollama AI is not configured. Add OLLAMA_API_KEY for Ollama Cloud.", {
      status: 503,
    });
  }
  const env = getServerEnv();
  const model = options?.model ?? env.OLLAMA_MODEL ?? "gpt-oss:20b";
  const base = getOllamaBaseUrl();

  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: ollamaHeaders(),
    body: JSON.stringify({ model, messages, stream: true }),
  });
  return res;
}

export async function ollamaVisionIdentify(
  imageBase64: string,
  prompt: string,
): Promise<string> {
  if (!isOllamaConfigured()) {
    throw new Error("Ollama vision is not configured. Add OLLAMA_API_KEY for Ollama Cloud.");
  }
  const env = getServerEnv();
  const model = env.OLLAMA_VISION_MODEL ?? "llava";
  const base = getOllamaBaseUrl();

  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: ollamaHeaders(),
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt, images: [imageBase64] }],
      stream: false,
    }),
  });
  if (!res.ok) throw new Error(await res.text());
  const json = (await res.json()) as { message?: { content?: string } };
  return json.message?.content ?? "";
}