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

const PROMPT = `Identify the gym equipment in this photo.
Reply with JSON only (no markdown):
{"name":"short human name","category":"free_weights|machines|cardio|accessories|bodyweight|general","equipment_tags":["tag"]}
Use only these equipment_tags values: ${TAG_LIST}
Pick the closest tags. If unsure, use fewer tags and a conservative name.`;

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
    const raw = await ollamaVisionIdentify(base64, PROMPT);
    const match = raw.match(/\{[\s\S]*\}/);
    const parsed = match
      ? (JSON.parse(match[0]) as {
          name?: unknown;
          category?: unknown;
          equipment_tags?: unknown;
        })
      : {};

    const name =
      typeof parsed.name === "string" && parsed.name.trim()
        ? parsed.name.trim().slice(0, 80)
        : "Unknown equipment";
    const category = normalizeEquipmentCategory(parsed.category);
    const equipment_tags = normalizeEquipmentTags(parsed.equipment_tags);

    return NextResponse.json({
      suggestion: {
        name,
        category,
        equipment_tags,
      },
    });
  } catch (e) {
    console.error("[equipment/identify] vision error", e);
    return NextResponse.json(
      { error: "Photo identification is unavailable right now." },
      { status: 500 },
    );
  }
}
