# Tests

How each test the task asks for (section 10, "Required Tests") maps to the test files.

Run them with `npm test`. Every test uses a fixed `now`, so results don't depend on the clock.

## Required tests

Tests 1–4 are checked twice: the rule on its own (unit test), and through `buildFrontRowUpgradeQueue` (integration test), where the entry that would otherwise win is excluded and the runner-up wins instead.

| #   | Required by the task                            | Unit test (the rule itself)                                                                                                                                                     | Integration (through `buildFrontRowUpgradeQueue`)                                                                                                         |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Cancelled entries cannot win                    | [exclusion.test.ts:21](../tests/exclusion.test.ts#L21) `excludes a cancelled entry`                                                                                             | [buildFrontRowUpgradeQueue.test.ts:89](../tests/buildFrontRowUpgradeQueue.test.ts#L89) `cannot win › a cancelled entry`                                   |
| 2   | Entries after the concert start time cannot win | [exclusion.test.ts:31](../tests/exclusion.test.ts#L31) `excludes everyone once now reaches the event start`, [:40](../tests/exclusion.test.ts#L40) joined after the event start | [buildFrontRowUpgradeQueue.test.ts:89](../tests/buildFrontRowUpgradeQueue.test.ts#L89) `cannot win › an entry after the concert starts`                   |
| 3   | Blocked fans cannot win                         | [exclusion.test.ts:56](../tests/exclusion.test.ts#L56) `excludes a blocked fan`                                                                                                 | [buildFrontRowUpgradeQueue.test.ts:89](../tests/buildFrontRowUpgradeQueue.test.ts#L89) `cannot win › a blocked fan`                                       |
| 4   | Invalid or zero ticket values cannot win        | [exclusion.test.ts:61](../tests/exclusion.test.ts#L61) `null`, `''`, `'abc'`; [:65](../tests/exclusion.test.ts#L65) `0`, `'0'`, `-500`, `'-500'`                                | [buildFrontRowUpgradeQueue.test.ts:89](../tests/buildFrontRowUpgradeQueue.test.ts#L89) `cannot win › an invalid ticket value` and `› a zero ticket value` |
| 5   | Different phone formatting connects entries     | [normalize.test.ts:6](../tests/normalize.test.ts#L6) all 3 formats from the task (`081-234-5678`, `081 234 5678`, ` 0812345678`)                                                | [grouping.test.ts:17](../tests/grouping.test.ts#L17) `links phone numbers written in different formats`                                                   |
| 6   | Indirect connections create one fan group       | —                                                                                                                                                                               | [grouping.test.ts:28](../tests/grouping.test.ts#L28) A–B phone, B–C device, C–D payment → one group                                                       |
| 7   | The same input always gives the same winner     | —                                                                                                                                                                               | [buildFrontRowUpgradeQueue.test.ts:111](../tests/buildFrontRowUpgradeQueue.test.ts#L111) `gives the same winner for the same input`                       |

[buildFrontRowUpgradeQueue.test.ts:85](../tests/buildFrontRowUpgradeQueue.test.ts#L85) first checks that the favorite wins when nothing excludes it, so the tests 1–4 cases fail if the rule stops working, not just if the setup changes.

Each test is marked with a `// Test N` comment above it.

## Edge cases we added

The task asks for at least two. Each is marked with a `// EN` comment. Rows starting with `[Task N]` test a rule the task states in that section; the rest are cases we found ourselves.

| #   | Edge case                                                                  | Why it matters                                                       | Test                                                                                                                                              |
| --- | -------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | A cancelled account still links A and C                                    | Cancelling the middle account must not split a fan group             | [grouping.test.ts:46](../tests/grouping.test.ts#L46)                                                                                              |
| E2  | Upgrades spread across linked accounts still count                         | Moving upgrade history to another account must not avoid the penalty | [buildFrontRowUpgradeQueue.test.ts:142](../tests/buildFrontRowUpgradeQueue.test.ts#L142)                                                          |
| E3  | Same `fanId` is one group without shared contact details                   | One account with several entries is one fan                          | [grouping.test.ts:57](../tests/grouping.test.ts#L57)                                                                                              |
| E4  | An account linked to a blocked account cannot win                          | A blocked fan can't win through a second account                     | [exclusion.test.ts:127](../tests/exclusion.test.ts#L127)                                                                                          |
| E5  | A group that already got an upgrade cannot win                             | One upgrade per fan group per round                                  | [exclusion.test.ts:137](../tests/exclusion.test.ts#L137)                                                                                          |
| E6  | [Task 4] Empty values (`''`, `'   '`, `null`, `'N/A'`) don't link accounts | Two accounts with no device ID are not the same fan                  | [grouping.test.ts:67](../tests/grouping.test.ts#L67)                                                                                              |
| E7  | Any input order gives the same result                                      | Determinism shouldn't depend on array order                          | [buildFrontRowUpgradeQueue.test.ts:119](../tests/buildFrontRowUpgradeQueue.test.ts#L119)                                                          |
| E8  | [Task 7] The input is not mutated (deep frozen)                            | The caller's data stays as it was                                    | [buildFrontRowUpgradeQueue.test.ts:133](../tests/buildFrontRowUpgradeQueue.test.ts#L133)                                                          |
| E9  | An entry that joins later becomes eligible as time moves                   | Supports the +5 / +15 / +1 hour buttons                              | [buildFrontRowUpgradeQueue.test.ts:163](../tests/buildFrontRowUpgradeQueue.test.ts#L163)                                                          |
| E10 | `'฿1500'`, `'12abc'`, `NaN` are invalid ticket values                      | `parseFloat` would accept `'12abc'` as 12                            | [exclusion.test.ts:70](../tests/exclusion.test.ts#L70)                                                                                            |
| E11 | Empty input, or everyone excluded → `winner: null`                         | No crash and no fake winner                                          | [buildFrontRowUpgradeQueue.test.ts:176](../tests/buildFrontRowUpgradeQueue.test.ts#L176), [:186](../tests/buildFrontRowUpgradeQueue.test.ts#L186) |
| E12 | [Task 9] 100,000 entries in under 3 seconds                                | Catches a change that makes grouping compare every pair              | [performance.test.ts:10](../tests/performance.test.ts#L10)                                                                                        |

## End-to-end test

[e2e/happy-flow.spec.ts](../e2e/happy-flow.spec.ts) runs the built page in Chromium with Playwright (`npm run test:e2e`). It checks the main flow of the page from section 8 of the task: Jon wins at 18:00, **+15 min** makes Daenerys win, **Reset time** brings Jon back, raising Daenerys's loyalty points makes her win, **Reset loyalty** brings Jon back, and turning on **Rush Hour** changes the rules table to +2 per minute and makes Daenerys win again. It isn't part of `npm test` or CI.

## Other test files

| File                                                        | What it covers                                        |
| ----------------------------------------------------------- | ----------------------------------------------------- |
| [scoring.test.ts](../tests/scoring.test.ts)                 | Each score part, caps, rounding, group upgrade counts |
| [select.test.ts](../tests/select.test.ts)                   | Ranking, top 3 selection, tie-break reasons           |
| [modes.test.ts](../tests/modes.test.ts)                     | Rush Hour, VIP Hour, Fair Queue                       |
| [unionFind.test.ts](../tests/unionFind.test.ts)             | Union-find, including a long chain                    |
| [parse.test.ts](../tests/parse.test.ts)                     | Ticket value and time parsing                         |
| [sampleData.test.ts](../tests/sampleData.test.ts)           | The demo data tells the story the page describes      |
| [format.test.ts](../tests/format.test.ts)                   | Time display in Bangkok time                          |
| [generateEntries.test.ts](../tests/generateEntries.test.ts) | Benchmark data generator                              |
| [makeEntry.test.ts](../tests/makeEntry.test.ts)             | Test helper                                           |
