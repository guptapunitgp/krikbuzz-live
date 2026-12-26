# External services and permission boundaries

|Service|Configuration and scope|Current evidence|
|---|---|---|
|[Cricsheet](https://cricsheet.org/downloads/)|Download JSON ZIP, retain [ODC attribution](https://opendatacommons.org/licenses/by/1-0/), run npx tsx scripts/import.ts .local/all.zip|13,362 matches indexed at last refresh. Coverage varies by competition.|
|[CricketData](https://cricketdata.org/pricing/)|CRICKET_KEY and CRICKET_AUTHORIZED=true only after permission. Free plan advertises 100 hits/day. Shared minimum refresh 15 minutes, an hour on empty success. App ceiling 96 attempted fetch slots per UTC day. Only currentMatches page zero is requested.|No credential or verified redistribution entitlement. Competition coverage, ball detail, latency and actual account quota are unverified. Real scores remain unavailable.|
|[Gemini](https://ai.google.dev/gemini-api/docs/rate-limits)|GEMINI_API_KEY, GEMINI_MODEL, GEMINI_BILLING_DISABLED=true and AI_DAILY_LIMIT. Independently confirm unbilled access first. Run npx tsx scripts/check-gemini.ts.|Live moderation, commentary and question probes passed locally. Account limits vary. No model response is invented.|
|Ollama|OLLAMA_MODEL must already be installed on a reachable local service at port 11434. Container loopback does not reach the host.|No local model verified.|
|Web Push|Run node scripts/vapid.mjs once if keys are absent. Configure VAPID_CONTACT with a valid mailto address, then use Alerts on a supported browser. The client asks for a subscription on user action.|Edge notification verified with the match tab closed and browser running. Physical phone receipt unverified. The PWA makes no native lock-screen guarantee.|
|Voice|Browser speech recognition and synthesis, with manual text entry and review.|Physical microphone and language availability unverified.|
|Shopping|[Swiggy](https://www.swiggy.com/), [Instamart](https://www.swiggy.com/instamart), [Zomato](https://www.zomato.com/) and [Blinkit](https://blinkit.com/)|Merchant targets and local list tested, no embedded authorization or purchase.|
|Cricket news|[BBC Sport RSS](https://feeds.bbci.co.uk/sport/cricket/rss.xml) and [feed terms](https://operations.bbc.co.uk/platform/feeds/SportFeeds.htm)|Local development checks hourly and retries failures after five minutes. MongoDB stores up to 40 headlines, links and publication dates. Set BBC_NEWS_ENABLED=true outside development only if authorized for your deployment. The API server must remain running for scheduled checks.|
|ICC resources|Official [news](https://www.icc-cricket.com/news), [rankings](https://www.icc-cricket.com/rankings) and [fixtures](https://www.icc-cricket.com/fixtures-results)|Outbound resources only. No licensed republication established.|

Provider updates are signaled over the demo hub as provider refresh events, then the Matches panel refetches the shared snapshot. They are not converted to simulated balls. Provider errors expose only status or delayed records.
