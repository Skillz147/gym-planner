"use client";

import { computeNutritionTargets } from "@/lib/nutrition/targets";
import { trainingContextForBuddy } from "@/lib/training/buddy-context";
import { dietInputsFromStore } from "@/lib/guest/repository";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { stripBuddyActions } from "@/lib/buddy-actions";
import { parseQuickIntent } from "@/lib/training/quick-session";
import { accessFromText, placeInText } from "@/lib/training/places";
import { announceQuickSession } from "@/lib/training/client";
import {
  applyBuddyActions,
  syncBuddyNudgesToServiceWorker,
  trainerOpener,
} from "@/lib/buddy-client";
import {
  loadBuddyChatHistory,
  newChatMessage,
  saveBuddyChatHistory,
  type BuddyChatMessage,
} from "@/lib/buddy-chat-store";
import { buildCheckInSnapshot } from "@/lib/check-in";
import { formatCheckInContextForBuddy } from "@/lib/buddy-check-in-context";
import {
  buildTrainingJourney,
  formatJourneyForBuddy,
} from "@/lib/training-journey";
import { countryFoodHint, countryLabel } from "@/lib/countries";
import { formatInTimezone } from "@/lib/timezone";
import { useApp } from "./app-provider";

type BuddyChatContextValue = {
  messages: BuddyChatMessage[];
  streaming: boolean;
  actionNotes: string[];
  unread: number;
  widgetOpen: boolean;
  setWidgetOpen: (open: boolean) => void;
  setViewing: (viewing: boolean) => void;
  clearUnread: () => void;
  send: (text: string) => Promise<void>;
  ready: boolean;
};

const BuddyChatContext = createContext<BuddyChatContextValue | null>(null);

