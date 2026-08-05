export function balancedColumns(count) {
  if (count > 0 && count % 3 === 0) return 3;
  if (count > 0 && count % 2 === 0) return 2;
  return 1;
}
