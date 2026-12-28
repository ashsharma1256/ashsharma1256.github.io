
"use strict";

const DATA_ROOT = "/projects/t20/data/";

const $ = id => document.getElementById(id);

const abbreviations = {
    "ipl-royal-challengers": "RCB",
    "ipl-lucknow-super-giants": "LSG",
    "ipl-sunrisers-hyderabad": "SRH",
    "ipl-delhi-capitals": "DC",
    "ipl-mumbai-indians": "MI",
    "ipl-punjab-kings": "PBKS",
    "ipl-rajasthan-royals": "RR"
};

let manifest;
let fixture;
let requestNumber = 0;

const fixtureCache = new Map();

function escapeHTML(value) {
    return String(value ?? "—").replace(
        /[&<>"']/g,
        c => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[c]
    );
}

function teamName(id) {
    return fixture.match.teams.find(
        team => team.team_id === id
    )?.name ?? id;
}

function teamShort(id) {
    return abbreviations[id] ?? teamName(id);
}

function playerName(id) {
    if (!id) return "Unknown";
    return fixture.players[id]?.name ?? "Unknown";
}

function formatDate(value) {
    return new Date(value + "T12:00:00").toLocaleDateString(
        "en-US",
        {
            month: "long",
            day: "numeric",
            year: "numeric"
        }
    );
}

function formatNumber(value, digits = 1) {
    return value == null ? "—" : Number(value).toFixed(digits);
}

function formatPercent(value) {
    return (100 * value).toFixed(1) + "%";
}

async function readJSON(path) {
    const response = await fetch(DATA_ROOT + path);

    if (!response.ok) {
        throw new Error(`Unable to load ${path}`);
    }

    return response.json();
}

function resultText(card) {
    const result = card.result;

    if (result.outcome === "tie") {
        return "Match tied";
    }

    const winner = teamName(result.winner_team_id);
    const margin = result.margin;

    if (result.decided_by_super_over) {
        return `${winner} won in a Super Over`;
    }

    const unit = margin.value === 1
        ? margin.type.replace(/s$/, "")
        : margin.type;

    return `${winner} won by ${margin.value} ${unit}`;
}

function selectedInnings() {
    return Number($("innings-select").value);
}

function selectedSimulation() {
    return fixture.simulated.find(
        card => card.path_id === Number($("path-select").value)
    );
}

/* Match metadata */

function renderMatchSummary() {
    const match = fixture.match;

    $("t20-match-summary").innerHTML = `
        <p class="t20-match-title">
            ${escapeHTML(match.teams[0].name)}
            v
            ${escapeHTML(match.teams[1].name)}
        </p>

        <p class="t20-match-meta">
            ${formatDate(match.date)}
            · IPL ${match.season}
            · Match ${match.match_number ?? "—"}
        </p>

        <p class="t20-match-meta">
            ${escapeHTML(match.venue)}
        </p>

        <p class="t20-match-meta">
            Toss: ${escapeHTML(teamName(match.toss.winner_team_id))}
            elected to ${escapeHTML(match.toss.decision)}
        </p>
    `;
}

/* Winner probabilities */

function renderProbabilities() {
    const prediction = fixture.predictive.match_winner;
    const [first, second] = prediction.teams;

    $("t20-probabilities").innerHTML = `
        <div class="t20-probability-labels">
            <div>
                ${escapeHTML(teamShort(first.team_id))}
                <span class="t20-probability-value">
                    ${formatPercent(first.probability)}
                </span>
            </div>
            <div>
                ${escapeHTML(teamShort(second.team_id))}
                <span class="t20-probability-value">
                    ${formatPercent(second.probability)}
                </span>
            </div>
        </div>

        <div class="t20-probability-bar"
             role="img"
             aria-label="${escapeHTML(
                 `${teamShort(first.team_id)} ${
                     formatPercent(first.probability)
                 }, ${teamShort(second.team_id)} ${
                     formatPercent(second.probability)
                 }, tie ${
                     formatPercent(prediction.tie_probability)
                 }`
             )}">
            <span style="width:${first.probability * 100}%"></span>
            <span style="width:${second.probability * 100}%"></span>
        </div>

        <p class="t20-note">
            Actual result: ${escapeHTML(resultText(fixture.actual))}
            <br>
            Simulated tie probability:
            ${formatPercent(prediction.tie_probability)}
        </p>
    `;
}

/* SVG innings progression chart */

function renderProgression() {
    const index = selectedInnings();

    const actual = fixture.actual.innings[index];
    const simulated = selectedSimulation().innings[index];
    const prediction = fixture.predictive.innings[index];

    const q = prediction.progression.runs.quantiles;

    const lower = [0, ...q["0.1"]];
    const upper = [0, ...q["0.9"]];
    const median = [0, ...q["0.5"]];

    const width = 840;
    const height = 330;

    const margin = {
        left: 50,
        right: 20,
        top: 25,
        bottom: 45
    };

    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;

    const highest = Math.max(
        actual.runs,
        simulated.runs,
        ...upper
    );

    const yMax = Math.max(
        50,
        Math.ceil(highest / 50) * 50
    );

    const x = over =>
        margin.left + (over / 20) * plotWidth;

    const y = runs =>
        margin.top + plotHeight * (1 - runs / yMax);

    function points(values) {
        return values.map(
            (runs, over) => `${x(over)},${y(runs)}`
        ).join(" ");
    }

    function inningsPoints(innings) {
        const progression = innings.progression.by_delivery;

        return [
            `${x(0)},${y(0)}`,
            ...progression.runs.map(
                (runs, i) => {
                    const over =
                        progression.legal_balls[i] / 6;

                    return `${x(over)},${y(runs)}`;
                }
            )
        ].join(" ");
    }

    const polygon = [
        ...upper.map(
            (runs, over) => `${x(over)},${y(runs)}`
        ),
        ...lower.map(
            (runs, over) => `${x(over)},${y(runs)}`
        ).reverse()
    ].join(" ");

    let grid = "";

    for (let runs = 0; runs <= yMax; runs += 50) {
        grid += `
            <line class="chart-grid"
                x1="${x(0)}" y1="${y(runs)}"
                x2="${x(20)}" y2="${y(runs)}"/>

            <text x="${margin.left - 10}"
                y="${y(runs) + 4}"
                text-anchor="end">
                ${runs}
            </text>
        `;
    }

    for (let over = 0; over <= 20; over += 5) {
        grid += `
            <text x="${x(over)}"
                y="${height - 20}"
                text-anchor="middle">
                ${over}
            </text>
        `;
    }

    function wicketMarkers(innings, color) {
        return innings.fall_of_wickets.map(wicket => `
            <circle
                cx="${x(wicket.legal_balls / 6)}"
                cy="${y(wicket.runs)}"
                r="3.5"
                fill="${color}">
                <title>
                    ${escapeHTML(playerName(wicket.player_id))}
                    — ${wicket.runs}/${wicket.wicket}
                </title>
            </circle>
        `).join("");
    }

    $("t20-progression").innerHTML = `
        <p class="t20-match-meta">
            ${escapeHTML(teamName(actual.batting_team_id))}
            batting · Cumulative runs
        </p>

        <svg class="t20-chart"
             viewBox="0 0 ${width} ${height}"
             role="img"
             aria-label="Actual and simulated innings progression
                         with predictive median and 80% interval">

            ${grid}

            <polygon
                points="${polygon}"
                fill="var(--prediction-band)"/>

            <polyline
                points="${points(median)}"
                stroke="var(--median-line)"
                stroke-width="1.8"
                stroke-dasharray="6 4"
                fill="none"/>

            <polyline
                points="${inningsPoints(simulated)}"
                stroke="var(--simulation-line)"
                stroke-width="1.8"
                stroke-linejoin="round"
                fill="none"/>

            <polyline
                points="${inningsPoints(actual)}"
                stroke="var(--actual-line)"
                stroke-width="2"
                stroke-linejoin="round"
                fill="none"/>

            ${wicketMarkers(simulated, "var(--simulation-line)")}
            ${wicketMarkers(actual, "var(--actual-line)")}

            <text x="${width / 2}"
                  y="${height - 3}"
                  text-anchor="middle">
                Overs
            </text>

            <text x="12"
                  y="${height / 2}"
                  text-anchor="middle"
                  transform="rotate(-90 12 ${height / 2})">
                Runs
            </text>

        </svg>
    `;
}

/* Cricket scorecards */

function dismissalText(batter) {
    if (batter.retired) {
        return batter.retired;
    }

    if (!batter.dismissed) {
        return "not out";
    }

    const dismissal = batter.dismissal;

    if (!dismissal) {
        return "dismissed";
    }

    const bowler = playerName(dismissal.bowler_id);

    const fielders = dismissal.fielders
        .filter(f => f.player_id)
        .map(f => playerName(f.player_id))
        .join(", ");

    switch (dismissal.kind) {
        case "caught":
            return `c ${fielders || "unknown"} b ${bowler}`;

        case "bowled":
            return `b ${bowler}`;

        case "lbw":
            return `lbw b ${bowler}`;

        case "caught and bowled":
            return `c & b ${bowler}`;

        case "stumped":
            return `st ${fielders || "unknown"} b ${bowler}`;

        case "run out":
            return fielders
                ? `run out (${fielders})`
                : "run out (fielder unknown)";

        case "hit wicket":
            return `hit wicket b ${bowler}`;

        default:
            return dismissal.kind;
    }
}

function renderBattingTable(innings) {
    const rows = innings.batting.map(batter => `
        <tr>
            <td>
                ${escapeHTML(playerName(batter.player_id))}
                <span class="t20-dismissal">
                    ${escapeHTML(dismissalText(batter))}
                </span>
            </td>

            <td>${batter.runs}</td>
            <td>${batter.balls}</td>
            <td>${batter.fours}</td>
            <td>${batter.sixes}</td>
            <td>${formatNumber(batter.strike_rate)}</td>
        </tr>
    `).join("");

    return `
        <h4 class="t20-table-heading">Batting</h4>

        <div class="t20-table-scroll">
            <table class="t20-score-table">
                <thead>
                    <tr>
                        <th>Batter</th>
                        <th>R</th>
                        <th>B</th>
                        <th>4s</th>
                        <th>6s</th>
                        <th>SR</th>
                    </tr>
                </thead>

                <tbody>
                    ${rows}
                </tbody>
            </table>
        </div>
    `;
}

function renderBowlingTable(innings) {
    const rows = innings.bowling.map(bowler => `
        <tr>
            <td>${escapeHTML(playerName(bowler.player_id))}</td>
            <td>${escapeHTML(bowler.overs)}</td>
            <td>${bowler.maidens}</td>
            <td>${bowler.runs}</td>
            <td>${bowler.wickets}</td>
            <td>${formatNumber(bowler.economy, 2)}</td>
        </tr>
    `).join("");

    return `
        <h4 class="t20-table-heading">Bowling</h4>

        <div class="t20-table-scroll">
            <table class="t20-score-table">
                <thead>
                    <tr>
                        <th>Bowler</th>
                        <th>O</th>
                        <th>M</th>
                        <th>R</th>
                        <th>W</th>
                        <th>Econ</th>
                    </tr>
                </thead>

                <tbody>
                    ${rows}
                </tbody>
            </table>
        </div>
    `;
}

function renderExtras(innings) {
    const e = innings.extras;

    return `
        <p class="t20-note">
            <strong>Extras: ${e.total}</strong>
            (b ${e.byes}, lb ${e.legbyes},
            w ${e.wides}, nb ${e.noballs},
            p ${e.penalty})
        </p>
    `;
}

function renderMatchcard(card, target) {
    const index = selectedInnings();
    const innings = card.innings[index];

    const didNotBat = innings.did_not_bat
        .map(playerName)
        .join(", ");

    const label = card.is_simulated
        ? `SIMULATED · PATH ${card.path_id + 1}`
        : "ACTUAL MATCH";

    $(target).innerHTML = `
        <p class="t20-card-label">${label}</p>

        <p class="t20-result">
            ${escapeHTML(resultText(card))}
        </p>

        <p class="t20-innings-heading">
            ${escapeHTML(teamName(innings.batting_team_id))}
        </p>

        <p class="t20-innings-score">
            ${innings.runs}/${innings.wickets}
            <span>(${escapeHTML(innings.overs)} overs)</span>
        </p>

        ${renderBattingTable(innings)}
        ${renderExtras(innings)}

        ${didNotBat ? `
            <p class="t20-note">
                <strong>Did not bat:</strong>
                ${escapeHTML(didNotBat)}
            </p>
        ` : ""}

        ${renderBowlingTable(innings)}

        <p class="t20-note">
            <strong>Fall of wickets:</strong>
            ${innings.fall_of_wickets.map(w =>
                `${w.runs}/${w.wicket} (${escapeHTML(w.over)})`
            ).join(", ") || "None"}
        </p>
        ${renderSubstitutions(card)}
    `;
}

/* Attribution and research disclosures */

function renderAttribution() {
    const container = $("t20-attribution");

    container.replaceChildren();

    for (const disclosure of manifest.disclosures) {
        const paragraph = document.createElement("p");

        paragraph.textContent = disclosure;
        container.appendChild(paragraph);
    }

    const attribution = document.createElement("p");

    const parts = manifest.attribution.split(
        /(https?:\/\/[^\s)]+)/g
    );

    for (const part of parts) {
        if (/^https?:\/\//.test(part)) {
            const link = document.createElement("a");

            link.href = part;
            link.textContent = part;
            link.target = "_blank";
            link.rel = "noopener noreferrer";

            attribution.appendChild(link);
        } else {
            attribution.appendChild(
                document.createTextNode(part)
            );
        }
    }

    container.appendChild(attribution);

    const license = document.createElement("p");
    license.append("Exported demonstration JSON: ");

    const link = document.createElement("a");

    link.href =
        "https://creativecommons.org/licenses/by-sa/4.0/";

    link.textContent = "CC BY-SA 4.0";

    license.appendChild(link);
    license.append(
        ". Underlying source attribution and licenses remain applicable."
    );

    container.appendChild(license);

    const sources = document.createElement("p");
    sources.append("Historical squad sources: ");

    manifest.wikipedia_squad_pages.forEach((page, index) => {
        if (index > 0) sources.append(" · ");

        const source = document.createElement("a");

        source.href = page.url;
        source.textContent =
            `${abbreviations[page.team_id] ?? page.team_id} ${page.season}`;

        source.target = "_blank";
        source.rel = "noopener noreferrer";

        sources.appendChild(source);
    });

    container.appendChild(sources);
}

