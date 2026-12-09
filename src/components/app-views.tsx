"use client";

import { useMemo, useState } from "react";
import {
  Bot,
  Calendar,
  ClipboardList,
  Home,
  Settings,
  Wrench,
} from "lucide-react";
import { OnboardingWizard } from "./onboarding-wizard";
import { AppLoading } from "./brand/app-loading";
import { GymPlannerLogo } from "./brand/gym-planner-logo";
import { useApp } from "./providers/app-provider";
import { NotConfigured } from "./ui/not-configured";
import { cn } from "@/lib/utils";
import { formatInTimezone } from "@/lib/timezone";
import {
  addGuestEquipment,
  addGuestWorkout,
  upsertGuestSession,
} from "@/lib/guest/repository";
import type { GuestWorkoutSession } from "@/lib/guest/types";
import { progressionSuggestion } from "@/lib/plan-generator";

type Tab = "home" | "schedule" | "log" | "equipment" | "buddy" | "settings";

export function AppViews() {
  const { guest, loading, flags, refreshGuest, setGuest } = useApp();
  const [tab, setTab] = useState<Tab>("home");

  if (loading || !guest) {
    return <AppLoading />;
  }

  if (!guest.profile.onboarding_completed_at) {
    return <OnboardingWizard onDone={() => void refreshGuest()} />;
  }

  return (
  <div className="flex flex-1 flex-col pb-20">
    <div className="flex-1 overflow-y-auto">
      {tab === "home" && <HomeView guest={guest} />}
      {tab === "schedule" && (
        <ScheduleView guest={guest} onRefresh={refreshGuest} />
      )}
      {tab === "log" && <LogView guest={guest} onRefresh={refreshGuest} />}
      {tab === "equipment" && (
        <EquipmentView guest={guest} flags={flags} onRefresh={refreshGuest} />
      )}
      {tab === "buddy" && <BuddyView />}
      {tab === "settings" && <SettingsView flags={flags} guest={guest} setGuest={setGuest} />}
    </div>
    <nav className="fixed bottom-0 left-0 right-0 border-t border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-lg">
        {(
          [
            ["home", "Home", Home],
            ["schedule", "Schedule", Calendar],
            ["log", "Log", ClipboardList],
            ["equipment", "Gear", Wrench],
            ["buddy", "Buddy", Bot],
            ["settings", "Settings", Settings],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px]",
              tab === id ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="h-5 w-5" />
            {label}
          </button>
        ))}
      </div>
    </nav>
  </div>
  );
}

