// The must steps, in story order. Each function does what the step says a user does on the real screens and
// asserts what the step says must show, with values read from the page; where the step says a number comes from
// stored events, the same number is read from the API. A step returns what it measured (one line) or throws.
import type { Ctx, Client } from './lib.ts';
import { fail } from './lib.ts';
import { step1 } from './s01.ts';
import { step2 } from './s02.ts';
import { step3 } from './s03.ts';
import { step4 } from './s04.ts';
import { step5 } from './s05.ts';
import { step6 } from './s06.ts';
import { step7 } from './s07.ts';
import { step8 } from './s08.ts';
import { step9 } from './s09.ts';
import { step10 } from './s10.ts';
import { step11 } from './s11.ts';
import { step12 } from './s12.ts';
import { step13 } from './s13.ts';
import { step14 } from './s14.ts';
import { step15 } from './s15.ts';
import { step16 } from './s16.ts';
import { step17 } from './s17.ts';
import { step18 } from './s18.ts';
import { stepP1 } from './sp1.ts';
import { stepP2 } from './sp2.ts';
import { stepP3 } from './sp3.ts';
import { stepP4 } from './sp4.ts';
import { stepP5 } from './sp5.ts';

export type StepDef = { id: string; title: string; run: (c: Ctx) => Promise<string>; clients?: Client['code'][]; must?: boolean };

export const STEPS: StepDef[] = [
  { id: '1', title: 'Make a job and confirm its criteria', run: step1 },
  { id: '2', title: 'Upload 125 CVs in three batches', run: step2 },
  { id: '3', title: 'Duplicates are skipped and merged', run: step3 },
  { id: '4', title: 'Identity hidden before any AI call', run: step4 },
  { id: '5', title: 'The screened list with quotes', run: step5 },
  { id: '6', title: 'The cost panel and the budget limit', run: step6 },
  { id: '7', title: 'Filters and a repeat run cost nothing', run: step7 },
  { id: '8', title: 'The AI check against the golden set', run: step8 },
  { id: '9', title: 'Decisions with a reason', run: step9 },
  { id: '10', title: 'Notes and tags', run: step10 },
  { id: '11', title: 'Someone who should not see', run: step11 },
  { id: '12', title: 'Shortlist and hide identity', run: step12 },
  { id: '13', title: 'Send the shortlist for review', run: step13 },
  { id: '14', title: 'The reviewer answers', run: step14 },
  { id: '15', title: 'A bad link is refused', run: step15 },
  { id: '16', title: 'Needs you: check and confirm', run: step16 },
  { id: '17', title: 'Erase one person', run: step17 },
  { id: '18', title: 'The home page numbers', run: step18 },
  { id: 'P1', title: 'The activity log', run: stepP1 },
  { id: 'P2', title: 'The operations page', run: stepP2 },
  { id: 'P3', title: 'The numbers panel', run: stepP3 },
  { id: 'P4', title: 'The volume upload', run: stepP4 },
  { id: 'P5', title: 'The reset', run: stepP5 },
];
void fail;