/* Interface state */

function renderSelectedInnings() {
    if (!fixture) return;

    renderProgression();
    attachProgressionHover();

    renderMatchcard(
        fixture.actual,
        "t20-actual-card"
    );

    renderMatchcard(
        selectedSimulation(),
        "t20-simulated-card"
    );

    renderInningsDistribution();
}

async function loadFixture(id) {
    const request = ++requestNumber;

    $("t20-status").textContent = "Loading match data…";

    try {
        const entry = manifest.fixtures.find(
            item => item.fixture_id === id
        );

        if (!entry) {
            throw new Error("Unknown fixture");
        }

        if (!fixtureCache.has(id)) {
            fixtureCache.set(id, await readJSON(entry.file));
        }

        if (request !== requestNumber) return;

        fixture = fixtureCache.get(id);

        $("innings-select").value = "0";
        $("path-select").value = "0";

        renderMatchSummary();
        renderProbabilities();
        renderSelectedInnings();

        populatePlayerSelector();
        renderPlayerDistribution();

        $("t20-status").textContent = "";

    } catch (error) {
        if (request === requestNumber) {
            $("t20-status").textContent = error.message;
        }
    }
}


/* Predictive distribution visualizations */

function renderHistogram(target, distribution, actualValue,
                         axisLabel, binSize = 1) {

    const container = $(target);

    if (!distribution?.n || !distribution.histogram) {
        container.innerHTML = `
            <div class="t20-empty-chart">
                No simulated observations are available
                for this statistic.
            </div>
        `;
        return;
    }

    const histogram = distribution.histogram;
    const start = histogram.start;
    const end = start + histogram.counts.length - 1;

    const values = [
        start,
        end,
        distribution.mean
    ];

    if (actualValue != null) {
        values.push(actualValue);
    }

    const minimum = Math.max(
        0,
        Math.floor(Math.min(...values) / binSize) * binSize
    );

    const maximum = (
        Math.floor(Math.max(...values) / binSize) + 1
    ) * binSize;

    const numberOfBins = Math.max(
        1,
        Math.round((maximum - minimum) / binSize)
    );

    const bins = Array.from(
        { length: numberOfBins },
        (_, i) => ({
            start: minimum + i * binSize,
            count: 0
        })
    );

    histogram.counts.forEach((count, i) => {
        const value = start + i;

        const index = Math.floor(
            (value - minimum) / binSize
        );

        bins[index].count += count;
    });

    const width = 840;
    const height = 280;

    const margin = {
        top: 20,
        right: 24,
        bottom: 45,
        left: 65
    };

    const plotWidth =
        width - margin.left - margin.right;

    const plotHeight =
        height - margin.top - margin.bottom;

    const highest = Math.max(
        ...bins.map(bin => bin.count / distribution.n)
    );

    const step = highest > 0.5 ? 0.2
        : highest > 0.2 ? 0.1
        : highest > 0.08 ? 0.025
        : highest > 0.03 ? 0.01
        : 0.005;

    const yMax = Math.min(
        1,
        Math.ceil(highest / step) * step
    );

    const x = value =>
        margin.left +
        (value - minimum) /
        (maximum - minimum) * plotWidth;

    const y = probability =>
        margin.top +
        plotHeight * (1 - probability / yMax);

    let grid = "";

    for (
        let value = 0;
        value <= yMax + 0.000001;
        value += step
    ) {
        grid += `
            <line class="chart-grid"
                x1="${margin.left}"
                x2="${width - margin.right}"
                y1="${y(value)}"
                y2="${y(value)}"/>

            <text x="${margin.left - 10}"
                  y="${y(value) + 4}"
                  text-anchor="end">
                ${(value * 100).toFixed(
                    Number.isInteger(step * 100) ? 0 : 1
                )}%
            </text>
        `;
    }

    const labelStep = Math.max(
        1,
        Math.ceil(numberOfBins / 8)
    );

    const bars = bins.map((bin, i) => {

        const probability =
            bin.count / distribution.n;

        const barWidth =
            plotWidth / numberOfBins;

        const left = x(bin.start);

        const top = y(probability);

        const barHeight = Math.max(
            0,
            y(0) - top
        );

        const label = binSize === 1
            ? `${bin.start}`
            : `${bin.start}–${bin.start + binSize - 1}`;

        const tick = i % labelStep === 0
            ? `
                <text
                    x="${left + barWidth / 2}"
                    y="${height - 23}"
                    text-anchor="middle">
                    ${label}
                </text>
              `
            : "";

        return `
            <rect
                class="t20-histogram-bar"
                x="${left + 1}"
                y="${top}"
                width="${Math.max(0, barWidth - 2)}"
                height="${barHeight}">

                <title>
                    ${escapeHTML(label)} ${escapeHTML(axisLabel)}:
                    ${bin.count} paths
                    (${formatPercent(probability)})
                </title>

            </rect>

            ${tick}
        `;
    }).join("");

    function marker(value, color, dashed, label) {

        if (value == null) return "";

        const position = x(value + 0.5);

        return `
            <line
                x1="${position}"
                x2="${position}"
                y1="${margin.top}"
                y2="${y(0)}"
                stroke="${color}"
                stroke-width="2"
                ${dashed ? 'stroke-dasharray="5 4"' : ""}>

                <title>
                    ${escapeHTML(label)}:
                    ${formatNumber(value)}
                </title>

            </line>
        `;
    }

    container.innerHTML = `
        <svg class="t20-chart"
             viewBox="0 0 ${width} ${height}"
             role="img"
             aria-label="${escapeHTML(
                 `Predictive distribution of ${axisLabel}`
             )}">

            ${grid}

            ${bars}

            ${marker(
                distribution.mean,
                "var(--simulation-line)",
                true,
                "Predictive mean"
            )}

            ${marker(
                actualValue,
                "var(--actual-line)",
                false,
                "Actual outcome"
            )}

            <text x="${width / 2}"
                  y="${height - 3}"
                  text-anchor="middle">
                ${escapeHTML(axisLabel)}
            </text>

            <text x="15"
                  y="${height / 2}"
                  text-anchor="middle"
                  transform="rotate(-90 15 ${height / 2})">
                Relative frequency
            </text>

        </svg>
    `;
}

