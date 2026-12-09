/** Curated countries for profile + local food coaching. */

export type CountryOption = {
  code: string;
  name: string;
  /** Short food/context hint for Buddy */
  foodHint: string;
};

export const COUNTRY_OPTIONS: CountryOption[] = [
  {
    code: "NG",
    name: "Nigeria",
    foodHint: "Local staples: rice, beans, yam, plantain, garri, egusi, okra, suya, fish, eggs, bread — prefer markets/roadside-real over US grocery brands.",
  },
  {
    code: "GH",
    name: "Ghana",
    foodHint: "Local staples: banku, kenkey, jollof, waakye, plantain, beans, fish, groundnut soup — keep meals market-realistic.",
  },
  {
    code: "KE",
    name: "Kenya",
    foodHint: "Local staples: ugali, sukuma wiki, beans, chapati, nyama choma, eggs, rice — keep meals affordable and local.",
  },
  {
    code: "ZA",
    name: "South Africa",
    foodHint: "Mix of local and supermarket foods: pap, boerewors, beans, eggs, chicken, veggies — stay practical.",
  },
  {
    code: "US",
    name: "United States",
    foodHint: "US grocery staples OK (oats, chicken, rice, eggs, Greek yogurt) — still keep meals simple and budget-aware.",
  },
  {
    code: "GB",
    name: "United Kingdom",
    foodHint: "UK supermarket staples: oats, eggs, chicken, rice, beans, veg — keep meal plans realistic for local shops.",
  },
  {
    code: "CA",
    name: "Canada",
    foodHint: "North American supermarket staples — keep meals simple and available year-round.",
  },
  {
    code: "IN",
    name: "India",
    foodHint: "Local staples: dal, roti, rice, paneer, eggs, curd, vegetables, idli — respect veg preferences when stated.",
  },
  {
    code: "PH",
    name: "Philippines",
    foodHint: "Local staples: rice, eggs, chicken, fish, ulam, veggies — keep meals home-cookable.",
  },
  {
    code: "AE",
    name: "United Arab Emirates",
    foodHint: "Mix of international and regional foods; chicken, rice, eggs, yogurt, dates, salads are widely available.",
  },
  {
    code: "OTHER",
    name: "Other / prefer local foods",
    foodHint: "Ask what they can buy locally, then build meals from that — never assume US grocery brands.",
  },
];

const TZ_TO_COUNTRY: Record<string, string> = {
  "Africa/Lagos": "NG",
  "Africa/Accra": "GH",
  "Africa/Nairobi": "KE",
  "Africa/Johannesburg": "ZA",
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "Europe/London": "GB",
  "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN",
  "Asia/Manila": "PH",
  "Asia/Dubai": "AE",
};

export function countryLabel(code: string | null | undefined): string {
  if (!code) return "Not set";
  return COUNTRY_OPTIONS.find((c) => c.code === code)?.name ?? code;
}

export function countryFoodHint(code: string | null | undefined): string {
  if (!code) {
    return "Country unknown — ask once what foods they can buy locally before prescribing a diet.";
  }
  return (
    COUNTRY_OPTIONS.find((c) => c.code === code)?.foodHint ??
    COUNTRY_OPTIONS.find((c) => c.code === "OTHER")!.foodHint
  );
}

/** Best-effort default from IANA timezone (e.g. Africa/Lagos → NG). */
export function inferCountryFromTimezone(timezone: string): string | null {
  if (TZ_TO_COUNTRY[timezone]) return TZ_TO_COUNTRY[timezone];
  if (timezone.startsWith("Africa/")) return "NG";
  if (timezone.startsWith("America/")) return "US";
  if (timezone.startsWith("Europe/London")) return "GB";
  if (timezone.startsWith("Asia/")) return "OTHER";
  return null;
}
