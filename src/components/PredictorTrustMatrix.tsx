import { useMemo } from "react";
import { usePredictorAcceptanceByTrust } from "../api/hooks";
import type { Trust } from "../api/types";

const TRUSTS: { value: Trust; label: string; color: string }[] = [
  { value: "MuyBaja",   label: "Muy Baja",   color: "#dc2626" },
  { value: "Baja",      label: "Baja",       color: "#ea580c" },
  { value: "MediaBaja", label: "Media Baja", color: "#d97706" },
  { value: "Media",     label: "Media",      color: "#ca8a04" },
  { value: "MediaAlta", label: "Media Alta", color: "#65a30d" },
  { value: "Alta",      label: "Alta",       color: "#16a34a" },
  { value: "MuyAlta",   label: "Muy Alta",   color: "#0d9488" },
];

type Cell = { correct: number; total: number; percent: number };

export default function PredictorTrustMatrix() {
  const { data = [], isLoading } = usePredictorAcceptanceByTrust();

  const rows = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; byTrust: Partial<Record<Trust, Cell>>; correct: number; total: number }
    >();

    for (const r of data) {
      const entry =
        map.get(r.predictorId) ??
        { id: r.predictorId, name: r.predictor, byTrust: {}, correct: 0, total: 0 };

      entry.byTrust[r.matchTrust] = {
        correct: r.correct,
        total: r.total,
        percent: r.acceptancePercent,
      };
      entry.correct += r.correct;
      entry.total += r.total;
      map.set(r.predictorId, entry);
    }

    return [...map.values()].sort(
      (a, b) =>
        (b.total ? b.correct / b.total : 0) - (a.total ? a.correct / a.total : 0)
    );
  }, [data]);

  if (isLoading) return <p>Loading...</p>;

  return (
    <section>
      <h2>Effectiveness by Trust</h2>

      <table style={{ borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: 8 }}>Predictor</th>
            {TRUSTS.map((t) => (
              <th
                key={t.value}
                style={{
                  background: t.color,
                  color: "#fff",
                  padding: "8px 12px",
                }}
              >
                {t.label}
              </th>
            ))}
            <th style={{ padding: "8px 12px" }}>Overall</th>
          </tr>
        </thead>

        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td style={{ padding: 8, fontWeight: 600 }}>{row.name}</td>

              {TRUSTS.map((t) => {
                const cell = row.byTrust[t.value];
                return (
                  <td
                    key={t.value}
                    style={{
                      background: cell ? `${t.color}22` : "transparent",
                      borderBottom: `3px solid ${t.color}`,
                      textAlign: "center",
                      padding: "6px 12px",
                    }}
                    title={cell ? `${cell.correct}/${cell.total}` : "No games"}
                  >
                    {cell ? (
                      <>
                        <strong>{cell.percent}%</strong>
                        <div style={{ fontSize: 11, opacity: 0.7 }}>
                          {cell.correct}/{cell.total}
                        </div>
                      </>
                    ) : (
                      "–"
                    )}
                  </td>
                );
              })}

              <td style={{ textAlign: "center", padding: "6px 12px" }}>
                {row.total
                  ? `${Math.round((row.correct * 10000) / row.total) / 100}%`
                  : "–"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}