function statisticBlock(label, value, detail = "") {
    return `
        <div class="t20-stat">

            <span class="t20-stat-label">
                ${escapeHTML(label)}
            </span>

            <span class="t20-stat-value">
                ${escapeHTML(value)}
            </span>

            ${detail ? `
                <span class="t20-stat-detail">
                    ${escapeHTML(detail)}
                </span>
            ` : ""}

        </div>
    `;
}

function intervalText(distribution) {

    if (!distribution?.n || !distribution?.quantiles) {
        return "—";
    }

    const lower = distribution.quantiles["0.1"];
    const upper = distribution.quantiles["0.9"];

    return `${formatNumber(lower)}–${formatNumber(upper)}`;
}


/* Innings-total distributions */

function renderInningsDistribution() {

    if (!fixture) return;

    const index = selectedInnings();

    const actual = fixture.actual.innings[index];

    const prediction =
        fixture.predictive.innings[index];

    const distribution = prediction.runs;

    $("t20-total-stats").innerHTML = [

        statisticBlock(
            "Actual total",
            actual.runs,
            teamShort(actual.batting_team_id)
        ),

        statisticBlock(
            "Predictive mean",
            formatNumber(distribution.mean),
            "Runs"
        ),

        statisticBlock(
            "80% predictive interval",
            intervalText(distribution),
            "10th–90th percentile"
        )

    ].join("");

    renderHistogram(
        "t20-total-histogram",
        distribution,
        actual.runs,
        "Innings runs",
        10
    );

    $("t20-total-note").textContent =
        index === 0

        ? "Distribution of completed first-innings totals " +
          "across all 1,024 simulations. Each bar covers " +
          "a ten-run range."

        : "Distribution of completed chases across all " +
          "1,024 simulations. Targets vary between " +
          "trajectories, and successful chases terminate " +
          "upon reaching their target.";
}


