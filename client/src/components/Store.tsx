import { useState, useRef } from "react";
import {
  ShoppingBag,
  Utensils,
  ShoppingBasket,
  Zap,
  X,
  ArrowUpRight,
  Clipboard,
  Check,
} from "lucide-react";
import { overs, rate } from "../../../packages/shared/format";
import "../styles/store.css";

const shops = [
  {
    name: "Swiggy",
    url: "https://www.swiggy.com/",
    icon: Utensils,
    food: true,
  },
  {
    name: "Instamart",
    url: "https://www.swiggy.com/instamart",
    icon: ShoppingBag,
    food: false,
  },
  {
    name: "Zomato",
    url: "https://www.zomato.com/",
    icon: Utensils,
    food: true,
  },
  { name: "Blinkit", url: "https://blinkit.com/", icon: Zap, food: false },
];
export function Store({
  ball,
  status,
  back,
}: {
  ball: any;
  status: string;
  back?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, choose] = useState(0),
    [note, write] = useState(() => localStorage.getItem("match-list") || ""),
    [feedback, tell] = useState("");
  const shop = shops[index],
    s = ball?.score;
  function open(i: number) {
    if (window.innerWidth <= 600 && dialog.current?.closest(".match-page"))
      window.scrollTo({ top: 0, behavior: "instant" });
    choose(i);
    tell("");
    dialog.current?.showModal();
  }
  function save(value: string) {
    write(value);
    tell("");
    try {
      localStorage.setItem("match-list", value);
    } catch {
      tell("Saved for this session only");
    }
  }
  return (
    <div className="store">
      <div className="handle" />
      <h2>Order while you follow the match</h2>
      <div className="vendors">
        {shops.map(({ icon: Icon, name }, i) => (
          <button
            key={name}
            aria-label={name}
            data-vendor={i}
            aria-haspopup="dialog"
            onClick={() => open(i)}
          >
            {i < 2 && <Icon size={32} strokeWidth={2.4} />}
            <b>{i >= 2 ? name.toLowerCase() : name}</b>
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="shop-title"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <div className="shop-wrap">
          <div className="shop-score">
            <small>SIMULATED · {status}</small>
            <button
              aria-label="Close store"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
            {s ? (
              <>
                <div>
                  <b>
                    {s.team === "India" ? "IND" : "AUS"}　{s.runs}/{s.wickets}
                  </b>{" "}
                  ({overs(s.legal)})　vs {s.team === "India" ? "AUS" : "IND"}
                </div>
                <p>
                  CRR {rate(s.runs, s.legal)}{" "}
                  {s.target ? " · Target " + s.target : ""} · Last ball{" "}
                  {ball.mark} · #{ball.seq}
                </p>
                <div role="status">
                  {s.result ||
                    (ball.mark === "W" ? "Wicket! " + ball.batter : "")}
                </div>
              </>
            ) : (
              <p>Waiting for a delivery…</p>
            )}
          </div>
          <div className="sheet" data-shop={index}>
            <div className="handle" />
            <button
              aria-label="Dismiss shopping panel"
              className="dismiss"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
            <h2 id="shop-title">
              <span data-vendor={index}>
                <shop.icon size={24} />
              </span>
              {shop.name}
            </h2>
            <p>
              {shop.food ? "Restaurant delivery" : "Groceries & match snacks"} ·
              External checkout
            </p>
            <div className="quick-picks">
              {(shop.food
                ? ["Pizza", "Biryani", "Dosa", "Rolls"]
                : ["Fruit", "Dairy", "Snacks", "Drinks"]
              ).map((x, i) => (
                <button
                  key={x}
                  aria-label={"+ " + x}
                  disabled={note.length + x.length + 2 > 500}
                  onClick={() => save(note.trim() ? note.trim() + ", " + x : x)}
                >
                  <span aria-hidden="true">
                    {
                      (shop.food
                        ? ["🍕", "🍛", "🥞", "🌯"]
                        : ["🍊", "🥛", "🍿", "🧃"])[i]
                    }
                  </span>
                  {x}
                </button>
              ))}
            </div>
            <div className="note">
              <label htmlFor="match-list">My match-day list</label>
              <textarea
                id="match-list"
                rows={1}
                maxLength={500}
                value={note}
                onChange={(e) => save(e.target.value)}
                placeholder={
                  shop.food
                    ? "Add dishes to remember…"
                    : "Add snacks, fruit or drinks…"
                }
              />

              <button
                className="copy"
                disabled={!note.trim()}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(note);
                    tell("List copied");
                  } catch {
                    tell("Select and copy the list manually");
                  }
                }}
              >
                {feedback === "List copied" ? (
                  <Check size={16} />
                ) : (
                  <Clipboard size={16} />
                )}
                Copy list
              </button>
            </div>
            <span role="status">{feedback}</span>
            <a href={shop.url} target="_blank" rel="noopener noreferrer">
              <div>
                <b>Match time {shop.food ? "bites" : "essentials"}</b>Open{" "}
                {shop.name} <ArrowUpRight size={16} />
              </div>
              <div className="snacks" aria-hidden="true">
                {shop.food ? "🍔" : "🍿"}
                <i>🥤</i>
              </div>
            </a>
            <p>List saved on this device. Prices and orders on {shop.name}.</p>
            <button
              className="back"
              onClick={() => {
                dialog.current?.close();
                back?.();
              }}
            >
              Return to match
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
