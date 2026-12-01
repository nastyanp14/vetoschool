import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const targetLanguages = new Set(["ru", "uk", "cs"]);

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const publishableKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "unauthorized" }, 401);
    }
    if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
      return json({ error: "server_not_configured" }, 500);
    }

    const userClient = createClient(supabaseUrl, publishableKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(
      authHeader.slice("Bearer ".length),
    );
    if (authError || !authData.user?.id) {
      return json({ error: "unauthorized" }, 401);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: roles, error: rolesError } = await admin.from("user_roles")
      .select("role").eq("user_id", authData.user.id);
    if (rolesError) return json({ error: "role_check_failed" }, 500);
    if (!roles?.some((row) => row.role === "admin")) {
      return json({ error: "forbidden" }, 403);
    }

    const body = await req.json().catch(() => null) as {
      word?: unknown;
      language?: unknown;
    } | null;
    const word = typeof body?.word === "string"
      ? body.word.trim().replace(/\s+/g, " ")
      : "";
    const language = typeof body?.language === "string" ? body.language : "";
    if (!word || word.length > 80 || !/^[\p{L}\p{M}' -]+$/u.test(word)) {
      return json({ error: "invalid_word" }, 400);
    }
    if (!targetLanguages.has(language)) {
      return json({ error: "unsupported_language" }, 400);
    }

    const url = new URL("https://api.mymemory.translated.net/get");
    url.searchParams.set("q", word);
    url.searchParams.set("langpair", `en|${language}`);
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      return json({ error: "translation_source_unavailable" }, 502);
    }
    const result = await response.json();
    if (result?.quotaFinished) {
      return json({ error: "translation_quota_reached" }, 429);
    }
    return json(result);
  } catch {
    return json({ error: "translation_source_unavailable" }, 502);
  }
});
