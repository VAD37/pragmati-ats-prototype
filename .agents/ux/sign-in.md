# Contract: Sign in · `/sign-in` · `web/src/screens/SignIn.tsx`

- **Persona:** P1 Huy (P2 Khanh for Carbon Bank). Pilot sign-in, one card per client.
- **Came to:** get into their own client's workspace.

## Tier 1 (≤3, known in 20 s)
1. "Open a client" (overhaul, 9 Dec: heading of 3 words or fewer)
2. Three client cards, each with its logo and name.
3. The "Pragmati pilot" mark above the title. No other pilot line, no tagline ([voice.md](voice.md) V3, V6).

## Next stage
- One primary per card is acceptable here **only because each card is a choice of the same action**; colour the button in the client's brand. Target: Home. Budget **1** click, reached in under 10 s.

## Secondary actions (≤2)
- Light / Dark, VI / EN (top right, already there).

## Tier 2
- None.

## Never shown to this persona
- User ids, role names, environment or build, "mock AI".

## After each action
- Click a card → Home with the client's name as the page title within 1 s. If it fails: "Could not open Silico. Try again." on the card.

## States
- Loading: cards greyed with the button text "Opening". Empty: not possible (seeded). Error: inline under the card. Done: Home.

## Words
- Use: "Open <client>". Banned: "tenant", "login as", "session", "pod" on this screen.
