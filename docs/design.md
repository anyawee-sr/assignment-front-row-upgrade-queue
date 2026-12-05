# Design notes

Details behind the [README](../README.md) answers.

## Pipeline

```
entries ─► parse ─► group (union-find) ─► exclude ─► score ─► one representative per group ─► winner + top 3
```

1. **Parse** every entry: ticket value, times, and the keys used for linking.
2. **Group every entry**, including ones that will be excluded later (see [why](../README.md#2-how-do-you-stop-one-fan-group-from-dominating)).
3. **Exclude** entries. Entry-level rules run first; then a blocked or already-upgraded entry excludes its whole group.
4. **Score** the eligible entries. The recent-upgrade penalty uses the whole group's history.
5. **Pick the best eligible entry of each group** as its representative.
6. **Pick the winner and the top 3** from the representatives.

## Linking entries

Two entries belong to the same fan group if they share any of these, directly or through a chain:

| Field            | Normalized as      | Example                              |
| ---------------- | ------------------ | ------------------------------------ |
| `fanId`          | trimmed            | `fan-jon`                            |
| `phoneNumber`    | digits only        | `081-234-5678` → `0812345678`        |
| `deviceId`       | trimmed, lowercase | `DEV-WINTERFELL ` → `dev-winterfell` |
| `paymentAccount` | trimmed, lowercase | `KBANK-111` → `kbank-111`            |

Empty values (`null`, `""`, spaces only, a phone number with no digits) never link anyone. Keys are namespaced (`phone:…`, `device:…`), so a phone number can't accidentally match a device ID with the same text.

## Exclusion rules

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

## Scoring

| Part            | Points                        | Cap  | Example reason                                            |
| --------------- | ----------------------------- | ---- | --------------------------------------------------------- |
| Waiting time    | 1 per whole minute            | none | `Waited 45 min (+45)`                                     |
| Long wait bonus | +20 from 60 minutes           | 20   | `Long wait bonus (+20)`                                   |
| Loyalty         | points ÷ 20                   | 50   | `1000 loyalty points (+50)`                               |
| VIP             | +15                           | 15   | `VIP member (+15)`                                        |
| Ticket value    | value ÷ 500                   | 10   | `Ticket value 3000 (+6)`                                  |
| Recent upgrades | -15 each, for the whole group | none | `3 upgrades in last 30 days across linked accounts (-45)` |

Scores are rounded to 2 decimals before comparing, so floating point noise can't decide a winner. Missing `loyaltyPoints` and `upgradesLast30Days` count as 0, and a missing `membership` counts as regular.

## Changes to the given shape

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
e2e/                    Playwright end-to-end test
docs/
  design.md             this file
  tests.md              which test covers which requirement
```
