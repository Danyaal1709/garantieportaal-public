# Garantieportaal — Local Operations Runbook

## Architectuur

- Frontend: React 18 + Vite + Tailwind op `http://127.0.0.1:8080`.
- Backend: lokale Supabase-stack via Docker op `http://127.0.0.1:54321`.
- Database: Postgres migraties in `supabase/migrations`.
- Auth/storage/functions: lokaal via Supabase CLI.
- E-mail: standaard log-only via `EMAIL_SEND_MODE=log`.
- AI: optioneel via OpenAI-compatible `AI_BASE_URL` en `AI_API_KEY`.

## Eerste setup

```bash
npm install
npm run local:supabase
supabase status
```

Maak daarna:

- `.env.local` vanuit `.env.local.example`
- `supabase/.env.local` vanuit `supabase/.env.example`

Vul de anon key en service role key in met de waarden uit `supabase status`.

## Dagelijks starten

Terminal 1:

```bash
npm run local:supabase
```

Terminal 2:

```bash
npm run local:functions
```

Terminal 3:

```bash
npm run dev
```

## Database opnieuw opbouwen

```bash
npm run local:db:reset
```

## Productie/self-hosting

Gebruik dezelfde codebase, maar zet:

- `PUBLIC_BASE_URL` en `ADMIN_BASE_URL` naar je eigen domein.
- `VITE_SUPABASE_URL` en `VITE_SUPABASE_PUBLISHABLE_KEY` naar je eigen self-hosted of managed Supabase instance.
- `EMAIL_SEND_MODE` naar een echte provider-flow met `EMAIL_API_URL` en eventueel `EMAIL_API_KEY`.
- `AI_API_KEY` alleen als AI-functies gebruikt worden.
