export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

export const money = (n: number) =>
  n.toLocaleString("en-GB", { style: "currency", currency: "GBP" });
