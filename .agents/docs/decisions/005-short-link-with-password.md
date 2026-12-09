Agent draft.

# Decision 005: a short link with a password, not a signed guest token

4 Dec. The owner's rule (`DONE@d995f05` section 2 and default 23). Differs from data room 5.4, section 2.1 (a signed, time-boxed token).

| | |
|---|---|
| Options | (a) A signed token in the link, as the data room. (b) A short random code plus a random password sent apart, both stored as hashes |
| Choice | (b) |
| Why | The owner asked for it. A signed token is the whole key in one forwardable link and cannot be taken back without a list on the server. A code with a password needs two messages to leak, locks after 5 wrong tries, and is taken back by one row update |
| Details | Code 10 characters, password 12. The code rides after `#` in the link, so it never reaches a log. 72 hours, as the data room. Security design, question 5 |
| Cost | The reviewer types a password. A lost password means a new link |
| How to undo | The gate is two functions (`link_gate`, `link_result`). A signed token would replace them and the `guest_sessions` table |
