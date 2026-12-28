# Schema (`website-demo-v1`)

Standard JSON, UTF-8. No NaN or Infinity; a value that does not exist is `null`. Counts are whole numbers. Identifiers are stable strings.

## Conventions

| Term | Meaning |
| --- | --- |
| `legal_balls` | Balls that count towards an over (wides and no-balls do not). Integer. |
| `overs` | The same in cricket notation as a **string**: `"19.4"` is 19 overs and 4 balls, not the decimal 19.4. |
| `deliveries` | All balls bowled, wides and no-balls included. |
| `innings` | 1 or 2; super overs continue at 3. |
| `team_id` | e.g. `ipl-mumbai-indians`. Readable names are in `match.teams`. |
| `player_id` | Cricsheet Register identifier, or `name:<name>` for a squad member without one. Names are in `players`. |
| `label`, `is_simulated` | `"ACTUAL"` / `false`, or `"SIMULATED"` / `true`. **Show this label.** |

## `manifest.json`

| Field | Content |
| --- | --- |
| `schema_version` | `website-demo-v1` |
| `fixtures[]` | `fixture_id`, `file`, `bytes`, `sha256`, `date`, `season`, `venue`, `teams[]`, `title`, `simulated_path_ids`, `aggregate_paths`, `source_run` (seed and digests of the stored simulations) |
| `fixture_ids` | The same identifiers, in order |
| `model` | The simulator configuration |
| `paths` | Paths per fixture for statistics (1,024) and for matchcards (5), their identifiers and the seed of the simulations |
| `selection` | Seed, rule, population, fixtures by season |
| `disclosures`, `attribution` | Text to publish |
| `wikipedia_squad_pages[]` | `team_id`, `season`, `revision`, `published`, `url`, `fixtures` |

## Fixture file

Top level: `schema_version`, `fixture_id`, `match`, `players`, `actual`, `simulated`, `predictive`.

### `match`

`source_match_id`, `date` (ISO), `competition`, `season`, `match_number` (null for playoffs), `stage` (null where the source gives none), `venue`, `city`,
`teams[{team_id, name}]`, `toss{winner_team_id, decision: "bat"|"field"}`, `batting_first_team_id`, `starting_xi{team_id: [player_id]}` (no batting order implied).

### `players`

Map `player_id` → `name`, `name_source` (`cricsheet_match`, `cricsheet_register`, `wikipedia_squad`), `team_id`, `in_starting_xi`.

### Matchcard: `actual`, and each of `simulated[]`

One structure for both.

| Field | Content |
| --- | --- |
| `label`, `is_simulated`, `path_id` | `path_id` 0 to 4 for simulations, null for the actual match. A simulation is identified by (`fixture_id`, `path_id`). |
| `result` | `outcome` (`win`, `tie`), `winner_team_id`, `margin{type: "runs"\|"wickets"\|"super_over"\|"tie", value}`, `decided_by_super_over` |
| `innings[]` | The two regular innings, below |
| `super_overs[]` | Same structure; not counted in any statistic except the winner |
| `substitutions[]` | Impact Player: `innings`, `after_deliveries`, `after_legal_balls` (of that innings), `team_id`, `player_in_id`, `player_out_id`, `reason` |

**Innings:** `innings`, `batting_team_id`, `bowling_team_id`, `runs`, `wickets`, `legal_balls`, `overs`, `target` (null in the first innings), `ended`
(`all_out`, `target_reached`, `overs_complete`, `other`), `extras{wides, noballs, byes, legbyes, penalty, total}` (runs), `fours`, `sixes`, and:

