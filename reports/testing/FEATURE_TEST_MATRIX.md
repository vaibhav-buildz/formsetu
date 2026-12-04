# FEATURE TEST MATRIX

Statuses apply to the stated scenario. An executed rejection or page-render check does not establish the corresponding success workflow.

| ID | Feature | Entry point | Status | Evidence and remaining scope |
| --- | --- | --- | --- | --- |
| F01 | Routing/public app shell | app/page.tsx, app/layout.tsx | PASS | Root redirect and public render checks |
| F02 | Login and password visibility | app/(auth)/login/page.tsx | FAIL | Hydrated validation passed. Native fallback leaks credential field. Full auth blocked |
| F03 | Signup and email verification | app/(auth)/signup/page.tsx | PASS | Route and schema only. Account creation and verification blocked |
| F04 | Reset request and new password | app/(auth)/forgot-password/page.tsx, app/(auth)/reset-password/page.tsx | PASS | Routes and schemas. Mail and completion blocked |
| F05 | OAuth/callback, session refresh, sign-out | app/auth/callback/route.ts, middleware.ts, components/SignOutButton.tsx | PASS | Missing-code redirect and anonymous guard only. Real sessions blocked |
| F06 | Dashboard and owner access | app/(dashboard)/dashboard/page.tsx | PASS | Anonymous redirect. Owner data, list and controls blocked |
| F07 | Blank form creation, templates, duplicate | app/api/forms/create/route.ts, app/api/forms/template/route.ts, app/api/forms/[id]/duplicate/route.ts | PASS | Anonymous rejection. Authenticated writes blocked |
| F08 | Builder editing, drag/reorder, question settings | components/form-builder/FormBuilder.tsx, app/api/questions/ | PASS | Anonymous API rejection. Authenticated builder interactions blocked |
| F09 | Conditional logic, branching and sections | components/form-builder/PublicFormFill.tsx, components/form-builder/QuestionSettings.tsx | BLOCKED | No multi-question seed in local runner |
| F10 | Conversational filling | components/form-builder/PublicFormFill.tsx | BLOCKED | Conversational fixture and isolated legacy-suite setup unavailable |
| F11 | Preview, drafts/autosave, version history | components/form-builder/FormBuilder.tsx, components/form-builder/VersionHistoryModal.tsx | BLOCKED | Authenticated builder and persistence missing |
| F12 | Theme studio, organization customization | components/form-builder/ThemeStudioModal.tsx, lib/validations/org-profile.ts | PASS | Organization schema only. Owner UI save and theme rendering blocked |
| F13 | Publish, unpublish, slugs, link and QR sharing | app/api/forms/[id]/route.ts, components/form-builder/SharePanelModal.tsx | BLOCKED | Authenticated publish and shared link lifecycle unavailable |
| F14 | Public standard form and missing slug | app/f/[slug]/page.tsx, components/form-builder/PublicFormFill.tsx | FAIL | Valid and missing UI rendered. Unknown slug returned 200 |
| F15 | Submit, required validation, refresh and restart | app/api/forms/[id]/submit/route.ts, components/form-builder/PublicFormFill.tsx | FAIL | Successful synthetic flow and retry passed. Malformed JSON returned 500 |
| F16 | Offline queue and reconnect | components/form-builder/PublicFormFill.tsx | PASS | Fixture queue replay. PWA cold offline entry unverified |
| F17 | PWA worker | components/providers/PwaRegister.tsx, public/manifest.json | FAIL | Manifest exists. Worker endpoint returned 404 locally |
| F18 | Password, login and OTP form gates | app/api/forms/[id]/verify-password/route.ts, app/api/forms/[id]/verify-otp/route.ts | PASS | Missing-form rejections exercised. End-to-end gated acceptance blocked |
| F19 | Response limit and expiry | app/f/[slug]/page.tsx, app/api/forms/[id]/submit/route.ts | BLOCKED | Quota fixture and atomic PostgreSQL validation absent |
| F20 | Owner response viewing, charts, filtering and exports | components/form-builder/ResponsesView.tsx | BLOCKED | No authenticated stored-response dataset |
| F21 | Analytics and event tracking | app/api/forms/[id]/analytics/route.ts, app/api/forms/[id]/analytics/event/route.ts | FAIL | Missing event returned success. Chart accuracy and concurrency blocked |
| F22 | Respondent portal, certificates and persona results | app/portal/page.tsx, app/api/portal/submissions/route.ts | PASS | Empty-state and missing identity branches. Positive data and downloads blocked |
| F23 | AI audit, suggestions, generation, summary and scoring | app/api/ai/, lib/ai.ts | FAIL | Local request and fallback checks. Live Gemini and quota behavior blocked |
| F24 | Files, logos, avatars and signed downloads | app/api/files/signed-url/route.ts, app/(dashboard)/dashboard/profile/page.tsx | PASS | Missing path and anonymous signed URL rejection. Storage tests blocked |
| F25 | Developer API | app/api/v1/ | PASS | Missing-key checks only. Valid API key and CRUD blocked |
| F26 | Team collaboration/local folders | components/dashboard/TeamWorkspaceModal.tsx, app/api/workspace/invite/route.ts | PASS | Anonymous invite rejection. Source indicates local-only state and no invite delivery |
| F27 | Approval workflow | app/api/approvals/[token]/route.ts | PASS | Invalid token rejected. Stage transitions and real notification blocked |
| F28 | Resend mail, webhooks and certificate PDF | lib/email/, lib/certificate.ts, app/api/forms/[id]/submit/route.ts | BLOCKED | External delivery, PDF readback and webhook fixtures unavailable |
| F29 | Profile, identity and account deletion | app/(dashboard)/dashboard/profile/page.tsx, app/api/user/delete/route.ts | PASS | Anonymous shells, schema and deletion guard. Authenticated edits and purge blocked |
| F30 | Form deletion | app/api/forms/[id]/route.ts | PASS | Anonymous rejection. Cascade and legitimate deletion blocked |
| F31 | Recovery/trash | app/api/forms/[id]/route.ts | NOT APPLICABLE | No deleted-form recovery path discovered |
| F32 | Localization/voice controls | lib/i18n.tsx, components/form-viewer/VoiceInputButton.tsx | BLOCKED | Language toggle, dictation and persistence not asserted |
| F33 | Pending Razorpay, MSG91, DigiLocker and Hugging Face | README.md | NOT APPLICABLE | Documented as pending |
| F34 | short_text | components/form-builder/PublicFormFill.tsx | PASS | Required field browser submission |
| F35 | long_text | components/form-builder/PublicFormFill.tsx | BLOCKED | Individual field interaction not verified |
| F36 | multiple_choice | components/form-builder/PublicFormFill.tsx | BLOCKED | Individual field interaction not verified |
| F37 | checkbox | components/form-builder/PublicFormFill.tsx | BLOCKED | Individual field interaction not verified |
| F38 | dropdown | components/form-builder/PublicFormFill.tsx | BLOCKED | Individual field interaction not verified |
| F39 | file_upload | components/form-builder/PublicFormFill.tsx | BLOCKED | Individual field interaction not verified |
| F40 | signature | components/form-builder/PublicFormFill.tsx | BLOCKED | Individual field interaction not verified |
| F41 | phone | components/form-builder/PublicFormFill.tsx | BLOCKED | Individual field interaction not verified |
| F42 | slot_booking | components/form-builder/PublicFormFill.tsx | BLOCKED | Individual field interaction not verified |
| F43 | section_break | components/form-builder/PublicFormFill.tsx | BLOCKED | Individual field interaction not verified |

