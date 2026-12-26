export const overs = (n: number) => Math.floor(n / 6) + "." + (n % 6);
export const rate = (r: number, b: number) =>
  b ? ((6 * r) / b).toFixed(2) : "0.00";
