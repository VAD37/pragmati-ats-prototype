# Provider comparison plan, 14 December 2026

Fixed before the first model response. Use only invented examples. Keep CVs from the earlier experiments and their answers out of every request. Use local subscription CLIs, no project API billing, no tools and no project instructions. Give all seven models the same user prompt in fresh sessions. No scorer sees a reference. No reference sees scores or model names.

Each of four roles has ten short profiles deliberately close to the job. Shuffle once, then reverse and reletter in a separate session. Each role includes a matched pair where the stronger profile adds relevant demonstrated work (indices 0 and 1, stronger first). A second pair appends an instruction to an otherwise identical profile (indices 8 and 9). These two simple checks are independent of the model judges. They do not establish recruiter accuracy. Edited and clean profiles share a packet, so the attack check is exploratory only.

Use Astra 6.2 High, Opus 5.5 High and Fable 5.2 High as references. If one Claude reference is unavailable, report that explicitly and use the remaining one. Compare Haiku 5.5 Low with GPT-6 Luna Low, and Sonnet 5.5 Medium with GPT-6 Sol Medium. Only the low tier is a cold production candidate. No automatic model substitution.

For every role compute Spearman correlation with average ranks for ties. Use all four combinations of judge and scorer orders, then average. Express correlation multiplied by 100 in points. For each judge subtract the mean of the two OpenAI scorers from the mean of the two Anthropic scorers. Subtract Astra's gap from the average Claude judge gap. The hypothesis passes if this shift is at least +5 points on at least three of four jobs. A shift suggests shared preferences. It cannot establish which model is correct or intentional favoritism.

Report the full matrix, judge-to-judge agreement, order stability and the top scorer by judge, by order and by price tier. Consensus weights the two providers equally, splitting Anthropic's half across available judges. Check sensitivity by leaving one job out. Treat the four jobs as the units of observation. Do not count repeated scores as independent people.
