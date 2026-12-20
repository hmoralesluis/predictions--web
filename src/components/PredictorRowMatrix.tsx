import { useMemo } from "react";
import { usePredictorAcceptanceByRow } from "../api/hooks";
import { AcceptanceMatrix, type MatrixColumn } from "./AcceptanceMatrix";

export function PredictorRowMatrix() {
  const { data = [], isLoading } = usePredictorAcceptanceByRow();

  const columns: MatrixColumn[] = useMemo(() => {
    const keys = [...new Set(data.map((d) => d.key))].sort(
      (a, b) => Number(a) - Number(b)
    );
    return keys.map((k, i) => ({
      value: k,
      label: `Row ${k}`,
      color: `hsl(${Math.round((i * 300) / Math.max(keys.length, 1))}, 65%, 40%)`,
    }));
  }, [data]);

  return (
    <AcceptanceMatrix
      title="Effectiveness by Row"
      columns={columns}
      data={data}
      isLoading={isLoading}
    />
  );
}