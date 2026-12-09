/** DiceBear avatar URL — small PNG; pair with next/image `unoptimized` to skip Vercel image quota. */
export function dicebearAvatarUrl(
  seed: string,
  opts?: { size?: number; style?: string },
): string {
  const style = opts?.style ?? "adventurer";
  const size = opts?.size ?? 96;
  const safe = encodeURIComponent(seed.trim() || "athlete");
  return `https://api.dicebear.com/9.x/${style}/png?seed=${safe}&size=${size}`;
}
