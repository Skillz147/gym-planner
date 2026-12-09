import { idbGet, idbSet } from "@/lib/guest/idb";

export type BuddyChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  at: string;
};

const HISTORY_KEY = "buddy-chat-history";
const MAX_MESSAGES = 80;

export async function loadBuddyChatHistory(): Promise<BuddyChatMessage[]> {
  const rows = await idbGet<BuddyChatMessage[]>(HISTORY_KEY);
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (m) =>
      m &&
      (m.role === "user" || m.role === "assistant") &&
      typeof m.content === "string",
  );
}

export async function saveBuddyChatHistory(
  messages: BuddyChatMessage[],
): Promise<void> {
  const trimmed = messages.slice(-MAX_MESSAGES).map((m) => ({
    ...m,
    // Don't persist empty streaming stubs
    content: m.content,
  }));
  await idbSet(HISTORY_KEY, trimmed);
}

export function newChatMessage(
  role: BuddyChatMessage["role"],
  content: string,
): BuddyChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    at: new Date().toISOString(),
  };
}
