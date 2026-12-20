import { usePredictorAcceptanceByGender } from "../api/hooks";
import { AcceptanceMatrix, type MatrixColumn } from "./AcceptanceMatrix";

const GENDERS: MatrixColumn[] = [
  { value: "M", label: "Male",   color: "#2563eb" },
  { value: "F", label: "Female", color: "#db2777" },
];

export function PredictorGenderMatrix() {
  const { data = [], isLoading } = usePredictorAcceptanceByGender();
  return (
    <AcceptanceMatrix
      title="Effectiveness by Gender"
      columns={GENDERS}
      data={data}
      isLoading={isLoading}
    />
  );
}