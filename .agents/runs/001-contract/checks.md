Run | Orchestrator | 1 | fail | guards none | missing: no script
Run | Orchestrator | 2 | fail | guards none | missing: no script
Run | Orchestrator | 3 | fail | guards none | missing: no script
Run | Orchestrator | 4 | fail | guards none | missing: no script
Run | Orchestrator | 5 | fail | guards none | missing: no script
Run | Orchestrator | 6 | fail | guards none | missing: no script
Run | Orchestrator | 7 | fail | guards none | missing: no script
Run | Orchestrator | 8 | fail | guards none | missing: no script
Run | Orchestrator | 9 | fail | guards none | missing: no script
Run | Orchestrator | 10 | fail | guards none | missing: no script
Build | Product | 1 | fail | guards none | missing: no script
Build | Product | 2 | fail | guards 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,P1,P2,P3,P4,P5 | missing: no script
Build | Product | 3 | fail | guards 6,P3 | missing: no script
Build | Product | 4 | fail | guards none | missing: no script
Build | Architecture | 1 | fail | guards none | missing: no script
Build | Architecture | 2 | fail | guards none | missing: no script
Build | Architecture | 3 | fail | guards none | missing: no script
Build | Architecture | 4 | fail | guards none | missing: no script
Build | Architecture | 5 | fail | guards 1 | missing: no script
Build | Architecture | 6 | fail | guards none | missing: no script
Build | Architecture | 7 | fail | guards none | missing: no script
Build | Architecture | 8 | fail | guards 16 | missing: no script
Build | Architecture | 9 | fail | guards 17 | missing: no script
Build | Architecture | 10 | fail | guards none | missing: no script
Build | Architecture | 11 | fail | guards 11 | missing: no script
Build | Architecture | 12 | fail | guards none | missing: no script
Build | Architecture | 13 | fail | guards P4 | missing: no script
Build | Architecture | 14 | fail | guards P1,P2 | missing: no script
Build | Data | 1 | fail | guards P5 | missing: no script
Build | Data | 2 | fail | guards 11 | missing: no script
Build | Data | 3 | fail | guards 18 | missing: no script
Build | Data | 4 | fail | guards none | missing: no script
Build | Data | 5 | fail | guards 9,10 | missing: no script
Build | Backend | 1 | fail | guards none | missing: no script
Build | Backend | 2 | fail | guards 2,P4 | missing: no script
Build | Backend | 3 | fail | guards 2,5,P4 | missing: no script
Build | Backend | 4 | fail | guards none | missing: no script
Build | Backend | 5 | fail | guards none | missing: no script
Build | Backend | 6 | fail | guards 3 | missing: no script
Build | UI | 1 | fail | guards none | missing: no script
Build | UI | 2 | fail | guards none | missing: no script
Build | UI | 3 | fail | guards none | missing: no script
Build | UI | 4 | fail | guards none | missing: no script
Build | UI | 5 | fail | guards 14 | missing: no script
Build | UI | 6 | fail | guards none | missing: no script
Build | UI | 7 | fail | guards none | missing: no script
Build | UI | 8 | fail | guards none | missing: no script
Build | UI | 9 | fail | guards none | missing: no script
Build | UI | 10 | fail | guards none | missing: no script
Build | AI evaluation | 1 | fail | guards 8 | missing: no script
Build | AI evaluation | 2 | fail | guards 2,5 | missing: no script
Build | AI evaluation | 3 | fail | guards 5 | missing: no script
Build | AI evaluation | 4 | fail | guards 6,P4 | missing: no script
Build | AI evaluation | 5 | fail | guards 1,9,16 | missing: no script
Build | AI evaluation | 6 | fail | guards 6 | missing: no script
Build | AI evaluation | 7 | fail | guards 1,5,P4 | missing: no script
Build | AI evaluation | 8 | fail | guards 6,P2 | missing: no script
Build | AI evaluation | 9 | fail | guards 5,6 | missing: no script
Build | AI evaluation | 10 | fail | guards 5,7 | missing: no script
Build | AI evaluation | 11 | fail | guards 1,3,7 | missing: no script
Build | AI evaluation | 12 | fail | guards 5 | missing: no script
Build | AI evaluation | 13 | fail | guards 4,10,12 | missing: no script
Build | AI evaluation | 14 | fail | guards 8 | missing: no script
Build | AI evaluation | 15 | fail | guards 1 | missing: no script
Build | AI evaluation | 16 | fail | guards 8 | missing: no script
Build | Test data | 1 | fail | guards none | missing: no script
Build | Test data | 2 | fail | guards none | missing: no script
Build | Test data | 3 | fail | guards none | missing: no script
Build | Test data | 4 | fail | guards none | missing: no script
Build | Test data | 5 | fail | guards 2,P4 | missing: no script
Build | Test data | 6 | fail | guards 3 | missing: no script
Build | Test data | 7 | fail | guards none | missing: no script
Build | Test data | 8 | fail | guards 8 | missing: no script
Build | Test data | 9 | fail | guards none | missing: no script
Build | Test data | 10 | fail | guards 5,8 | missing: no script
Build | Test data | 11 | fail | guards 8 | missing: no script
Build | Test data | 12 | fail | guards none | missing: no script
Build | Test data | 13 | fail | guards none | missing: no script
Build | Test data | 14 | fail | guards none | missing: no script
Build | Test data | 15 | parked | guards none | parked: the owner made data-room AI numbers reference only (default 31)
Measure and ship | Telemetry | 1 | fail | guards P1 | missing: no script
Measure and ship | Telemetry | 2 | fail | guards P3 | missing: no script
Measure and ship | Telemetry | 3 | fail | guards P1 | missing: no script
Measure and ship | Telemetry | 4 | fail | guards P1 | missing: no script
Measure and ship | Telemetry | 5 | fail | guards 9 | missing: no script
Measure and ship | Telemetry | 6 | fail | guards 6 | missing: no script
Measure and ship | Infra | 1 | fail | guards none | missing: no script
Measure and ship | Infra | 2 | fail | guards none | missing: no script
Measure and ship | Infra | 3 | fail | guards none | missing: no script
Measure and ship | Infra | 4 | fail | guards none | missing: no script
Measure and ship | Infra | 5 | fail | guards P5 | missing: no script
Measure and ship | Infra | 6 | fail | guards none | missing: no script
Check cold | Test | 1 | fail | guards none | 23 of 23 must steps have no script in steps/
Check cold | Test | 2 | pass | guards none | 136 check lines, 9 exit lines, summary present
Check cold | Test | 3 | fail | guards all | missing: no script
Check cold | Test | 4 | fail | guards none | missing: no script
Check cold | Test | 5 | fail | guards none | missing: no script
Check cold | Test | 6 | fail | guards 2,14,15,P4 | missing: no script
Check cold | Test | 7 | pass | guards none | every fail has an issue line and an owner
Check cold | Test | 8 | pass | guards none | 43 runs with a missing or half-written input: a line for every remaining row, no crash, no stack tra
Check cold | Security | 1 | fail | guards 11 | missing: no script
Check cold | Security | 2 | fail | guards 13,14,15 | missing: no script
Check cold | Security | 3 | fail | guards 4 | missing: no script
Check cold | Security | 4 | fail | guards none | missing: no script
Check cold | Security | 5 | fail | guards 15 | missing: no script
Check cold | Security | 6 | fail | guards 2 | missing: no script
Check cold | Security | 7 | fail | guards none | missing: no script
Check cold | Security | 8 | fail | guards none | missing: no script
Check cold | Security | 9 | fail | guards 17 | missing: no script
Check cold | Security | 10 | fail | guards 8 | missing: no script
Check cold | Reviewer | 1 | fail | guards none | missing: no script
Check cold | Reviewer | 2 | fail | guards none | missing: no script
Check cold | Reviewer | 3 | fail | guards none | missing: no script
Check cold | Reviewer | 4 | fail | guards none | missing: no script
Check cold | Reviewer | 5 | fail | guards 6,P3 | missing: no script
Check cold | Reviewer | 6 | fail | guards none | missing: no script
Check cold | Reviewer | 7 | fail | guards 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18 | missing: no script
Check cold | Reviewer | 8 | fail | guards none | missing: no script
Check cold | Reviewer | 9 | fail | guards none | missing: no script
Check cold | Reviewer | 10 | fail | guards none | missing: no script
Check cold | Reviewer | 11 | fail | guards none | missing: no script
Check cold | User tester | 1 | fail | guards 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18 | missing: no script
Check cold | User tester | 2 | fail | guards 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18 | missing: no script
Check cold | User tester | 3 | fail | guards none | missing: no script
Check cold | User tester | 4 | fail | guards none | missing: no script
Check cold | User tester | 5 | fail | guards none | missing: no script
Check cold | User tester | 6 | fail | guards none | missing: no script
Check cold | User tester | 7 | fail | guards none | missing: no script
Check cold | User tester | 8 | fail | guards none | missing: no script
Check cold | User tester | 9 | fail | guards none | missing: no script
Check cold | User tester | 10 | fail | guards none | missing: no script
Story | Demo and validation | 1 | fail | guards none | missing: no script
Story | Demo and validation | 2 | fail | guards P3 | missing: no script
Story | Demo and validation | 3 | fail | guards none | missing: no script
Story | Demo and validation | 4 | fail | guards none | missing: no script
Story | Demo and validation | 5 | fail | guards none | missing: no script
Stage | stage 1 | 1 | fail | guards - | criteria 23 of 23 complete, scenarios: none
Stage | stage 1 | 2 | pass | guards - | 23 of 23 steps have a proof and a real pass line
Stage | stage 1 | 3 | pass | guards - | 4 of 4 sheets exist, start with Agent draft and are not stubs
Stage | stage 1 | 4 | fail | guards - | missing: no script
Stage | stage 1 | 5 | fail | guards - | missing: no script
Stage | stage 1 | 6 | fail | guards - | note exists, attack not on file
Stage | stage 1 | 7 | pass | guards - | 0 checks with no guards
Stage | stage 1 | 8 | fail | guards - | missing: no script
Stage | stage 1 | 9 | fail | guards - | missing: no script

