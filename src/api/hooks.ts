import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, request } from "./client";
import type {
  DayStats,
  Match,
  MatchBet,
  MatchDayType,
  MatchPrediction,
  MatchStats,
  MatchWithBets,
  NewMatch,
  NewPrediction,
  NewPredictor,
  Outcome,
  PredictorStats,
  SetResultBody,
  Trust,
  PredictorAcceptance,
  Gender,
  PredictorTrustAcceptance,
  PredictorGroupAcceptance,
  FavoriteRange,
  Forecast,
  Backtest
} from "./types";

export const useMatches = () =>
  useQuery({ queryKey: ["matches"], queryFn: () => request<Match[]>("/matches") });

export const useMatchStats = (id: string) =>
  useQuery({
    queryKey: ["stats", "matches", id],
    queryFn: () => request<MatchStats>(`/stats/matches/${id}`),
    enabled: !!id, // don't fetch until a match is selected
  });

export const useDayStats = (date: string) =>
  useQuery({
    queryKey: ["stats", "days", date],
    queryFn: () => request<DayStats>(`/stats/days/${date}`),
    enabled: !!date,
  });

export const usePredictorStats = () =>
  useQuery({
    queryKey: ["stats", "predictors"],
    queryFn: () => request<PredictorStats>("/stats/predictors"),
  });

// Anything that changes matches or results must refresh both families of queries.
function useInvalidateAll() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["matches"] }),
      qc.invalidateQueries({ queryKey: ["stats"] }), // prefix match: all stats queries
    ]);
}

// Refresh everything the predictions table shows: matches/predictions, bets and stats.
function useRefreshTable() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["matches"] }), // also covers ["matches","predictions",date]
      qc.invalidateQueries({ queryKey: ["positionbets"] }),
      qc.invalidateQueries({ queryKey: ["stats"] }),
    ]);
}

export function useCreateMatch() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (m: NewMatch) =>
      request<Match>("/matches", { method: "POST", body: JSON.stringify(m) }),
    onSuccess: invalidate,
  });
}

export function useAddPrediction(matchId: string) {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (p: NewPrediction) =>
      request<unknown>(`/matches/${matchId}/predictions`, { method: "POST", body: JSON.stringify(p) }),
    onSuccess: invalidate,
  });
}

export function useSetResult(matchId: string) {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (b: SetResultBody) =>
      request<unknown>(`/matches/${matchId}/result`, { method: "PUT", body: JSON.stringify(b) }),
    onSuccess: invalidate,
  });
}

export function useMatchDates() {
  return useQuery({
    queryKey: ["matches", "dates"],
    queryFn: () => request<string[]>("/matches/dates"),
  });
}

export const useMatchPredictions = (date: string) =>
  useQuery({
    queryKey: ["matches", "predictions", date],
    queryFn: () => request<MatchPrediction[]>(`/matches/stats?date=${encodeURIComponent(date)}`),
    enabled: !!date,
  });

export function usePositionBets(date: string) {
  return useQuery({
    queryKey: ["positionbets", date],
    queryFn: () => request<MatchWithBets[]>(`/positionbets?date=${encodeURIComponent(date)}`),
    enabled: !!date,
  });
}

export function useDeleteAutoBets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (date: string) =>
      request<unknown>(`/positionbets/auto?date=${encodeURIComponent(date)}`, {
        method: "DELETE",
      }),
    onSuccess: (_data, date) =>
      qc.invalidateQueries({ queryKey: ["positionbets", date] }),
  });
}

// ---- Editing from the predictions table ----

// Unlike useSetResult(matchId), the id is passed per call, so one hook serves every row.
// result = null sets the match back to Pending.
export function useSetMatchResult() {
  const refresh = useRefreshTable();
  return useMutation({
    mutationFn: ({ id, result }: { id: string; result: Outcome | null }) =>
      request<unknown>(`/matches/${id}/result`, {
        method: "PUT",
        body: JSON.stringify({ result }),
      }),
    onSuccess: refresh,
  });
}

