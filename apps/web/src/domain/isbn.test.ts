import { describe, expect, it } from 'vitest';
import { parseIsbn } from './isbn';

describe('parseIsbn', () => {
  it('accepts a valid ISBN-13, with or without hyphens', () => {
    expect(parseIsbn('9783551551672')).toBe('9783551551672');
    expect(parseIsbn('978-3-551-55167-2')).toBe('9783551551672');
  });

  it.each([
    ['3551551677', '9783551551672'],
    ['080442957X', '9780804429573'],
    ['0-8044-2957-x', '9780804429573'],
  ])('converts ISBN-10 %s to ISBN-13', (input, expected) => {
    expect(parseIsbn(input)).toBe(expected);
  });

  it.each(['', 'abc', '9783551551673', '3551551678', '12345', '97835515516720'])('rejects %j', (input) => {
    expect(parseIsbn(input)).toBeNull();
  });
});
