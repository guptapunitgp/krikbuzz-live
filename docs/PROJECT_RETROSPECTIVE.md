# How Krikbuzz Live helps fans catch up after missing play

## Problem statement

When a fan misses two overs, a new score tells them where the match stands. It leaves a harder question unanswered. **Which events changed the chase while I was away?** A wicket, a quiet over and a revised target can each change how a fan interprets the same score.

We designed for Indian cricket fans who follow matches in short breaks, switch between apps or travel through weak mobile coverage. Our working assumption is that reconstructing the match across several screens costs time and can lead to mistakes. We still need to measure that with fans.

## How we worked through the problem

Consider a fan who closes the match centre just before a wicket and comes back after the next over. This is an illustrative journey through the simulated match.

| Step | What the fan needs | What we built and why |
|---|---|---|
| 1. Establish a starting point | “What was the score when I lost signal?” | The service worker and IndexedDB make the saved scorecard available offline. A saved snapshot gives the fan a reference while the network is down. |
| 2. Restore missing events | “Did I miss a wicket?” | MongoDB stores deliveries in sequence. On reconnect, the client supplies its last applied sequence and receives subsequent events in order. This lets the app reconstruct the gap across server changes. |
| 3. Understand the impact | “How hard is the chase now?” | Recent overs, batting figures and run rates use the recorded events. Ask the Match can return a calculated figure such as the required rate. Unsupported questions can be declined. |
| 4. Return to the conversation | “Can I discuss the wicket and make my next pick?” | Match chat shares moderated messages across devices. The server checks the current delivery before accepting a next-ball pick, so a fan returning to an old screen cannot predict a known outcome. |
| 5. Check the result | “Did my prediction count?” | The server compares the saved choice with the recorded outcome. Personal predictions and the next-over points competition have separate histories. |

The app can recover deliveries and present the evidence. **Fans still have to identify the turning point themselves.** That remaining effort is the focus of the next experiment.

## How we will measure improvement

Our primary measure is **time to a correct catch-up**. Start timing when a participant reopens the match. Stop when they correctly identify the current score, the most consequential missed event specified in the test scenario and the chase requirement. Record incorrect answers and unfinished attempts separately so a fast wrong answer cannot improve the result.

1. **Measure the baseline.** Give participants two comparable recorded chases. Hide two overs in each. Use the current match centre for one and the proposed recap for the other. Alternate the order across participants to reduce practice effects.
2. **Build the smallest useful recap.** Compare the last viewed delivery with the current sequence. Show runs added, wickets lost and the change in required rate. Link each wicket to its delivery. Hide the rate comparison if the target changed or the innings ended, and explain why.
3. **Decide whether the recap helps.** Aim for a 30% reduction in median catch-up time with no drop in the proportion of fully correct answers. Report sample size, mistakes and incomplete attempts. This is a proposed target, not a measured result.
4. **Use failures to choose the next improvement.** If delivery recovery dominates the wait, reduce replay payloads. If fans misread saved scores, make the snapshot time more prominent. If they misunderstand the rate change, revise the wording and test it with native speakers.

## Engineering decisions and verification

### Fans could miss a delivery after reconnecting

A socket connection only carries events while it is open. Reconnecting to a different server also means that a process's memory alone cannot tell a fan what they missed.

We stored deliveries in MongoDB with increasing sequence numbers, used Redis to distribute updates and made clients resume from their last applied sequence. Fans can also reopen a saved scorecard offline.

**Evidence.** In each of two local runs, 50 clients followed 12 deliveries across two servers. Twenty clients disconnected and rejoined. Each run recorded all 600 expected receipts with no missing or duplicate deliveries. The [performance report](PERFORMANCE_REPORT.md) explains how we measured latency. Public network performance remains unknown.

### Account access was inconsistent on mobile

The account controls were hard to reach on small screens. Sign-in errors were unclear, and different tabs could disagree about whether a fan was logged in. The local hostname also mattered for Firebase sign-in.

