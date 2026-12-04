-- db/tests/45_erase_words.sql: what erase writes in other free text (gate 3, next 1). Whole words only: erasing "Lan" never turns
-- "plan" into "p[erased]". The first name and each name word of 3 letters or more go too, with or without tone marks;
-- a phone matches with any separators and with 0, +84 or 84 in front; an email matches whole. A name word another person of
-- the client carries is no pattern (88_erase_shared.sql); here no one shares a word.
DO $$
DECLARE pats text[]; r text; bad text := '';
BEGIN
  pats := _erase_patterns('Nguyễn Thị Lan', 'lan.nguyen@mailbox.example', '0901 234 567');
  r := _erase_text('Lan was strong. The plan and the Planning stay. LAN, lan-anh.', pats);
  PERFORM pg_temp.t_check('erase words: "Lan" goes, "plan" and "Planning" stay', r = '[erased] was strong. The plan and the Planning stay. [erased], [erased]-anh.', r);

  r := _erase_text('Nguyen Thi Lan rang, Thị Lan came, Lan Nguyễn left', pats);
  PERFORM pg_temp.t_check('erase words: the whole name, with or without tone marks, in any order of its words', r = '[erased] rang, [erased] [erased] came, [erased] [erased] left', r);

  pats := _erase_patterns('Lương Hữu Hải', NULL, NULL);
  r := _erase_text('Hải said the hair was fine; Luong spoke to Huu Hai', pats);
  PERFORM pg_temp.t_check('erase words: each name word of 3 or more letters, accents or not', r = '[erased] said the hair was fine; [erased] spoke to [erased] [erased]', r);

  pats := _erase_patterns('Lê An', NULL, NULL);
  r := _erase_text('Lê An rang. An and Lê stay. Lean stays.', pats);
  PERFORM pg_temp.t_check('erase words: a short name word alone stays, the whole name goes', r = '[erased] rang. An and Lê stay. Lean stays.', r);

  pats := _erase_patterns('Trần Văn Bình', 'binh.tran@mail.test', '+84 901 234 567');
  r := _erase_text('call 0901234567, +84 901-234-567, 84901234567 or 090 123 4568; mail Binh.Tran@mail.test', pats);
  PERFORM pg_temp.t_check('erase words: the phone in every written form, a neighbour number and the email whole',
    r = 'call [erased], [erased], [erased] or 090 123 4568; mail [erased]', r);

  r := _erase_text('a note with no name', _erase_patterns('Short', NULL, NULL));
  PERFORM pg_temp.t_check('erase words: nothing to erase leaves the text as it was', r = 'a note with no name', r);
  PERFORM pg_temp.t_check('erase words: a missing text stays missing', _erase_text(NULL, pats) IS NULL, NULL);

  -- the receipt of the planted person holds no name word
  SELECT string_agg(counts::text, ' ') INTO r FROM erasure_receipts;
  PERFORM pg_temp.t_check('erase words: no receipt holds a name word, an email or a phone', r IS NULL OR r !~* '(planted|nguy|@|0901)', r);
EXCEPTION WHEN OTHERS THEN PERFORM pg_temp.t_check('erase words block ran to the end', false, SQLERRM);
END $$;
