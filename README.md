# Front Row Upgrade Queue

[![CI](https://github.com/anyawee-sr/assignment-front-row-upgrade-queue/actions/workflows/ci.yml/badge.svg)](https://github.com/anyawee-sr/assignment-front-row-upgrade-queue/actions/workflows/ci.yml)

Picks which fan in a concert queue gets one free front row upgrade.

The logic is a pure TypeScript function, `buildFrontRowUpgradeQueue(entries, now)`. It doesn't depend on React, it doesn't mutate its input and it uses no randomness. A small React page lets you try it on sample data.

**Live demo:** https://assignment-front-row-upgrade-queue.vercel.app/

https://github.com/user-attachments/assets/39c1d46b-9d9a-46c9-bdeb-3c7060bd9074

![The demo page: winner, top candidates, fan groups and excluded entries](docs/screenshot.png)

## Contents

- [The task](#the-task)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Trying the demo](#trying-the-demo)
- [How it works](#how-it-works)
- [API](#api)
- [Assumptions](#assumptions)
- [Answers](#answers)
- [Performance](#performance)
- [Tests](#tests)
- [Project structure](#project-structure)
- [AI assistance](#ai-assistance)

## The task

A summary of the take-home assignment:

- A concert has **one free front row upgrade**. Given the fans in the upgrade queue and the current time, pick who gets it.
- Some entries can't win: cancelled, already upgraded, blocked, an invalid or zero ticket value, or a concert that has already started.
- One person may use several accounts. Accounts that share a phone number, device or payment account, directly or through other accounts, form one **fan group**, and a group gets only one chance.
- The result lists the winner, the fan groups and the excluded entries, each with **reasons** a person can read.
- The same input must always give the same result: no randomness and no changes to the input.
- Three optional modes change the scoring: **Rush Hour**, **VIP Hour** and **Fair Queue**.
- A page shows the result and lets you move the clock, edit loyalty points and switch modes.
- This README answers the assignment's 7 questions in [Answers](#answers).

## Tech stack

- TypeScript
- React 19
- Vite
- Vitest
- Playwright (one end-to-end test)
- ESLint and Prettier
- husky and lint-staged
- tsx (runs the benchmark)
- Claude (Anthropic), as a coding assistant (see [AI assistance](#ai-assistance))

## Getting started

You need Node.js and npm. The project was developed and tested on Node.js 24.14.

```bash
git clone https://github.com/anyawee-sr/assignment-front-row-upgrade-queue.git
cd assignment-front-row-upgrade-queue
npm install
npm run dev
```

Then open the URL Vite prints, usually http://localhost:5173.

## Scripts

| Script               | What it does                                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| `npm run dev`        | Starts the demo page                                                                                        |
| `npm run build`      | Type-checks, then builds the page into `dist/`                                                              |
| `npm run preview`    | Serves the built page                                                                                       |
| `npm test`           | Runs all 197 tests once, including a 100k-entry performance test                                            |
| `npm run test:watch` | Runs the tests again on every change                                                                        |
| `npm run test:e2e`   | Builds the page and runs the end-to-end test in Chromium (run `npx playwright install chromium` once first) |
| `npm run bench`      | Times 10k, 100k and 500k generated entries (see [Performance](#performance))                                |
| `npm run typecheck`  | Checks types with TypeScript                                                                                |
| `npm run lint`       | Checks the code with ESLint (`lint:fix` fixes what it can)                                                  |
| `npm run format`     | Formats every file with Prettier (`format:check` only checks)                                               |

A pre-commit hook (husky and lint-staged) runs ESLint and Prettier on the files you commit.

## Trying the demo

The page starts at a fixed time, **18:00**, two hours before the show. It never uses the real clock, so it shows the same result every time. The **How scoring works** table next to the clock shows the current point values and which mode changed them. **Reset time** and **Reset loyalty** undo your changes separately.

The sample fans are named after Game of Thrones characters, and each one shows one rule:

| Try this                              | What happens                                                                       |
| ------------------------------------- | ---------------------------------------------------------------------------------- |
| Open the page                         | **Jon** wins with 95 points; **Daenerys** (VIP) is close behind with 90            |
| Press **+15 min**                     | Daenerys passes 60 minutes of waiting, gets the long wait bonus and takes the lead |
| Set Daenerys's loyalty points to 1000 | She wins without waiting                                                           |
| Turn on **Rush Hour**                 | Waiting time counts double                                                         |
| Press **+1 hour** twice               | The concert has started, so nobody can win                                         |

Other rules in the sample data:

- **Indirect link:** Arya ─phone─ Sansa ─device─ Bran form one group. Arya's and Sansa's phone numbers are written differently.
- **Bridge account:** Littlefinger is cancelled but still links Sam and Gilly.
- **Moved upgrade history:** Tyrion loses 45 points for upgrades recorded on his old, cancelled account.
- **Linked to a blocked account:** Joffrey is blocked, so Tommen can't win.
- **Group already upgraded:** Jaime was upgraded, so Cersei can't win.
- **Invalid ticket values:** `"abc"`, `0`, `"฿1500"` and `null`.
- **Joins later:** Benjen joins in 10 minutes and becomes eligible after +15 min.

## How it works

```
entries ─► parse ─► group (union-find) ─► exclude ─► score ─► one representative per group ─► winner + top 3
```

1. **Parse** every entry: ticket value, times, and the keys used for linking.
2. **Group every entry**, including ones that will be excluded later (see [why](#2-how-do-you-stop-one-fan-group-from-dominating)).
3. **Exclude** entries. Entry-level rules run first; then a blocked or already-upgraded entry excludes its whole group.
4. **Score** the eligible entries. The recent-upgrade penalty uses the whole group's history.
5. **Pick the best eligible entry of each group** as its representative.
6. **Pick the winner and the top 3** from the representatives.

### Linking entries

Two entries belong to the same fan group if they share any of these, directly or through a chain:

| Field            | Normalized as      | Example                              |
| ---------------- | ------------------ | ------------------------------------ |
| `fanId`          | trimmed            | `fan-jon`                            |
| `phoneNumber`    | digits only        | `081-234-5678` → `0812345678`        |
| `deviceId`       | trimmed, lowercase | `DEV-WINTERFELL ` → `dev-winterfell` |
| `paymentAccount` | trimmed, lowercase | `KBANK-111` → `kbank-111`            |

Empty values (`null`, `""`, spaces only, a phone number with no digits) never link anyone. Keys are namespaced (`phone:…`, `device:…`), so a phone number can't accidentally match a device ID with the same text.

### Exclusion rules

Entry-level rules are checked in this order, and the first one that fails is the reason:

| #   | Rule                                 | Reason                                 |
| --- | ------------------------------------ | -------------------------------------- |
| 1   | `status` is `cancelled`              | Cancelled entry                        |
| 2   | `status` is `upgraded`               | Already upgraded                       |
| 3   | `membership` is `blocked`            | Fan is blocked                         |
| 4   | `eventStartsAt` can't be parsed      | Invalid event start time               |
| 5   | `now` is at or after `eventStartsAt` | Concert has already started            |
| 6   | `joinedQueueAt` can't be parsed      | Invalid queue join time                |
| 7   | `joinedQueueAt` is after `now`       | Not yet in queue                       |
| 8   | ticket value can't be parsed         | Invalid ticket value                   |
| 9   | ticket value is 0 or less            | Ticket value must be greater than zero |

Rule 7 also covers an entry that joined after the concert started: by the time `now` passes its join time, rule 5 has already excluded it.

Group-level rules apply to entries that passed the rules above:

| Rule                                      | Reason                                |
| ----------------------------------------- | ------------------------------------- |
| Someone in the group is blocked           | Linked to a blocked account           |
| Someone in the group was already upgraded | Fan group already received an upgrade |

### Scoring

| Part            | Points                        | Cap  | Example reason                                            |
| --------------- | ----------------------------- | ---- | --------------------------------------------------------- |
| Waiting time    | 1 per whole minute            | none | `Waited 45 min (+45)`                                     |
| Long wait bonus | +20 from 60 minutes           | 20   | `Long wait bonus (+20)`                                   |
| Loyalty         | points ÷ 20                   | 50   | `1000 loyalty points (+50)`                               |
| VIP             | +15                           | 15   | `VIP member (+15)`                                        |
| Ticket value    | value ÷ 500                   | 10   | `Ticket value 3000 (+6)`                                  |
| Recent upgrades | -15 each, for the whole group | none | `3 upgrades in last 30 days across linked accounts (-45)` |

Scores are rounded to 2 decimals before comparing, so floating point noise can't decide a winner. Missing `loyaltyPoints` and `upgradesLast30Days` count as 0, and a missing `membership` counts as regular.

## API

```ts
buildFrontRowUpgradeQueue(
  entries: readonly TTicketQueueEntry[],
  now: Date,
  options?: { modes?: { rushHour?: boolean; vipHour?: boolean; fairQueue?: boolean } },
): TFrontRowUpgradeResult;
```

### Changes to the given shape

- **Added `topCandidates`** to the result: the best representatives, highest first (up to 3). The page shows them.
- **Added an optional third `options` parameter** for the modes. The two-argument call from the task works as before.
- **`entries` is `readonly`**, so TypeScript stops the function from changing the caller's array. A plain array can still be passed in.
- `fanGroups` includes single-entry groups, so every entry is in exactly one group. The page shows only groups with 2 or more entries.

## Assumptions

- Dates are ISO 8601 strings with a time zone, such as `2026-12-12T20:00:00+07:00`. Without one, `Date.parse` reads the time in the machine's local time zone, so the result could differ between machines. Each entry's own `eventStartsAt` is used, so one queue can hold entries for different shows.
- Phone numbers are in local format (`0XX…`). `+66 81…` is not converted to `081…`, so the two don't link.
- `fanId` identifies an account, so entries with the same `fanId` are always in the same group, even with no other shared details. The task's linking rules don't list `fanId`, but without it one account with two entries would get two chances.
- A currency symbol makes a ticket value invalid (`"฿1500"`, `"1500 THB"`), since no currency is guaranteed. Commas are allowed (`"2,500"`).
- Entry `id`s are unique. With duplicate ids, the last tie-break (by id) can't separate two entries, so the result could depend on input order.

## Answers

### 1. How does your priority score work?

The score adds up independent parts, and each part writes its own reason, so a fan can see exactly why they ranked where they did.

| Kind of part              | Parts                                                    | Limit               | Why                                                                  |
| ------------------------- | -------------------------------------------------------- | ------------------- | -------------------------------------------------------------------- |
| **Waiting** (main factor) | 1 point per minute, +20 bonus at 60 minutes              | no cap              | Anyone who waits long enough can win                                 |
| **Things money can buy**  | loyalty (max +50), VIP (+15), ticket value (max +10)     | at most 75 together | A wealthy VIP can't jump ahead of someone who has waited much longer |
| **Recent upgrades**       | -15 per upgrade in the last 30 days, for the whole group | no cap              | The same fans don't win every time                                   |

Ticket value has the smallest weight of all. All the numbers live in one config object, which keeps them easy to tune.

### 2. How do you stop one fan group from dominating?

- **One representative per group.** Only the best eligible entry of each group competes for the winner and the top 3.
- **Groups are built from every entry, including excluded ones.** This closes the "bridge account" loophole:
  ```
  A (waiting) ─phone─ B (cancelled) ─device─ C (waiting)
  ```
  If B were removed before grouping, as the task's step order suggests, A and C would become two separate groups with two chances. Grouping first keeps them together.
- **Blocked and already-upgraded status spreads to the whole group.**
- **The recent-upgrade penalty uses the whole group's history.** It takes the highest count per `fanId` and adds those up across the group, so moving upgrade history onto a second account doesn't help.

The bridge account and the spread-out history are the two edge cases I found beyond the task's list. Both have tests.

### 3. How do you break ties?

1. Higher score wins.
2. On equal scores, the earlier `joinedQueueAt` wins.
3. On equal join times, the smaller `id` wins, compared with plain `<`/`>`. I avoided `localeCompare` because its result depends on the machine's locale.

The same order picks each group's representative and the overall winner. A win decided by a tie-break gets an extra reason, for example `Tied on score with 1 other; joined queue earliest`. The result is the same for any input order, and a test runs the same entries in every rotation and in reverse.

### 4. What is the time complexity of your grouping logic?

**About O(n).**

- **Grouping** uses union-find with path compression and union by size. A hash map remembers the first entry seen for each normalized key; a later entry with the same key is joined to that first entry. Entries are never compared in pairs. With at most 4 keys per entry this is O(n · α(n)), and α (inverse Ackermann) is at most 4 for any realistic n.
- **Winner and top 3** come from one pass that keeps a sorted list of at most 3 candidates, instead of sorting everyone. Each candidate needs at most 3 comparisons.
- **Everything else** (parsing, exclusion, scoring) is one pass over the entries.

The [benchmark](#performance) agrees: 10 times more entries take about 10 times longer.

### 5. What is one case where your system may still feel unfair?

- **False links.** A shared family iPad, an internet café computer or a box office device links people who have nothing to do with each other. One blocked user can then block a whole family, and chains can grow very large; the benchmark's 10,000-entry shared-device group is exactly this case.
- **Placeholder values.** Values like `"N/A"` or `"0000000000"` would link strangers. They are not filtered.
- **Several accounts still help a little.** They can't win twice, but the group's representative is its best entry, so more entries give more chances of an early `joinedQueueAt`.
- **The long wait bonus is a step.** At 59 minutes you have 20 fewer points than at 60, which can decide a close race.
- **People who can't wait in line** have no way to make up for it.

### 6. How do Rush Hour, VIP Hour, and Fair Queue Mode work?

Each mode replaces values in the scoring config, and the modes change different values, so any combination can be on at the same time:

| Mode       | Change                                                                     |
| ---------- | -------------------------------------------------------------------------- |
| Rush Hour  | Waiting time 1 → 2 points per minute; long wait bonus from 60 → 30 minutes |
| VIP Hour   | VIP bonus +15 → +25 (an advantage, not a guaranteed win)                   |
| Fair Queue | Recent upgrade penalty -15 → -30 each                                      |

Reasons name the mode that changed their points, for example `Waited 45 min (+90, Rush Hour)` and `VIP member (+25, VIP Hour)`. With Rush Hour on, the VIP bonus matters relatively less. That is intended, because the point of a rush hour is to reward waiting.

### 7. What would you improve with more time?

- **Make links smarter.** Spread "blocked" only through strong links (`fanId`, payment, phone) and not through a shared device. Give link types different weights. Flag unusually large groups for a human to review.
- **Clean input better.** Block placeholder values, convert `+66` phone numbers, and accept only decimal ticket values: `Number()` currently also accepts `"0x10"` and `"1e3"`.
- **Report every exclusion reason,** not just the first one.
- **Use less memory.** The result takes about twice the memory of the input, mostly the reason strings. They could be built only when shown.
- **Handle 100k entries on the page** with a virtualized table. The algorithm is fast enough; rendering 100k table rows is what would freeze the browser.
- **Test the page more,** with React Testing Library tests for each control and more Playwright flows (the other modes, excluded entries). Today one end-to-end test covers the main flow, and the rest of the tests cover the logic.

## Performance

`npm run bench` generates realistic data with a seeded random generator (mulberry32), so every run uses the same data. The data has:

- one huge group of up to 10,000 entries sharing one device,
- one chain of up to 1,000 entries where each entry links only to its neighbours (the worst case for union-find),
- about 20% of the remaining entries sharing devices in small groups, and about 5% cancelled.

Node v24.14.1, AMD Ryzen 5 2600 (12 threads). Median of 3 runs after one warm-up run; memory measured after garbage collection.

| Entries | Time     | Input memory | Result memory | Groups  | Largest group | Excluded |
| ------- | -------- | ------------ | ------------- | ------- | ------------- | -------- |
| 10,000  | 81 ms    | 4 MB         | 9 MB          | 7,673   | 1,000         | 2,120    |
| 100,000 | 869 ms   | 38 MB        | 74 MB         | 76,133  | 10,000        | 20,731   |
| 500,000 | 5,464 ms | 193 MB       | 408 MB        | 416,047 | 10,000        | 65,343   |

Time and memory grow in line with the number of entries. The test suite also checks that 100,000 entries finish in under 3 seconds. The limit is loose so slow machines don't fail it, but an O(n²) version would go far past it.

## Tests

`npm test` runs 197 tests. CI runs them, with lint, type checks and the build, on every push.

[docs/tests.md](docs/tests.md) maps each test the task asks for, and each edge case I added, to the test that covers it.

## Project structure

```
src/
  core/                 pure logic, no React
    types.ts            input and result types
    parse.ts            ticket values and times
    normalize.ts        phone numbers, IDs and linking keys
    exclusion.ts        entry-level and group-level rules
    unionFind.ts        disjoint sets
    grouping.ts         fan groups and connection reasons
    scoring.ts          score, reasons and modes
    select.ts           tie-break order, representative, winner and top 3
    buildFrontRowUpgradeQueue.ts
  data/                 demo entries (sample-entries.json) and start times
  ui/                   React page
bench/                  data generator and benchmark
tests/                  Vitest tests
docs/tests.md           which test covers which requirement
```

## AI assistance

Built with Claude (Anthropic) as a coding assistant. Design decisions and review of every change were done by hand; Claude helped write the code, tests and documentation and explained the trade-offs.
