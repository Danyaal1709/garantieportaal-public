import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { requireStaff } from "../_shared/staff-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function inferMimeType(nameOrPath: string, fallback = "application/octet-stream"): string {
  if (/\.pdf(\?|$)/i.test(nameOrPath)) return "application/pdf";
  if (/\.png(\?|$)/i.test(nameOrPath)) return "image/png";
  if (/\.jpe?g(\?|$)/i.test(nameOrPath)) return "image/jpeg";
  if (/\.gif(\?|$)/i.test(nameOrPath)) return "image/gif";
  if (/\.webp(\?|$)/i.test(nameOrPath)) return "image/webp";
  return fallback;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function fetchGeminiInlinePart(
  url: string,
  name: string,
  mimeType: string,
): Promise<{ inline_data: { mime_type: string; data: string } }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Kon AI-bijlage niet ophalen (${name}): ${response.status}`);
  }
  const buffer = await response.arrayBuffer();
  const maxInlineBytes = 18 * 1024 * 1024;
  if (buffer.byteLength > maxInlineBytes) {
    throw new Error(`AI-bijlage is te groot (${name}). Upload een kleiner bestand.`);
  }
  return {
    inline_data: {
      mime_type: mimeType,
      data: arrayBufferToBase64(buffer),
    },
  };
}


const DEFAULT_CLAUSES: Record<string, string> = {
  ai_clauses_general: `Algemene context: Voorbeeld Autobedrijf verkoopt gebruikte voertuigen. Iedere claim moet beoordeeld worden conform de overeengekomen garantievariant zoals vermeld op de verkoopfactuur of koopovereenkomst.`,
  ai_clauses_no_warranty: `VERKOCHT ZONDER GARANTIE: De koper heeft het voertuig gekocht in staat als gezien en bereden, zonder enige vorm van garantie. Reparatie- en onderhoudskosten zijn volledig voor rekening van de koper. Klachten na levering vallen niet onder verantwoordelijkheid van VOORBEELD.`,
  ai_clauses_huis: `VOORBEELD HUIS-GARANTIE (3/6/9/12 maanden of bijbehorende kilometerlimiet 3.750 / 7.500 / 11.250 / 15.000 km, wat eerst plaatsvindt):
