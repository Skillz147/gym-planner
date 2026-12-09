"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { MessageCircle, X } from "lucide-react";
import { TRAINER_QUICK_PROMPTS, ensureNotificationPermission } from "@/lib/buddy-client";
import { resolveTrainerName } from "@/lib/buddy-intro";
import { dicebearAvatarUrl } from "@/lib/avatar";
import { cn } from "@/lib/utils";
import { BuddyMark } from "./brand/buddy-mark";
import { GymPlannerMark } from "./brand/gym-planner-mark";
import { NotConfigured } from "./ui/not-configured";
import { useApp } from "./providers/app-provider";
import { useBuddyChat } from "./providers/buddy-chat-provider";

export function BuddyChatPanel({
  compact = false,
  onClose,
}: {
  compact?: boolean;
  onClose?: () => void;
}) {
  const { guest, flags } = useApp();
  const { messages, streaming, actionNotes, send, setViewing, ready } =
    useBuddyChat();
  const [input, setInput] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  const name =
    guest?.buddyProfile?.preferred_name?.trim() ||
    guest?.profile.display_name ||
    "Athlete";
  const trainerName = resolveTrainerName(guest?.buddyProfile);
  const userAvatar = dicebearAvatarUrl(name, { size: 64 });

  useEffect(() => {
    setViewing(true);
    return () => setViewing(false);
  }, [setViewing]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, streaming]);

  async function onSend(text?: string) {
    const value = (text ?? input).trim();
    if (!value) return;
    setInput("");
    await send(value);
  }

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", compact && "h-full")}>
      <header className="flex shrink-0 items-center justify-between gap-3 pb-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <BuddyMark className="h-6 w-6" title={trainerName} />
          </div>
          <div className="min-w-0">
            <p className="font-display text-lg font-bold tracking-tight">
              {trainerName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {streaming ? "Typing…" : "Your trainer"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground"
            onClick={() => void ensureNotificationPermission()}
          >
            Alerts
          </button>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </header>

      {!flags.ollama && (
        <NotConfigured
          className="mb-2 shrink-0"
          title="Trainer AI is unavailable"
          description={`You can still schedule and log. ${trainerName} needs AI to coach.`}
        />
      )}

      <div className="mb-2 flex shrink-0 gap-2 overflow-x-auto pb-1">
        {TRAINER_QUICK_PROMPTS.map((q) => (
          <button
            key={q.id}
            type="button"
            disabled={!flags.ollama || streaming}
            onClick={() => void onSend(q.prompt)}
            className="shrink-0 rounded-full border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      <div
        ref={scroller}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain rounded-3xl border border-border/80 bg-card/50 px-3 py-3"
      >
        {!ready ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            Loading chat…
          </p>
        ) : (
          messages
            .filter(
              (m) =>
                !(
                  streaming &&
                  m.role === "assistant" &&
                  !m.content &&
                  m.id === messages[messages.length - 1]?.id
                ),
            )
            .map((m) => {
              const mine = m.role === "user";
              return (
                <div
                  key={m.id}
                  className={cn(
                    "flex items-end gap-2",
                    mine ? "flex-row-reverse" : "flex-row",
                  )}
                >
                  {mine ? (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10">
                      <Image
                        src={userAvatar}
                        alt=""
                        width={32}
                        height={32}
                        className="h-8 w-8 object-cover"
                        unoptimized
                      />
                    </div>
                  ) : null}
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed",
                      mine
                        ? "rounded-br-md bg-primary text-primary-foreground"
                        : "rounded-bl-md bg-muted text-foreground",
                    )}
                  >
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  </div>
                </div>
              );
            })
        )}

        {streaming &&
          (!messages.length ||
            messages[messages.length - 1]?.role === "user" ||
            !messages[messages.length - 1]?.content) && <TypingRow />}

        {actionNotes.length > 0 && (
          <ul className="rounded-2xl border border-primary/25 bg-primary/10 px-3 py-2 text-xs">
            {actionNotes.map((n) => (
              <li key={n}>• {n}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 bg-background pt-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-background">
          <GymPlannerMark className="h-5 w-5" />
        </div>
        <input
          className="min-w-0 flex-1 rounded-2xl border border-border bg-background px-3 py-2.5 text-base"
          placeholder={
            flags.ollama ? `Message ${trainerName}…` : `${trainerName} unavailable`
          }
          disabled={!flags.ollama || streaming}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void onSend();
            }
          }}
        />
        <button
          type="button"
          disabled={!flags.ollama || streaming || !input.trim()}
          onClick={() => void onSend()}
          className="rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  );
}

function TypingRow() {
  return (
    <div className="flex items-end gap-2">
      <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-muted px-3 py-2.5">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:0ms]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:120ms]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:240ms]" />
      </div>
    </div>
  );
}

const OPEN_TRAINER_FLAG = "gym-planner-open-trainer";
const OPEN_TRAINER_PROMPT = "gym-planner-open-trainer-prompt";
const OPEN_TRAINER_EVENT = "gym-planner-open-trainer";

/** Open floating trainer; optional prompt auto-sends once. */
export function requestOpenTrainerChat(prompt?: string) {
  const trimmed = prompt?.trim() || "";
  try {
    sessionStorage.setItem(OPEN_TRAINER_FLAG, "1");
    if (trimmed) {
      sessionStorage.setItem(OPEN_TRAINER_PROMPT, trimmed);
    } else {
      sessionStorage.removeItem(OPEN_TRAINER_PROMPT);
    }
  } catch {
    /* ignore */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(OPEN_TRAINER_EVENT, {
        detail: { prompt: trimmed || null },
      }),
    );
  }
}

/** Floating trainer chat — primary entry (no nav tab). */
export function BuddyWidget() {
  const { streaming, unread, widgetOpen, setWidgetOpen, clearUnread, send } =
    useBuddyChat();

  useEffect(() => {
    function openWithPrompt(prompt: string | null) {
      try {
        sessionStorage.removeItem(OPEN_TRAINER_FLAG);
        sessionStorage.removeItem(OPEN_TRAINER_PROMPT);
      } catch {
        /* ignore */
      }
      clearUnread();
      setWidgetOpen(true);
      if (prompt) {
        // Let the sheet unmount / chat panel mount first
        window.setTimeout(() => {
          void send(prompt);
        }, 80);
      }
    }

    function onOpenEvent(e: Event) {
      const detail = (e as CustomEvent<{ prompt: string | null }>).detail;
      openWithPrompt(detail?.prompt ?? null);
    }

    window.addEventListener(OPEN_TRAINER_EVENT, onOpenEvent);

    try {
      if (sessionStorage.getItem(OPEN_TRAINER_FLAG) === "1") {
        const prompt = sessionStorage.getItem(OPEN_TRAINER_PROMPT);
        openWithPrompt(prompt);
      }
    } catch {
      /* ignore */
    }

    return () => {
      window.removeEventListener(OPEN_TRAINER_EVENT, onOpenEvent);
    };
  }, [clearUnread, setWidgetOpen, send]);

  return (
    <>
      {widgetOpen && (
        <div className="fixed inset-0 z-50 mx-auto w-full max-w-lg">
          <button
            type="button"
            className="absolute inset-0 bg-black/45"
            aria-label="Close chat"
            onClick={() => setWidgetOpen(false)}
          />
          <section className="absolute inset-x-0 bottom-0 z-20 flex h-[min(88dvh,720px)] w-full flex-col rounded-t-[1.75rem] bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-18px_50px_rgba(0,0,0,0.55)]">
            <BuddyChatPanel
              compact
              onClose={() => setWidgetOpen(false)}
            />
          </section>
        </div>
      )}

      {!widgetOpen && (
        <button
          type="button"
          onClick={() => {
            clearUnread();
            setWidgetOpen(true);
          }}
          className={cn(
            "fixed bottom-[4.75rem] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 transition-transform hover:scale-105",
            streaming &&
              "ring-2 ring-primary/40 ring-offset-2 ring-offset-background",
          )}
          aria-label="Open trainer chat"
        >
          {streaming ? (
            <MessageCircle className="h-6 w-6 animate-pulse" />
          ) : (
            <BuddyMark className="h-7 w-7" variant="mono" />
          )}
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      )}
    </>
  );
}