/* Player predictive distributions */

function populatePlayerSelector() {

    const select = $("player-select");

    select.replaceChildren();

    for (const team of fixture.match.teams) {

        const group = document.createElement("optgroup");

        group.label = team.name;

        const players = fixture.predictive.players
            .filter(player =>
                player.team_id === team.team_id
            )
            .sort((a, b) => {

                const aStarter =
                    fixture.players[a.player_id]
                        ?.in_starting_xi ? 1 : 0;

                const bStarter =
                    fixture.players[b.player_id]
                        ?.in_starting_xi ? 1 : 0;

                return bStarter - aStarter ||
                    playerName(a.player_id).localeCompare(
                        playerName(b.player_id)
                    );
            });

        for (const player of players) {

            const option =
                document.createElement("option");

            option.value = player.player_id;
            option.textContent =
                playerName(player.player_id);

            group.appendChild(option);
        }

        if (group.children.length) {
            select.appendChild(group);
        }
    }

    const firstBatter =
        fixture.actual.innings[0].batting[0]?.player_id;

    if (
        fixture.predictive.players.some(
            player => player.player_id === firstBatter
        )
    ) {
        select.value = firstBatter;
    }

    $("player-metric").value = "runs";
}

function renderPlayerDistribution() {

    if (!fixture) return;

    const player = fixture.predictive.players.find(
        entry =>
            entry.player_id === $("player-select").value
    );

    if (!player) return;

    const isBatting =
        $("player-metric").value === "runs";

    const distribution = isBatting
        ? player.batting.runs
        : player.bowling.wickets;

    const activePaths = isBatting
        ? player.batting.paths_batted
        : player.bowling.paths_bowled;

    const actualStats = isBatting
        ? player.actual?.batting
        : player.actual?.bowling;

    const actualValue = isBatting
        ? actualStats?.runs
        : actualStats?.wickets;

    const actualDisplay =
        actualValue != null

        ? actualValue

        : !player.actual?.participated
            ? "Did not play"
            : isBatting
                ? "Did not bat"
                : "Did not bowl";

    const action = isBatting ? "batted" : "bowled";

    $("t20-player-stats").innerHTML = [

        statisticBlock(
            "Actual outcome",
            actualDisplay,
            playerName(player.player_id)
        ),

        statisticBlock(
            "Predictive mean",
            formatNumber(distribution?.mean),
            `When ${isBatting ? "batting" : "bowling"}`
        ),

        statisticBlock(
            "80% predictive interval",
            intervalText(distribution),
            `Conditional on ${isBatting
                ? "batting"
                : "bowling"}`
        )

    ].join("");

    renderHistogram(
        "t20-player-histogram",
        distribution,
        actualValue ?? null,
        isBatting ? "Runs scored" : "Wickets taken",
        isBatting ? 5 : 1
    );

    const total = fixture.predictive.paths;

    const inactivePaths =
        player.paths_participated - activePaths;

    const absentPaths =
        total - player.paths_participated;

    const activePercent = activePaths / total * 100;
    const inactivePercent = inactivePaths / total * 100;
    const absentPercent = absentPaths / total * 100;

    $("t20-player-participation").innerHTML = `
        <h4 class="t20-table-heading">
            Participation across simulated matches
        </h4>

        <div class="t20-participation-bar">

            <div class="t20-participation-active"
                 style="width:${activePercent}%">
            </div>

            <div class="t20-participation-inactive"
                 style="width:${inactivePercent}%">
            </div>

            <div class="t20-participation-absent"
                 style="width:${absentPercent}%">
            </div>

        </div>

        <div class="t20-participation-labels">

            <span>
                <i class="t20-participation-active"></i>
                ${isBatting ? "Batted" : "Bowled"}:
                ${activePercent.toFixed(1)}%
            </span>

            <span>
                <i class="t20-participation-inactive"></i>
                Played but did not ${isBatting
                    ? "bat"
                    : "bowl"}:
                ${inactivePercent.toFixed(1)}%
            </span>

            <span>
                <i class="t20-participation-absent"></i>
                Did not play:
                ${absentPercent.toFixed(1)}%
            </span>

        </div>
    `;

    $("t20-player-note").textContent =
        `The predictive distribution is conditional on ` +
        `the player having ${action} (${activePaths.toLocaleString()} ` +
        `of ${total.toLocaleString()} paths). ` +
        `Nonparticipation is distinguished from a realized ` +
        `statistic of zero.`;
}


