# features request

Homepage dashboard show metric of project. whatever meaningful. Make it simple and metric focused (how many CV exist, pending job, shortlist URL waiting,etc) --note this must be nice dashbaord, nice chart, clean and already been approved by layout,UI designer to prevent wasted time reading
- a nice `ccusage` CLI run to known API costs of all agents breakdown for this project really cost. updated automatically when deployment run would be nice. (info into dashboard)


## UI

- I think for manual step picking CV, move it to next stage. Right click support.
- How can we show all nice detailed and list of all possible button, actions to take on a single CV?
- for creating shortlist and then finding a CV under DB of 1000 people case
  -  Do we support upload raw CV pdf?
  -  do we have something nice like Canva where it just recently viewed CV or group of CV sort by tags, role, JD
  -  can they see who they are from CV? title job, name, extra tibbit like yo,years of work, or memorable description,tags of that CV?
-  do we have a quick preview of CV, even browser cache when clicking on it without get all original CV
-  do we have short version of CV so anyone can read it quickly
-  do we convert original CV into smaller size to keep space and memory
- can we see where CV source coming from or mass edit CV, add tags.
- can we simply mechanism to manage comment, tags, hidden metadata, hidden tags
- user tags vs system tags known to everyone
- CV internal view is a hard requirement. 
  - a simple click on CV and popup preview without hiding eveyrhting, can easily disable view,hide view is nice. Even quick button give to shortlist
  - CV should not be downloaded because of bank law and data law unless under absolute hard circumstance
- where is shortlist selection and pending result from shortlist tracking?
## technical

A job queue like job shortlist or even bulk new JD and then reapply a bunch of old CV filter again should really show job progress. 
Is it possible to see all job progress, job status, history of jobs on webapp itself? (not just notification popup)

- I consider seed DB going through user flow and not code flow as end-to-end test
- AI full runs should be rare to prevent cost overflow (mock system work best)
- AI fun run, just run mock data one then cache result for future db, or future agents.
- Each demo should have multiple module. Example:
  - Both have: linkedln module (show how much linkedln CV to sync,mock import CV), mockdata import CV module (allow 1 click import mock data from random source that is not duplicate). Emails, notification module mock. Since we are not firing anything, so just a mock notification/message on screen is enough (also in logs as well)
  - Silico: have several module to fit their need and workflow based on assignment their problem workflow to fix. Module also showcase thier unique workflow fit
  - Carbon: core HCM from Pramati module. some external module. and unique UI override to prevent from running slow animation or anything bog down the hardware machine. HCM core module for carbon should show up somewhere and mock helping by asking popup missing position from HCM, no budget position -> do you still want to continue anyway

ATS core is 80% platform. anything fancy is module build around it
Under absolute in no circumstance we included Carbon, Silico custom code just to work for them under Core platform

## deployment
- we have macbook 16gb RAM, PC 32 gb RAM. so prefer whole system under 4GB pack to fit rpi5 or rpi4 for demo a few days. if not backup plan is run host demo a few hours under strong machine instead 24/24
- Demo should included a version plain, generic standalone. It work without any fluff module, just basic one to handling everything -> proof that ATS core can run alone
## Demo
- Carbon Bank
- Silico
- A general version without fancy module. Just a basic demo to prove it can run standalone
## mocking test
both carbon, silico have module