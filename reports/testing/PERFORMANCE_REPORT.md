# PERFORMANCE REPORT

Final local development run used fixture services. The warmed invalid AI audit request yielded {"requests":20,"concurrency":4,"medianMs":26.15269999999873,"p95Ms":36.79750000000058,"maxMs":42.84240000000136}. Browser DOMContentLoaded ranged from 65.6 to 4094.6 ms across 39 navigations. Initial Next compilation and redirect time are included. These figures exclude database and Gemini time. Production load, query plans, connection leaks, and long-running memory trends remain unverified. No production load was attempted.

[Local case data](../../coverage/formsetu-audit/follow-up/results.json)
