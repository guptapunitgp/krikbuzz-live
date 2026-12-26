import { overs, rate } from "../../../packages/shared/format";
import { Share2 } from "lucide-react";

function Flag({ india }: { india: boolean }) {
  return india ? (
    <svg aria-hidden="true" viewBox="0 0 36 27" className="flag">
      <path fill="#ff9232" d="M0 0H36V9H0Z" />
      <path fill="white" d="M0 9H36V18H0Z" />
      <path fill="#109348" d="M0 18H36V27H0Z" />
      <circle
        cx="18"
        cy="13.5"
        r="3.7"
        stroke="#142689"
        strokeWidth=".7"
        fill="none"
      />
      {Array.from({ length: 24 }, (_, n) => (
        <path
          key={n}
          d="M18 13.5V10"
          transform={"rotate(" + n * 15 + " 18 13.5)"}
          stroke="#142689"
          strokeWidth=".3"
        />
      ))}
    </svg>
  ) : (
    <svg aria-hidden="true" className="flag" viewBox="0 0 36 27">
      <path fill="#09338a" d="M0 0H36V27H0Z" />
      <path stroke="white" strokeWidth="3" d="M0 0L17 12M17 0L0 12" />
      <path stroke="#e83c4a" strokeWidth="1.3" d="M0 0L17 12M17 0L0 12" />
      <path stroke="white" strokeWidth="4.6" d="M0 6H17M8.5 0V12" />
      <path stroke="#e52539" strokeWidth="2.6" d="M0 6H17M8.5 0V12" />
      {[
        [8, 20, 3.6],
        [26, 5, 2],
        [21, 13, 1.9],
        [32, 11, 1.9],
        [29, 16, 1.25],
        [26, 22, 2],
      ].map(([x, y, r]) => (
        <polygon
          key={y}
          fill="white"
          points={Array.from({ length: 14 }, (_, i) => {
            const a = (i * Math.PI) / 7,
              b = r * (i % 2 ? 0.46 : 1);
            return [x + b * Math.sin(a), y - b * Math.cos(a)].join(",");
          }).join(" ")}
        />
      ))}
    </svg>
  );
}
export function MatchHeader({
  ball,
  recent,
  lang,
  status,
  go,
  showFeed,
  setFeed,
}: any) {
  const s = ball.score,
    india = s.team === "India",
    a = s.bat[s.striker],
    c = s.bat[s.other],
    bowler = s.bowl.find((p: any) => p.name === ball.bowler);
  const team = india ? "IND" : "AUS",
    other = india ? "AUS" : "IND";
  const summary =
    ball.commentary?.[lang] ||
    ball.commentary?.English ||
    ball.bowler +
      " to " +
      ball.batter +
      ", " +
      ((
        {
          W: "wicket!",
          Wd: "wide",
          Nb: "no-ball",
          B: "one bye",
          Lb: "one leg bye",
          "0": "no run",
          "4": "FOUR!",
          "6": "SIX!",
        } as any
      )[ball.mark] || ball.runs + (ball.runs === 1 ? " run" : " runs"));
  return (
    <>
      <section className="stadium">
        <div className="fixture-title">
          IND vs AUS · {s.max === 50 ? "ODI" : "T" + s.max} · Demo #{s.cycle}
          <b className={status === "Connected" ? "on" : ""}>
            {status === "Connected" ? "SIM LIVE" : status}
          </b>
        </div>
        <div className="lineup">
          <Flag india={india} />
          {team}
          <div className="big">
            {s.runs}/{s.wickets} <i>({overs(s.legal)})</i>
          </div>
          {other}
          <Flag india={!india} />
        </div>
        <div className="rates">
          {s.result || (
            <>
              {s.target ? "Target " + s.target : "1st innings"}　|　CRR{" "}
              {rate(s.runs, s.legal)}
              {s.target
                ? "　|　RRR " +
                  rate(Math.max(0, s.target - s.runs), s.max * 6 - s.legal)
                : ""}
            </>
          )}
        </div>
        <div className="lastSix">
          Recent{" "}
          {recent.map((x: any) => (
            <strong key={x.seq} data-mark={x.mark}>
              {x.mark}
            </strong>
          ))}
        </div>
      </section>
      <div className="match-tabs">
        {["Summary", "Commentary", "Scorecard", "Stats", "Points"].map(
          (t, i) => (
            <button
              key={t}
              aria-pressed={i === (showFeed ? 1 : 0)}
              onClick={() =>
                i < 2 ? setFeed(i === 1) : go([0, 0, 1, 2, 5][i])
              }
            >
              {t}
            </button>
          ),
        )}
      </div>
      {!showFeed && (
        <>
          <div className="players">
            <div className="lineup">
              <Flag india={india} />
              {team}
              <a
                aria-label="Share via WhatsApp"
                target="_blank"
                rel="noopener noreferrer"
                href={
                  "https://wa.me/?text=" +
                  encodeURIComponent(
                    "Krikbuzz demo · " +
                      team +
                      " " +
                      s.runs +
                      "/" +
                      s.wickets +
                      " (" +
                      overs(s.legal) +
                      ") " +
                      location.origin,
                  )
                }
              >
                <Share2 size={17} />
              </a>
              {other}
              <Flag india={!india} />
            </div>
            <div className="innings-total">
              {s.runs}/{s.wickets} <i>({overs(s.legal)})</i>
            </div>
            <div className="figures">
              <div>
                {a.name}{" "}
                <b>
                  {a.r}* ({a.b})
                </b>
              </div>
              <div>
                {c.name}{" "}
                <b>
                  {c.r} ({c.b})
                </b>
              </div>
              <div>
                {ball.bowler}{" "}
                <b>
                  {bowler?.w}-{bowler?.r} ({overs(bowler?.b || 0)})
                </b>
              </div>
            </div>
          </div>
          <div className="latest">
            <b>{overs(s.legal)}</b>
            <div>
              {summary}
              {s.freeHit ? " · Free hit next" : ""}
            </div>
          </div>
        </>
      )}
    </>
  );
}
