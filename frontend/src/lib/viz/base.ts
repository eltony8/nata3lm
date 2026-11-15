export type Base = 2 | 8 | 10 | 16;
export const bases: Base[] = [2, 8, 10, 16];
export const baseName: Record<Base, string> = { 2: "Binary", 8: "Octal", 10: "Decimal", 16: "Hex" };

const DIGITS = "0123456789ABCDEF";
export const MAX_VALUE = 2 ** 32 - 1;

export class BaseError extends Error {}

/** Parses a non-negative integer written in `base` (case-insensitive, spaces/underscores ignored). */
export function parseIn(text: string, base: Base): number {
  const s = text.trim().toUpperCase().replace(/[\s_]/g, "");
  if (!s) throw new BaseError("اكتب رقم");
  let n = 0;
  for (const ch of s) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= base) throw new BaseError(`"${ch}" مش رقم في الـ base ${base}`);
    n = n * base + d;
    if (n > MAX_VALUE) throw new BaseError("الرقم كبير أوي (أقصى حاجة 32 bit)");
  }
  return n;
}

export const formatIn = (n: number, base: Base) => n.toString(base).toUpperCase();

/** Decimal → base: repeated division. Read the remainders from the last to the first. */
export function divisionSteps(n: number, base: Base) {
  const steps: { dividend: number; quotient: number; remainder: number; digit: string }[] = [];
  let x = n;
  do {
    const q = Math.floor(x / base);
    const r = x % base;
    steps.push({ dividend: x, quotient: q, remainder: r, digit: DIGITS[r] });
    x = q;
  } while (x > 0);
  return steps;
}

/** Base → decimal: each digit × base^position, then add. */
export function positionalSteps(text: string, base: Base) {
  const s = text.trim().toUpperCase().replace(/[\s_]/g, "");
  return [...s].map((ch, i) => {
    const power = s.length - 1 - i;
    const digit = DIGITS.indexOf(ch);
    return { digit, char: ch, power, value: digit * base ** power };
  });
}

/** Binary ↔ octal/hex shortcut: groups of 3 or 4 bits from the right. */
export function bitGroups(n: number, size: 3 | 4) {
  let bits = n.toString(2);
  bits = bits.padStart(Math.ceil(bits.length / size) * size, "0");
  const groups: { bits: string; digit: string }[] = [];
  for (let i = 0; i < bits.length; i += size) {
    const g = bits.slice(i, i + size);
    groups.push({ bits: g, digit: DIGITS[parseInt(g, 2)] });
  }
  return groups;
}
