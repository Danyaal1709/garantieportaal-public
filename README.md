# Garantieportaal

Een zelfstandig garantieportaal voor het indienen, behandelen en volgen van claims. De frontend gebruikt React, TypeScript en Vite. Supabase verzorgt de database, authenticatie, opslag en Edge Functions.

Dit is een **geanonimiseerde broncode-export**. De repository bevat geen productieconfiguratie, echte medewerkersgegevens of historische Git-commits. Voor gebruik is een eigen Supabase-project, hosting en e-mailprovider nodig.

## Functies

- Klanten dienen claims in en volgen de status met factuurnummer en kenteken.
- Medewerkers behandelen dossiers, vragen aanvullende informatie en plannen afspraken.
- Chat, bijlagen, e-mailmeldingen en optionele AI-ondersteuning zijn aanwezig.

## Lokaal starten

Vereist: Node.js 20+, Docker Desktop en Supabase CLI.

```bash
npm ci
npm run local:supabase
```

Vraag met `supabase status` de lokale URL en anon key op. Maak `.env.local` aan op basis van `.env.local.example` en vul die waarden in. Maak voor Edge Functions `supabase/.env.local` aan op basis van `supabase/.env.example`.

```bash
npm run local:functions
npm run dev
```

De frontend draait standaard op `http://127.0.0.1:8080`. Lokaal gebruikt e-mail standaard de logmodus; er worden dan geen echte berichten verstuurd.

## Eigen deployment

1. Maak een eigen Supabase-project aan en configureer de database, opslag, Auth en Edge Functions.
2. Stel `VITE_SUPABASE_URL` en `VITE_SUPABASE_PUBLISHABLE_KEY` in bij je frontend-host. Gebruik hier nooit een service-role key.
3. Configureer je eigen e-mailafzender, OAuth-gegevens en overige serversecrets in Supabase.
4. Vervang `YOUR_PROJECT_REF` in de geplande SQL-migraties door je eigen projectreferentie voordat je de cronjobs inschakelt.
5. Vervang `example.com` en de voorbeeldcontactgegevens door je eigen domein en gegevens.

Zie [RUNBOOK.md](RUNBOOK.md) voor de lokale beheercommando's. Zet `.env` bestanden of exports met klantgegevens nooit in Git.

## Licentie

Er is geen open-sourcelicentie toegevoegd. De broncode is zichtbaar, maar hergebruik is niet automatisch toegestaan.
