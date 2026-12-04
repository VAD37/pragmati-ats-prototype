// English words for ui-m: the Modules page, the question on a new job, the quick date control, the low-click job screens.
// Merged into `en.ts` by one line. Every key is also in `modules.vi.ts` (the type check says which one is missing).
export const modulesEn = {
  'nav.modules': 'Modules',
  'mod.title': 'Modules',
  'mod.sub': 'What runs beside the core for your client, and what each did last.',
  'mod.on': 'On',
  'mod.off': 'Off',
  'mod.last': 'Last did',
  'mod.never': 'Has not done anything yet.',
  'mod.none': 'This client runs on the core alone.',
  'mod.noneLong': 'Every step works without a module: make a job, confirm criteria, upload CVs, screen, shortlist, send for review.',
  'mod.error': 'The modules could not be loaded. Try again.',
  'mod.count.one': '{n} module',
  'mod.count.other': '{n} modules',

  // What a module last did, by the stable code the server sends with the line (values in braces come from the server too).
  'last.module.confirmed': 'A person chose to continue after the module asked a question.',
  'last.module.failed': 'Stopped on an error and was skipped.',
  'last.import.started': 'Started an import: {files} files, {repeats} of them already held.',
  'last.link.opened': 'Told the sender that a reviewer opened a link.',
  'last.review.answered': 'Told the sender that a reviewer answered.',
  'last.link.made': 'Sent a shortlist of {people} people to the end client.',
  'last.review.confirmed': 'The recruiter confirmed what the end client answered: {accepted} accepted, {held} held, {declined} declined.',
  'last.person.restricted': 'Kept an accepted person to one client pod.',

  'ask.title': 'Check before you go on',
  'ask.go': 'Continue anyway',
  'ask.back': 'Pick another',
  'ask.note': 'If you continue, the job is made and your choice is written in the log.',

  'qd.date': 'Pick a date',
  'qd.days.one': 'In {n} day',
  'qd.days.other': 'In {n} days',
  'qd.quick': 'Quick choices',

  'jobs.upload': 'Upload CVs',
  'jobs.openList': 'Open list',
  'jobs.th.actions': 'Actions',
  'nj.makeFrom': 'Make job from this',
  'nj.makeFromAria': 'Make a job from {title} now',
  'nj.makingFrom': 'Making the job...',
  'nj.tplOneClick': 'One click makes the job from a template and opens it. For a different title or text, use the form below.',
} as const;
