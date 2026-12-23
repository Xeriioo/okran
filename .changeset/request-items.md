---
"tessera-server": minor
"web": minor
---

A request can list what it expects, such as an ID and a proof of address, and limit the file types it takes. Whoever answers gets one line per item, and files dropped on the page find their line by name. On the received files page the list is ticked as things arrive. In `tess`, `request new` takes `--item` and `--accept`, and `send --to` takes `--as`.

Answering a request with several large files works again: the second one used to be refused.
