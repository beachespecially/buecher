/**
 * Validates an ISBN-10 or ISBN-13 (hyphens and spaces allowed) and normalizes it to ISBN-13.
 * Returns `null` if the input is not a valid ISBN.
 */
export function parseIsbn(rawValue: string): string | null {
  const cleaned = rawValue.replace(/[\s-]/g, '').toUpperCase();

  if (cleaned.length === 13 && hasValidIsbn13Checksum(cleaned)) return cleaned;
  if (cleaned.length === 10 && hasValidIsbn10Checksum(cleaned)) return convertToIsbn13(cleaned);
  return null;
}

function hasValidIsbn13Checksum(isbn: string): boolean {
  if (!/^\d{13}$/.test(isbn)) return false;
  const digits = [...isbn].map(Number);
  return checkDigitIsbn13(digits.slice(0, 12)) === digits[12];
}

function hasValidIsbn10Checksum(isbn: string): boolean {
  if (!/^\d{9}[\dX]$/.test(isbn)) return false;
  const sum = [...isbn].reduce((total, character, index) => {
    const digit = character === 'X' ? 10 : Number(character);
    return total + digit * (10 - index);
  }, 0);
  return sum % 11 === 0;
}

function convertToIsbn13(isbn10: string): string {
  const body = `978${isbn10.slice(0, 9)}`;
  return body + checkDigitIsbn13([...body].map(Number));
}

function checkDigitIsbn13(twelveDigits: number[]): number {
  const sum = twelveDigits.reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10;
}