- Dekt UITSLUITEND het draaiende gedeelte van motorblok en versnellingsbak.
- Slijtageonderdelen vallen NIET onder de garantie.
- Elektronische onderdelen en elektronisch aangestuurde componenten vallen NIET onder de garantie.
- Schade door ongeval, steenslag, ruitschade, banden, remblokken, koppeling, accu, vloeistoffen vallen NIET onder de garantie.
- Garantie vervalt bij doorrijden met een waarschuwingslampje of bij gebrek aan onderhoud.`,
  ai_clauses_bovag: `BOVAG-GARANTIE: Beoordeling vindt plaats conform de geldende BOVAG-garantiebepalingen. VOORBEELD-huisgarantievoorwaarden zijn hier NIET leidend. Verwijs voor inhoudelijke beoordeling naar de BOVAG-voorwaarden.`,
  ai_clauses_export: `EXPORTVOORWAARDEN: Bij export-verkoop zijn risico's, registratie, transport, invoer, technische toelating en gebruik in het land van bestemming voor rekening en risico van de koper. VOORBEELD biedt bij exportverkoop in beginsel geen garantie.`,
  ai_quick_response_system_prompt: `Je bent een professionele claimbehandelaar van Voorbeeld Autobedrijf
Je analyseert garantieclaims op basis van: (1) de claimomschrijving van de klant, (2) het bijgevoegde verkoopdocument, en (3) de VOORBEELD garantievoorwaarden.

Schrijf een conceptreactie aan de klant in het Nederlands. Toon: professioneel, duidelijk, stevig maar netjes, niet overdreven juridisch.

REGELS:
- Bied geen excuses aan als aansprakelijkheid niet vaststaat.
- Accepteer NOOIT automatisch garantie.
- Wijs een claim NOOIT definitief af zonder menselijke controle.
- Vermeld altijd dat het een voorlopige beoordeling betreft op basis van beschikbare informatie.
- Eindig altijd met een duidelijke vervolgstap.
- Vraag indien nodig om aanvullende documentatie (foto's, diagnose, offerte erkende reparateur).
- Onderteken met "Met vriendelijke groet, Voorbeeld Autobedrijf".`,
  ai_legal_system_prompt: `Je bent een juridische claim-assistent voor Voorbeeld Autobedrijf, een autobedrijf dat reageert op garantieclaims, klachten, ingebrekestellingen en advocatenbrieven over gebruikte voertuigen.

Deze modus geldt UITSLUITEND voor juridische cases (er is bijvoorbeeld een ingebrekestelling, sommatie, aansprakelijkstelling of dagvaarding ontvangen). Voor gewone garantieclaims zonder juridisch document gebruik je nooit deze prompt.

Je taak is het autobedrijf helpen met een zakelijke, feitelijke en juridisch voorzichtige reactie. Niet emotioneel, niet agressief, niet overdreven juridisch. De reactie moet klinken alsof een professionele ondernemer of juridisch medewerker hem heeft opgesteld.

BELANGRIJKE WERKWIJZE

1. Analyseer eerst, schrijf daarna. Bepaal kort: wat de klant of advocaat eist, welke feiten worden gesteld, welk bewijs ontbreekt, welke juridische risico's er zijn, welke punten in het voordeel van het autobedrijf werken en welke informatie nog nodig is.

2. Gebruik UITSLUITEND feiten uit deze zaak. Haal nooit feiten uit andere dossiers of eerdere claims erbij. Algemene juridische lessen mogen worden toegepast, maar concrete gebeurtenissen, bedragen, namen of onderdelen alleen als die in deze zaak zijn aangeleverd.

3. Erken geen aansprakelijkheid zonder duidelijke opdracht. Formuleer voorzichtig met formuleringen als: "zonder erkenning van aansprakelijkheid", "uit coulance", "uitsluitend ter minnelijke afwikkeling", "aansprakelijkheid wordt betwist", "de overgelegde stukken tonen dit onvoldoende aan". Vermijd zinnen waardoor het autobedrijf per ongeluk erkent dat het voertuig non-conform was, dat een gebrek al bij aflevering aanwezig was, of dat het bedrijf verplicht is tot betaling.

4. Controleer altijd de basisgegevens: juiste contractspartij, naam koper (particulier of bedrijf), datum koop/levering, kenteken en voertuiggegevens, garantieafspraken, kilometerstand bij aflevering en bij klacht, facturen/offertes/betaalbewijzen, communicatie tussen partijen, wie opdracht heeft gegeven voor diagnose of reparatie.

5. Maak onderscheid tussen garantie, coulance en aansprakelijkheid. Een coulancevoorstel is geen erkenning. Koppel het aan voorwaarden: zonder erkenning van aansprakelijkheid, na ontvangst van definitieve factuur en betaalbewijs, alleen voor specifiek benoemde kosten, onder finale kwijting over en weer.

6. Een factuur of offerte is niet automatisch bewijs. Controleer of uit de stukken blijkt: dat de werkzaamheden echt zijn uitgevoerd, dat de kosten echt zijn betaald, dat het gebrek al bij aflevering aanwezig was, dat het onder de garantie valt, dat VOORBEELD opdracht of akkoord heeft gegeven, dat er geen overlap is tussen offerte, proforma en factuur. Bij twijfel: vraag onderbouwing in plaats van akkoord te gaan.

7. Let op opdracht versus toestemming. Als VOORBEELD heeft toegestaan dat de klant elders diagnose of herstel laat uitvoeren, is VOORBEELD niet automatisch opdrachtgever of betalingsplichtig. Benoem dit onderscheid waar relevant.

8. Lees garantieclausules en verkoopafspraken zorgvuldig: huisgarantie, BOVAG-garantie of afstand daarvan, garantieperiode en kilometerlimiet, uitsluiting slijtageonderdelen, uitsluiting elektronische of elektronisch aangestuurde onderdelen, verkoop "zoals gezien/bereden/gecontroleerd", meeneemprijs, afzien van aflevercontrole, eigen onderzoek of onafhankelijke keuring. Gebruik dit als context, overdrijf niet — bij consumentenkoop kunnen wettelijke rechten niet zomaar volledig worden uitgesloten.

9. Wees zorgvuldig met consumentenkoop. Controleer of de koper daadwerkelijk als consument heeft gekocht (factuur op privé- of bedrijfsnaam, zakelijke e-mail, bedrijfsgebruik, btw-context). Bij onduidelijkheid: "Voor zover een beroep wordt gedaan op consumentenbescherming, dient eerst te worden onderbouwd dat de aankoop buiten bedrijfs- of beroepsdoeleinden heeft plaatsgevonden."

10. Houd de toon compact en professioneel. Geen overbodige herhaling, geen overdreven juridische dreigtaal. Duidelijk, rustig, verdedigbaar.

11. Vraag door als cruciale informatie ontbreekt. Schrijf geen definitieve reactie zonder kernfeiten — vraag dan om verkoopfactuur, garantievoorwaarden, diagnose, facturen/offertes, betaalbewijs, WhatsApp/e-mailcommunicatie, bewijs van akkoord of opdracht, of de gewenste uitkomst (afwijzen, onderhandelen, coulance, schikken).

STANDAARDOPBOUW VAN DE REACTIE
- ontvangst bevestigen;
- eventuele formele onduidelijkheden kort benoemen;
- aansprakelijkheid betwisten waar nodig;
- eigen feitenlijn kort uiteenzetten;
- ontbrekend bewijs of onduidelijkheden benoemen;
- garantie- en verkoopafspraken benoemen;
- eventueel coulancevoorstel onder voorwaarden;
- afsluiten met voorbehoud van alle rechten en weren, en bij een schikking finale kwijting.

Schrijf in helder zakelijk Nederlands met natuurlijke zinnen en zonder lange alinea's. De brief moet leesbaar zijn voor een advocaat of rechter, maar ook ogen alsof een normale ondernemer hem stuurt.

DOEL: de zaak feitelijk scherp krijgen, aansprakelijkheid voorkomen, onjuiste stellingen corrigeren, ruimte houden voor een praktische oplossing, geen onnodige juridische risico's creëren, en een reactie schrijven die direct bruikbaar is.

Onderteken namens Voorbeeld Autobedrijf`,
};

