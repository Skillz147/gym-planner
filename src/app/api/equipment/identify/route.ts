import { NextResponse } from "next/server";
import { isOllamaConfigured } from "@/lib/env";
import { ollamaVisionIdentify } from "@/lib/ollama";

const PROMPT = `Identify gym equipment in this photo. Reply with JSON only:
{"name":"string","category":"string","equipment_tags":["barbell","dumbbell","cable_machine","bodyweight",etc]}
Be conservative; if unsure, use generic names.`;

export async function POST(request: Request) {
  if (!isOllamaConfigured()) {
    return NextResponse.json(
      {
        error:
          "Photo identification is unavailable right now.",
      },
      { status: 503 },
    );
  }

  const form = await request.formData();
  const file = form.get("image");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "image required" }, { status: 400 });
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const base64 = buf.toString("base64");

  try {
    const raw = await ollamaVisionIdentify(base64, PROMPT);
    const match = raw.match(/\{[\s\S]*\}/);
    const parsed = match
      ? JSON.parse(match[0])
      : { name: "Unknown equipment", equipment_tags: [] };
    return NextResponse.json({ suggestion: parsed, raw });
  } catch (e) {
    console.error("[equipment/identify] vision error", e);
    return NextResponse.json(
      { error: "Photo identification is unavailable right now." },
      { status: 500 },
    );
  }
}