import { createClient } from "npm:@supabase/supabase-js@2";
import { streamResponse, GatewayError } from "npm:@lovable.dev/ai-gateway@0.2.1";
import type {} from "../_shared/ai-gateway/models.d.ts";

import { corsHeaders as cors } from "npm:@supabase/supabase-js@2/cors";

async function hash(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response('ok', { headers: cors });
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
  try {
    const { texts } = await req.json();
    if (!Array.isArray(texts) || texts.length === 0 || texts.length > 150 ||
        texts.some((t) => typeof t !== "string" || t.length === 0 || t.length > 3000)) {
      return json({ error: "Invalid input" }, 400);
    }
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const hashes = await Promise.all(texts.map(hash));
    const { data: cached } = await db.from("translations").select("source_hash, translated")
      .eq("lang", "fr-CA").in("source_hash", hashes);
    const map = new Map((cached ?? []).map((r) => [r.source_hash, r.translated]));
    const missing = [...new Set(texts.filter((_, i) => !map.has(hashes[i])))];

    if (missing.length) {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        reasoning: { effort: "low" },
        instructions:
          "Translate each English website string into Canadian French (fr-CA, Québec/Ontario conventions). Keep brand and program names (NORCAT, Core5, RAII, CIT, Venture North PITCH, etc.), URLs, numbers, and emails unchanged. Preserve leading/trailing spaces, capitalization style (keep ALL CAPS strings in caps), and punctuation. Return the same number of items in the same order.",
        input: JSON.stringify(missing),
        text: {
          format: {
            type: "json_schema",
            name: "translations",
            strict: true,
            schema: {
              type: "object",
              properties: { translations: { type: "array", items: { type: "string" } } },
              required: ["translations"],
              additionalProperties: false,
            },
          },
        },
      });
      let out = "";
      for await (const ev of stream) {
        if (ev.type === "response.output_text.delta") out += ev.delta;
      }
      const result: string[] = JSON.parse(out).translations ?? [];
      const rows = [];
      for (let i = 0; i < missing.length; i++) {
        const tr = result[i];
        if (typeof tr !== "string") continue;
        const h = await hash(missing[i]);
        map.set(h, tr);
        rows.push({ source_hash: h, lang: "fr-CA", source: missing[i], translated: tr });
      }
      if (rows.length) await db.from("translations").upsert(rows);
    }
    return json({ translations: texts.map((t, i) => map.get(hashes[i]) ?? t) });
  } catch (e) {
    console.error(e instanceof GatewayError ? `${e.code} ${e.message}` : e);
    return json({ error: "Translation failed" }, 500);
  }
});
