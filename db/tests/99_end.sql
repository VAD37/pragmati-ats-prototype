-- db/tests/99_end.sql: undo every test row. The database is left as it was before 00_setup.sql.
RESET ROLE;
ROLLBACK;
