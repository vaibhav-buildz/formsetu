# FEATURE INVENTORY

- Next.js 16.3.0 App Router and React 19.2.8, TypeScript 5.9.3, Tailwind CSS 4, Radix UI and Zod. Server components and route handlers use Supabase SSR cookies or server-side service-role clients. Interactive forms and some profile/storage operations use the browser Supabase client.
- Supabase provides PostgreSQL, Auth and Storage. Code references `forms`, `questions`, `responses`, `email_otp_verifications`, `org_profiles`, `profiles` and `file_uploads`, and buckets for response uploads, certificates and organization/profile media. `types/database.ts` represents a subset of the schema. Actual schema, policies and bucket settings live outside this checkout.
- The builder supports blank/template/AI-assisted creation, editing, duplication, publication, links/QR codes, localization, version history and theming. Public filling includes single-page, sectioned and conversational layouts, conditional logic, password/login/OTP gates, uploads, signatures, slots, voice input and offline queueing. Owner workflows include response viewing, CSV/JSON export, analytics and AI summaries. Other code covers the respondent portal, certificates, approval links, webhooks, developer API, personal account settings and organization branding.
- Gemini powers AI generation, auditing, suggestions, summaries and scoring. Resend sends notifications and email OTP. Vercel is the documented live-demo host. README lists Razorpay, MSG91, DigiLocker and Hugging Face integrations as pending. Workspace collaboration returns an invitation representation and stores members/folders in the browser. It lacks shared workspace persistence and email dispatch in the reviewed implementation.
- Repository boundaries reviewed include `app/`, `components/`, `lib/`, `types/`, `public/`, `scripts/`, package and tool configuration, `README.md`, `BUGS.md`, `CLAUDE.md`, `AGENTS.md`, Git ignore rules and committed historical E2E outputs. Historical results are excluded from current pass counts.

| ID | Feature | Entry point |
| --- | --- | --- |
| F01 | Routing/public app shell | app/page.tsx, app/layout.tsx |
| F02 | Login and password visibility | app/(auth)/login/page.tsx |
| F03 | Signup and email verification | app/(auth)/signup/page.tsx |
| F04 | Reset request and new password | app/(auth)/forgot-password/page.tsx, app/(auth)/reset-password/page.tsx |
| F05 | OAuth/callback, session refresh, sign-out | app/auth/callback/route.ts, middleware.ts, components/SignOutButton.tsx |
| F06 | Dashboard and owner access | app/(dashboard)/dashboard/page.tsx |
| F07 | Blank form creation, templates, duplicate | app/api/forms/create/route.ts, app/api/forms/template/route.ts, app/api/forms/[id]/duplicate/route.ts |
| F08 | Builder editing, drag/reorder, question settings | components/form-builder/FormBuilder.tsx, app/api/questions/ |
| F09 | Conditional logic, branching and sections | components/form-builder/PublicFormFill.tsx, components/form-builder/QuestionSettings.tsx |
| F10 | Conversational filling | components/form-builder/PublicFormFill.tsx |
| F11 | Preview, drafts/autosave, version history | components/form-builder/FormBuilder.tsx, components/form-builder/VersionHistoryModal.tsx |
| F12 | Theme studio, organization customization | components/form-builder/ThemeStudioModal.tsx, lib/validations/org-profile.ts |
| F13 | Publish, unpublish, slugs, link and QR sharing | app/api/forms/[id]/route.ts, components/form-builder/SharePanelModal.tsx |
| F14 | Public standard form and missing slug | app/f/[slug]/page.tsx, components/form-builder/PublicFormFill.tsx |
| F15 | Submit, required validation, refresh and restart | app/api/forms/[id]/submit/route.ts, components/form-builder/PublicFormFill.tsx |
| F16 | Offline queue and reconnect | components/form-builder/PublicFormFill.tsx |
| F17 | PWA worker | components/providers/PwaRegister.tsx, public/manifest.json |
| F18 | Password, login and OTP form gates | app/api/forms/[id]/verify-password/route.ts, app/api/forms/[id]/verify-otp/route.ts |
| F19 | Response limit and expiry | app/f/[slug]/page.tsx, app/api/forms/[id]/submit/route.ts |
| F20 | Owner response viewing, charts, filtering and exports | components/form-builder/ResponsesView.tsx |
| F21 | Analytics and event tracking | app/api/forms/[id]/analytics/route.ts, app/api/forms/[id]/analytics/event/route.ts |
| F22 | Respondent portal, certificates and persona results | app/portal/page.tsx, app/api/portal/submissions/route.ts |
| F23 | AI audit, suggestions, generation, summary and scoring | app/api/ai/, lib/ai.ts |
| F24 | Files, logos, avatars and signed downloads | app/api/files/signed-url/route.ts, app/(dashboard)/dashboard/profile/page.tsx |
| F25 | Developer API | app/api/v1/ |
| F26 | Team collaboration/local folders | components/dashboard/TeamWorkspaceModal.tsx, app/api/workspace/invite/route.ts |
| F27 | Approval workflow | app/api/approvals/[token]/route.ts |
| F28 | Resend mail, webhooks and certificate PDF | lib/email/, lib/certificate.ts, app/api/forms/[id]/submit/route.ts |
| F29 | Profile, identity and account deletion | app/(dashboard)/dashboard/profile/page.tsx, app/api/user/delete/route.ts |
| F30 | Form deletion | app/api/forms/[id]/route.ts |
| F31 | Recovery/trash | app/api/forms/[id]/route.ts |
| F32 | Localization/voice controls | lib/i18n.tsx, components/form-viewer/VoiceInputButton.tsx |
| F33 | Pending Razorpay, MSG91, DigiLocker and Hugging Face | README.md |
| F34 | short_text | components/form-builder/PublicFormFill.tsx |
| F35 | long_text | components/form-builder/PublicFormFill.tsx |
| F36 | multiple_choice | components/form-builder/PublicFormFill.tsx |
| F37 | checkbox | components/form-builder/PublicFormFill.tsx |
| F38 | dropdown | components/form-builder/PublicFormFill.tsx |
| F39 | file_upload | components/form-builder/PublicFormFill.tsx |
| F40 | signature | components/form-builder/PublicFormFill.tsx |
| F41 | phone | components/form-builder/PublicFormFill.tsx |
| F42 | slot_booking | components/form-builder/PublicFormFill.tsx |
| F43 | section_break | components/form-builder/PublicFormFill.tsx |

The 43 rows are grouped feature areas and field variants. They do not represent an exhaustive count of individual UI controls.
