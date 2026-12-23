---
"tessera-server": minor
---

The server answers more requests for the same processor time. It is built for speed rather than size, a signed-in request no longer writes to the database each time, and a resumable upload to local disk is recorded by the megabyte instead of by the packet. In exchange it holds more memory, about 60 MB at rest and 120 MB after heavy use, where it used to hold 47 MB.