/* Impact Player information */

function renderSubstitutions(card) {

    const substitutions = card.substitutions ?? [];

    if (fixture.match.season == 2022) {
        return `
            <div class="t20-substitutions">
                <h4 class="t20-table-heading">
                    Impact Players
                </h4>
                <p class="t20-note">
                    Rule not introduced until 2023.
                </p>
            </div>
        `;
    }

    return `
        <div class="t20-substitutions">

            <h4 class="t20-table-heading">
                Impact Players
            </h4>

            ${substitutions.length === 0
                ? '<p class="t20-note">No substitutions.</p>'
                : substitutions.map(s => `
                    <p class="t20-substitution-row">

                        <strong>
                            ${escapeHTML(teamShort(s.team_id))}
                        </strong>

                        · Innings ${s.innings}
                        · ${Math.floor(s.after_legal_balls / 6)}.${s.after_legal_balls % 6} overs

                        <br>

                        In: <strong>
                            ${escapeHTML(playerName(s.player_in_id))}
                        </strong>

                        <br>

                        Out:
                        ${escapeHTML(playerName(s.player_out_id))}

                    </p>
                `).join("")
            }

        </div>
    `;
}


/* Interactive progression chart */

function completedOverScore(innings, over) {

    if (over === 0) {
        return { runs: 0, wickets: 0 };
    }

    const progression =
        innings.progression.by_delivery;

    const cutoff = over * 6;

    let runs = 0;
    let wickets = 0;

    for (
        let i = 0;
        i < progression.legal_balls.length;
        i++
    ) {

        if (progression.legal_balls[i] > cutoff) {
            break;
        }

        runs = progression.runs[i];
        wickets = progression.wickets[i];

        if (progression.legal_balls[i] === cutoff) {
            break;
        }
    }

    return { runs, wickets };
}