== Summary (fills the STATUS.md scoreboard)

| Group | Role | Checks | Pass | Fail | Parked | Change since last round |
|---|---|---|---|---|---|---|
| Run | Orchestrator | 10 | 0 | 10 | 0 | no earlier run |
| Build | Product | 4 | 0 | 4 | 0 | no earlier run |
| Build | Architecture | 14 | 0 | 14 | 0 | no earlier run |
| Build | Data | 5 | 0 | 5 | 0 | no earlier run |
| Build | Backend | 6 | 0 | 6 | 0 | no earlier run |
| Build | UI | 10 | 0 | 10 | 0 | no earlier run |
| Build | AI evaluation | 16 | 0 | 16 | 0 | no earlier run |
| Build | Test data | 15 | 0 | 14 | 1 | no earlier run |
| Measure and ship | Telemetry | 6 | 0 | 6 | 0 | no earlier run |
| Measure and ship | Infra | 6 | 0 | 6 | 0 | no earlier run |
| Check cold | Test | 8 | 3 | 5 | 0 | no earlier run |
| Check cold | Security | 10 | 0 | 10 | 0 | no earlier run |
| Check cold | Reviewer | 11 | 0 | 11 | 0 | no earlier run |
| Check cold | User tester | 10 | 0 | 10 | 0 | no earlier run |
| Story | Demo and validation | 5 | 0 | 5 | 0 | no earlier run |

