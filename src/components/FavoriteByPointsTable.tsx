import { useFavoriteByPoints } from "../api/hooks";

const COLORS = { favorite: "#16a34a", draw: "#6b7280", underdog: "#dc2626", home: "#2563eb", away: "#ea580c" };

const pct = (n: number, total: number) =>
  total ? Math.round((n * 10000) / total) / 100 : 0;

function Bar({ parts }: { parts: { value: number; color: string; label: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div style={{ display: "flex", height: 14, width: 180, borderRadius: 4, overflow: "hidden", background: "#e5e7eb" }}>
      {parts.map((p) => (
        <div
          key={p.label}
          title={`${p.label}: ${p.value}`}
          style={{ width: `${total ? (p.value / total) * 100 : 0}%`, background: p.color }}
        />
      ))}
    </div>
  );
}

export default function FavoriteByPointsTable() {
  const { data = [], isLoading } = useFavoriteByPoints();

  if (isLoading) return <p>Loading...</p>;

  const decided = data.filter((r) => r.favoriteWins !== null);
  const overallTotal = decided.reduce((s, r) => s + r.total, 0);
  const overallWins = decided.reduce((s, r) => s + (r.favoriteWins ?? 0), 0);

  return (
    <section>
      <h2>Better-positioned team results</h2>

      <p style={{ fontSize: 18 }}>
        Overall: <strong>{pct(overallWins, overallTotal)}%</strong> of games with a
        favorite were won by the better-positioned team ({overallWins}/{overallTotal})
      </p>

      <table style={{ borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ padding: 8, textAlign: "left" }}>Points range</th>
            <th style={{ padding: 8 }}>Games</th>
            <th style={{ padding: 8, color: COLORS.favorite }}>Favorite wins</th>
            <th style={{ padding: 8, color: COLORS.draw }}>Draws</th>
            <th style={{ padding: 8, color: COLORS.underdog }}>Underdog wins</th>
            <th style={{ padding: 8 }} />
          </tr>
        </thead>
        <tbody>
          {data.map((r) => {
            const tie = r.favoriteWins === null;
            return (
              <tr key={r.range}>
                <td style={{ padding: 8, fontWeight: 600 }}>
                  {tie ? "0 (similar)" : r.range}
                </td>
                <td style={{ padding: 8, textAlign: "center" }}>{r.total}</td>

                {tie ? (
                  <>
                    <td style={{ padding: 8, textAlign: "center" }} colSpan={1}>
                      <span style={{ color: COLORS.home }}>Home {pct(r.homeWins, r.total)}%</span>
                    </td>
                    <td style={{ padding: 8, textAlign: "center" }}>
                      {pct(r.draws, r.total)}%
                    </td>
                    <td style={{ padding: 8, textAlign: "center" }}>
                      <span style={{ color: COLORS.away }}>Away {pct(r.awayWins, r.total)}%</span>
                    </td>
                    <td style={{ padding: 8 }}>
                      <Bar parts={[
                        { value: r.homeWins, color: COLORS.home, label: "Home" },
                        { value: r.draws, color: COLORS.draw, label: "Draw" },
                        { value: r.awayWins, color: COLORS.away, label: "Away" },
                      ]} />
                    </td>
                  </>
                ) : (
                  <>
                    <td style={{ padding: 8, textAlign: "center", background: `${COLORS.favorite}22` }}>
                      <strong>{pct(r.favoriteWins!, r.total)}%</strong>
                      <div style={{ fontSize: 11, opacity: 0.7 }}>{r.favoriteWins}/{r.total}</div>
                    </td>
                    <td style={{ padding: 8, textAlign: "center", background: `${COLORS.draw}22` }}>
                      {pct(r.draws, r.total)}%
                    </td>
                    <td style={{ padding: 8, textAlign: "center", background: `${COLORS.underdog}22` }}>
                      {pct(r.underdogWins!, r.total)}%
                    </td>
                    <td style={{ padding: 8 }}>
                      <Bar parts={[
                        { value: r.favoriteWins!, color: COLORS.favorite, label: "Favorite" },
                        { value: r.draws, color: COLORS.draw, label: "Draw" },
                        { value: r.underdogWins!, color: COLORS.underdog, label: "Underdog" },
                      ]} />
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}