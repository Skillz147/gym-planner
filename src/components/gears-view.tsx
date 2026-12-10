"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Camera,
  Check,
  ChevronRight,
  Home,
  ImagePlus,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Wrench,
} from "lucide-react";
import {
  EQUIPMENT_TAG_OPTIONS,
  formatEquipmentTag,
} from "@/lib/equipment-tags";
import {
  addGuestGym,
  addGymEquipment,
  deleteGuestGym,
  deleteGymEquipment,
  setDefaultGym,
  updateGuestGym,
  updateGymEquipment,
} from "@/lib/guest/repository";
import { placeSummary } from "@/lib/training/places";
import {
  EQUIPMENT_ACCESS,
  EQUIPMENT_ACCESS_LABELS,
  type EquipmentAccess,
} from "@/lib/training/types";
import { ChipGroup } from "./ui/chip-group";
import type { GuestEquipment, GuestGym, GuestStore } from "@/lib/guest/types";
import { compressImageFile, readFileAsDataUrl } from "@/lib/image-compress";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { SheetFrame } from "./sheet-frame";
import { SheetHeader } from "./sheet-header";
import { NotConfigured } from "./ui/not-configured";

type IdentifySuggestion = {
  name: string;
  category: string;
  equipment_tags: string[];
};

function SheetShell({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <SheetFrame open={open} onClose={onClose}>
      <SheetHeader
        icon={Wrench}
        title={title}
        subtitle={subtitle}
        onClose={onClose}
      />
      <div className="space-y-3 overflow-y-auto px-5 pb-5 pt-3">{children}</div>
    </SheetFrame>
  );
}

export function GearsView({
  guest,
  ollamaEnabled,
  onRefresh,
}: {
  guest: GuestStore;
  ollamaEnabled: boolean;
  onRefresh: () => Promise<void>;
}) {
  const [activeGymId, setActiveGymId] = useState<string | null>(null);
  const activeGym = useMemo(
    () => guest.gyms.find((g) => g.id === activeGymId) ?? null,
    [guest.gyms, activeGymId],
  );

  if (activeGym) {
    return (
      <GymDetailView
        gym={activeGym}
        photoBlobs={guest.photoBlobs}
        ollamaEnabled={ollamaEnabled}
        onBack={() => setActiveGymId(null)}
        onRefresh={onRefresh}
      />
    );
  }

  return (
    <GymListView
      gyms={guest.gyms}
      onOpen={setActiveGymId}
      onRefresh={onRefresh}
    />
  );
}

