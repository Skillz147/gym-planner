import { NextResponse } from "next/server";
import {
  EQUIPMENT_TAG_OPTIONS,
  normalizeEquipmentCategory,
  normalizeEquipmentTags,
} from "@/lib/equipment-tags";
import { isOllamaConfigured } from "@/lib/env.server";
import { ollamaVisionIdentify } from "@/lib/ollama";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB after client compress
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const TAG_LIST = EQUIPMENT_TAG_OPTIONS.join(", ");

const PROMPT = `You are looking at a photo taken in a gym or home workout space.
List every distinct piece of training equipment you can clearly see (max 6), most prominent first.
Reply with JSON only (no markdown):
{"items":[{"name":"short human name, e.g. Dumbbell rack (5–30 kg)","category":"free_weights|machines|cardio|accessories|bodyweight|general","equipment_tags":["tag"]}]}
Use only these equipment_tags values: ${TAG_LIST}
Tag guide: dumbbells/dumbbell rack → dumbbell; barbell, plates, EZ bar → barbell; squat/power rack or cage → rack; flat/adjustable bench → bench; cable crossover, functional trainer, lat pulldown, cable row → cable_machine; leg press, chest press, leg curl/extension, pec deck and other pin-loaded machines → machine; smith machine → smith_machine; pull-up bar or power tower → pull_up_bar; dip station → dip_bars; hex bar → trap_bar; resistance bands → band; treadmill/bike/rower → cardio.
If nothing is clearly gym equipment, return {"items":[]}.`;

type RawItem = { name?: unknown; category?: unknown; equipment_tags?: unknown };

function cleanItems(parsed: unknown): { name: string; category: string; equipment_tags: string[] }[] {
  const obj = (parsed ?? {}) as { items?: unknown } & RawItem;
  const list: RawItem[] = Array.isArray(obj.items) ? (obj.items as RawItem[]) : obj.name ? [obj] : [];
  const out: { name: string; category: string; equipment_tags: string[] }[] = [];
  const seen = new Set<string>();
  for (const it of list.slice(0, 8)) {
    const name = typeof it.name === "string" && it.name.trim() ? it.name.trim().slice(0, 80) : "";
    let equipment_tags = normalizeEquipmentTags(it.equipment_tags);
    if (!equipment_tags.length && name) equipment_tags = normalizeEquipmentTags([name]);
    // A dumbbell / kettlebell / plate storage rack is not a squat rack.
    if (/(dumbbell|kettlebell|plate|weight)\s*(rack|stand|tree|holder|storage)/i.test(name) && !/(power|squat|half)\s*rack/i.test(name)) {
      equipment_tags = equipment_tags.filter((t) => t !== "rack");
    }
    if (!name && !equipment_tags.length) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name: name || "Gym equipment",
      category: normalizeEquipmentCategory(it.category),
      equipment_tags,
    });
  }
  return out.slice(0, 6);
}

export async function POST(request: Request) {
  if (!isOllamaConfigured()) {
    return NextResponse.json(
      { error: "Photo identification is unavailable right now." },
      { status: 503 },
    );
  }

  const ip = clientIp(request);
  const limited = rateLimit(`identify:${ip}`, 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many requests. Try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    );
  }

  const form = await request.formData();
  const file = form.get("image");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "image required" }, { status: 400 });
  }

  const mime = (file.type || "").toLowerCase();
  if (mime && !ALLOWED_TYPES.has(mime)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, WebP, or GIF images are supported." },
      { status: 400 },
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image too large. Use a photo under 2 MB." },
      { status: 413 },
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.byteLength > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image too large. Use a photo under 2 MB." },
      { status: 413 },
    );
  }
  const base64 = buf.toString("base64");

  try {
    const { content: raw, model } = await ollamaVisionIdentify(base64, PROMPT);
    let parsed: unknown = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      parsed = match ? JSON.parse(match[0]) : {};
    }
    const items = cleanItems(parsed);
    console.info(`[equipment/identify] ${model}: ${items.length} item(s)`);
    const suggestion = items[0] ?? { name: "Unknown equipment", category: "general", equipment_tags: [] };
    return NextResponse.json({ suggestion, suggestions: items });
  } catch (e) {
    console.error("[equipment/identify] vision error", e);
    return NextResponse.json(
      { error: "Photo identification is unavailable right now." },
      { status: 500 },
    );
  }
}
