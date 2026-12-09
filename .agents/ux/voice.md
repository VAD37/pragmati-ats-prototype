# Voice: how the screens talk

Owner: `writer` agent (`.claude/agents/writer.md`), working from the Humanizer skill (`.claude/skills/humanizer/SKILL.md`) applied to interface text. Budgets are T1 to T7 in [design.md](design.md); this file says how the words sound. Each rule: wrong (a real string from this app) → right.

## Who speaks
- V1 The tool speaks, plainly, to a recruiter who knows the job and has 40 CVs open. No "we", no "please", no cheering, no teaching. Wrong: "Bạn chọn đơn vị cần tuyển nhé." → right: "Chọn nhóm khách hàng."
- V2 Labels over sentences. A heading, button, tab or column is a noun or a verb phrase with no full stop. Wrong: "Sent: copy now" → right: "Sent" (the copy instruction goes on the line beside the password).

## What never appears
- V3 No slogans or taglines, anywhere, sign-in and guest page included. A line that would fit on a poster is cut. Wrong: "AI never rejects. You decide." → right: nothing (the panel already leaves the call to the recruiter). Same for "The AI reads every CV. You decide who to call."
- V4 No staged pairs ("X. You Y."), no closers that repeat the line before, no "not X but Y", no clipped "No X." tails. Wrong: "The list fills when each CV is read. You can leave." → right: "Reading goes on if you leave."
- V5 Banned words: simply, just, easily, seamlessly, powerful, smart, instantly, successfully, please, "Vui lòng", "nhé". Wrong: "Not saved. Vui lòng thử lại." → right: "Chưa lưu được. Thử lại."
- V6 Nothing the reader already knows: no hint that repeats its heading or button, no note on what the product is or how it works, no line that only reassures. Wrong: "Pilot sign-in. Company accounts come later." → right: nothing (the "Pragmati pilot" mark above the title already says it).

## What a line does
- V7 Say what happened, then what to do next, once. If the next screen opens by itself, the toast says only what happened. Wrong: "Criteria confirmed. Upload CVs." (the Upload screen opens) → right: "Criteria confirmed".
- V8 Numbers first, in digits. Wrong: "0 trên 4 người đã trả lời" → right: "0/4 đã trả lời"; "12 of 40 ready to review" stays.
- V9 Errors say what failed, whether anything was lost, and the next step, in that order. Wrong: "Draft failed." → right: "The AI could not draft criteria." + "Write them below, then confirm." Wrong: "Something went wrong. Try again in a minute." → right: "The shortlist did not open. Try again in a minute." Keep "did not load", "did not work" or "Try again." in error lines: the gate tool finds error pages by them.
- V10 Name the thing, not the system's word for it: "saved job", not "template"; "could not be read", not "failed"; the recruiter's "shortlist", not "review route". Wrong: "Pick a template" → right: "Pick a saved job".

## The AI
- V11 The AI is a plain actor with a verb, said when it matters to the next step: "The AI drafts the criteria", "The AI could not draft criteria". Never a selling point, a promise or a reassurance; never "AI-powered", "smart", "AI reads every CV". Wrong: "AI drafts the criteria" (headline style) → right: "The AI drafts the criteria".

## Never cut (shorten, keep the fact)
- V12 Numbers the recruiter acts on (counts, years "Needs 16 years · CV shows 8.2", days left, sizes); the reason behind a fit band ("Meets 6 of 7 must-haves. Short: …"); recovery text ("Nothing was lost"); the privacy facts on the send dialog, the sent view and the guest page ("no names, contact details or employers" (each link shows what that person sees, on its own line), "the password shows only once"). Wrong: "Kenji sees skills and CV lines. No name, contact details or employers." → right: "Kenji sees skills and CV lines, with no names, contact details or employers."
- V13 The guest page adds no text that could carry an email, phone, `@` or a name.

## Vietnamese
- V14 Written as a Vietnamese recruiter says it, not translated word by word; plain imperative ("Thử lại", "Chọn file"), "Hãy" only where a softer push is needed. Fractions as "{a}/{b}".
- V15 Terms: "danh sách chọn" (shortlist, recruiter side), "danh sách ứng viên" (shortlist, guest side), "tiêu chí", "bắt buộc" / "cộng điểm", "CV", "vị trí" (job), "vị trí đã lưu" (saved job), "nhóm khách hàng" (client pod). No English "shortlist" inside a Vietnamese line. Wrong: "Gửi shortlist đã cập nhật (4)" → right: "Gửi danh sách mới (4)".
- V16 Budget: 1.5× each English budget, counted in syllables (T7).

## Check before a commit
- Read the after-screenshots in place (`tests/ux/screen-check.mjs`, English and `--lang vi`), not the `.ts` file. Grep the changed English phrase in `tests/` and `.agents/ux/` and move them with it.
