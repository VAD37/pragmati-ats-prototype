// AI check 2: every page read in order, two columns apart, image pages flagged. The read step is the backend's
// (app/jobs/extract.py); the AI part only receives the lines. Fails until the step's evidence exists.
import { say } from './lib.mjs';
say(false, 'waits for backend read step: page order and image-page flags are not measured yet');
