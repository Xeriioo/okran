---
"tessera-server": minor
"web": minor
---

Ask for files instead of sending them. The new Receive tab makes a link with a title, a message, an end date and, if wanted, a password and a size limit. Whoever opens it drops their files there without an account and can leave their name. What arrives stays private to you until you open it to others.

Received files have a page of their own, apart from My shares. Each link lists what came through it, with who sent it, when, and what has not been opened yet, and can be copied, closed or deleted from there. A dot on the account menu says something new arrived. `GET /api/v1/shares` takes `received` and `request` for the same split, and a request reports its `unopened_count`.
