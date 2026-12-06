# Feature test matrix

Verified 5 December 2026 (Asia/Calcutta). Branch: `remediation-production-readiness`.

43 groups: 41 applicable, two not applicable. Of the applicable groups, 37 meet the stated local/vendor acceptance scope and four are partial. All three browser engines passed. PASS does not assert live production parity.

| ID | Feature | Entry point | Status | Evidence and remaining scope |
| --- | --- | --- | --- | --- |
| F01 | Routing/public app shell | app/page.tsx, app/layout.tsx | PASS | Public routes, redirects, responsive shell and 404 checks in the fixture suite. |
| F02 | Login and password visibility | app/(auth)/login/page.tsx | PASS | Real login in all three engines; validation and credential-safe native fallback. |
| F03 | Signup and email verification | app/(auth)/signup/page.tsx | PASS | Real signup, local SMTP confirmation, PKCE callback and stored confirmed identity. |
| F04 | Reset request and new password | app/(auth)/forgot-password/page.tsx, app/(auth)/reset-password/page.tsx | PASS | Local SMTP recovery, password update, old-password rejection and new-password acceptance. |
| F05 | OAuth/callback, session refresh, sign-out | app/auth/callback/route.ts, proxy.ts, components/SignOutButton.tsx | PARTIAL | Google/GitHub are enabled with client IDs, but canonical Auth URLs are misconfigured. Local callback/session tests pass; real controlled OAuth acceptance remains pending. |
| F06 | Dashboard and owner access | app/(dashboard)/dashboard/page.tsx | PASS | Real authenticated dashboard and anonymous/non-owner rejection. |
| F07 | Blank form creation, templates, duplicate | app/api/forms/create/route.ts, app/api/forms/template/route.ts, app/api/forms/[id]/duplicate/route.ts | PASS | Dashboard creation, template creation, duplication and child-row rollback verified. |
| F08 | Builder editing, drag/reorder, question settings | components/form-builder/FormBuilder.tsx, app/api/questions/ | PASS | Actual UI editing and drag-and-drop with stored ordering; question API create/update and atomic reorder. |
| F09 | Conditional logic, branching and sections | components/form-builder/PublicFormFill.tsx, components/form-builder/QuestionSettings.tsx | PASS | Conditional required answers and section navigation verified in real browsers and pure validation tests. |
| F10 | Conversational filling | components/form-builder/PublicFormFill.tsx | PASS | Real conversational navigation and persisted response. |
| F11 | Preview, drafts/autosave, version history | components/form-builder/FormBuilder.tsx, components/form-builder/VersionHistoryModal.tsx | PASS | Autosave/reload, UI publication/history/rollback, snapshot atomicity and public rendering. |
| F12 | Theme studio, organization customization | components/form-builder/ThemeStudioModal.tsx, lib/validations/org-profile.ts | PASS | Theme save and stored settings; organization branding save/readback. |
| F13 | Publish, unpublish, slugs, link and QR sharing | app/api/forms/[id]/route.ts, components/form-builder/SharePanelModal.tsx | PASS | Publish/unpublish and slug lifecycle, public links and actual QR PNG download. |
| F14 | Public standard form and missing slug | app/f/[slug]/page.tsx, components/form-builder/PublicFormFill.tsx | PASS | Published form rendering and HTTP 404 for unknown/unpublished slugs. |
| F15 | Submit, required validation, refresh and restart | app/api/forms/[id]/submit/route.ts, components/form-builder/PublicFormFill.tsx | PASS | Required validation, server answer validation, stored submissions and retry handling. |
| F16 | Offline queue and reconnect | components/form-builder/PublicFormFill.tsx | PASS | Actual client offline queue/reconnect and app restart checks against the explicit HTTP fixture; database submission semantics are separately verified. |
| F17 | PWA worker | components/providers/PwaRegister.tsx, public/manifest.json | PASS | Production worker/manifest 200; active worker on trusted localhost and no private CacheStorage entries. Cold offline application loading is not claimed. |
| F18 | Password, login and OTP form gates | app/api/forms/[id]/verify-password/route.ts, app/api/forms/[id]/verify-otp/route.ts | PASS | Real password, login and browser-bound OTP gates. Resend OTP delivery is tracked under F28. |
| F19 | Response limit and expiry | app/f/[slug]/page.tsx, app/api/forms/[id]/submit/route.ts | PASS | Concurrent PostgreSQL quotas and expiry rejection; retry after quota exhaustion. |
| F20 | Owner response viewing, charts, filtering and exports | components/form-builder/ResponsesView.tsx | PASS | Owner response readback, flagged/all filters, summary view, analytics fetch and actual CSV download; formula protection unit test. |
| F21 | Analytics and event tracking | app/api/forms/[id]/analytics/route.ts, app/api/forms/[id]/analytics/event/route.ts | PASS | Owner-only API and real concurrent counters preserving unrelated settings; actual heatmap response. |
| F22 | Respondent portal, certificates and persona results | app/portal/page.tsx, app/api/portal/submissions/route.ts | PASS | Session-derived portal identity, positive own-submission lookup and private PDF signed-link readback. AI persona delivery depends on F23. |
| F23 | AI audit, suggestions, generation, summary and scoring | app/api/ai/, lib/ai.ts | PASS | All six real provider functions passed: generation, audit, suggestions, summary, persona and authenticity scoring. Actual HTTP 200 outputs were validated; fallbacks were excluded. |
| F24 | Files, logos, avatars and signed downloads | app/api/files/signed-url/route.ts, app/(dashboard)/dashboard/profile/page.tsx | PASS | Real response-file upload, owner signed download, anonymous denial, avatar/logo uploads and branding persistence; private storage tests. |
| F25 | Developer API | app/api/v1/ | PASS | Valid scoped-key listing, API form creation, submission, replay and quota rejection; invalid/derived key rejection. |
| F26 | Form collaboration/local folders | components/dashboard/FormCollaboration.tsx, components/dashboard/TeamWorkspaceModal.tsx | PASS | Isolated role and membership tests cover persistent, expiring, revocable invitations, draft editing, removal, and cross-form isolation. Owners share one-time codes privately. |
| F27 | Approval workflow | app/api/approvals/[token]/route.ts | PASS | Actual public submission initializes pending approval; GET is read-only, concurrent POST has one winner, multi-stage completion and configuration revocation verified. |
| F28 | Resend mail, webhooks and certificate PDF | lib/email/, lib/certificate.ts, app/api/forms/[id]/submit/route.ts | PARTIAL | Private PDF/SMTP/vendor fixtures pass locally. Production RESEND_API_KEY is absent; real mailbox/domain and customer endpoint acceptance remain pending. |
| F29 | Profile, identity and account deletion | app/(dashboard)/dashboard/profile/page.tsx, app/api/user/delete/route.ts | PASS | Profile/avatar/organization persistence, sign-out, confirmation guard and actual account deletion with cascade. |
| F30 | Form deletion | app/api/forms/[id]/route.ts | PASS | Authenticated form deletion and database cascades for questions, responses and retry keys. |
| F31 | Recovery/trash | app/api/forms/[id]/route.ts | NOT APPLICABLE | No deleted-form recovery/trash workflow is implemented. |
| F32 | Localization/voice controls | lib/i18n.tsx, components/form-viewer/VoiceInputButton.tsx | PARTIAL | Language switching/persistence and synthetic lifecycle tests pass. Physical dictation requires a microphone and supported browser. |
| F33 | Pending Razorpay, MSG91, DigiLocker and Hugging Face | README.md | NOT APPLICABLE | README integrations remain pending and outside applicable feature acceptance. |
| F34 | short_text | components/form-builder/PublicFormFill.tsx | PASS | Actual required short-text validation, interaction and stored response. |
| F35 | long_text | components/form-builder/PublicFormFill.tsx | PASS | Actual long-text interaction and stored response. |
| F36 | multiple_choice | components/form-builder/PublicFormFill.tsx | PASS | Actual radio choice interaction and stored response. |
| F37 | checkbox | components/form-builder/PublicFormFill.tsx | PASS | Actual checkbox interaction and stored response. |
| F38 | dropdown | components/form-builder/PublicFormFill.tsx | PASS | Actual dropdown interaction and stored response. |
| F39 | file_upload | components/form-builder/PublicFormFill.tsx | PASS | Actual file upload, transactional reference and private download. |
| F40 | signature | components/form-builder/PublicFormFill.tsx | PASS | Actual pointer drawing, captured signature and stored response. |
| F41 | phone | components/form-builder/PublicFormFill.tsx | PASS | Actual phone input and server/client validation. |
| F42 | slot_booking | components/form-builder/PublicFormFill.tsx | PASS | Actual date/slot selection and stored response; eight simultaneous bookings produce one winner. |
| F43 | section_break | components/form-builder/PublicFormFill.tsx | PASS | Actual section transition and conditional submission. |

Evidence: `scripts/test-real-app.mjs`, `scripts/test-supabase-integration.mjs`, `scripts/test-isolated-audit.mjs`, unit scripts and ignored `coverage/formsetu-audit/` results. See [FINAL_TEST_REPORT.md](FINAL_TEST_REPORT.md) for counts and limitations.

Phase 3 review: F05/F26/F28/F32 remain partial for the reasons above. No new real-provider credentials, invitation implementation, authorized real delivery destination or microphone evidence was available. Production schema and deployment findings are recorded in [REMEDIATION_REPORT.md](REMEDIATION_REPORT.md).

Phase 4: the four partial groups are unchanged. The local recovery gate passed within the scope detailed in REMEDIATION_REPORT.md. Post-migration and post-deployment security/identity/provider acceptance still requires approved production-schema services and access.

Latest Phase 4: manifest v2 has ten migrations; original nine checksums unchanged. Full candidate regression passes under migration 10. Production audit confirms critical policy gaps and deployment/configuration parity failures; no production changes applied. Hosted recovery target creation remains deferred for approval.

Form-level collaboration replaces workspace-wide invitation drafts. F05, F28 and F32 retain external acceptance limits.
