export type Outcome = "HomeWin" | "Draw" | "AwayWin" | "Pending";

export type MatchDayType = "Undefined" | "Liga" | "CopaDelRey" | "Champions" | "Otros";

export type Trust =
  |  "Undefined" 
  | "MuyBaja"
  | "Baja"
  | "MediaBaja"
  | "Media"
  | "MediaAlta"
  | "Alta"
  | "MuyAlta";

export type Gender = "U" | "M" | "F";

export interface Match {
  id: string;
  home: string;
  away: string;
  date: string;
  result: Outcome | null;
  matchType: MatchDayType;
  matchTrust: Trust;
  gender: Gender;
  pointsDiff: number;
  createdAt: string;
}

export interface NewMatch { home: string; away: string; date: string | null }
export interface PlayedDates { date: Date }

// Check the request records of AddPrediction and SetResult in your backend:
export interface NewPrediction { /* e.g. predictorId: string; pick: string */ }
export interface SetResultBody { result: Outcome | null }

// Check what each stats handler returns:
export interface MatchStats { /* ... */ }
export interface DayStats { /* ... */ }
export interface PredictorStats { /* ... */ }

export type Prediction = {
  id: string;
  matchId: string;
  predictorId: string;
  picked: Outcome;
};

export interface MatchPrediction {
  match: Match;
  prediction: Prediction | null;
  predictorName: string | null;
}

export type PositionBet = { id: string; name: string; isAuto: boolean };

export type MatchBet = {
  id: string;
  matchId: string;
  positionBetId: string;
  picked: Outcome;
  homeScore: number | null;
  awayScore: number | null;
};

export type MatchWithBets = {
  match: Match;
  bets: { positionBet: PositionBet; bet: MatchBet }[];
};

export type NewPredictor = { name: string };

export interface PredictorAcceptance {
  predictorId: string;
  predictor: string;
  correct: number;
  total: number;
  acceptancePercent: number;
}

export type PredictorTrustAcceptance = {
  predictorId: string;
  predictor: string;
  matchTrust: Trust;
  correct: number;
  total: number;
  acceptancePercent: number;
};


export type PredictorGroupAcceptance = {
  predictorId: string;
  predictor: string;
  key: string;
  correct: number;
  total: number;
  acceptancePercent: number;
};

export type FavoriteRange = {
  range: string;
  total: number;
  homeWins: number;
  draws: number;
  awayWins: number;
  favoriteWins: number | null;
  underdogWins: number | null;
};

export type ForecastVote = {
  predictor: string;
  picked: string;
  reliability: number;
  isMain: boolean;
  excluded: boolean;
};

export type MatchForecast = {
  matchId: string;
  row: number;
  home: string;
  away: string;
  pointsDiff: number;
  hasPoints: boolean;
  pick: "Home" | "Draw" | "Away";
  result: "Home" | "Draw" | "Away" | null;   // null = pending
  confidence: number;
  homeProb: number;
  drawProb: number;
  awayProb: number;
  homeOdds: number;
  drawOdds: number;
  awayOdds: number;
  strategy: "MainVoice" | "PointsAndAuxiliary" | "Ensemble";
  votes: ForecastVote[];
  consensus: boolean;
};

export type Forecast = {
  mainVoice: string | null;
  mainVoiceAccuracy: number | null;
  matches: MatchForecast[];
};

export type StrategyScore = { strategy: string; hits: number; total: number; percent: number };
export type Backtest = { jornadas: number; strategies: StrategyScore[] };