function GymListView({
  gyms,
  onOpen,
  onRefresh,
}: {
  gyms: GuestGym[];
  onOpen: (id: string) => void;
  onRefresh: () => Promise<void>;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<GuestGym | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirmRemoveGym() {
    if (!pendingDelete || busy) return;
    setBusy(true);
    try {
      await deleteGuestGym(pendingDelete.id);
      await onRefresh();
      setPendingDelete(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gp-page space-y-5 px-4 py-6 md:px-8 md:py-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Gears</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Places you train — your coach only plans moves you can do at each one.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add
        </button>
      </div>

      <section className="space-y-2">
        <h3 className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Places · {gyms.length}
        </h3>

        {gyms.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border px-4 py-10 text-center">
            <Building2 className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-display text-lg font-semibold">No gyms yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Start with home, a commercial gym, or a hotel setup.
            </p>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Add a gym
            </button>
          </div>
        ) : (
          <ul className="gp-desk-gym-list space-y-2 md:space-y-0">
            {gyms.map((gym) => (
              <li key={gym.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => onOpen(gym.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 text-left transition-colors hover:bg-muted/40 md:px-4 md:py-4"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    {gym.is_home ? (
                      <Home className="h-5 w-5" aria-hidden />
                    ) : (
                      <Building2 className="h-5 w-5" aria-hidden />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate font-semibold">
                      <span className="truncate">{gym.name}</span>
                      {gym.is_default ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                          <Star className="h-2.5 w-2.5" aria-hidden />
                          Default
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {placeSummary(gym)}
                      {gym.is_home ? " · Home" : ""}
                    </p>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${gym.name}`}
                  onClick={() => setPendingDelete(gym)}
                  className="rounded-2xl border border-border px-3 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AddGymSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onRefresh={onRefresh}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Remove gym?"
        body={
          pendingDelete
            ? `“${pendingDelete.name}” and all of its equipment will be deleted from this device. This can’t be undone.`
            : ""
        }
        confirmLabel="Remove gym"
        busy={busy}
        onCancel={() => {
          if (!busy) setPendingDelete(null);
        }}
        onConfirm={() => void confirmRemoveGym()}
      />
    </div>
  );
}

function AddGymSheet({
  open,
  onClose,
  onRefresh,
}: {
  open: boolean;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [isHome, setIsHome] = useState(false);
  const [base, setBase] = useState<EquipmentAccess | null>(null);
  const [makeDefault, setMakeDefault] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setIsHome(false);
    setBase(null);
    setMakeDefault(false);
  }, [open]);

  async function createGym() {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await addGuestGym({ name: name.trim(), is_home: isHome, base_access: base, make_default: makeDefault });
      await onRefresh();
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <SheetShell
      open={open}
      title="Add a gym"
      subtitle="A place you train — home, club, a friend's gym, hotel."
      onClose={onClose}
    >
      <label className="block text-sm">
        Gym name
        <input
          autoFocus
          className="mt-1.5 w-full rounded-2xl border border-border bg-background px-3 py-2.5 text-base text-foreground"
          placeholder="e.g. FitLife Downtown"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void createGym();
          }}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isHome}
          onChange={(e) => setIsHome(e.target.checked)}
          className="size-4 rounded border-border"
        />
        This is a home setup
      </label>
      <ChipGroup<EquipmentAccess>
        label="What's there? (optional)"
        hint="A starting point — scanned gear adds to it."
        options={EQUIPMENT_ACCESS.map((e) => ({ value: e, label: EQUIPMENT_ACCESS_LABELS[e].label }))}
        value={base ? [base] : []}
        onChange={(next) => setBase(next[next.length - 1] ?? null)}
        columns={2}
      />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={makeDefault}
          onChange={(e) => setMakeDefault(e.target.checked)}
          className="size-4 rounded border-border"
        />
        Plan my weekly program here
      </label>
      <button
        type="button"
        disabled={!name.trim() || busy}
        onClick={() => void createGym()}
        className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
      >
        Save gym
      </button>
    </SheetShell>
  );
}

function GymDetailView({
  gym,
  photoBlobs,
  ollamaEnabled,
  onBack,
  onRefresh,
}: {
  gym: GuestGym;
  photoBlobs: Record<string, string>;
  ollamaEnabled: boolean;
  onBack: () => void;
  onRefresh: () => Promise<void>;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<GuestEquipment | null>(null);
  const [pendingEqDelete, setPendingEqDelete] = useState<GuestEquipment | null>(
    null,
  );
  const [eqBusy, setEqBusy] = useState(false);

  function openAdd() {
    setEditing(null);
    setSheetOpen(true);
  }

  function openEdit(eq: GuestEquipment) {
    setEditing(eq);
    setSheetOpen(true);
  }

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
  }

  return (
    <div className="gp-page space-y-5 px-4 py-6 md:px-8 md:py-8">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onBack}
          className="mt-0.5 rounded-xl border border-border p-2 text-muted-foreground hover:bg-muted/40"
          aria-label="Back to gyms"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl font-bold tracking-tight">{gym.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Snap the gear here — your coach plans with exactly what this place has.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          <Camera className="h-4 w-4" aria-hidden />
          Add
        </button>
      </div>

      <PlaceSettings gym={gym} onRefresh={onRefresh} />

      {!ollamaEnabled && (
        <NotConfigured
          title="Photo identification is unavailable right now"
          description="You can still add equipment by name and tags."
        />
      )}

      <section className="space-y-2">
        <h3 className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Inventory · {gym.equipment.length}
        </h3>
        {gym.equipment.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border px-4 py-10 text-center">
            <Wrench className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-display text-lg font-semibold">Nothing logged yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add gear so Buddy knows what’s available here.
            </p>
            <button
              type="button"
              onClick={openAdd}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              <Camera className="h-4 w-4" aria-hidden />
              Add equipment
            </button>
          </div>
        ) : (
          <ul className="gp-desk-gym-list space-y-2 md:space-y-0">
            {gym.equipment.map((eq) => (
              <li
                key={eq.id}
                className="flex gap-3 rounded-2xl border border-border bg-card px-3 py-2.5 md:px-4 md:py-3"
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 gap-3 text-left"
                  onClick={() => openEdit(eq)}
                >
                  {eq.photo_blob_id && photoBlobs[eq.photo_blob_id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoBlobs[eq.photo_blob_id]}
                      alt={eq.name}
                      className="h-14 w-14 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                      <Wrench className="h-5 w-5" aria-hidden />
                    </div>
                  )}
                  <div className="min-w-0 self-center">
                    <p className="truncate text-sm font-semibold">{eq.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {eq.category}
                      {eq.identified_by_ai ? " · AI" : ""}
                    </p>
                    {eq.equipment_tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {eq.equipment_tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                          >
                            {formatEquipmentTag(tag)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${eq.name}`}
                  className="self-center rounded-xl p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setPendingEqDelete(eq)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <EquipmentSheet
        open={sheetOpen}
        gymId={gym.id}
        existing={editing}
        ollamaEnabled={ollamaEnabled}
        onClose={closeSheet}
        onRefresh={onRefresh}
      />

      <ConfirmDialog
        open={Boolean(pendingEqDelete)}
        title="Remove equipment?"
        body={
          pendingEqDelete
            ? `“${pendingEqDelete.name}” will be removed from ${gym.name}. This can’t be undone.`
            : ""
        }
        confirmLabel="Remove"
        busy={eqBusy}
        onCancel={() => {
          if (!eqBusy) setPendingEqDelete(null);
        }}
        onConfirm={() => {
          if (!pendingEqDelete || eqBusy) return;
          void (async () => {
            setEqBusy(true);
            try {
              await deleteGymEquipment(gym.id, pendingEqDelete.id);
              await onRefresh();
              setPendingEqDelete(null);
            } finally {
              setEqBusy(false);
            }
          })();
        }}
      />
    </div>
  );
}

function PlaceSettings({ gym, onRefresh }: { gym: GuestGym; onRefresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-3xl border border-border bg-card p-4">
      {gym.is_default ? (
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Star className="h-3.5 w-3.5" aria-hidden />
          Your weekly program is planned for this place
        </p>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => setDefaultGym(gym.id))}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary disabled:opacity-50"
        >
          <Star className="h-3.5 w-3.5" aria-hidden />
          Plan my weekly program here
        </button>
      )}
      <ChipGroup<EquipmentAccess>
        label="Base setup"
        hint="Optional — scanned gear below adds to it."
        options={EQUIPMENT_ACCESS.map((e) => ({ value: e, label: EQUIPMENT_ACCESS_LABELS[e].label }))}
        value={gym.base_access ? [gym.base_access] : []}
        onChange={(next) => void run(() => updateGuestGym(gym.id, { base_access: next[next.length - 1] ?? null }))}
        columns={2}
      />
    </section>
  );
}

function EquipmentSheet({
  open,
  gymId,
  existing,
  ollamaEnabled,
  onClose,
  onRefresh,
}: {
  open: boolean;
  gymId: string;
  existing: GuestEquipment | null;
  ollamaEnabled: boolean;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("general");
  const [tags, setTags] = useState<string[]>([]);
  const [identifiedByAi, setIdentifiedByAi] = useState(false);
  const [identifying, setIdentifying] = useState(false);
  const [identifyError, setIdentifyError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [extras, setExtras] = useState<(IdentifySuggestion & { on: boolean })[]>([]);

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setName(existing?.name ?? "");
    setCategory(existing?.category ?? "general");
    setTags(existing?.equipment_tags ?? []);
    setIdentifiedByAi(existing?.identified_by_ai ?? false);
    setIdentifying(false);
    setIdentifyError(null);
    setExtras([]);
  }, [open, existing]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function onPickFile(next: File | null) {
    setIdentifyError(null);
    if (preview) URL.revokeObjectURL(preview);
    if (!next) {
      setFile(null);
      setPreview(null);
      return;
    }

    let prepared = next;
    try {
      prepared = await compressImageFile(next);
    } catch {
      setIdentifyError("Couldn’t read that photo — try another image.");
      setFile(null);
      setPreview(null);
      return;
    }

    setFile(prepared);
    setPreview(URL.createObjectURL(prepared));

    if (!ollamaEnabled) return;
    setIdentifying(true);
    try {
      const form = new FormData();
      form.append("image", prepared);
      const res = await fetch("/api/equipment/identify", {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        setIdentifyError("Couldn’t identify this photo — edit fields manually.");
        return;
      }
      const json = (await res.json()) as {
        suggestion?: IdentifySuggestion;
        suggestions?: IdentifySuggestion[];
      };
      const suggestion = json.suggestions?.[0] ?? json.suggestion;
      setExtras((json.suggestions ?? []).slice(1).map((x) => ({ ...x, on: true })));
      if (!suggestion || (!suggestion.equipment_tags?.length && suggestion.name === "Unknown equipment")) {
        setIdentifyError("No clear match — correct the fields below.");
        return;
      }
      setName(suggestion.name);
      setCategory(suggestion.category || "general");
      setTags(suggestion.equipment_tags ?? []);
      setIdentifiedByAi(true);
    } catch {
      setIdentifyError("Couldn’t identify this photo — edit fields manually.");
    } finally {
      setIdentifying(false);
    }
  }

  function toggleTag(tag: string) {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  async function save() {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      if (existing) {
        await updateGymEquipment(gymId, existing.id, {
          name: name.trim(),
          category,
          equipment_tags: tags,
          identified_by_ai: identifiedByAi,
          confirmed: true,
        });
      } else {
        let photoDataUrl: string | null = null;
        if (file) photoDataUrl = await readFileAsDataUrl(file);
        await addGymEquipment(gymId, {
          name: name.trim(),
          category,
          equipment_tags: tags,
          identified_by_ai: identifiedByAi,
          confirmed: true,
          photoDataUrl,
        });
        for (const x of extras.filter((e) => e.on)) {
          await addGymEquipment(gymId, {
            name: x.name,
            category: x.category,
            equipment_tags: x.equipment_tags,
            identified_by_ai: true,
            confirmed: true,
          });
        }
      }
      await onRefresh();
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <SheetShell
      open={open}
      title={existing ? "Edit equipment" : "New equipment"}
      subtitle="Confirm what vision sees, then save to this gym."
      onClose={onClose}
    >
      {!existing && (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={cn(
              "relative flex w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed px-4 py-8 text-center",
              preview
                ? "border-primary/40 bg-background"
                : "border-primary/50 bg-primary/8 hover:bg-primary/12",
            )}
          >
            {preview ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt="Equipment preview"
                  className="absolute inset-0 h-full w-full object-cover opacity-35"
                />
                <div className="relative z-10 space-y-1">
                  <Camera className="mx-auto h-5 w-5 text-primary" aria-hidden />
                  <p className="text-sm font-semibold">
                    {identifying ? "Identifying…" : "Tap to change photo"}
                  </p>
                </div>
              </>
            ) : (
              <>
                <ImagePlus className="mb-2 h-7 w-7 text-primary" aria-hidden />
                <p className="font-display text-lg font-bold">Add a photo</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Vision names it — you can correct before saving.
                </p>
              </>
            )}
          </button>
        </>
      )}

      {identifying && (
        <p className="inline-flex items-center gap-1.5 text-xs text-primary">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          Reading the photo…
        </p>
      )}
      {identifyError && (
        <p className="text-xs text-amber-700 dark:text-amber-400">{identifyError}</p>
      )}
      {identifiedByAi && !identifying && !identifyError && (
        <p className="inline-flex items-center gap-1.5 text-xs text-primary">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          Here’s what it saw — correct anything that’s off
        </p>
      )}

      {extras.length > 0 && !existing ? (
        <div>
          <p className="text-sm">Also spotted</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {extras.map((x, i) => (
              <button
                key={`${x.name}-${i}`}
                type="button"
                aria-pressed={x.on}
                onClick={() =>
                  setExtras((prev) => prev.map((e, j) => (j === i ? { ...e, on: !e.on } : e)))
                }
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors",
                  x.on
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground",
                )}
              >
                {x.on && <Check className="h-3 w-3" aria-hidden />}
                {x.name}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">Ticked items are saved too.</p>
        </div>
      ) : null}

      <label className="block text-sm">
        Name
        <input
          className="mt-1.5 w-full rounded-2xl border border-border bg-background px-3 py-2.5 text-base text-foreground"
          placeholder={identifying ? "Identifying…" : "e.g. Adjustable dumbbells"}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>

      <label className="block text-sm">
        Category
        <input
          className="mt-1.5 w-full rounded-2xl border border-border bg-background px-3 py-2.5 text-base text-foreground"
          placeholder="free_weights, machines…"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        />
      </label>

      <div>
        <p className="text-sm">Tags</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {EQUIPMENT_TAG_OPTIONS.map((tag) => {
            const on = tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors",
                  on
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground",
                )}
              >
                {on && <Check className="h-3 w-3" aria-hidden />}
                {formatEquipmentTag(tag)}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        disabled={!name.trim() || busy || identifying}
        onClick={() => void save()}
        className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
      >
        {existing
          ? "Save changes"
          : extras.some((e) => e.on)
            ? `Save ${1 + extras.filter((e) => e.on).length} items`
            : "Save to gym"}
      </button>
    </SheetShell>
  );
}
