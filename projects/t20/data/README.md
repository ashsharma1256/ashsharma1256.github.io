# T20 simulation demonstration: data export

Actual and simulated matchcards of five historical IPL matches, and predictive statistics from 1,024 simulated matches of each.
`schema.md` describes every field. `manifest.json` lists the files, the model configuration, the selection rule and the attribution.

```
manifest.json
fixtures/ipl-<match>.json      one per fixture: match, players, actual, simulated (5), predictive
README.md  schema.md
```

## Read this first

- These are historical **development** fixtures from 2022 to 2024.
- The model was evaluated on development seasons, **not on an independent held-out test**.
- The simulated trajectories are stochastic realizations. They are **not attempts to reproduce** a particular historical match.
- Historical Impact Player nominees use a **documented proxy**: the franchise's squad as published on English Wikipedia before the match day, not the nominees actually named.
- Predictive skill was **insufficient** to justify continued profitability-oriented development. On the 72 development matches this fixture set is drawn from, the more likely
  winner won 34 times (47%) and the Brier score was 0.258, where a coin scores 0.250.
- The model was **never evaluated against market prices**.
- The five fixtures were chosen by a fixed rule that looks at no result. **They are not evidence of predictive accuracy**, and five matches could not be.

## Provenance

- Actual matches: [Cricsheet](https://cricsheet.org/) ball-by-ball records.
- Simulated matches and statistics: the stored forecast-mean simulations of Stage 7D (seed 704), made after the toss from information available before the first ball.
  No simulation was run and no model was trained or changed for this export.
- Matchcards: path identifiers 0 to 4 of every fixture, fixed before any was read. Statistics: all 1,024 paths.
- Networks, correction and policies used earlier seasons for their fitted values, but their designs were chosen on 2022 to 2024.

## Limitations

- **Chases:** across the 72 development matches, simulated second innings scored about 5 to 9 runs too few, traced afterwards to weak pacing. Second-innings totals, wickets and balls carry this.
- **Teams and line-ups:** expected totals hardly tracked actual ones (correlation 0.08). Player roles are told apart; players in the same role barely.
- **Winner probabilities:** mildly overconfident on the development matches, with no ability to rank matches detected.
- **Fielding** in simulated matches is a probabilistic attribution and measures no fielding skill. No wicketkeeper or captain is identified, in actual or simulated cards.
- Simulated matches have no retirements, penalty runs, injuries, weather interruptions or revised targets.
- Actual records can lack a fielder's name (`player_id` null or an empty list). Substitutions are placed where the source records them, which can be later than they were made.
- The 72 matches, and so these five, are uninterrupted 20-over matches that one side won. That is known only after a match.

## Attribution and reuse

Show the text of `attribution` in `manifest.json` on the website, unchanged, with working links.

- **Cricsheet (ODC-By 1.0):** credit it, state the licence and keep the notice with any redistribution of the data.
- **Wikipedia (CC BY-SA 4.0), share-alike:** which players a simulation could bring on as Impact Player, and the names marked `wikipedia_squad`, come from squad pages
  (`wikipedia_squad_pages` in the manifest links the revisions). Whether statistics computed with those lists are an adaptation is not settled. The cautious course is to
  publish these JSON files under CC BY-SA 4.0 and say so beside the attribution. This concerns the four fixtures of 2023 and 2024.
- The repository that produced this export has no licence decided.
- Team, league and player names identify real people and organizations. Nothing here implies their endorsement.

No raw dataset, model weights, supplementary line-up file or market data is included.
