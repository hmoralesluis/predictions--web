import { useMemo } from "react";
import type { PredictorGroupAcceptance } from "../api/types";

export type MatrixColumn = { value: string; label: string; color: string };

type Cell = { correct: number; total: number; percent: number };

type Props = {
  title: string;
  columns: MatrixColumn[];
  data: PredictorGroupAcceptance[];
  isLoading: boolean;
};

export function AcceptanceMatrix({ title, columns, data, isLoading }: Props) {
  const rows = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; byKey: Record<string, Cell>; correct: number; total: number }
    >();

    for (const r of data) {
      const entry =
        map.get(r.predictorId) ??
        { id: r.predictorId, name: r.predictor, byKey: {}, correct: 0, total: 0 };

      entry.byKey[r.key] = {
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
      <h2>{title}</h2>

      <table style={{ borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: 8 }}>Predictor</th>
            {columns.map((c) => (
              <th
                key={c.value}
                style={{ background: c.color, color: "#fff", padding: "8px 12px" }}
              >
                {c.label}
              </th>
            ))}
            <th style={{ padding: "8px 12px" }}>Overall</th>
          </tr>
        </thead>

        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td style={{ padding: 8, fontWeight: 600 }}>{row.name}</td>

              {columns.map((c) => {
                const cell = row.byKey[c.value];
                return (
                  <td
                    key={c.value}
                    style={{
                      background: cell ? `${c.color}22` : "transparent",
                      borderBottom: `3px solid ${c.color}`,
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