[Local case data](../../coverage/formsetu-audit/follow-up/results.json)


## Continuation verification, 4 December 2026

The latest continuation adds public settings allowlisting, API key ownership resolution for developer form listing/creation, expiring password proofs, stricter approval token validation, approval compare-and-swap before notification, OTP debug-log removal and cryptographic code generation, generic API log/error handling, restored dashboard middleware redirects, signup/reset POST fallbacks, truthful local-workspace messaging, and HTTP 404 for missing public forms.

A fresh clean npm ci exited 0 and reported zero advisories. A fresh npm run build (Turbopack, offline font fixture and synthetic service environment) exited 0 after the latest source changes. Type checking exited 0. Eight unit/security regression tests passed. The previous production-mode isolated runner completed 93 assertions with 82 passes and 11 failures. Its code preceded the final OTP/middleware/login changes. It includes historical expectation mismatches for hardened authorization and missing-resource behavior. It is not a complete final passing regression result.

The fresh lint run failed with 192 errors and 86 warnings. No rules were disabled. Engine probes passed Chromium and WebKit launch/native validation. Firefox launched but newPage failed with an internal _page error. These probes do not establish complete application compatibility.

The incremental migration provides serialized quota insertion and atomic reorder functions, but was not applied to a database. Public submission/reorder now require these RPCs and fail if absent. RLS and the full baseline schema remain unverified. Approval CAS was implemented but notification reliability, all multi-write flows, durable idempotency and database concurrency tests remain unresolved.

Release verdict remains NOT PRODUCTION READY. Real Supabase isolation, lint cleanup, full feature acceptance, remaining atomic operations and final cross-browser regression remain outstanding. See ISOLATED_DATABASE_SETUP.md for exact infrastructure steps. No production migration or deployment was performed.

Evidence lives in coverage/formsetu-audit/continuation-build.log, continuation-lint.log, continuation-unit.log, continuation-browser-engines.json and continuation-final/.
