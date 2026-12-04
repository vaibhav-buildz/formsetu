# Regression progress

The first remediation run passed the offline production build, production startup, service-worker endpoint and baseline headers. Anonymous owner analytics and summaries now returned 401. Later validation changes passed malformed JSON checks for audit and submit and missing analytics events. Full results remain in `coverage/formsetu-audit/remediation-final/` when the runner completes.

The original test expectations were preserved. Some now disagree with intended authentication changes. No complete passing regression result is claimed. The final source changes require a fresh build and regression run.
