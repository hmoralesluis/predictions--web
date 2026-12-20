import { usePredictorAcceptanceByMatchType } from "../api/hooks";
import { AcceptanceMatrix, type MatrixColumn } from "./AcceptanceMatrix";

const MATCH_TYPES: MatrixColumn[] = [
  { value: "Liga",       label: "Liga",         color: "#7c3aed" },
  { value: "CopaDelRey", label: "Copa del Rey", color: "#b45309" },
  { value: "Champions",  label: "Champions",    color: "#0369a1" },
];

export function PredictorMatchTypeMatrix() {
  const { data = [], isLoading } = usePredictorAcceptanceByMatchType();
  return (
    <AcceptanceMatrix
      title="Effectiveness by Match Type"
      columns={MATCH_TYPES}
      data={data}
      isLoading={isLoading}
    />
  );
}