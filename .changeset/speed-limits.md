---
"okran-server": patch
---

The server refuses a rate limit of 0 for speed tests and breached password checks, as it already did for every other one. Set to 0, the limit locked everyone out or did nothing.
