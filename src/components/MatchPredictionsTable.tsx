// components/MatchPredictionsTable.tsx
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "../api/client";
import {
  useCreatePositionBet,
  useDeleteAutoBets,
  useGenerateBets,
  useMatchPredictions,
  usePositionBets,
  useSetDayGender,
  useSetDayPointsDiff,
  useSetDayTrust,
  useSetDayType,
  useSetMatchBet,
  useSetMatchGender,
  useSetMatchPointsDiff,
  useSetMatchResult,
  useSetMatchTrust,
  useSetMatchType,
  useSetPrediction,
} from "../api/hooks";
import type {
  Gender,
  MatchBet,
  MatchDayType,
  MatchPrediction,
  Outcome,
  PositionBet,
  Trust,
} from "../api/types";
import "./MatchPredictionsTable.css";

type MatchInfo = MatchPrediction["match"];
type TeamState = "win" | "lose" | "draw" | "";
type Score = { correct: number; settled: number };

// Bulk modal: one parsed value per line
type BulkParse<T> =
  | { kind: "skip" }
  | { kind: "invalid" }
  | { kind: "ok"; value: T; label: string };
type BulkItem<T> = { matchId: string; value: T };
type BulkTarget =
  | { kind: "predictor"; name: string }
  | { kind: "results" }
  | { kind: "points" }
  | null;

const OUTCOMES: Outcome[] = ["HomeWin", "Draw", "AwayWin"];

// Full labels: used in tooltips
const LABEL: Record<Outcome, string> = {
  HomeWin: "Home",
  Draw: "Draw",
  AwayWin: "Away",
  Pending: "—",
};
// Short labels: shown inside the table cells to save space
const SHORT: Record<Outcome, string> = {
  HomeWin: "1",
  Draw: "X",
  AwayWin: "2",
  Pending: "—",
};

// Text typed in the bulk modal -> outcome
const PICK_MAP: Record<string, Outcome> = { "1": "HomeWin", X: "Draw", "2": "AwayWin" };

// Line parsers for the bulk modal. Blank line = skip that match.
function parseOutcome(allowClear: boolean) {
  return (raw: string): BulkParse<Outcome | null> => {
    const l = raw.trim().toUpperCase();
    if (l === "") return { kind: "skip" };
    if (allowClear && l === "P") return { kind: "ok", value: null, label: "P" };
    const o = PICK_MAP[l];
    return o ? { kind: "ok", value: o, label: SHORT[o] } : { kind: "invalid" };
  };
}
const parsePick = parseOutcome(false); // predictors: 1 / X / 2
const parseResult = parseOutcome(true); // results: 1 / X / 2 / P (pending)

function parsePoints(raw: string): BulkParse<number> {
  const l = raw.trim();
  if (l === "") return { kind: "skip" };
  if (!/^[+-]?\d+$/.test(l)) return { kind: "invalid" };
  const n = Number(l);
  return { kind: "ok", value: n, label: String(n) };
}

const MATCH_TYPES: MatchDayType[] = ["Undefined", "Liga", "CopaDelRey", "Champions", "Otros"];
const TYPE_LABEL: Record<MatchDayType, string> = {
  Undefined: "Undefined",
  Liga: "Liga",
  CopaDelRey: "Copa del Rey",
  Champions: "Champions",
  Otros: "Otros",
};
const TYPE_SHORT: Record<MatchDayType, string> = {
  Undefined: "-",
  Liga: "L",
  CopaDelRey: "CR",
  Champions: "C",
  Otros: "O",
};