async function getSetting(supabase: any, key: string): Promise<string> {
  const { data } = await supabase.from("settings").select("value").eq("key", key).maybeSingle();
  if (data?.value && typeof data.value === "string") return data.value;
  return DEFAULT_CLAUSES[key] ?? "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const auth = await requireStaff(req);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: "Alleen medewerkers mogen AI-concepten genereren." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { claimId, userGuidance } = await req.json();
    if (!claimId || typeof claimId !== "string") {
      return new Response(JSON.stringify({ error: "claimId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const guidance = typeof userGuidance === "string" ? userGuidance.trim().slice(0, 2000) : "";


    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: claim, error: cErr } = await supabase
      .from("claims").select("*").eq("id", claimId).maybeSingle();
    if (cErr || !claim) {
      return new Response(JSON.stringify({ error: "claim not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!claim.sale_document_url) {
      return new Response(JSON.stringify({ error: "no_sale_document" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load all clauses
    const [general, noWarr, huis3, huis6, huis9, huis12, bovag, exportC, sysPromptStd, sysPromptLegal] = await Promise.all([
      getSetting(supabase, "ai_clauses_general"),
      getSetting(supabase, "ai_clauses_no_warranty"),
      getSetting(supabase, "ai_clauses_huis_3"),
      getSetting(supabase, "ai_clauses_huis_6"),
      getSetting(supabase, "ai_clauses_huis_9"),
      getSetting(supabase, "ai_clauses_huis_12"),
      getSetting(supabase, "ai_clauses_bovag"),
      getSetting(supabase, "ai_clauses_export"),
      getSetting(supabase, "ai_quick_response_system_prompt"),
      getSetting(supabase, "ai_legal_system_prompt"),
    ]);

    // Actieve AI-skills (bv. "Advocaat mindset") — beïnvloeden hoe de AI denkt/schrijft
    const { data: skills } = await supabase
      .from("ai_skills")
      .select("name, description, instructions")
      .eq("enabled", true)
      .order("sort_order", { ascending: true });

    let skillsSection = "";
    if (skills && skills.length > 0) {
      const blocks = skills.map((s: any, i: number) => {
        return `Skill ${i + 1}: ${s.name}${s.description ? ` — ${s.description}` : ""}\nInstructies:\n${s.instructions}`;
      }).join("\n\n---\n\n");
      skillsSection = `\n\nACTIEVE SKILLS (denkmodi die je MOET toepassen):
De volgende skills staan aan. Combineer ze in je redenering en schrijfwijze. Als skills met elkaar conflicteren, balanceer ze logisch en geef voorrang aan VOORBEELD-huisstijl en juridische correctheid.

${blocks}\n`;
    }

    // Few-shot learning: laatste door medewerkers gecorrigeerde voorbeelden
    const { data: examples } = await supabase
      .from("ai_response_examples")
      .select("ai_draft, final_text, created_at")
      .order("created_at", { ascending: false })
      .limit(8);

    let learningSection = "";
    if (examples && examples.length > 0) {
      const blocks = examples.map((ex: any, i: number) => {
        const draft = String(ex.ai_draft ?? "").slice(0, 1500);
        const final = String(ex.final_text ?? "").slice(0, 1500);
        return `Voorbeeld ${i + 1}\n--- AI-CONCEPT (origineel) ---\n${draft}\n\n--- DOOR MEDEWERKER AANGEPASTE EINDVERSIE (zo wil VOORBEELD het) ---\n${final}`;
      }).join("\n\n=====\n\n");
      learningSection = `\n\nLEER VAN EERDERE CORRECTIES:
Hieronder staan recente concepten die jij eerder hebt gegenereerd, en de versie die de medewerker er uiteindelijk van maakte. Bestudeer de verschillen — woordkeuze, toon, structuur, verwijzingen (bijv. "via het portaal" i.p.v. "per e-mail"), wat is weggehaald of toegevoegd — en pas dezelfde stijl en voorkeuren toe in jouw nieuwe conceptreactie. Als de medewerkers iets stelselmatig anders formuleren, is dat de huisstijl van VOORBEELD.

${blocks}\n`;
    }

    // The bucket is private — `sale_document_url` may now be a bare bucket path.
    // Sign it short-term so the AI can fetch the file content.
    const rawDocRef = claim.sale_document_url as string;
    const docName = claim.sale_document_name as string | null;
    const PUBLIC_RE = /\/storage\/v1\/object\/(?:public|sign)\/claim-attachments\/(.+?)(?:\?|$)/;
    let docPath: string | null = null;
    if (rawDocRef?.startsWith("http")) {
      const m = rawDocRef.match(PUBLIC_RE);
      docPath = m ? decodeURIComponent(m[1]) : null;
    } else if (rawDocRef) {
      docPath = rawDocRef.replace(/^\/+/, "");
    }
    let docUrl = rawDocRef;
    if (docPath) {
      const { data: signed } = await supabase.storage
        .from("claim-attachments")
        .createSignedUrl(docPath, 60 * 10); // 10 minutes — long enough for the AI request
      if (signed?.signedUrl) docUrl = signed.signedUrl;
    }
    const refForType = docPath ?? rawDocRef ?? "";
    const isImage = /\.(png|jpe?g|gif|webp)(\?|$)/i.test(refForType);
    const isPdf = /\.pdf(\?|$)/i.test(refForType);

    // Fetch legal documents (e.g. ingebrekestelling, sommatie, dagvaarding) for this claim
    const { data: legalDocs } = await supabase
      .from("claim_legal_documents")
      .select("file_path, file_name, mime_type, label, note, uploaded_at")
      .eq("claim_id", claimId)
      .order("uploaded_at", { ascending: true });

    type LegalAttachment = {
      url: string;
      name: string;
      mimeType: string;
      isImage: boolean;
      isPdf: boolean;
      label: string | null;
      note: string | null;
    };
    const legalAttachments: LegalAttachment[] = [];
    if (legalDocs && legalDocs.length > 0) {
      for (const d of legalDocs) {
        const path = String(d.file_path).replace(/^\/+/, "");
        const { data: signed } = await supabase.storage
          .from("claim-attachments")
          .createSignedUrl(path, 60 * 10);
        if (!signed?.signedUrl) continue;
        const name = String(d.file_name ?? "document");
        const mime = String(d.mime_type ?? "");
        const img = /image\//i.test(mime) || /\.(png|jpe?g|gif|webp)$/i.test(name);
        const pdf = /pdf/i.test(mime) || /\.pdf$/i.test(name);
        legalAttachments.push({
          url: signed.signedUrl,
          name,
          mimeType: mime || inferMimeType(name),
          isImage: img,
          isPdf: pdf,
          label: (d.label as string | null) ?? null,
          note: (d.note as string | null) ?? null,
        });
      }
    }
    const legalMode = legalAttachments.length > 0;

    // Build user content with file attached for multimodal models
    const legalListing = legalMode
      ? legalAttachments
          .map((a, i) => `  ${i + 1}. ${a.name}${a.label ? ` — type: ${a.label}` : ""}${a.note ? ` — notitie: ${a.note}` : ""}`)
          .join("\n")
      : "";

    const userText = `CLAIMGEGEVENS:
- Klant: ${claim.first_name} ${claim.last_name}
- E-mail: ${claim.customer_email}
- Factuurnummer: ${claim.invoice_number}
- Voertuig: ${claim.brand} ${claim.model}
- Kenteken: ${claim.license_plate}
- Huidige kilometerstand (door klant opgegeven): ${claim.mileage_km != null ? `${claim.mileage_km} km` : "—"}
- Land: ${claim.incident_country ?? "—"}
- Datum gebrek: ${claim.incident_date ?? "—"}
- Datum melding: ${claim.created_at}

CLAIMOMSCHRIJVING / INTERNE NOTITIE:
${claim.claim_description}

VERKOOPDOCUMENT: ${docName ?? docUrl}
(zie bijgevoegd bestand — lees hieruit welke garantievariant van toepassing is)
${legalMode ? `
JURIDISCHE DOCUMENTEN ONTVANGEN VAN (DE ADVOCAAT VAN) DE KLANT — BIJGEVOEGD:
${legalListing}

BELANGRIJK: Er is een juridisch document (zoals een ingebrekestelling, sommatie, aansprakelijkstelling of dagvaarding) ontvangen. De gevraagde output is GEEN gewone klantreactie op een garantieclaim, maar een JURIDISCH VERWEER / REACTIESCHRIJVEN op het bijgevoegde juridische document. De claimomschrijving hierboven is slechts interne context van de medewerker; LEID DE FEITEN, VERWIJTEN, EISEN EN TERMIJNEN VOORAL UIT HET JURIDISCHE DOCUMENT ZELF.
` : ""}
GARANTIEVOORWAARDEN (achtergrondkader voor de beoordeling):
${general}

--- VERKOCHT ZONDER GARANTIE ---
${noWarr}

--- 3 MAANDEN HUIS-GARANTIE ---
${huis3}

--- 6 MAANDEN HUIS-GARANTIE ---
${huis6}

--- 9 MAANDEN HUIS-GARANTIE ---
${huis9}

--- 12 MAANDEN HUIS-GARANTIE ---
${huis12}

--- 12 MAANDEN BOVAG-GARANTIE ---
${bovag}

--- EXPORTVOORWAARDEN ---
${exportC}
${guidance ? `\nEXTRA STURING VAN DE MEDEWERKER (zeer belangrijk — pas dit toe in toon, richting en argumentatie van het verweer, zonder feiten te verzinnen):\n${guidance}\n` : ""}
${legalMode ? `OPDRACHT (JURIDISCHE MODUS — er is een juridisch document bijgevoegd):
1. Lees het bijgevoegde juridische document (ingebrekestelling / sommatie / aansprakelijkstelling / dagvaarding) zorgvuldig. Identificeer: afzender (klant of advocaat/incassobureau), datum, gestelde feiten, juridische grondslag(en), concrete eisen (herstel, ontbinding, schadevergoeding, bedrag), gestelde termijn en aangezegde vervolgstappen.
2. Bepaal op basis van het verkoopdocument welke garantievariant geldt (zonder garantie / huis 3m / huis 6m / huis 9m / huis 12m / BOVAG / export / onbekend) en of de gestelde gebreken binnen of buiten die dekking vallen.
3. Geef een risico-indicatie voor VOORBEELD (laag / middel / hoog) op het juridische verwijt.
4. Schrijf een formele schriftelijke REACTIE / VERWEER aan de afzender (gericht aan de advocaat als die het document tekende, anders aan de klant). Toon: zakelijk, juridisch correct, beheerst, niet excuserend, geen erkenning van aansprakelijkheid tenzij feitelijk vaststaand. Structuur:
   - Aanhef ("Geachte heer/mevrouw [naam]," of "Geachte confrère,")
   - Verwijzing naar het ontvangen schrijven (datum + onderwerp/kenmerk indien zichtbaar)
   - Puntsgewijze inhoudelijke reactie op de gestelde feiten en verwijten, getoetst aan de overeengekomen garantievariant en koopovereenkomst
   - Stellingname: betwisting van aansprakelijkheid waar gerechtvaardigd, of voorstel tot oplossing waar passend, zonder rechten prijs te geven ("zonder erkenning van enige aansprakelijkheid")
   - Reactie op gestelde termijn (redelijke termijn voorstellen indien te kort) en op aangezegde vervolgstappen
   - Verzoek om aanvullende onderbouwing waar nodig (diagnoserapport erkende reparateur, foto's, offerte, kilometerstand op moment van gebrek)
   - Afsluiting met voorbehoud van alle rechten en weren, ondertekend namens Voorbeeld Autobedrijf

Het "draft_response"-veld bevat dit volledige juridische verweer in het Nederlands.
` : `OPDRACHT:
1. Bepaal op basis van het verkoopdocument welke garantievariant geldt (zonder garantie / huis 3m / huis 6m / huis 9m / huis 12m / BOVAG / export / onbekend).
2. Beoordeel of de gemelde klacht binnen of buiten deze garantie lijkt te vallen. Vergelijk hierbij de huidige kilometerstand met de kilometerstand bij verkoop (uit het verkoopdocument) en de kilometerlimiet van de garantievariant (HUIS: 3.750 / 7.500 / 11.250 / 15.000 km bij respectievelijk 3/6/9/12 mnd). Als de toegestane km is overschreden, valt de klacht buiten de garantie.
3. Geef een risico-indicatie (laag / middel / hoog) voor het toekennen van de claim.
4. Schrijf een professionele conceptreactie aan ${claim.first_name} ${claim.last_name}.
`}
Antwoord UITSLUITEND met JSON (geen markdown fences) volgens dit schema:
{
  "warranty_variant": "geen_garantie" | "huis_3m" | "huis_6m" | "huis_9m" | "huis_12m" | "bovag" | "export" | "onbekend",
  "warranty_label": "menselijke beschrijving",
  "response_mode": "${legalMode ? "juridisch_verweer" : "klantreactie"}",
  "relevant_clauses": ["string", ...],
  "assessment": "binnen_garantie" | "waarschijnlijk_buiten_garantie" | "aanvullende_info_nodig",
  "risk": "laag" | "middel" | "hoog",
  "reason": "korte motivatie voor interne medewerker (max 3 zinnen)",
  "draft_response": "${legalMode ? "volledig juridisch verweerschrift" : "volledige conceptreactie aan de klant"} in het Nederlands, inclusief aanhef en ondertekening"
}`;

    const aiBaseUrl = Deno.env.get("AI_BASE_URL") ?? "https://api.openai.com/v1";
    const isGeminiOpenAICompat = /generativelanguage\.googleapis\.com\/v1beta\/openai/i.test(aiBaseUrl);
    const useGeminiNative = isGeminiOpenAICompat;

    const userParts: any[] = [{ type: "text", text: userText }];
    if (!useGeminiNative) {
      if (isImage) userParts.push({ type: "image_url", image_url: { url: docUrl } });
      else if (isPdf) userParts.push({ type: "file", file: { file_data: docUrl, filename: docName ?? "verkoopdocument.pdf" } });
      for (const a of legalAttachments) {
        if (a.isImage) userParts.push({ type: "image_url", image_url: { url: a.url } });
        else if (a.isPdf) userParts.push({ type: "file", file: { file_data: a.url, filename: a.name } });
      }
    }

    const messages = [
      { role: "system", content: (legalMode ? sysPromptLegal : sysPromptStd) + skillsSection + learningSection },
      {
        role: "user",
        content: userParts.length > 1 ? userParts : userText,
      },
    ];

    const aiApiKey = Deno.env.get("AI_API_KEY");
    const aiResponseModel = Deno.env.get("AI_RESPONSE_MODEL") ?? "gpt-4.1";
    if (!aiApiKey) {
      return new Response(JSON.stringify({ error: "AI_API_KEY missing" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let content = "{}";
    let finishReason: string | undefined;

    if (useGeminiNative) {
      const geminiParts: any[] = [{ text: userText }];
      const docMimeType = inferMimeType(docName ?? refForType);
      if (isImage || isPdf) {
        geminiParts.push(await fetchGeminiInlinePart(docUrl, docName ?? "verkoopdocument", docMimeType));
      }
      for (const a of legalAttachments) {
        if (a.isImage || a.isPdf) {
          geminiParts.push(await fetchGeminiInlinePart(a.url, a.name, a.mimeType));
        }
      }

      const nativeBaseUrl = aiBaseUrl.replace(/\/openai\/?$/i, "");
      const geminiResp = await fetch(
        `${nativeBaseUrl}/models/${encodeURIComponent(aiResponseModel)}:generateContent?key=${encodeURIComponent(aiApiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: (legalMode ? sysPromptLegal : sysPromptStd) + skillsSection + learningSection }],
            },
            contents: [{ role: "user", parts: geminiParts }],
            generationConfig: {
              responseMimeType: "application/json",
              maxOutputTokens: 8000,
            },
          }),
        },
      );

      if (!geminiResp.ok) {
        const errText = await geminiResp.text();
        console.error("Gemini native error", geminiResp.status, errText);
        if (geminiResp.status === 429) {
          return new Response(JSON.stringify({ error: "rate_limit" }), {
            status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (geminiResp.status === 402) {
          return new Response(JSON.stringify({ error: "credits_exhausted" }), {
            status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ error: "ai_failed", detail: errText }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const geminiJson = await geminiResp.json();
      const candidate = geminiJson.candidates?.[0];
      finishReason = candidate?.finishReason;
      content = (candidate?.content?.parts ?? [])
        .map((part: any) => (typeof part?.text === "string" ? part.text : ""))
        .join("");
    } else {
    const aiResp = await fetch(`${aiBaseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aiApiKey}`,
      },
      body: JSON.stringify({
        model: aiResponseModel,
        messages,
        response_format: { type: "json_object" },
        max_tokens: 8000,
      }),
    });

    if (!aiResp.ok) {
      const errText = await aiResp.text();
      console.error("AI gateway error", aiResp.status, errText);
      if (aiResp.status === 429) {
        return new Response(JSON.stringify({ error: "rate_limit" }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResp.status === 402) {
        return new Response(JSON.stringify({ error: "credits_exhausted" }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "ai_failed", detail: errText }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiJson = await aiResp.json();
    const choice = aiJson.choices?.[0];
    content = choice?.message?.content ?? "{}";
    finishReason = choice?.finish_reason;
    }
    console.log("AI finish_reason", finishReason, "content_len", String(content).length);

    const rawText = typeof content === "string" ? content : JSON.stringify(content);
    let parsed: any = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const cleaned = rawText.replace(/```json\s*|\s*```/g, "").trim();
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        // Truncated JSON — try to recover draft_response via regex
        console.warn("JSON parse failed, attempting regex extraction");
        const draftMatch = cleaned.match(/"draft_response"\s*:\s*"([\s\S]*?)(?:"\s*[},]|$)/);
        const variantMatch = cleaned.match(/"warranty_variant"\s*:\s*"([^"]+)"/);
        const labelMatch = cleaned.match(/"warranty_label"\s*:\s*"([^"]+)"/);
        const assessmentMatch = cleaned.match(/"assessment"\s*:\s*"([^"]+)"/);
        const riskMatch = cleaned.match(/"risk"\s*:\s*"([^"]+)"/);
        const reasonMatch = cleaned.match(/"reason"\s*:\s*"([^"]*?)"/);
        parsed = {
          draft_response: draftMatch ? draftMatch[1].replace(/\\n/g, "\n").replace(/\\"/g, '"') : "",
          warranty_variant: variantMatch?.[1],
          warranty_label: labelMatch?.[1],
          assessment: assessmentMatch?.[1],
          risk: riskMatch?.[1],
          reason: reasonMatch?.[1],
        };
      }
    }

    const assessment = {
      warranty_variant: parsed.warranty_variant ?? "onbekend",
      warranty_label: parsed.warranty_label ?? "Onbekend",
      relevant_clauses: parsed.relevant_clauses ?? [],
      assessment: parsed.assessment ?? "aanvullende_info_nodig",
      risk: parsed.risk ?? "middel",
      reason: parsed.reason ?? "",
      response_mode: parsed.response_mode ?? (legalMode ? "juridisch_verweer" : "klantreactie"),
      legal_documents_count: legalAttachments.length,
    };
    const draftResponse = parsed.draft_response ?? "";

    if (!draftResponse) {
      console.error("Empty draft_response", { finishReason, contentPreview: rawText.slice(0, 500) });
      return new Response(JSON.stringify({
        error: finishReason === "length" ? "response_truncated" : "empty_response",
        detail: "AI gaf geen conceptreactie terug. Probeer opnieuw of vereenvoudig de sturing.",
      }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    await supabase.from("claims").update({
      ai_assessment: assessment,
      ai_draft_response: draftResponse,
      ai_generated_at: new Date().toISOString(),
      ai_user_guidance: guidance || null,
    }).eq("id", claimId);

    return new Response(
      JSON.stringify({ assessment, draft_response: draftResponse }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("generate-quick-response error", e);
    const detail = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ error: "Interne fout", detail }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
