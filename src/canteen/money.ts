/** Compare integer satang so currency formatting and floating point cannot trigger alerts. */
export function toSatang(text?: string | null): number | null {
  if (!text) return null;
  const match = text.trim().match(/^([+-]?)\s*฿?\s*([+-]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*(?:฿|บาท)?$/);
  if (!match || (match[1] && match[2])) return null;
  const amount = Number(match[3].replace(/,/g, '')) * 100 + Number((match[4] ?? '').padEnd(2, '0'));
  if (!Number.isSafeInteger(amount)) return null;
  return (match[1] || match[2]) === '-' ? -amount : amount;
}

export function formatSatang(amount: number) {
  return '฿' + (amount / 100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',');
}