// Upsert: creates or updates the prediction. The body uses "pick" to match AddPredictionRequest.
export function useSetPrediction() {
  const refresh = useRefreshTable();
  return useMutation({
    mutationFn: ({
      matchId,
      predictorId,
      picked,
    }: {
      matchId: string;
      predictorId: string;
      picked: Outcome;
    }) =>
      request<unknown>(`/predictions/${matchId}/${predictorId}`, {
        method: "PUT",
        body: JSON.stringify({ pick: picked }),
      }),
    onSuccess: refresh,
  });
}

// Regenerates the Ai bets for a date (overrides the existing ones).
export function useGenerateBets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (date: string) =>
      request<MatchBet[]>(`/matchbets/generate?date=${encodeURIComponent(date)}`),
    onSuccess: (_data, date) => qc.invalidateQueries({ queryKey: ["positionbets", date] }),
  });
}

// Sets the type of a single match (PUT /matches/{id}/type).
export function useSetMatchType() {
  const refresh = useRefreshTable();
  return useMutation({
    mutationFn: ({ id, matchType }: { id: string; matchType: MatchDayType }) =>
      request<Match>(`/matches/${id}/type`, {
        method: "PUT",
        body: JSON.stringify({ matchType }),
      }),
    onSuccess: refresh,
  });
}

// Sets the type of every match on a date (existing POST /matches/type endpoint).
// Note the body field is "dayType" here, matching UpdateMatchTypeInData.
export function useSetDayType() {
  const refresh = useRefreshTable();
  return useMutation({
    mutationFn: ({ date, dayType }: { date: string; dayType: MatchDayType }) =>
      request<boolean>("/matches/type", {
        method: "POST",
        body: JSON.stringify({ date, dayType }),
      }),
    onSuccess: refresh,
  });
}

// Sets the trust of a single match (PUT /matches/{id}/trust).
export function useSetMatchTrust() {
  const refresh = useRefreshTable();
  return useMutation({
    mutationFn: ({ id, trust }: { id: string; trust: Trust }) =>
      request<Match>(`/matches/${id}/trust`, {
        method: "PUT",
        body: JSON.stringify({ trust }),
      }),
    onSuccess: refresh,
  });
}

// Sets the trust of every match on a date (POST /matches/trust).
export function useSetDayTrust() {
  const refresh = useRefreshTable();
  return useMutation({
    mutationFn: ({ date, trust }: { date: string; trust: Trust }) =>
      request<boolean>("/matches/trust", {
        method: "POST",
        body: JSON.stringify({ date, trust }),
      }),
    onSuccess: refresh,
  });
}


export function useCreatePredictor() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (p: NewPredictor) =>
      request<unknown>("/predictors", { method: "POST", body: JSON.stringify(p) }),
    onSuccess: invalidate,
  });
}


// ---- Manual bets ----

// Creates a manual bet column for a date. The API also creates a Pending cell for every
// match of that date, so the column shows up as soon as positionbets is refetched.
export function useCreatePositionBet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { name: string; date: string }) =>
      request<unknown>("/positionbets", { method: "POST", body: JSON.stringify(b) }),
    onSuccess: (_data, { date }) => qc.invalidateQueries({ queryKey: ["positionbets", date] }),
  });
}

// Sets the pick of a manual bet cell (PUT upsert). The body uses "picked" to match CreateMatchBetRequest.
export function useSetMatchBet(date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      matchId,
      positionBetId,
      picked,
    }: {
      matchId: string;
      positionBetId: string;
      picked: Outcome;
    }) =>
      request<MatchBet>(`/matchbets/${matchId}/${positionBetId}`, {
        method: "PUT",
        body: JSON.stringify({ picked }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["positionbets", date] }),
  });
}

// Creates the matches from an imported file, one request at a time so the file order is kept
// (the table sorts by creation time). The API already adds an empty (Pending) prediction for
// every predictor with each match, and answers 409 for a match that already exists.
export function useImportMatches() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (items: NewMatch[]) => {
      const result = { created: 0, duplicates: 0, failed: [] as string[] };
      for (const m of items) {
        try {
          await request<Match>("/matches", { method: "POST", body: JSON.stringify(m) });
          result.created++;
        } catch (e) {
          if (e instanceof ApiError && e.status === 409) result.duplicates++;
          else
            result.failed.push(
              `${m.home} – ${m.away}: ${e instanceof Error ? e.message : "unknown error"}`,
            );
        }
      }
      return result;
    },
    onSuccess: invalidate,
  });
}

