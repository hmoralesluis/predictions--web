import { useState } from "react";
import { useForecast } from "../api/hooks";

const C = { home: "#2563eb", draw: "#6b7280", away: "#ea580c" };

const STRATEGY: Record<string, { label: string; color: string }> = {
  MainVoice: { label: "Main voice", color: "#16a34a" },
  PointsAndAuxiliary: { label: "Points + auxiliaries", color: "#d97706" },
  Ensemble: { label: "Ensemble", color: "#6b7280" },
};

const confColor = (c: number) => (c >= 60 ? "#16a34a" : c >= 45 ? "#ca8a04" : "#dc2626");

export default function ForecastPage() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const { data, isLoading } = useForecast(date);

  return (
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
      {data && data.matches.length === 0 && <p>No matches on this date.</p>}

      {data?.matches.map((m) => {
        const s = STRATEGY[m.strategy];
        const pickName = m.pick === "Home" ? m.home : m.pick === "Away" ? m.away : "Draw";
        const pickColor = m.pick === "Home" ? C.home : m.pick === "Away" ? C.away : C.draw;

        return (
          <div
            key={m.matchId}
            style={{
              border: "1px solid #e5e7eb",
              borderLeft: `6px solid ${pickColor}`,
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

            <div style={{ margin: "10px 0", fontSize: 18 }}>
              Pick: <strong style={{ color: pickColor }}>{pickName}</strong>{" "}
              <span style={{ color: confColor(m.confidence), fontWeight: 700 }}>
                {m.confidence}%
              </span>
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
                    <tr key={v.predictor} style={{ opacity: v.excluded ? 0.45 : 1 }}>
                      <td style={{ padding: "2px 12px 2px 0", fontWeight: v.isMain ? 700 : 400 }}>
                        {v.predictor}{v.isMain ? " ★" : ""}
                      </td>
                      <td style={{ padding: "2px 12px 2px 0" }}>{v.picked}</td>
                      <td style={{ padding: "2px 12px 2px 0" }}>{v.reliability}% reliable</td>
                      <td>{v.excluded ? "excluded (weak row)" : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </div>
        );
      })}
    </section>
  );
}