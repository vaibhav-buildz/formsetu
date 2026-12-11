# FormSetu

FormSetu is an India-first, AI-assisted form builder. Create and publish forms, collect responses and attachments, and review or export results from one dashboard.

[Open the live app](https://formsetu-tau.vercel.app/)

## Features

- Create forms with Gemini assistance or build them with drag-and-drop editing, templates, and version history.
- Publish single-page, multi-step, or conversational forms. Share them through a public link or QR code.
- Collect responses with optional login, password, or email OTP gates. Add file uploads, signatures, and appointment slots.
- Review responses and analytics, export CSVs, and download private attachments through signed links.
- Invite collaborators with editor or viewer access. Use the respondent portal, API keys, and submission webhooks.

## Stack

Next.js App Router, React, TypeScript, and Tailwind CSS. Supabase provides PostgreSQL, Auth, and Storage. Vercel hosts the app. Gemini powers AI features, and Resend supports email when configured.

## Local setup

Use Node.js 24 and npm. For a disposable database, follow the [local Supabase setup](reports/testing/ISOLATED_DATABASE_SETUP.md). The app expects the FormSetu schema. The SQL fixtures under `supabase/tests` are for local testing only.

```bash
git clone https://github.com/vaibhav-buildz/formsetu.git
cd formsetu
npm ci
```

Create `.env.local` with credentials from your development project.

```dotenv
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
APPROVAL_SIGNING_SECRET=your_independent_random_signing_secret

# Optional: AI features
GEMINI_API_KEY=your_gemini_api_key

# Optional: app email and OTP delivery
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=notifications@your-verified-domain.example
```

Keep the service-role key, signing secret, and provider API keys server-side. For OAuth and password recovery, configure the Supabase Auth redirect allowlist for your app origin and `/auth/callback`.

Run `npm run dev` and open [http://localhost:3000](http://localhost:3000).

## Tests

```bash
npm run lint
npm run typecheck
npm run test:unit
npm run build
```

Run `npm run test:db` and `npm run test:e2e:real` against the [disposable local stack](reports/testing/ISOLATED_DATABASE_SETUP.md).

## Live release

All 11 database migrations are applied. The release passed 14 live smoke checks and disposable-account tests covering login, form creation and publishing, mobile public access, submission, private attachments, analytics, CSV export, and collaboration permissions.

Production Resend delivery is unconfigured. Real Google and GitHub sign-in, password-reset email delivery, delivery to a user-owned webhook receiver, and physical microphone dictation were outside the verified live release checks.
