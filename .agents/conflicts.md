# Conflicts

Kept by the orchestrator. Tickets come from the "Pushback" part of role reports. Every ticket is settled in the round after it is raised. The rules are in `GUIDE.md`, section 4.

## Open

None.

## Settled

### 1. Architecture against product: free text in events
- Raised: round 001
- Side A needs: no free text in any event, because events stay after a person is erased (architecture check 12; `DONE.md` security question 8, steps 17 and P1)
- Side B needs: a stored reason and comment that cannot be changed (`.agents/docs/product/criteria.md` steps 9 and 14; `DONE.md` step 9)
- A would accept: the event holds role, old value, new value and the length of the text; the reason and the comment live on add-only rows tied to the person
- Breaks if A loses: a name typed in a reason stays in the events after the erase / if B loses: nothing, the reason is still stored and unchangeable
- Decision: A's offer, by rule 3 (a third way that passes both checks). Settled in the round it was raised
- Check changed: none. `DONE.md` steps 9 and 14 reworded
- Next: product: reword the Events line of criteria steps 9 and 14, round 002

### 2. Security against default 28: the open mock message box
- Raised: round 002
- Side A needs: a reviewer's answers and a link's lock out of a stranger's reach during a live demo (security check 2; steps 14 to 16)
- Side B needs: the demo shows both mock messages with no sign-in (`DONE.md` line 28, owner 4 Dec)
- A would accept: one message box per browser session
- Breaks if A loses: a script uses up the answers or locks the link before the presenter reaches step 14 / if B loses: nothing, the presenter still sees both messages
- Decision: A's offer, by rule 3. Settled in the round it was raised
- Check changed: none. `DONE.md` line 28 reworded
- Next: architecture: write it into `mocks.md`, `api.md` and `security-design.md`

## Ticket shape

```
### <number>. <role> against <role or brief>: <one line>
- Raised: round <NNN>
- Side A needs: <check and source>
- Side B needs: <check and source>
- A would accept: <what>
- Breaks if A loses: <what> / if B loses: <what>
- Decision: <what, by which rule in section 4>
- Check changed: <which, or none>
- Next: <role>: <action>
```
