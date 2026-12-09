import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const cronSecret = Deno.env.get("CRON_SECRET");
  const headerSecret = req.headers.get("x-cron-secret");
  if (!cronSecret || headerSecret !== cronSecret) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const appUrl = Deno.env.get("APP_URL");
  if (!appUrl) {
    return new Response(JSON.stringify({ error: "APP_URL not set on function" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const res = await fetch(`${appUrl.replace(/\/$/, "")}/api/cron/reminders`, {
    method: "POST",
    headers: { "x-cron-secret": cronSecret },
  });
  const body = await res.text();
  return new Response(body, {
    status: res.status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
});