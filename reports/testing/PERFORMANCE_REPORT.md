# Performance evidence

Verified 5 December 2026 (Asia/Calcutta), branch `remediation-production-readiness`.

The local fixture validation microbenchmark used 20 invalid-input requests at concurrency four. Observed details: {"requests": 20, "concurrency": 4, "medianMs": 9.14745000000039, "p95Ms": 9.38890000000174, "maxMs": 9.677299999999377}. This is not a production write/load/SLA measurement.

Real transaction tests cover six quota contenders, twenty analytics increments, eight booking contenders, concurrent snapshot/approval/certificate operations and rollback. They prove invariants, not capacity. Seven additional lookup indexes are prepared in migration 10; production currently has only primary/unique indexes. New indexes/FK validation can lock tables during cutover; latest aggregate counts are small but can change, so maintenance timing must be measured on the approved restore target.

All three engines and responsive workflows passed. No production soak/provider saturation test or RPO/RTO guarantee is claimed. Hosted restore and controlled candidate acceptance remain gates.
