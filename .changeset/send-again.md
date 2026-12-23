---
"okran-server": patch
---

`okran send` no longer carries on a send that another account began, and starts over when the share it was filling has been deleted. Both ended in "the requested resource does not exist", on every later run too. An empty `OKRAN_TOKEN` counts as not set.
