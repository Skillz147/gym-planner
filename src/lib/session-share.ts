import { absoluteUrl } from "@/lib/site";

export type SessionShareInput = {
  title: string;
  athleteName?: string;
  setCount: number;
  exerciseCount: number;
  durationMinutes?: number | null;
  lifts?: string[];
  whenLabel?: string;
};

export function sessionShareText(input: SessionShareInput): string {
  const who = input.athleteName?.trim() || "I";
  const lifts =
    input.lifts && input.lifts.length
      ? `\n${input.lifts.slice(0, 6).join(" · ")}`
      : "";
  const dur =
    input.durationMinutes != null && input.durationMinutes > 0
      ? ` · ${input.durationMinutes} min`
      : "";
  return `${who} just finished “${input.title}” on Gym Planner — ${input.setCount} sets across ${input.exerciseCount} lifts${dur}.${lifts}\n\nTrain with me: ${absoluteUrl("/")}`;
}

export async function shareSession(
  input: SessionShareInput,
): Promise<"shared" | "copied" | "failed"> {
  const text = sessionShareText(input);
  try {
    const blob = await renderSessionPng(input);
    if (
      blob &&
      typeof navigator !== "undefined" &&
      navigator.share &&
      typeof navigator.canShare === "function"
    ) {
      const file = new File([blob], "gym-planner-session.png", {
        type: "image/png",
      });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${input.title} · Gym Planner`,
          text,
          files: [file],
        });
        return "shared";
      }
    }
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({
        title: `${input.title} · Gym Planner`,
        text,
        url: absoluteUrl("/"),
      });
      return "shared";
    }
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return "copied";
    }
  } catch {
    /* cancelled */
  }
  return "failed";
}

/** Square share card for a finished session (canvas, no deps). */
export async function renderSessionPng(
  input: SessionShareInput,
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  const w = 1080;
  const h = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#0b0f14";
  ctx.fillRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#152016");
  grad.addColorStop(0.45, "#0b0f14");
  grad.addColorStop(1, "#101820");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#c6ff3d";
  ctx.font = "bold 28px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("SESSION COMPLETE", 80, 120);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 72px system-ui, sans-serif";
  wrapLeft(ctx, input.title, 80, 220, 920, 82);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "32px system-ui, sans-serif";
  ctx.fillText(
    input.whenLabel || new Date().toLocaleDateString(),
    80,
    420,
  );

  const stats: [string, string][] = [
    [String(input.setCount), "SETS"],
    [String(input.exerciseCount), "LIFTS"],
  ];
  if (input.durationMinutes != null && input.durationMinutes > 0) {
    stats.push([String(input.durationMinutes), "MIN"]);
  }

  let x = 80;
  for (const [value, label] of stats) {
    ctx.fillStyle = "#1e293b";
    roundRect(ctx, x, 480, 280, 180, 28);
    ctx.fill();
    ctx.fillStyle = "#c6ff3d";
    ctx.font = "bold 72px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(value, x + 140, 575);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillText(label, x + 140, 620);
    x += 310;
  }

  if (input.lifts?.length) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "30px system-ui, sans-serif";
    wrapLeft(ctx, input.lifts.slice(0, 5).join("  ·  "), 80, 740, 920, 42);
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#c6ff3d";
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.fillText(input.athleteName?.trim() || "Athlete", 80, 940);

  ctx.fillStyle = "#64748b";
  ctx.font = "26px system-ui, sans-serif";
  ctx.fillText("Gym Planner", 80, 990);

  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/png");
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLeft(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(" ");
  let line = "";
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}
