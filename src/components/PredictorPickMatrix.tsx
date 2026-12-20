import { usePredictorAcceptanceByPick } from "../api/hooks";
import { AcceptanceMatrix, type MatrixColumn } from "./AcceptanceMatrix";

const PICKS: MatrixColumn[] = [
  { value: "Home", label: "Home", color: "#16a34a" },
  { value: "Draw", label: "Draw", color: "#6b7280" },
  { value: "Away", label: "Away", color: "#dc2626" },
];

export function PredictorPickMatrix() {
  const { data = [], isLoading } = usePredictorAcceptanceByPick();
  return (
    <AcceptanceMatrix
      title="Effectiveness by Pick"
      columns={PICKS}
      data={data}
      isLoading={isLoading}
    />
  );
}