| Field | Content |
| --- | --- |
| `batting[]` | In order of appearance: `position`, `player_id`, `runs`, `balls` (no-balls faced count, wides do not), `fours`, `sixes` (off the bat, to the boundary), `strike_rate` (runs per 100 balls, 2 decimals; null with no ball faced), `dismissed`, `dismissal{kind, bowler_id, fielders[{player_id, substitute}]}` or null, `retired` (e.g. `retired hurt`, not out and not back; else null) |
| `did_not_bat` | Players of the side at the end of the innings, after substitutions, who did not come to the crease |
| `bowling[]` | In order of first use: `player_id`, `legal_balls`, `overs`, `maidens` (six legal balls of one over by one bowler with nothing charged to them), `runs` (off the bat, wides, no-balls; not byes, leg byes, penalties), `wickets` (not run outs), `economy` (runs per six legal balls, 2 decimals), `dots`, `wides`, `noballs` (**runs**, not numbers of balls) |
| `fall_of_wickets[]` | `wicket`, `runs` (team score), `legal_balls`, `over` (`"2.6"` is the sixth ball of the third over; a wicket on a wide or no-ball shows the legal balls before it), `player_id`, `kind` |
| `progression.by_delivery` | Parallel arrays `runs`, `wickets`, `legal_balls`: cumulative after each delivery |
| `progression.by_over[]` | For each over begun: `over` (from 1), `runs`, `wickets`, `legal_balls` (cumulative at its end), `runs_in_over`, `wickets_in_over`, `complete` (six legal balls) |

A dismissal's `bowler_id` is null where the bowler gets no credit. An empty `fielders` for a run out means **unknown**, not that nobody was involved.

## `predictive` (label `SIMULATED`)

`paths` = 1,024.

### `match_winner`

`teams[{team_id, wins, probability}]` (probability = wins / paths, unsmoothed; super overs included), `ties`, `tie_probability`, `level_after_regular_innings`
(paths that needed a super over).

### `innings[]` (first and second; the batting side is fixed by the toss)

`innings`, `batting_team_id`, distributions `runs`, `wickets`, `fours`, `sixes`, `legal_balls`, and `progression`.

**Second-innings figures are chases:** they stop when the target is reached, and the target differs from path to path.

### Distribution object

| Field | Content |
| --- | --- |
| `n` | Paths counted |
| `mean`, `median`, `sd` | `sd` divides by n − 1. 4 decimals |
| `quantiles` | Keys `0.025`, `0.05`, `0.1`, `0.25`, `0.5`, `0.75`, `0.9`, `0.95`, `0.975`; linear interpolation between order statistics |
| `histogram` | `{start, counts}`: `counts[i]` paths had the value `start + i`. Unit bins, zeros included between the ends |

All fields but `n` are null if `n` is 0. Central intervals: 50% = `0.25` to `0.75`, 80% = `0.1` to `0.9`, 95% = `0.025` to `0.975`.

### `progression`

`over` = 1 to 20, and for `runs` and `wickets`: `mean[20]` and `quantiles{q: [20]}` of the **cumulative** value at the end of each over. The median line is `0.5`.

**Terminal scores are carried forward.** A path whose innings has ended (all out, or target reached) keeps its last value in all later overs, so every point summarizes all
1,024 paths. Nothing is conditional on an innings still being alive. `paths_with_over_begun[20]` says in how many paths a ball of that over was bowled.
To overlay an actual innings, carry its last value forward in the same way, or end its line where it ended.

### `players[]`

Everyone who started or came on in at least one path (regular innings only).

| Field | Content |
| --- | --- |
| `player_id`, `team_id` | |
| `paths_participated` | Paths in the starting eleven or brought on. `1024 − this` = did not take part |
| `batting.paths_batted` | Paths in which the player came to the crease. `paths_participated − this` = took part and did not bat |
| `batting.runs` | Distribution **over the paths in which they batted** (a score of 0 is in it) |
| `batting.balls_faced_mean`, `batting.runs_mean_over_all_paths` | The first over paths batted; the second over all 1,024, counting 0 |
| `bowling.paths_bowled` | Paths in which they bowled |
| `bowling.wickets` | Distribution **over the paths in which they bowled** |
| `bowling.runs_conceded_mean`, `bowling.legal_balls_mean`, `bowling.wickets_mean_over_all_paths` | As named |
| `actual` | `participated`, `batting{runs, balls, fours, sixes, dismissed}` or null (did not bat), `bowling{legal_balls, runs, wickets, maidens}` or null (did not bowl) |

`actual_participants_without_prediction` lists players who took part in the actual match but in no path (possible only for an Impact Player the proxy squad lacked).
