import { useState, type CSSProperties } from "react";
import { useForecast } from "../api/hooks";
import './ForecastPage.css';
import BacktestTable from "../components/BacktestTable";

type Side = "Home" | "Draw" | "Away";

const C = { home: "#2563eb", draw: "#6b7280", away: "#ea580c" };
const SIDE_COLOR: Record<Side, string> = { Home: C.home, Draw: C.draw, Away: C.away };
const SIDE_SHORT: Record<Side, string> = { Home: "1", Draw: "X", Away: "2" };

const STRATEGY: Record<string, { label: string; color: string }> = {
  MainVoice: { label: "Main voice", color: "#16a34a" },
  Ensemble: { label: "Ensemble", color: "#6b7280" },
};

// Updating color for other one
const HIT = "#16a34a";
const MISS = "#dc2626";
const PENDING_BG = "#e5e7eb";

const confColor = (c: number) => (c >= 60 ? "#16a34a" : c >= 45 ? "#ca8a04" : "#dc2626");

const square = (bg: string, fg = "#fff"): CSSProperties => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 34,
  height: 34,
  borderRadius: 6,
  background: bg,
  color: fg,
  fontSize: 18,
  fontWeight: 700,
});

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
      <span style={{ fontSize: 10, textTransform: "uppercase", opacity: 0.6 }}>{label}</span>
      {children}
    </div>
  );
}

export default function ForecastPage() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const { data, isLoading } = useForecast(date);

  const matches = data?.matches ?? [];

  // all picks
  const settled = matches.filter((m) => m.result !== null);
  const hits = settled.filter((m) => m.result === m.pick).length;
  const pending = matches.length - settled.length;
  const hitPct = settled.length ? Math.round((hits * 1000) / settled.length) / 10 : null;

  // strong picks (main voice + every other voter agree)
  const strong = matches.filter((m) => m.consensus);
  const strongSettled = strong.filter((m) => m.result !== null);
  const strongHits = strongSettled.filter((m) => m.result === m.pick).length;

  return (
    <>
    <BacktestTable />
    <section>
      <h2>Forecast</h2>

      <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 16 }}>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        {data?.mainVoice && (
          <span>
            Main voice: <strong>{data.mainVoice}</strong> ({data.mainVoiceAccuracy}% accuracy)
          </span>
        )}
      </div>

      {isLoading && <p>Loading...</p>}
      {data && matches.length === 0 && <p>No matches on this date.</p>}

      {matches.map((m) => {
        const s = STRATEGY[m.strategy] ?? STRATEGY.Ensemble;
        const pickName = m.pick === "Home" ? m.home : m.pick === "Away" ? m.away : "Draw";
        const pickColor = SIDE_COLOR[m.pick];
        const state = m.result === null ? "pending" : m.result === m.pick ? "hit" : "miss";

        return (
          <div
            key={m.matchId}
            style={{
              border: "1px solid #e5e7eb",
              borderLeft: `6px solid ${state === "hit" ? HIT : state === "miss" ? MISS : pickColor}`,
              borderRadius: 8,
              padding: 12,
              marginBottom: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <div>
                <span style={{ opacity: 0.6 }}>Row {m.row}</span>{" "}
                <strong>{m.home}</strong> vs <strong>{m.away}</strong>
                <span style={{ marginLeft: 8, fontSize: 12, opacity: 0.7 }}>
                  {m.hasPoints ? `points ${m.pointsDiff > 0 ? "+" : ""}${m.pointsDiff}` : "no points yet"}
                </span>
              </div>
              <span
                style={{
                  background: s.color, color: "#fff", borderRadius: 12,
                  padding: "2px 10px", fontSize: 12, height: "fit-content",
                }}
              >
                {s.label}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 16, margin: "10px 0" }}>
              <Labeled label="Pick">
                <span style={square(pickColor)} title={pickName}>
                  {SIDE_SHORT[m.pick]}
                </span>
              </Labeled>

              <Labeled label="Result">
                {m.result === null ? (
                  <span style={square(PENDING_BG, "#6b7280")} title="Pending">-</span>
                ) : (
                  <span
                    style={square(state === "hit" ? HIT : MISS)}
                    title={state === "hit" ? "Correct" : "Missed"}
                  >
                    {SIDE_SHORT[m.result]}
                  </span>
                )}
              </Labeled>

              <div style={{ fontSize: 18 }}>
                <strong style={{ color: pickColor }}>{pickName}</strong>{" "}
                <span style={{ color: confColor(m.confidence), fontWeight: 700 }}>
                  {m.confidence}%
                </span>
              </div>

              {m.consensus && (
                <span
                  title="The main voice and every other voter agree. Historically about 73% correct."
                  style={{
                    background: "#16a34a", color: "#fff", borderRadius: 12,
                    padding: "2px 10px", fontSize: 12, fontWeight: 700,
                  }}
                >
                  STRONG
                </span>
              )}
            </div>

            <div style={{ display: "flex", height: 16, borderRadius: 4, overflow: "hidden" }}>
              <div title={`Home ${m.homeProb}%`} style={{ width: `${m.homeProb}%`, background: C.home }} />
              <div title={`Draw ${m.drawProb}%`} style={{ width: `${m.drawProb}%`, background: C.draw }} />
              <div title={`Away ${m.awayProb}%`} style={{ width: `${m.awayProb}%`, background: C.away }} />
            </div>

            <div style={{ display: "flex", gap: 24, fontSize: 13, marginTop: 6 }}>
              <span style={{ color: C.home }}>Home {m.homeProb}% (odds {m.homeOdds})</span>
              <span style={{ color: C.draw }}>Draw {m.drawProb}% (odds {m.drawOdds})</span>
              <span style={{ color: C.away }}>Away {m.awayProb}% (odds {m.awayOdds})</span>
            </div>

            <details style={{ marginTop: 8 }}>
              <summary>Votes ({m.votes.length})</summary>
              <table style={{ fontSize: 13, marginTop: 6 }}>
                <tbody>
                  {m.votes.map((v) => (
                    <tr key={v.predictor}>
                      <td style={{ padding: "2px 12px 2px 0", fontWeight: v.isMain ? 700 : 400 }}>
                        {v.predictor}{v.isMain ? " ★" : ""}
                      </td>
                      <td style={{ padding: "2px 12px 2px 0" }}>{v.picked}</td>
                      <td style={{ padding: "2px 12px 2px 0" }}>{v.reliability}% reliable</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </div>
        );
      })}

      {matches.length > 0 && (
        <div className="forecast-summary">
          <span>
            Hits: <strong>{hits}/{settled.length}</strong>
          </span>
          <span>
            Accuracy:{" "}
            <strong className={hitPct === null ? "neutral" : hitPct >= 50 ? "hit" : "miss"}>
              {hitPct === null ? "-" : `${hitPct}%`}
            </strong>
          </span>
          <span>
            Strong picks: <strong>{strongHits}/{strongSettled.length}</strong>
            <span className="pending"> ({strong.length} of {matches.length})</span>
          </span>
          <span className="pending">{pending} pending</span>
        </div>
      )}
    </section>
    </>
  );
}