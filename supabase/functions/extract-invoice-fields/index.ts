// Extracts claim fields from a sale invoice (PDF or image) using an OpenAI-compatible vision API.
import { requireStaff } from "../_shared/staff-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM = `Je bent een data-extractor voor Nederlandse autoverkoopfacturen / koopovereenkomsten.
Lees het document en geef ALLEEN een JSON object terug met deze velden (lege string als niet gevonden):
{
  "first_name": "",
  "last_name": "",
  "customer_email": "",
  "phone_number": "",
  "invoice_number": "",
  "license_plate": "",
  "brand": "",
  "model": ""
}
Regels:
- license_plate: Nederlands kenteken in hoofdletters, zonder streepjes (bv "12ABC3").
- invoice_number: alleen het nummer (geen "Factuur" prefix).
- first_name / last_name: splits de volledige naam van de KOPER (niet de verkoper).
- brand / model: van het verkochte voertuig.
- Geen extra tekst, alleen geldige JSON.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const staff = await requireStaff(req);
    if (!staff.ok) {
      return new Response(JSON.stringify({ error: "Niet geautoriseerd" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { fileBase64, mimeType, fileName } = await req.json();
    if (!fileBase64 || !mimeType) {
      return new Response(JSON.stringify({ error: "fileBase64 and mimeType required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const AI_API_KEY = Deno.env.get("AI_API_KEY");
    const AI_BASE_URL = Deno.env.get("AI_BASE_URL") ?? "https://api.openai.com/v1";
    const AI_INVOICE_MODEL = Deno.env.get("AI_INVOICE_MODEL") ?? "gpt-4.1-mini";
    if (!AI_API_KEY) {
      return new Response(JSON.stringify({ error: "AI key missing" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const dataUrl = `data:${mimeType};base64,${fileBase64}`;
    const isPdf = mimeType === "application/pdf" || /\.pdf$/i.test(fileName ?? "");
    const isImage = mimeType.startsWith("image/");

    const userContent = (isImage || isPdf) ? [
      { type: "text", text: "Extraheer de velden uit deze verkoopfactuur." },
      isImage
        ? { type: "image_url", image_url: { url: dataUrl } }
        : { type: "file", file: { file_data: dataUrl, filename: fileName ?? "verkoopdocument.pdf" } },
    ] : "Extraheer de velden uit deze verkoopfactuur.";

    const resp = await fetch(`${AI_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${AI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_INVOICE_MODEL,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!resp.ok) {
      const txt = await resp.text();
      return new Response(JSON.stringify({ error: `AI error: ${resp.status}`, detail: txt }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const j = await resp.json();
    const content = j?.choices?.[0]?.message?.content ?? "{}";
    let fields: Record<string, string> = {};
    try { fields = JSON.parse(content); } catch { fields = {}; }

    if (fields.license_plate) {
      fields.license_plate = String(fields.license_plate).toUpperCase().replace(/[^A-Z0-9]/g, "");
    }

    return new Response(JSON.stringify({ fields }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