const TRUSTS: Trust[] = ["Undefined", "MuyBaja", "Baja", "MediaBaja", "Media", "MediaAlta", "Alta", "MuyAlta"];
const TRUST_LABEL: Record<Trust, string> = {
  Undefined: "Undefined",
  MuyBaja: "Muy baja",
  Baja: "Baja",
  MediaBaja: "Media baja",
  Media: "Media",
  MediaAlta: "Media alta",
  Alta: "Alta",
  MuyAlta: "Muy alta",
};
const TRUST_SHORT: Record<Trust, string> = {
  Undefined: "-",
  MuyBaja: "MB",
  Baja: "B",
  MediaBaja: "MdB",
  Media: "M",
  MediaAlta: "MdA",
  Alta: "A",
  MuyAlta: "MA",
};

const GENDERS: Gender[] = ["U", "M", "F"];
const GENDER_LABEL: Record<Gender, string> = { U: "Und", M: "Male", F: "Female" };

function teamStates(result: Outcome | null): { home: TeamState; away: TeamState } {
  switch (result) {
    case "HomeWin": return { home: "win", away: "lose" };
    case "AwayWin": return { home: "lose", away: "win" };
    case "Draw":    return { home: "draw", away: "draw" };
    default:        return { home: "", away: "" };
  }
}