function HomeView({ guest }: { guest: NonNullable<ReturnType<typeof useApp>["guest"]> }) {
  const plan = guest.plan;
  const next = guest.sessions.find(
    (s) => s.status === "planned" && new Date(s.scheduled_at) > new Date(),
  );
  return (
    <div className="px-4 py-6 space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Welcome back</p>
        <h2 className="text-2xl font-bold">{guest.profile.display_name}</h2>
      </div>
      {plan && (
        <section className="rounded-2xl border border-border bg-card p-4">
          <h3 className="font-semibold">{plan.name}</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {plan.days.map((d) => (
              <li key={d.id} className="flex justify-between">
                <span>{d.label}</span>
                <span className="text-muted-foreground">{d.focus}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="rounded-2xl border border-border bg-gradient-to-br from-primary/15 to-transparent p-4">
        <h3 className="font-semibold">Next session</h3>
        {next ? (
          <p className="mt-2 text-sm">
            {formatInTimezone(next.scheduled_at, guest.profile.timezone)}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            No upcoming sessions — add one in Schedule.
          </p>
        )}
      </section>
    </div>
  );
}

function ScheduleView({
  guest,
  onRefresh,
}: {
  guest: NonNullable<ReturnType<typeof useApp>["guest"]>;
  onRefresh: () => Promise<void>;
}) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("06:30");

  async function addSession() {
    if (!date) return;
    const { localDateTimeToUtc } = await import("@/lib/timezone");
    const scheduled_at = localDateTimeToUtc(date, time, guest.profile.timezone).toISOString();
    const day = guest.plan?.days[0];
    await upsertGuestSession({
      user_plan_day_id: day?.id ?? null,
      scheduled_at,
      duration_minutes: guest.profile.session_length_minutes ?? 45,
      status: "planned",
      is_rest_day: false,
      is_one_off: true,
      recurrence: null,
    });
    await syncLocalReminders();
    await onRefresh();
  }

  return (
    <div className="px-4 py-6 space-y-4">
      <h2 className="text-xl font-bold">Schedule</h2>
      <button
        type="button"
        className="text-xs text-primary underline"
        onClick={() => void registerLocalNotifications()}
      >
        Enable on-device reminders
      </button>
      <div className="grid gap-3 rounded-2xl border border-border p-4">
        <input
          type="date"
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <input
          type="time"
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        <button
          type="button"
          onClick={() => void addSession()}
          className="rounded-xl bg-primary py-2 text-sm font-medium text-primary-foreground"
        >
          Add session
        </button>
      </div>
      <ul className="space-y-2">
        {guest.sessions.map((s) => (
          <li key={s.id} className="rounded-xl border border-border px-3 py-2 text-sm">
            {formatInTimezone(s.scheduled_at, guest.profile.timezone)} — {s.status}
          </li>
        ))}
      </ul>
    </div>
  );
}

function LogView({
  guest,
  onRefresh,
}: {
  guest: NonNullable<ReturnType<typeof useApp>["guest"]>;
  onRefresh: () => Promise<void>;
}) {
  const day = guest.plan?.days[0];
  const ex = day?.exercises[0];
  const exercise = guest.exercises.find((e) => e.id === ex?.exercise_id);
  const [weight, setWeight] = useState(20);
  const [reps, setReps] = useState(10);

  const suggestion = useMemo(
    () =>
      ex
        ? progressionSuggestion({
            lastWeightKg: weight,
            lastReps: reps,
            repsMax: ex.reps_max,
            repsMin: ex.reps_min,
          })
        : null,
    [ex, weight, reps],
  );

  async function saveSet() {
    if (!ex || !day) return;
    const workout: GuestWorkoutSession = {
      id: crypto.randomUUID(),
      user_plan_day_id: day.id,
      scheduled_session_id: null,
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      sets: [
        {
          id: crypto.randomUUID(),
          exercise_id: ex.exercise_id,
          set_number: 1,
          reps,
          weight_kg: weight,
        },
      ],
    };
    await addGuestWorkout(workout);
    await onRefresh();
  }

  return (
    <div className="px-4 py-6 space-y-4">
      <h2 className="text-xl font-bold">Workout log</h2>
      {exercise && ex ? (
        <>
          <p className="text-sm font-medium">{exercise.name}</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs">
              Weight (kg)
              <input
                type="number"
                className="mt-1 w-full rounded-lg border border-border px-2 py-2"
                value={weight}
                onChange={(e) => setWeight(Number(e.target.value))}
              />
            </label>
            <label className="text-xs">
              Reps
              <input
                type="number"
                className="mt-1 w-full rounded-lg border border-border px-2 py-2"
                value={reps}
                onChange={(e) => setReps(Number(e.target.value))}
              />
            </label>
          </div>
          {suggestion && (
            <p className="text-sm text-muted-foreground">{suggestion.note}</p>
          )}
          <button
            type="button"
            onClick={() => void saveSet()}
            className="w-full rounded-xl bg-primary py-2 text-sm font-medium text-primary-foreground"
          >
            Log set
          </button>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Complete onboarding to log workouts.</p>
      )}
      <ul className="space-y-2 pt-4">
        {guest.workouts.map((w) => (
          <li key={w.id} className="text-xs text-muted-foreground">
            {new Date(w.started_at).toLocaleString()} — {w.sets.length} set(s)
          </li>
        ))}
      </ul>
    </div>
  );
}

function EquipmentView({
  guest,
  flags,
  onRefresh,
}: {
  guest: NonNullable<ReturnType<typeof useApp>["guest"]>;
  flags: ReturnType<typeof useApp>["flags"];
  onRefresh: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function addManual() {
    if (!name.trim()) return;
    let photoDataUrl: string | null = null;
    if (file) {
      photoDataUrl = await readFileAsDataUrl(file);
    }
    await addGuestEquipment({
      name: name.trim(),
      category: "general",
      equipment_tags: ["bodyweight"],
      confirmed: true,
      photoDataUrl,
    });
    setName("");
    setFile(null);
    await onRefresh();
  }

  async function identifyWithAi() {
    if (!file || !flags.ollama) return;
    const form = new FormData();
    form.append("image", file);
    const res = await fetch("/api/equipment/identify", { method: "POST", body: form });
    if (res.ok) {
      const json = (await res.json()) as { suggestion?: { name?: string; equipment_tags?: string[] } };
      if (json.suggestion?.name) setName(json.suggestion.name);
    }
  }

  return (
    <div className="px-4 py-6 space-y-4">
      <h2 className="text-xl font-bold">Equipment</h2>
      {!flags.ollama && (
        <NotConfigured
          title="AI equipment snap not configured"
          description="Add OLLAMA_API_KEY (Ollama Cloud) or point OLLAMA_BASE_URL at self-hosted Ollama. You can still add gear manually below."
        />
      )}
      <input
        type="file"
        accept="image/*"
        capture="environment"
        className="text-sm"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
      />
      {flags.ollama && file && (
        <button
          type="button"
          className="text-sm text-primary underline"
          onClick={() => void identifyWithAi()}
        >
          Identify with vision AI
        </button>
      )}
      <input
        className="w-full rounded-lg border border-border px-3 py-2 text-sm"
        placeholder="Equipment name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button
        type="button"
        onClick={() => void addManual()}
        className="w-full rounded-xl bg-primary py-2 text-sm font-medium text-primary-foreground"
      >
        Save to inventory
      </button>
      <ul className="space-y-2">
        {guest.equipment.map((eq) => (
          <li key={eq.id} className="rounded-xl border border-border px-3 py-2 text-sm">
            {eq.name}
            {eq.photo_blob_id && guest.photoBlobs[eq.photo_blob_id] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={guest.photoBlobs[eq.photo_blob_id]}
                alt={eq.name}
                className="mt-2 h-24 rounded-lg object-cover"
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function BuddyView() {
  const { guest, flags, user } = useApp();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [streaming, setStreaming] = useState(false);

  async function send() {
    if (!input.trim() || !flags.ollama) return;
    const userMsg = { role: "user", content: input };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setStreaming(true);
    const guestContext =
      !flags.supabase || !user
        ? JSON.stringify(
            {
              profile: guest?.profile,
              plan: guest?.plan,
              equipment: guest?.equipment,
            },
            null,
            2,
          )
        : undefined;
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [...messages, userMsg], guestContext }),
    });
    if (!res.ok || !res.body) {
      const errText = await res.text();
      setMessages((m) => [...m, { role: "assistant", content: errText }]);
      setStreaming(false);
      return;
    }
    const reader = res.body.getReader();
    let acc = "";
    setMessages((m) => [...m, { role: "assistant", content: "" }]);
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      for (const line of chunk.split("\n")) {
        if (!line.trim()) continue;
        try {
          const json = JSON.parse(line) as { message?: { content?: string } };
          acc += json.message?.content ?? "";
          setMessages((m) => {
            const copy = [...m];
            copy[copy.length - 1] = { role: "assistant", content: acc };
            return copy;
          });
        } catch {
          /* ndjson partial */
        }
      }
    }
    setStreaming(false);
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col px-4 py-6">
      <h2 className="text-xl font-bold">AI gym buddy</h2>
      {!flags.ollama && (
        <NotConfigured
          className="mt-3"
          title="Buddy not configured yet"
          description="Set OLLAMA_API_KEY for Ollama Cloud (default base https://ollama.com) or OLLAMA_BASE_URL for self-hosted. Your plan and logs still work in guest mode."
        />
      )}
      <div className="mt-4 flex-1 space-y-3 overflow-y-auto rounded-2xl border border-border p-3">
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Ask about form, progression, or scheduling — grounded in your profile when signed in.
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={cn(
              "rounded-xl px-3 py-2 text-sm",
              m.role === "user" ? "bg-primary/15 ml-8" : "bg-muted mr-8",
            )}
          >
            {m.content}
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <input
          className="flex-1 rounded-xl border border-border px-3 py-2 text-sm"
          placeholder={flags.ollama ? "Message your buddy…" : "Configure Ollama to chat"}
          disabled={!flags.ollama || streaming}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void send()}
        />
        <button
          type="button"
          disabled={!flags.ollama || streaming}
          onClick={() => void send()}
          className="rounded-xl bg-primary px-4 text-sm text-primary-foreground disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  );
}

function SettingsView({
  flags,
  guest,
  setGuest,
}: {
  flags: ReturnType<typeof useApp>["flags"];
  guest: NonNullable<ReturnType<typeof useApp>["guest"]>;
  setGuest: (s: typeof guest) => Promise<void>;
}) {
  const { user } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");

  async function signUp() {
    const supabase = (await import("@/lib/supabase/client")).createClient();
    if (!supabase) return;
    const { error } = await supabase.auth.signUp({ email, password });
    setMsg(error?.message ?? "Check your email to confirm.");
  }

  async function signIn() {
    const supabase = (await import("@/lib/supabase/client")).createClient();
    if (!supabase) return;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setMsg(error.message);
      return;
    }
    if (data.user) {
      const { migrateGuestToSupabase } = await import("@/lib/guest/migrate-to-supabase");
      await migrateGuestToSupabase(supabase, data.user.id, guest);
      setMsg("Signed in — guest data migrated to your account.");
    }
  }

  async function testPush() {
    if (!flags.push) return;
    const res = await fetch("/api/push/test", { method: "POST" });
    setMsg(res.ok ? "Test push sent." : await res.text());
  }

  return (
    <div className="px-4 py-6 space-y-4">
      <h2 className="text-xl font-bold">Settings</h2>
      <button
        type="button"
        className="w-full rounded-xl border border-border py-2 text-sm"
        onClick={() => {
          const dark = document.documentElement.classList.toggle("dark");
          localStorage.setItem("theme", dark ? "dark" : "light");
        }}
      >
        Toggle light / dark theme
      </button>
      <label className="block text-sm">
        Timezone (IANA)
        <input
          className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
          value={guest.profile.timezone}
          onChange={(e) =>
            void setGuest({
              ...guest,
              profile: { ...guest.profile, timezone: e.target.value },
            })
          }
        />
      </label>
      {!flags.supabase && (
        <NotConfigured
          title="Cloud sync not configured"
          description="Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable accounts. Guest data stays in IndexedDB until then."
        />
      )}
      {flags.supabase && (
        <div className="space-y-2 rounded-2xl border border-border p-4">
          <GymPlannerLogo size="sm" variant="mono" className="mb-2" />
          <p className="text-sm font-medium">Account</p>
          <p className="text-xs text-muted-foreground">
            Sign in to sync your plan across devices.
          </p>
          <input
            className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="button" className="flex-1 rounded-lg border py-2 text-sm" onClick={() => void signIn()}>
              Sign in & migrate guest data
            </button>
            <button type="button" className="flex-1 rounded-lg bg-muted py-2 text-sm" onClick={() => void signUp()}>
              Sign up
            </button>
          </div>
        </div>
      )}
      <FeatureStatus flags={flags} />
      {flags.push && user && (
        <button
          type="button"
          onClick={() => void testPush()}
          className="w-full rounded-xl border border-border py-2 text-sm"
        >
          Send test server push
        </button>
      )}
      {!flags.push && (
        <NotConfigured
          title="Server push not configured"
          description="Guest mode uses on-device reminders via the service worker. Add VAPID keys for multi-device Web Push."
        />
      )}
      {msg && <p className="text-xs text-muted-foreground">{msg}</p>}
    </div>
  );
}

function FeatureStatus({ flags }: { flags: ReturnType<typeof useApp>["flags"] }) {
  const rows = [
    ["Supabase sync", flags.supabase],
    ["Ollama AI", flags.ollama],
    ["Server Web Push", flags.push],
  ];
  return (
    <ul className="rounded-2xl border border-border p-4 text-sm">
      {rows.map(([label, on]) => (
        <li key={String(label)} className="flex justify-between py-1">
          <span>{label}</span>
          <span className={on ? "text-emerald-600" : "text-muted-foreground"}>
            {on ? "Ready" : "Not configured"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

async function registerLocalNotifications() {
  if (!("Notification" in window)) return;
  await Notification.requestPermission();
  const reg = await navigator.serviceWorker.ready;
  reg.active?.postMessage({ type: "SYNC_REMINDERS" });
}

async function syncLocalReminders() {
  const { loadGuestStore } = await import("@/lib/guest/repository");
  const store = await loadGuestStore();
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  reg.active?.postMessage({
    type: "SCHEDULE_LOCAL",
    sessions: store.sessions.filter((s) => s.status === "planned"),
    timezone: store.profile.timezone,
    travel_minutes: store.profile.travel_minutes,
  });
}