# Persona quiz: one screenshot, one question, one right answer

How to run: fresh screenshot at 1366×768, 100% zoom, nothing scrolled. A fresh persona tester gets only the screenshot, the persona line and the question, and must answer in two sentences within the 20-second reading budget (no tools). Pass = both parts of the expected answer, in its own words. A fail reopens the build-list item for that screen.

Persona line for P1: "You are Huy, a recruiter at Silico. You are not technical. A client wants a DevOps engineer shortlist today." For P3: "You are Olivia, an engineering manager at a client. Someone sent you this link and a password."

| Screen | Question | Expected answer (both parts) |
|---|---|---|
| sign-in | Where are you and what do you click? | A pilot sign-in to pick a client; click "Open Silico…". |
| home | What needs you right now, and how do you start a new role? | Names the top "Needs you" item; "New job" button. |
| new-job | What will you have after this screen, and which button gets you there? | A job for the client's role (with criteria to check); "Create job". |
| criteria | Has any CV been judged yet, and what do you do here? | No, nothing is screened until I confirm; check the lines and press "Confirm criteria". |
| upload | What happens after you press the blue button? | The files go in and get read; the list fills with results while I keep working. |
| progress (job page while reading) | How many CVs can you look at now, and is anything lost? | The ready number (e.g. 12 of 40); none lost, or names the "could not be read" count. |
| job (done) | Who is the best person here and why, in one sentence? | The top row's name; its why-line (e.g. meets 5 of 6 must-haves, short on one). |
| job (junior row, 16-year need) | Does this person meet the experience the job asks for? | No: the job needs 16 years, the CV shows about 3. |
| candidate (after Add) | How do you contact this person, and what is next? | The email/phone in the panel ("Email" / "Copy"); send the shortlist to the client. |
| send | What will the client see, and what do you click? | No names or contact details, only skills and matching CV lines; "Send to Olivia". |
| sent | What must you do now, and where will the answer come back? | Copy the link and password to the client (separately); on Home under "Needs you". |
| guest (P3) | Who sent this, for which role, and what do you do for Person 1? | Silico, DevOps Engineer; pick Yes, Maybe or No and "Send answer". |

Also fail the screen if the answer uses a banned word from its contract (run, screened, identity hidden, AI cost, pipeline, token).