function attachProgressionHover() {

    const container = $("t20-progression");

    const chart = container.querySelector("svg");

    if (!chart) return;

    const ns = "http://www.w3.org/2000/svg";

    const readout = document.createElement("div");

    readout.className = "t20-chart-readout";

    readout.textContent =
        "Hover over the graph to inspect cumulative scores.";

    container.appendChild(readout);

    const guide = document.createElementNS(ns, "line");

    guide.setAttribute("y1", "25");
    guide.setAttribute("y2", "285");
    guide.setAttribute("stroke", "var(--muted)");
    guide.setAttribute("stroke-width", "1");
    guide.setAttribute("stroke-dasharray", "3 3");
    guide.setAttribute("visibility", "hidden");
    guide.setAttribute("pointer-events", "none");

    chart.appendChild(guide);

    const overlay = document.createElementNS(ns, "rect");

    overlay.setAttribute("x", "50");
    overlay.setAttribute("y", "25");
    overlay.setAttribute("width", "770");
    overlay.setAttribute("height", "260");
    overlay.setAttribute("fill", "transparent");
    overlay.setAttribute("class", "t20-hover-overlay");

    chart.appendChild(overlay);

    function inspect(event) {

        const point = chart.createSVGPoint();

        point.x = event.clientX;
        point.y = event.clientY;

        const matrix = chart.getScreenCTM();

        if (!matrix) return;

        const position =
            point.matrixTransform(matrix.inverse());

        const over = Math.max(
            0,
            Math.min(
                20,
                Math.round(
                    (position.x - 50) / 770 * 20
                )
            )
        );

        const x = 50 + over / 20 * 770;

        guide.setAttribute("x1", x);
        guide.setAttribute("x2", x);
        guide.setAttribute("visibility", "visible");

        const index = selectedInnings();

        const actual =
            completedOverScore(
                fixture.actual.innings[index],
                over
            );

        const simulated =
            completedOverScore(
                selectedSimulation().innings[index],
                over
            );

        const quantiles =
            fixture.predictive.innings[index]
                .progression.runs.quantiles;

        const median = over === 0
            ? 0
            : quantiles["0.5"][over - 1];

        const lower = over === 0
            ? 0
            : quantiles["0.1"][over - 1];

        const upper = over === 0
            ? 0
            : quantiles["0.9"][over - 1];

        readout.innerHTML = `
            <strong>Over ${over}</strong>

            <span>
                Actual:
                ${actual.runs}/${actual.wickets}
            </span>

            <span>
                Simulation:
                ${simulated.runs}/${simulated.wickets}
            </span>

            <span>
                Median:
                ${formatNumber(median)}
            </span>

            <span>
                80% interval:
                ${formatNumber(lower)}–
                ${formatNumber(upper)}
            </span>
        `;
    }

    overlay.addEventListener("pointermove", inspect);
    overlay.addEventListener("pointerdown", inspect);

    overlay.addEventListener("pointerleave", () => {

        guide.setAttribute("visibility", "hidden");

        readout.textContent =
            "Hover over the graph to inspect cumulative scores.";
    });
}


/* Initialization */

async function initialize() {
    try {
        manifest = await readJSON("manifest.json");

        const select = $("fixture-select");

        for (const entry of manifest.fixtures) {
            const option = document.createElement("option");

            option.value = entry.fixture_id;

            option.textContent =
                `${formatDate(entry.date)} — ${entry.title}`;

            select.appendChild(option);
        }

        renderAttribution();

        select.addEventListener("change", () => {
            loadFixture(select.value);
        });

        $("innings-select").addEventListener(
            "change",
            renderSelectedInnings
        );

        $("path-select").addEventListener(
            "change",
            renderSelectedInnings
        );

        $("player-select").addEventListener(
            "change",
            renderPlayerDistribution
        );

        $("player-metric").addEventListener(
            "change",
            renderPlayerDistribution
        );

        await loadFixture(select.value);

    } catch (error) {
        $("t20-status").textContent =
            "Unable to initialize the simulation demonstration: " +
            error.message;
    }
}

initialize();