export function BuddyChatProvider({ children }: { children: React.ReactNode }) {
  const { guest, flags, user, refreshGuest } = useApp();
  const [messages, setMessages] = useState<BuddyChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [actionNotes, setActionNotes] = useState<string[]>([]);
  const [unread, setUnread] = useState(0);
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const streamingRef = useRef(false);
  const viewingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!guest) return;
      const history = await loadBuddyChatHistory();
      if (cancelled) return;
      if (history.length) {
        setMessages(history);
      } else {
        void syncBuddyNudgesToServiceWorker();
        const name =
          guest.buddyProfile?.preferred_name?.trim() ||
          guest.profile.display_name;
        const next = guest.sessions.find(
          (s) => s.status === "planned" && new Date(s.scheduled_at) > new Date(),
        );
        const checkSnap = buildCheckInSnapshot(
          guest.checkIn,
          guest.profile.timezone,
        );
        const opener = trainerOpener({
          motivation: {
            goal: guest.profile.goal,
            experience_level: guest.profile.experience_level,
            days_per_week: guest.profile.days_per_week,
            workoutsLogged: guest.workouts.length,
            sessionsCompleted: guest.sessions.filter(
              (s) => s.status === "completed",
            ).length,
            checkedToday: checkSnap.checkedToday,
            streakActive: checkSnap.streakActive,
            streak: checkSnap.streak,
            consecutive: checkSnap.consecutive,
            daysToKickstart: checkSnap.daysToKickstart,
          },
          displayName: name,
          planName: guest.plan?.name,
          nextSessionLabel: next
            ? formatInTimezone(next.scheduled_at, guest.profile.timezone)
            : null,
          coachingStyle: guest.buddyProfile?.coaching_style,
          accountability: guest.buddyProfile?.accountability,
          checkInStatus: checkSnap,
        });
        const seed = [newChatMessage("assistant", opener)];
        setMessages(seed);
        await saveBuddyChatHistory(seed);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [guest?.buddyProfile?.intro_completed_at]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ready || !messages.length) return;
    // Persist after stream settles / user sends
    if (streaming) return;
    void saveBuddyChatHistory(messages);
  }, [messages, ready, streaming]);

  const clearUnread = useCallback(() => {
    setUnread(0);
  }, []);

  const setViewing = useCallback((viewing: boolean) => {
    viewingRef.current = viewing;
    if (viewing) setUnread(0);
  }, []);

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || !flags.ollama || streamingRef.current || !guest) return;

      const userMsg = newChatMessage("user", content);
      let historySnapshot: BuddyChatMessage[] = [];
      setMessages((m) => {
        historySnapshot = [...m, userMsg];
        return historySnapshot;
      });
      setActionNotes([]);
      streamingRef.current = true;
      setStreaming(true);

      const checkInBlock = formatCheckInContextForBuddy(
        guest.checkIn,
        guest.profile.timezone,
      );

      const journey = buildTrainingJourney({
        profile: guest.profile,
        buddyProfile: guest.buddyProfile,
        checkIn: guest.checkIn,
        workouts: guest.workouts,
        plan: guest.plan,
        timezone: guest.profile.timezone,
        journeySync: guest.journeySync,
      });

      const localCountryDiet = {
        country: {
          code: guest.profile.country_code,
          name: countryLabel(guest.profile.country_code),
          food_hint: countryFoodHint(guest.profile.country_code),
        },
        dietPreferences: guest.dietPreferences ?? [],
        nutritionTargets:
          guest.dietPlan?.targets ??
          computeNutritionTargets(dietInputsFromStore(guest).profile),
        dietPlan: guest.dietPlan
          ? {
              title: guest.dietPlan.title,
              weekKey: guest.dietPlan.weekKey,
              days: guest.dietPlan.days.map((d) => ({
                day: d.label,
                training: d.training ?? false,
                kcal: d.totals?.kcal,
                protein_g: d.totals?.protein_g,
                meals: d.meals.map(
                  (m) =>
                    `${m.name}: ${m.items.join("; ")}${m.macros ? ` (${m.macros.kcal} kcal, ${m.macros.protein_g} g protein)` : ""}`,
                ),
              })),
            }
          : null,
        gyms: guest.gyms.map((g) => ({
          name: g.name,
          is_home: g.is_home,
          equipment: g.equipment
            .filter((e) => e.confirmed)
            .map((e) => ({
              name: e.name,
              category: e.category,
              equipment_tags: e.equipment_tags,
            })),
        })),
      };

      const training = trainingContextForBuddy(guest);
      const overlay = {
        ...localCountryDiet,
        training,
        buddyProfile: guest.buddyProfile,
      };
      const fullGuest = {
        profile: guest.profile,
        bodyMetrics: {
          height_cm: guest.profile.height_cm,
          weight_kg: guest.profile.weight_kg,
          age_years: guest.profile.age_years,
          sex: guest.profile.sex,
          injuries_limitations: guest.profile.injuries_limitations,
          units: guest.profile.units,
        },
        trainingJourney: JSON.parse(formatJourneyForBuddy(journey)),
        ...overlay,
        upcomingSessions: guest.sessions
          .filter((s) => s.status === "planned" && new Date(s.scheduled_at) > new Date())
          .slice(0, 6)
          .map((s) => ({ at: s.scheduled_at, minutes: s.duration_minutes })),
      };
      const fit = (obj: Record<string, unknown>) => {
        let text = JSON.stringify(obj);
        if (text.length > 23_000 && obj.dietPlan) {
          text = JSON.stringify({ ...obj, dietPlan: { title: guest.dietPlan?.title } });
        }
        if (text.length > 23_000) {
          text = JSON.stringify({ ...obj, dietPlan: null, gyms: [] });
        }
        return text.slice(0, 23_500);
      };
      const guestContext = !flags.supabase || !user ? fit(fullGuest) : fit(overlay);

      const next = guest.sessions.find(
        (s) => s.status === "planned" && new Date(s.scheduled_at) > new Date(),
      );

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: historySnapshot.map((m) => ({
              role: m.role,
              content: m.content,
            })),
            guestContext,
            checkInContext: checkInBlock,
          }),
        });

        if (!res.ok || !res.body) {
          const fail = newChatMessage(
            "assistant",
            "I'm offline for a moment. Try again shortly.",
          );
          setMessages((m) => [...m, fail]);
          if (!viewingRef.current) setUnread((u) => u + 1);
          return;
        }

        const assistantId = crypto.randomUUID();
        setMessages((m) => [
          ...m,
          { id: assistantId, role: "assistant", content: "", at: new Date().toISOString() },
        ]);

        const reader = res.body.getReader();
        let acc = "";
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value);
          for (const line of chunk.split("\n")) {
            if (!line.trim()) continue;
            try {
              const json = JSON.parse(line) as {
                message?: { content?: string };
              };
              acc += json.message?.content ?? "";
              const live = stripBuddyActions(acc).message;
              setMessages((m) =>
                m.map((row) =>
                  row.id === assistantId ? { ...row, content: live } : row,
                ),
              );
            } catch {
              /* ndjson partial */
            }
          }
        }

        const { message, actions } = stripBuddyActions(acc);
        // "Plan me a chest & shoulders session now, 45 min" — make sure it happens
        // even when the reply forgot the action.
        for (const a of actions) {
          if (a.type !== "quick_session" || a.place || a.equipment_access || a.equipment_tags?.length) continue;
          const place = placeInText(guest, content);
          if (place) a.place = place.name;
          else a.equipment_access = accessFromText(content) ?? undefined;
        }
        if (!actions.some((a) => a.type === "quick_session")) {
          const intent = parseQuickIntent(content);
          if (intent) {
            const place = placeInText(guest, content);
            actions.push({
              type: "quick_session",
              focus: intent.focus,
              minutes: intent.minutes ?? undefined,
              partner: intent.partner,
              place: place?.name,
              equipment_access: place ? undefined : accessFromText(content) ?? undefined,
            });
          }
        }
        setMessages((m) =>
          m.map((row) =>
            row.id === assistantId ? { ...row, content: message } : row,
          ),
        );

        if (actions.length) {
          const result = await applyBuddyActions(actions, {
            nextSessionAt: next?.scheduled_at ?? null,
            travelMinutes: guest.profile.travel_minutes,
            trainerName: guest.buddyProfile?.trainer_name,
          });
          setActionNotes(result.notes);
          if (result.needsRefresh) await refreshGuest();
          if (result.quickReady) {
            setWidgetOpen(false);
            announceQuickSession({ open: "gym" });
          }
        }

        if (!viewingRef.current) setUnread((u) => u + 1);
      } catch {
        const fail = newChatMessage(
          "assistant",
          "Something went wrong on my end. Send that again.",
        );
        setMessages((m) => [...m, fail]);
        if (!viewingRef.current) setUnread((u) => u + 1);
      } finally {
        streamingRef.current = false;
        setStreaming(false);
      }
    },
    [flags.ollama, flags.supabase, guest, user, refreshGuest],
  );

  const value = useMemo(
    () => ({
      messages,
      streaming,
      actionNotes,
      unread,
      widgetOpen,
      setWidgetOpen,
      setViewing,
      clearUnread,
      send,
      ready,
    }),
    [
      messages,
      streaming,
      actionNotes,
      unread,
      widgetOpen,
      setViewing,
      clearUnread,
      send,
      ready,
    ],
  );

  return (
    <BuddyChatContext.Provider value={value}>
      {children}
    </BuddyChatContext.Provider>
  );
}

export function useBuddyChat() {
  const ctx = useContext(BuddyChatContext);
  if (!ctx) throw new Error("useBuddyChat requires BuddyChatProvider");
  return ctx;
}
