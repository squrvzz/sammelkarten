export function expandPrintCopies<T>(items: readonly T[], copies: readonly number[]): T[] {
  return items.flatMap((item, index) =>
    Array.from({ length: Math.max(1, Math.floor(copies[index] ?? 1)) }, () => item),
  );
}