// PUT /matches/{id}/gender
export function useSetMatchGender() {
  const refresh = useRefreshTable();
  return useMutation({
    mutationFn: ({ id, gender }: { id: string; gender: Gender }) =>
      request<Match>(`/matches/${id}/gender`, {
        method: "PUT",
        body: JSON.stringify({ gender }),
      }),
    onSuccess: refresh,
  });
}

// POST /matches/gender (every match on a date)
export function useSetDayGender() {
  const refresh = useRefreshTable();
  return useMutation({
    mutationFn: ({ date, gender }: { date: string; gender: Gender }) =>
      request<boolean>("/matches/gender", {
        method: "POST",
        body: JSON.stringify({ date, gender }),
      }),
    onSuccess: refresh,
  });
}

// PUT /matches/{id}/pointsdiff
export function useSetMatchPointsDiff() {
  const refresh = useRefreshTable();
  return useMutation({
    mutationFn: ({ id, pointsDiff }: { id: string; pointsDiff: number }) =>
      request<Match>(`/matches/${id}/pointsdiff`, {
        method: "PUT",
        body: JSON.stringify({ pointsDiff }),
      }),
    onSuccess: refresh,
  });
}

// POST /matches/pointsdiff (every match on a date)
export function useSetDayPointsDiff() {
  const refresh = useRefreshTable();
  return useMutation({
    mutationFn: ({ date, pointsDiff }: { date: string; pointsDiff: number }) =>
      request<boolean>("/matches/pointsdiff", {
        method: "POST",
        body: JSON.stringify({ date, pointsDiff }),
      }),
    onSuccess: refresh,
  });
}

export function usePredictorAcceptance(
  gender?: Gender,
  matchType?: MatchDayType,
  matchTrust?: Trust
) {
  const params = new URLSearchParams();

  if (gender) {
    params.append("gender", gender);
  }

  if (matchType) {
    params.append("matchType", matchType);
  }

  if (matchTrust) {
  params.append("matchTrust", matchTrust);
}

  return useQuery({
    queryKey: ["predictors", "acceptance", gender, matchType, matchTrust],
    queryFn: () =>
      request<PredictorAcceptance[]>(
        `/predictors/acceptance${
          params.toString() ? `?${params.toString()}` : ""
        }`
      ),
  });
}

export function usePredictorAcceptanceByTrust() {
  return useQuery({
    queryKey: ["predictors", "acceptance-by-trust"],
    queryFn: () =>
      request<PredictorTrustAcceptance[]>("/predictors/acceptance-by-trust"),
  });
}


export function usePredictorAcceptanceByGender() {
  return useQuery({
    queryKey: ["predictors", "acceptance-by-gender"],
    queryFn: () =>
      request<PredictorGroupAcceptance[]>("/predictors/acceptance-by-gender"),
  });
}

export function usePredictorAcceptanceByMatchType() {
  return useQuery({
    queryKey: ["predictors", "acceptance-by-match-type"],
    queryFn: () =>
      request<PredictorGroupAcceptance[]>("/predictors/acceptance-by-match-type"),
  });
}


export function usePredictorAcceptanceByPick() {
  return useQuery({
    queryKey: ["predictors", "acceptance-by-pick"],
    queryFn: () =>
      request<PredictorGroupAcceptance[]>("/predictors/acceptance-by-pick"),
  });
}

export function usePredictorAcceptanceByRow() {
  return useQuery({
    queryKey: ["predictors", "acceptance-by-row"],
    queryFn: () =>
      request<PredictorGroupAcceptance[]>("/predictors/acceptance-by-row"),
  });
}

export function useFavoriteByPoints() {
  return useQuery({
    queryKey: ["matches", "favorite-by-points"],
    queryFn: () => request<FavoriteRange[]>("/matches/favorite-by-points"),
  });
}

export function useForecast(date: string) {
  return useQuery({
    queryKey: ["forecast", date],
    enabled: !!date,
    queryFn: () => request<Forecast>(`/forecast?date=${date}`),
  });
}

export function useBacktest(minHistory = 30) {
  return useQuery({
    queryKey: ["backtest", minHistory],
    queryFn: () => request<Backtest>(`/backtest?minHistory=${minHistory}`),
  });
}