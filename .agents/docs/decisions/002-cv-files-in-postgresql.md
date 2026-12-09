Agent draft.

# Decision 002: CV files are kept in PostgreSQL

4 Dec, architecture owner. Differs from data room 5.3 (PDF archives in object storage).

| | |
|---|---|
| Options | (a) A folder on a volume. (b) An object store as its own part. (c) Bytes in a PostgreSQL table |
| Choice | (c), table `cv_files`, the file as uploaded, with no conversion (`DONE@d995f05` line 51) |
| Why | One delete then erases a person, file included (architecture rule 3). The reset is one wipe. The row filter covers files too. No extra part |
| Cost | About 0.2 to 1 GB of database for 1,000 CVs, a guess. Slower than a folder on a Pi's disk. Lists and the quick look never read the file, so the cost falls on upload and on "open original" only |
| How to undo | Two functions, put and get, move to a folder or a bucket. Add the new store to the erase walk and the reset |
