# ERROR HANDLING REPORT

Local malformed JSON checks found 500 on audit and submit and 200 on suggestions. A missing analytics event produced 200. A 256 KiB bad audit body returned 400 against the audit’s proposed 413 contract. The synthetic REST 503 produced an app 500, and retry saved one row. Authentication 401, unknown fixture 404, and unsupported method 405 were exercised.

| Status or scenario | Verification |
| --- | --- |
| 400, 401, 404, 405, 500 | Executed locally |
| 413 | Audit acceptance check failed with 400 |
| 403, 409, 422, 429 | Blocked for applicable authenticated/provider data paths |
| 502, 503, 504 | No app or production gateway failure injected. Fixture store 503 only |
| Timeout, concurrent writes, duplicates, stale sessions, Unicode and interrupted upload | Partial coverage only. Bounded concurrency covered read-only validation and reconnect covered the public queue. Remaining scenario-level coverage is blocked by fixture gaps or missing isolated services |

[Local case data](../../coverage/formsetu-audit/follow-up/results.json)
