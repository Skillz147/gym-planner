import {
  getOllamaBaseUrl,
  getServerEnv,
  isOllamaConfigured,
  isSelfHostedOllama,
} from "@/lib/env.server";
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

function cloudUnavailable(detail: string): Response {
  console.error("[ollama]", detail);
  return new Response(
    "Your trainer can't reach Ollama Cloud right now. Check OLLAMA_API_KEY and try again.",
    { status: 503 },
  );
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchOllama(
  pathSuffix: string,
  body: Record<string, unknown>,
): Promise<Response> {
  const base = getOllamaBaseUrl();
  const url = `${base}${pathSuffix}`;
  let lastError = "";

  // Retry transient connect timeouts to ollama.com (Node/undici default connect is ~10s).
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: ollamaHeaders(),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90_000),
      });
      return res;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const cause =
        err instanceof Error && err.cause instanceof Error
          ? `${(err.cause as Error & { code?: string }).code ?? err.cause.name}: ${err.cause.message}`
          : "";
      lastError = `${message}${cause ? ` [${cause}]` : ""}`;
      console.warn(`[ollama] attempt ${attempt}/3 failed: ${lastError}`);
      if (attempt < 3) await sleep(700 * attempt);
    }
  }

  return cloudUnavailable(`Ollama Cloud request failed (${url}): ${lastError}`);
}

export async function ollamaChatStream(
  messages: { role: string; content: string }[],
  options?: { model?: string },
): Promise<Response> {
  if (!isOllamaConfigured()) {
    return new Response(
      "Trainer AI is not configured. Set OLLAMA_API_KEY at https://ollama.com/settings/keys and restart the app.",
      { status: 503 },
    );
  }

  const env = getServerEnv();
  const base = getOllamaBaseUrl();
  if (!env.OLLAMA_API_KEY && !isSelfHostedOllama(base)) {
    return new Response(
      "Missing OLLAMA_API_KEY. Create one at https://ollama.com/settings/keys and restart npm run dev.",
      { status: 503 },
    );
  }

  const model = options?.model ?? env.OLLAMA_MODEL ?? "gpt-oss:20b";
  return fetchOllama("/api/chat", { model, messages, stream: true });
}

export async function ollamaVisionIdentify(
  imageBase64: string,
  prompt: string,
): Promise<string> {
  if (!isOllamaConfigured()) {
    throw new Error("Ollama vision is not configured. Set OLLAMA_API_KEY for Ollama Cloud.");
  }
  const env = getServerEnv();
  const model = env.OLLAMA_VISION_MODEL ?? "llava";

  const res = await fetchOllama("/api/chat", {
    model,
    messages: [{ role: "user", content: prompt, images: [imageBase64] }],
    stream: false,
  });
  if (!res.ok) throw new Error(await res.text());
  const json = (await res.json()) as { message?: { content?: string } };
  return json.message?.content ?? "";
}
/** Non-streaming JSON completion (structured planners). Throws on failure. */
export async function ollamaChatJson(
  messages: { role: string; content: string }[],
  options?: { model?: string; temperature?: number; expectKey?: string; numPredict?: number },
): Promise<string> {
  if (!isOllamaConfigured()) throw new Error("ai-unavailable");
  const expectKey = options?.expectKey ?? "days";
  const env = getServerEnv();
  const model = options?.model ?? env.OLLAMA_MODEL ?? "gpt-oss:20b";
  const attempts: Record<string, unknown>[] = [
    { format: "json", ...(/gpt-oss/i.test(model) ? { think: "low" } : {}) },
    {},
  ];
  let lastError = "ai-empty";
  let thinkingFallback: string | null = null;
  for (const extra of attempts) {
    const res = await fetchOllama("/api/chat", {
      model,
      messages,
      stream: false,
      options: {
        temperature: options?.temperature ?? 0.6,
        ...(options?.numPredict ? { num_predict: options.numPredict } : {}),
      },
      ...extra,
    });
    if (!res.ok) {
      lastError = `ai-status-${res.status}: ${(await res.text()).slice(0, 200)}`;
      continue;
    }
    const json = (await res.json()) as {
      message?: { content?: string; thinking?: string };
      done_reason?: string;
    };
    const content = json.message?.content ?? "";
    if (json.done_reason === "length") {
      console.warn("[ollama] reply hit the length limit", content.length);
    }
    if (content.includes("{")) return content;
    const thinking = json.message?.thinking ?? "";
    // Reasoning text often holds drafts + prose; only use it if a clean
    // answer never arrives.
    if (thinking.includes(`"${expectKey}"`)) thinkingFallback ??= thinking;
    lastError = `ai-no-json (${json.done_reason ?? "?"}): ${content.slice(0, 160)} | thinking: ${thinking.slice(0, 120)}`;
    console.warn("[ollama]", lastError);
  }
  if (thinkingFallback) return thinkingFallback;
  throw new Error(lastError);
}