We revised mobile navigation, surfaced authentication errors, synchronized session changes across tabs and used the Firebase-authorized localhost origin. The backend verifies Firebase tokens before issuing app sessions.

**Evidence.** Chrome and Edge passed email signup, duplicate registration, wrong-password handling, reload, logout, login and account deletion. These checks do not establish that a real Google account can sign in on a future deployment domain.

### Predictions needed a clear cutoff and an auditable result

A fan could choose an outcome just as a new ball arrived. Accepting a stale choice would make the result unfair.

We tied next-ball picks to the displayed delivery sequence. The server rejects stale and duplicate submissions and settles accepted picks when the relevant event is recorded. Personal picks stay separate from the next-over leaderboard.

**Evidence.** The [server test](../server/tests/match.test.ts) submits a duplicate, advances the match and checks the settlement sequence and outcome. Real fixture picks still require an authorized schedule and a confirmed winner.

### The configured AI model stopped responding

The previous Gemini model returned HTTP 404. Even with a working model, automatic commentary could consume the daily allowance before fans asked a question.

We tested Gemini 3.1 Flash-Lite on an unbilled project. Common questions use calculations from stored deliveries. For more varied phrasing, the model selects from available facts. The local launcher reserves the shared quota for interactive requests. Production chat rejects unreviewed submissions. Development can show a labelled basic text filter when quota runs out. Media always requires AI review.

**Evidence.** Live probes covered safe and abusive text, a grounded batting question and a commentary batch. Two browser sessions exchanged text, emoji, stickers, a photo and a GIF. The [engagement test](../tests/browser/engagement.mjs) makes live moderation checks opt-in because they consume quota. Continuous commentary and regional language accuracy still need evaluation.

### Fans needed current headlines without losing access during an outage

The original News link sent fans away from the app. Fetching stories independently for every visitor would also multiply requests to the publisher.

We added a searchable News tab backed by a shared hourly BBC Sport RSS check. MongoDB retains the last successful headlines. A failed refresh marks the feed delayed and schedules a retry in five minutes. Article links lead to the publisher.

**Evidence.** Chrome and Edge displayed 25 headlines in the live check. A controlled server test advanced the clock by one hour and simulated an outage. Previously saved headlines remained available. Public use requires a feed rights review.

### Local startup and public hosting needed different configurations

Running npm from the parent folder produced ENOENT, and starting another server on an occupied port produced EADDRINUSE. We separated the local launcher from configured startup. Run `npm run dev` from the folder containing `package.json` and open the address printed by the launcher.

We added a [Docker build](../Dockerfile) and a [free Render configuration](../render.yaml). Hosting authentication blocked deployment. A successful local build only verifies that the application compiles and bundles.

## Public release priorities

| Priority | Work | How we will know it works |
|---|---|---|
| 1 | Verify a public deployment under the ₹0 limit. Check database capacity, secret configuration and host sleep behavior first. | Two devices share a match over HTTPS and secure WebSockets. Accounts and picks survive a restart. Document any downtime and hourly news gaps. |
| 2 | Connect an authorized live cricket provider and review news permissions. | Compare a completed fixture with its published scorecard, including extras, interruptions and result. Test a delayed feed and settle a real winner pick. |
| 3 | Test physical phones and accessibility. | Verify Google sign-in, keyboard and screen-reader navigation, offline recovery and closed-app notifications on supported devices. Record browser-specific failures. |
| 4 | Improve coverage and AI quality. | Reconcile each archive import against source files and test translated questions with native speakers. Track incorrect answers, unsupported questions and quota exhaustion. |

The [archive audit](ARCHIVE_COVERAGE.md) counted 13,362 matches and 28,955 innings in the imported snapshot. A complete import of those files does not establish complete worldwide coverage. See the [test report](TEST_REPORT.md) and [remaining limitations](KNOWN_LIMITATIONS.md) for the release boundaries.
