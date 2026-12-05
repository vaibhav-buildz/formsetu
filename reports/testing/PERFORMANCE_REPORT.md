# Performance evidence

Verified 5 December 2026 (Asia/Calcutta). Branch: `remediation-production-readiness`.

The local fixture microbenchmark made 20 invalid-input API requests at concurrency four. Its observed timings were {"requests": 20, "concurrency": 4, "medianMs": 9.346049999998286, "p95Ms": 10.240599999997357, "maxMs": 10.478900000001886}. This measures a local validation rejection path; it is not a production SLA, provider latency result or a load test of authenticated writes.

Real database concurrency checks cover six quota contenders, twenty analytics increments, eight booking contenders, concurrent publication and certificate/approval metadata contention. They establish invariants, not throughput capacity. Fixture pages were checked at 375/768/1440px; real workflows used Chromium at 1366px, Firefox at 768px and WebKit at 375px. Production capacity, prolonged soak and provider saturation acceptance remain unverified.