Totals: 136 checks, 3 pass, 132 fail, 1 parked
Stage 1 exit lines true: 3 of 9
Must steps passing: 0 of 23
Slices tagged: 0
Orphan scripts: 0
Checks with guards unknown: 0

Must steps (script, then failing checks that guard it):
1 | fail | script fail: missing: no script | guard checks failing: 10
2 | fail | script fail: missing: no script | guard checks failing: 11
3 | fail | script fail: missing: no script | guard checks failing: 8
4 | fail | script fail: missing: no script | guard checks failing: 7
5 | fail | script fail: missing: no script | guard checks failing: 13
6 | fail | script fail: missing: no script | guard checks failing: 12
7 | fail | script fail: missing: no script | guard checks failing: 7
8 | fail | script fail: missing: no script | guard checks failing: 12
9 | fail | script fail: missing: no script | guard checks failing: 8
10 | fail | script fail: missing: no script | guard checks failing: 7
11 | fail | script fail: missing: no script | guard checks failing: 8
12 | fail | script fail: missing: no script | guard checks failing: 6
13 | fail | script fail: missing: no script | guard checks failing: 6
14 | fail | script fail: missing: no script | guard checks failing: 8
15 | fail | script fail: missing: no script | guard checks failing: 8
16 | fail | script fail: missing: no script | guard checks failing: 7
17 | fail | script fail: missing: no script | guard checks failing: 7
18 | fail | script fail: missing: no script | guard checks failing: 6
P1 | fail | script fail: missing: no script | guard checks failing: 6
P2 | fail | script fail: missing: no script | guard checks failing: 4
P3 | fail | script fail: missing: no script | guard checks failing: 6
P4 | fail | script fail: missing: no script | guard checks failing: 9
P5 | fail | script fail: missing: no script | guard checks failing: 4

Result: FAIL (exit 1)
