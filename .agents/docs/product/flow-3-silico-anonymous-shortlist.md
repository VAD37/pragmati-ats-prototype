Agent draft.

# Flow 3, Silico: one-click anonymous CVs, and the client's review

Handout flows SI-F5 (anonymizer) and SI-F7 (client shortlist). Silico only. Uses the anchor's upload and screening. Must steps 12 to 16 and P1 ([criteria.md](criteria.md)). Numbers: [number-check.md](number-check.md), rows in brackets.

## User

| User | Goal |
|---|---|
| Silico recruiter or pod lead | Send 5 anonymous CVs to a foreign client the same day, with no file leaving the product |
| Client manager in the US or EU (no account) | Read the anonymous shortlist and answer yes, hold or no for each person |

## Steps today

From the handout and deck page 10. "Detour" marks a move into a tool outside the product.

| # | Step | Tool | Detour |
|---|---|---|---|
| 1 | The recruiter gathers 5 to 8 raw finalist PDFs (N27) with names, phones, ID numbers, GitHub links and employers | Local files | Detour |
| 2 | Public ChatGPT is banned for CVs. Nothing in the product replaces it | Banned tool | |
| 3 | The recruiter copies skills into a Word template by hand and deletes personal details: 20 to 40 minutes a CV (N14), 5.5 hours a batch (N7) | Word | Detour |
| 4 | The anonymous PDFs are saved locally with no check. Phones and GitHub links slip through | Local folder | Detour |
| 5 | The share link gives the client "access denied" | Old product | |
| 6 | The pod lead attaches the PDFs in client Slack or email, across 18 client channels. Wrong-pod files are a risk | Slack, email | Detour |
| 7 | The client answers in Slack or email. The PDFs are never taken back. Reasons are never logged | Slack, email | Detour |

Packet work today: 4 hours (N8). Switches today: 4 (N19).

## Steps after

| # | Step | Must step |
|---|---|---|
| 1 | The recruiter adds 5 people to the job's shortlist | 12 |
| 2 | One click hides names, phones, ID numbers, emails, profile links and employer names. The original stays stored | 12 |
| 3 | The recruiter sends the link to the client manager. Only the anonymous level is offered. The short link and the password go out in two mock messages. A "Waiting" list tracks it | 13 |
| 4 | The client manager opens the link, types the password and answers yes, hold or no for each person, with a comment. Nothing above anonymous opens | 14 |
| 5 | A wrong password 5 times, an ended link, or a taken-back link is refused | 15 |
| 6 | The answer shows in "Needs you". The recruiter confirms. Accepted people move to "interview", which is named and not built. A Silico module hides them from other pods | 16 |
| 7 | The activity log shows each step, for this client and pod only | P1 |

Outside tools after: 0.

## Exact mechanism

| Part | What it does | Source |
|---|---|---|
| Anonymizer | Rules and lists replace the six kinds of detail. No AI call. The miss rate on real CVs is measured and shown | `DONE@d995f05` step 12, default 12 |
| Anonymous level only | A Silico client link can show only the anonymous version | `DONE@d995f05` default 24 |
| Protected link | Random link code and random password, stored as hashes. 5 wrong tries lock it. It ends at 72 hours (N32, N33). The recruiter can take it back. Every open is logged. The link holds no personal detail | `DONE@d995f05` default 23 |
| Pod fence | Each link and shortlist belongs to one pod. Other pods cannot open it | `DONE@d995f05` defaults 6, 27 |
| Silico module | Listens for "accepted" and hides that person from other pods | `DONE@d995f05` section 2, architecture rules |

## What fails and how it recovers

| Failure | What the user sees | Recovery | Level |
|---|---|---|---|
| A detail is missed by the anonymizer | The measured miss rate on real CVs shows on the page | The recruiter takes the link back | must 12 (default 12), 15 |
| Wrong password 5 times | "This link is locked" | The recruiter sends a new link | must 15 |
| Link older than 72 hours | "This link has ended" | The recruiter sends a new link | must 15 |
| Link sent to the wrong client | The recruiter takes it back; it is refused | The recruiter sends a new link | must 15 |
| The client asks for an original CV | Request waits for the recruiter | The recruiter approves or refuses; both logged | should 1 |
| An accepted engineer is on another pod's shortlist | That shortlist marks "no longer available" and never names the other client | That recruiter gets a notice | should 3 |

## Parts by client

| Shared | Carbon Bank only | Silico only |
|---|---|---|
| Shortlist, identity hiding, protected link, guest page, "Needs you" and "Waiting", activity log | Not used in this flow | Anonymous level with employer names hidden. Reviewer is the client manager. Next stage named "interview". Module that hides an accepted person from other pods |

## Events

| Event | Holds | Must step |
|---|---|---|
| Added to shortlist; identity hidden for sharing | Counts by kind | 12 |
| Link made | Level, end time | 13 |
| Mock message sent | Kind: link or password | 13 |
| Link opened | Link, time | 14 |
| Reviewer decision | Reviewer's role, value | 14 |
| Link refused | Reason: locked, ended, taken back | 15 |
| Status changed | Recruiter's role, old, new | 16 |
| Person hidden from other pods | Pod, no personal data | 16 |

## Impact Statement

Course wording, deck page 6. Hours saved are projections from the deck, labelled so on screen (`DONE@d995f05` default 16).

**Silico.** By implementing one-click anonymous CVs and a protected anonymous shortlist link for the Silico recruiter and the client manager, we eliminate hand redaction in Word and the PDF packet sent over Slack and email, improving time to send a shortlist from 9.5 hours to 0.25 and tool switches from 4 to 0, driving 9.25 of the 36.5 hours Silico must cut to bring JD-to-shortlist from 40 hours to 3.5 (projection), with 0 CV files sent outside the product.

| Step maths | Value | Row |
|---|---|---|
| Removed: today steps 3 and 4 (Word redaction, local PDFs) | 5.5 hours | N7 |
| Removed: today steps 6 and 7 (Slack and email packet) | 4 hours | N8 |
| Today in all | 5.5 + 4 = 9.5 hours | N9 |
| After: one click plus the link | 0.25 hours | N9 |
| Saved | 9.5 minus 0.25 = 9.25 hours | N9 |
| Switches | 4 to 0 | N19 |
| Hours to cut in all | 40 minus 3.5 = 36.5 | N3 |
| Share this flow gives | 9.25 of 36.5. With flow 1: 19.5 of 36.5 | N3, N4, N9 |
| CV files sent outside the product | Measured: files exported or emailed, step 13. Pass line 0 | criteria step 13 |

The handout's stage 5 (7.5 hours to 1.25) is not used: it includes pod locks, which this set gives up (N8). No statement claims the under-4-hours target or the 65% margin floor (N9, N28).
