---
"web": minor
"tessera-server": minor
---

Pages open with far fewer requests. The site's many small scripts are grouped, a page's own code is asked for at once instead of after the previous file, and the text font comes with the page. Scripts and styles are compressed once, when the site is built, so they are smaller and cost the server nothing to send.
