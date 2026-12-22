---
"tessera-server": patch
---

Fixes for instances open to the internet. A share with a retrieval limit keeps its content while someone who unlocked it is still downloading, instead of losing it to the hourly cleanup. Resuming the download of several files starts the archive again rather than producing one that does not open. File names with accents read correctly in ZIP archives. JSON requests are limited to 1 MiB, whatever the upload limit is, so large posts to the sign-in route can no longer exhaust memory.
