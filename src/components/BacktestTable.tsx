import { useBacktest } from "../api/hooks";

export default function BacktestTable() {
  const { data, isLoading } = useBacktest();
  if (isLoading) return <p>Loading...</p>;
  if (!data) return null;

  return (
    <section>
      <h2>Backtest ({data.jornadas} jornadas)</h2>
      <table>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: 8 }}>Strategy</th>
            <th style={{ padding: 8 }}>Hits</th>
            <th style={{ padding: 8 }}>Accuracy</th>
          </tr>
        </thead>
        <tbody>
          {data.strategies.map((s) => (
            <tr key={s.strategy}>
              <td style={{ padding: 8, fontWeight: 600 }}>{s.strategy}</td>
              <td style={{ padding: 8, textAlign: "center" }}>{s.hits}/{s.total}</td>
              <td style={{ padding: 8, textAlign: "center" }}>
                <strong>{s.percent}%</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: 12, opacity: 0.7 }}>
        Random pick ≈ 33%. "Main voice alone" and "Favorite by points" only count the
        matches where they have a pick, so their totals can be smaller.
      </p>
    </section>
  );
}