// Keeps the typed text locally and only sends the request on blur or Enter,
// so we don't fire one request per keystroke.
function PointsDiffInput({
  value,
  disabled,
  onCommit,
}: {
  value: number;
  disabled: boolean;
  onCommit: (n: number) => void;
}) {
  const [text, setText] = useState(String(value));

  function commit() {
    const n = Number(text);
    if (text.trim() === "" || !Number.isInteger(n)) {
      setText(String(value)); // invalid: revert
      return;
    }
    if (n !== value) onCommit(n);
  }

  return (
    <input
      type="number"
      className="badge edit diff"
      value={text}
      disabled={disabled}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

// Generic modal: one line per match, in table order. The parser decides what a
// line means (pick, result or points). A blank line skips that match.
function BulkModal<T>({
  title,
  matches,
  hint,
  placeholder,
  parseLine,
  onApply,
  onClose,
}: {
  title: string;
  matches: MatchInfo[];
  hint: ReactNode;
  placeholder: string;
  parseLine: (raw: string) => BulkParse<T>;
  /** returns how many requests failed */
  onApply: (items: BulkItem<T>[]) => Promise<number>;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(0);

  const lines = text.split(/\r?\n/);
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();

  const parsed = lines.map(parseLine);

  const invalidLines = parsed.flatMap((p, i) => (p.kind === "invalid" ? [i + 1] : []));
  const countOk = lines.length === matches.length;
  const canApply = !busy && lines.length > 0 && countOk && invalidLines.length === 0;

  async function apply() {
    const items = parsed.flatMap((p, i): BulkItem<T>[] =>
      p.kind === "ok" ? [{ matchId: matches[i].id, value: p.value }] : [],
    );
    setBusy(true);
    const failures = await onApply(items);
    setBusy(false);
    setFailed(failures);
    if (failures === 0) onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p className="muted">{hint} Leave a line blank to skip that match.</p>

        <div className="modal-body">
          <textarea
            autoFocus
            rows={Math.max(matches.length, 6)}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholder}
            disabled={busy}
          />

          <ol className="modal-preview">
            {matches.map((m, i) => {
              const p = parsed[i];
              return (
                <li key={m.id}>
                  <span className="muted">
                    {m.home} vs {m.away}
                  </span>
                  <strong className={p?.kind === "invalid" ? "error" : undefined}>
                    {p?.kind === "ok" ? p.label : p?.kind === "invalid" ? "?" : ""}
                  </strong>
                </li>
              );
            })}
          </ol>
        </div>

        <p className={countOk || lines.length === 0 ? "muted" : "error"}>
          {lines.length}/{matches.length} lines
          {invalidLines.length > 0 && ` · invalid line(s): ${invalidLines.join(", ")}`}
          {failed > 0 && ` · ${failed} update(s) failed, try again`}
        </p>

        <div className="modal-actions">
          <button onClick={onClose} disabled={busy}>Cancel</button>
          <button onClick={apply} disabled={!canApply}>
            {busy ? "Saving…" : "Apply"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MatchPredictionsTable({ date }: { date: string }) {
  const { data = [], isLoading, error } = useMatchPredictions(date);
  const { data: betData = [] } = usePositionBets(date);

  const setResult = useSetMatchResult();
  const setPrediction = useSetPrediction();
  const setMatchType = useSetMatchType();
  const setDayType = useSetDayType();
  const setMatchTrust = useSetMatchTrust();
  const setDayTrust = useSetDayTrust();
  const setMatchGender = useSetMatchGender();
  const setDayGender = useSetDayGender();
  const setMatchPointsDiff = useSetMatchPointsDiff();
  const setDayPointsDiff = useSetDayPointsDiff();
  const generate = useGenerateBets();
  const deleteAuto = useDeleteAutoBets();
  const createBet = useCreatePositionBet();
  const setMatchBet = useSetMatchBet(date);
  const [betName, setBetName] = useState("");
  const [dayDiff, setDayDiff] = useState("");
  const [bulkTarget, setBulkTarget] = useState<BulkTarget>(null);

  const dayDiffValid = dayDiff.trim() !== "" && Number.isInteger(Number(dayDiff));

  const createError = createBet.error instanceof ApiError ? createBet.error : null;

  function submitBet(e: FormEvent) {
    e.preventDefault();
    createBet.mutate({ name: betName.trim(), date }, { onSuccess: () => setBetName("") });
  }

  function submitDayDiff(e: FormEvent) {
    e.preventDefault();
    setDayPointsDiff.mutate(
      { date, pointsDiff: Number(dayDiff) },
      { onSuccess: () => setDayDiff("") },
    );
  }

  const saving =
    setResult.isPending ||
    setPrediction.isPending ||
    setMatchType.isPending ||
    setDayType.isPending ||
    setMatchTrust.isPending ||
    setDayTrust.isPending ||
    setMatchGender.isPending ||
    setDayGender.isPending ||
    setMatchPointsDiff.isPending ||
    setDayPointsDiff.isPending ||
    generate.isPending ||
    deleteAuto.isPending ||
    createBet.isPending ||
    setMatchBet.isPending;
  const saveFailed =
    setResult.isError ||
    setPrediction.isError ||
    setMatchType.isError ||
    setDayType.isError ||
    setMatchTrust.isError ||
    setDayTrust.isError ||
    setMatchGender.isError ||
    setDayGender.isError ||
    setMatchPointsDiff.isError ||
    setDayPointsDiff.isError ||
    generate.isError ||
    deleteAuto.isError ||
    setMatchBet.isError;

  // Predictors: one column per predictor
  const { rows, predictors, predictorIds, score, tally } = useMemo(() => {
    const byMatch = new Map<string, { match: MatchInfo; picks: Map<string, Outcome> }>();
    const predictorIds = new Map<string, string>(); // name -> id
    const names = new Set<string>();

    for (const r of data) {
      let entry = byMatch.get(r.match.id);
      if (!entry) {
        entry = { match: r.match, picks: new Map() };
        byMatch.set(r.match.id, entry);
      }
      if (r.prediction && r.predictorName) {
        predictorIds.set(r.predictorName, r.prediction.predictorId);
        names.add(r.predictorName);
        // "Pending" means the predictor hasn't picked yet: not a pick
        if (r.prediction.picked !== "Pending") {
          entry.picks.set(r.predictorName, r.prediction.picked);
        }
      }
    }

    const predictors = [...names];
    const score: Record<string, Score> = Object.fromEntries(
      predictors.map((n) => [n, { correct: 0, settled: 0 }]),
    );
    const tally = { home: 0, draw: 0, away: 0 };
    const rows = [...byMatch.values()].sort(
      (a, b) => Date.parse(a.match.createdAt) - Date.parse(b.match.createdAt),
    );

    for (const { match, picks } of rows) {
      if (!match.result) continue;

      if (match.result === "HomeWin") tally.home++;
      else if (match.result === "Draw") tally.draw++;
      else tally.away++;

      for (const [name, pick] of picks) {
        score[name].settled++;
        if (pick === match.result) score[name].correct++;
      }
    }
    return { rows, predictors, predictorIds, score, tally };
  }, [data]);

  // Position bets: one column per PositionBet ("Ai Bet", "Ai Bet 2", ...)
  const { betColumns, betsByMatch, betScore } = useMemo(() => {
    const cols = new Map<string, PositionBet>();
    const betsByMatch = new Map<string, Map<string, MatchBet>>();
    const betScore: Record<string, Score> = {};

    for (const { match, bets } of betData) {
      const perMatch = new Map<string, MatchBet>();
      for (const { positionBet, bet } of bets) {
        cols.set(positionBet.id, positionBet);
        perMatch.set(positionBet.id, bet);

        betScore[positionBet.id] ??= { correct: 0, settled: 0 };
        if (match.result && bet.picked !== "Pending") {
          betScore[positionBet.id].settled++;
          if (bet.picked === match.result) betScore[positionBet.id].correct++;
        }
      }
      betsByMatch.set(match.id, perMatch);
    }

    const betColumns = [...cols.values()].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
    return { betColumns, betsByMatch, betScore };
  }, [betData]);

  // Each apply* sends every update in parallel and returns how many failed.

  // Predictor picks (a pick can't be cleared, so null values are ignored)
  async function applyBulkPicks(predictor: string, items: BulkItem<Outcome | null>[]) {
    const predictorId = predictorIds.get(predictor)!;
    const results = await Promise.allSettled(
      items.flatMap((i) =>
        i.value === null
          ? []
          : [setPrediction.mutateAsync({ matchId: i.matchId, predictorId, picked: i.value })],
      ),
    );
    return results.filter((r) => r.status === "rejected").length;
  }

  // Match results (null = back to Pending)
  async function applyBulkResults(items: BulkItem<Outcome | null>[]) {
    const results = await Promise.allSettled(
      items.map((i) => setResult.mutateAsync({ id: i.matchId, result: i.value })),
    );
    return results.filter((r) => r.status === "rejected").length;
  }

  // Points difference per match
  async function applyBulkPoints(items: BulkItem<number>[]) {
    const results = await Promise.allSettled(
      items.map((i) => setMatchPointsDiff.mutateAsync({ id: i.matchId, pointsDiff: i.value })),
    );
    return results.filter((r) => r.status === "rejected").length;
  }

  if (isLoading) return <p className="muted">Loading predictions…</p>;
  if (error) return <p className="error">Could not load predictions.</p>;
  if (rows.length === 0) return <p className="muted">No matches on {date}.</p>;

  const pct = (p: string) =>
    score[p].settled === 0 ? null : Math.round((score[p].correct / score[p].settled) * 100);

  const betPct = (id: string) => {
    const s = betScore[id];
    return !s || s.settled === 0 ? null : Math.round((s.correct / s.settled) * 100);
  };

  const bulkMatches = rows.map((r) => r.match);

  return (
    <div className="stats-wrap">
      <div className="toolbar">
        <button disabled={saving} onClick={() => generate.mutate(date)}>
          {generate.isPending ? "Generating…" : "Generate Ai bets"}
        </button>
        {/* <button disabled={saving} onClick={() => deleteAuto.mutate(date)}>
          {deleteAuto.isPending ? "Deleting…" : "Delete Ai bets"}
        </button> */}

        {/* Manual position bet: creates the column with a Pending cell for every match of the date */}
        {/* <form className="inline-form" onSubmit={submitBet}>
          <input
            value={betName}
            onChange={(e) => setBetName(e.target.value)}
            placeholder="New bet name"
            disabled={saving}
          />
          <button disabled={saving || betName.trim() === ""}>
            {createBet.isPending ? "Adding…" : "Add bet"}
          </button>
        </form> */}

        {/* Always shows the placeholder, so every pick is a fresh "set all" action */}
        <select
          value=""
          disabled={saving}
          title="Set the type of every match on this date"
          onChange={(e) =>
            setDayType.mutate({ date, dayType: e.target.value as MatchDayType })
          }
        >
          <option value="" disabled>Set all type as…</option>
          {MATCH_TYPES.map((t) => (
            <option key={t} value={t}>{TYPE_LABEL[t]}</option>
          ))}
        </select>

        <select
          value=""
          disabled={saving}
          title="Set the trust of every match on this date"
          onChange={(e) =>
            setDayTrust.mutate({ date, trust: e.target.value as Trust })
          }
        >
          <option value="" disabled>Set all trust as…</option>
          {TRUSTS.map((t) => (
            <option key={t} value={t}>{TRUST_LABEL[t]}</option>
          ))}
        </select>

        <select
          value=""
          disabled={saving}
          title="Set the gender of every match on this date"
          onChange={(e) =>
            setDayGender.mutate({ date, gender: e.target.value as Gender })
          }
        >
          <option value="" disabled>Set all gender as…</option>
          {GENDERS.map((g) => (
            <option key={g} value={g}>{GENDER_LABEL[g]}</option>
          ))}
        </select>

        <form className="inline-form" onSubmit={submitDayDiff}>
          <input
            type="number"
            value={dayDiff}
            onChange={(e) => setDayDiff(e.target.value)}
            placeholder="Set all diff"
            disabled={saving}
          />
          <button disabled={saving || !dayDiffValid}>
            {setDayPointsDiff.isPending ? "Setting…" : "Set diff"}
          </button>
        </form>

        {saveFailed && <span className="error">Could not save the change. Try again.</span>}
        {createBet.isError && (
          <span className="error">{createError?.message ?? "Could not add the bet."}</span>
        )}
      </div>

      <table className="stats">
        <thead>
          <tr>
            <th>
              Match
              <span className="tally" title="Results so far">
                <span className="chip">H {tally.home}</span>
                <span className="chip">D {tally.draw}</span>
                <span className="chip">A {tally.away}</span>
              </span>
            </th>
            <th>
              Result
              <button
                className="bulk-btn"
                title="Set all results"
                disabled={saving}
                onClick={() => setBulkTarget({ kind: "results" })}
              >
                ✎
              </button>
            </th>
            <th>Type</th>
            <th>Trust</th>
            <th>Gender</th>
            <th>
              Diff
              <button
                className="bulk-btn"
                title="Set all points"
                disabled={saving}
                onClick={() => setBulkTarget({ kind: "points" })}
              >
                ✎
              </button>
            </th>
            {predictors.map((p) => {
              const value = pct(p);
              return (
                <th key={p}>
                  {p}
                  <button
                    className="bulk-btn"
                    title={`Set all picks for ${p}`}
                    disabled={saving}
                    onClick={() => setBulkTarget({ kind: "predictor", name: p })}
                  >
                    ✎
                  </button>
                  <span
                    className={`pct ${value === null ? "none" : value >= 50 ? "good" : "bad"}`}
                    title="Accuracy on settled matches"
                  >
                    {value === null ? "—" : `${value}%`}
                  </span>
                </th>
              );
            })}
            {betColumns.map((b, i) => {
              const value = betPct(b.id);
              return (
                <th key={b.id} className={i === 0 ? "bet-start" : undefined}>
                  {b.name}
                  <span
                    className={`pct ${value === null ? "none" : value >= 50 ? "good" : "bad"}`}
                    title="Accuracy on settled matches"
                  >
                    {value === null ? "—" : `${value}%`}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ match, picks }) => {
            const t = teamStates(match.result);
            return (
              <tr key={match.id}>
                <td className="teams">
                  <strong className={`team ${t.home}`}>
                    {match.home}{t.home === "win" && " 🏆"}
                  </strong>
                  <span className="muted"> vs </span>
                  <strong className={`team ${t.away}`}>
                    {match.away}{t.away === "win" && " 🏆"}
                  </strong>
                </td>

                {/* Editable result ("P" = Pending, clears it) */}
                <td>
                  <select
                    className={`badge edit ${match.result ? "result" : "pending"}`}
                    title={match.result ? LABEL[match.result] : "Pending"}
                    value={match.result ?? ""}
                    disabled={saving}
                    onChange={(e) =>
                      setResult.mutate({
                        id: match.id,
                        result: e.target.value === "" ? null : (e.target.value as Outcome),
                      })
                    }
                  >
                    <option value="">P</option>
                    {OUTCOMES.map((o) => (
                      <option key={o} value={o}>{SHORT[o]}</option>
                    ))}
                  </select>
                </td>

                {/* Editable match type */}
                <td>
                  <select
                    className="badge edit type"
                    title={TYPE_LABEL[match.matchType]}
                    value={match.matchType}
                    disabled={saving}
                    onChange={(e) =>
                      setMatchType.mutate({
                        id: match.id,
                        matchType: e.target.value as MatchDayType,
                      })
                    }
                  >
                    {MATCH_TYPES.map((mt) => (
                      <option key={mt} value={mt}>{TYPE_SHORT[mt]}</option>
                    ))}
                  </select>
                </td>

                {/* Editable match trust */}
                <td>
                  <select
                    className="badge edit trust"
                    title={TRUST_LABEL[match.matchTrust]}
                    value={match.matchTrust}
                    disabled={saving}
                    onChange={(e) =>
                      setMatchTrust.mutate({
                        id: match.id,
                        trust: e.target.value as Trust,
                      })
                    }
                  >
                    {TRUSTS.map((tr) => (
                      <option key={tr} value={tr}>{TRUST_SHORT[tr]}</option>
                    ))}
                  </select>
                </td>

                {/* Editable gender */}
                <td>
                  <select
                    className="badge edit gender"
                    title={GENDER_LABEL[match.gender]}
                    value={match.gender}
                    disabled={saving}
                    onChange={(e) =>
                      setMatchGender.mutate({
                        id: match.id,
                        gender: e.target.value as Gender,
                      })
                    }
                  >
                    {GENDERS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </td>

                {/* Editable points difference (commits on blur / Enter).
                    The key includes the value so the input resyncs after a refetch. */}
                <td>
                  <PointsDiffInput
                    key={`${match.id}-${match.pointsDiff}`}
                    value={match.pointsDiff}
                    disabled={saving}
                    onCommit={(n) =>
                      setMatchPointsDiff.mutate({ id: match.id, pointsDiff: n })
                    }
                  />
                </td>

                {/* Editable predictions */}
                {predictors.map((p) => {
                  const pick = picks.get(p);
                  const state = !pick
                    ? "none"
                    : !match.result ? "open"
                    : pick === match.result ? "hit" : "miss";
                  return (
                    <td key={p}>
                      <select
                        className={`badge edit ${state}`}
                        title={pick ? LABEL[pick] : "No pick yet"}
                        value={pick ?? ""}
                        disabled={saving}
                        onChange={(e) =>
                          setPrediction.mutate({
                            matchId: match.id,
                            predictorId: predictorIds.get(p)!,
                            picked: e.target.value as Outcome,
                          })
                        }
                      >
                        {!pick && <option value="" disabled>—</option>}
                        {OUTCOMES.map((o) => (
                          <option key={o} value={o}>
                            {SHORT[o]}
                            {pick === o && state === "hit" ? " ✓" : ""}
                            {pick === o && state === "miss" ? " ✗" : ""}
                          </option>
                        ))}
                      </select>
                    </td>
                  );
                })}

                {/* Generated (auto) bets are read-only; manual bets are editable */}
                {betColumns.map((b, i) => {
                  const bet = betsByMatch.get(match.id)?.get(b.id);
                  const cls = i === 0 ? "bet-start" : undefined;
                  const pick = bet && bet.picked !== "Pending" ? bet.picked : undefined;
                  const state = !pick
                    ? "none"
                    : !match.result ? "open"
                    : pick === match.result ? "hit" : "miss";

                  if (!b.isAuto) {
                    return (
                      <td key={b.id} className={cls}>
                        <select
                          className={`badge edit ${state}`}
                          title={pick ? LABEL[pick] : "No pick yet"}
                          value={pick ?? ""}
                          disabled={saving}
                          onChange={(e) =>
                            setMatchBet.mutate({
                              matchId: match.id,
                              positionBetId: b.id,
                              picked: e.target.value as Outcome,
                            })
                          }
                        >
                          {!pick && <option value="" disabled>—</option>}
                          {OUTCOMES.map((o) => (
                            <option key={o} value={o}>
                              {SHORT[o]}
                              {pick === o && state === "hit" ? " ✓" : ""}
                              {pick === o && state === "miss" ? " ✗" : ""}
                            </option>
                          ))}
                        </select>
                      </td>
                    );
                  }

                  if (!pick) {
                    return <td key={b.id} className={cls}><span className="muted">—</span></td>;
                  }
                  return (
                    <td key={b.id} className={cls}>
                      <span className={`badge ${state}`} title={LABEL[pick]}>
                        {SHORT[pick]} {state === "hit" && "✓"}{state === "miss" && "✗"}
                      </span>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={6}>Score</td>
            {predictors.map((p) => (
              <td key={p}>
                {score[p].settled === 0
                  ? <span className="muted">—</span>
                  : <strong>{score[p].correct}/{score[p].settled}</strong>}
              </td>
            ))}
            {betColumns.map((b, i) => (
              <td key={b.id} className={i === 0 ? "bet-start" : undefined}>
                {!betScore[b.id] || betScore[b.id].settled === 0
                  ? <span className="muted">—</span>
                  : <strong>{betScore[b.id].correct}/{betScore[b.id].settled}</strong>}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>

      {bulkTarget?.kind === "predictor" && (
        <BulkModal<Outcome | null>
          title={`Set picks for ${bulkTarget.name}`}
          matches={bulkMatches}
          hint={
            <>
              One line per match, in table order: <strong>1</strong>, <strong>X</strong> or{" "}
              <strong>2</strong>.
            </>
          }
          placeholder={"2\n2\n1\nx\n..."}
          parseLine={parsePick}
          onApply={(items) => applyBulkPicks(bulkTarget.name, items)}
          onClose={() => setBulkTarget(null)}
        />
      )}

      {bulkTarget?.kind === "results" && (
        <BulkModal<Outcome | null>
          title="Set results"
          matches={bulkMatches}
          hint={
            <>
              One line per match, in table order: <strong>1</strong>, <strong>X</strong> or{" "}
              <strong>2</strong>, or <strong>P</strong> to set it back to pending.
            </>
          }
          placeholder={"2\n2\n1\nx\n..."}
          parseLine={parseResult}
          onApply={applyBulkResults}
          onClose={() => setBulkTarget(null)}
        />
      )}

      {bulkTarget?.kind === "points" && (
        <BulkModal<number>
          title="Set points"
          matches={bulkMatches}
          hint={
            <>
              One line per match, in table order: a whole number, positive if the home team is
              better placed, negative if the away team is, <strong>0</strong> if similar (e.g.{" "}
              <strong>12</strong>, <strong>-7</strong>).
            </>
          }
          placeholder={"12\n-7\n0\n3\n..."}
          parseLine={parsePoints}
          onApply={applyBulkPoints}
          onClose={() => setBulkTarget(null)}
        />
      )}
    </div>
  );
}