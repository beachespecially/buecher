import { describe, expect, it } from 'vitest';
import { filterBooks, findExistingBook, parseReadYear, withStatus } from './books';
import type { Book, BookSearchResult } from './types';

const book = (overrides: Partial<Book>): Book => ({
  id: '1',
  title: 'Der Schwarm',
  authors: ['Frank Schätzing'],
  isbn: '9783462033748',
  publisher: null,
  publishYear: null,
  coverUrl: null,
  externalId: 'dnb:333',
  status: 'owned',
  isRead: false,
  readYear: null,
  createdAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

const result = (overrides: Partial<BookSearchResult>): BookSearchResult => ({
  id: 'x',
  title: 'Der Schwarm',
  authors: [],
  isbn: null,
  publisher: null,
  publishYear: null,
  coverUrl: null,
  language: null,
  ...overrides,
});

describe('filterBooks', () => {
  const books = [book({}), book({ id: '2', title: 'Sapiens', authors: ['Yuval Noah Harari'] })];

  it('matches title and author ignoring case and diacritics', () => {
    expect(filterBooks(books, 'schwarm').map((b) => b.id)).toEqual(['1']);
    expect(filterBooks(books, 'SCHATZING').map((b) => b.id)).toEqual(['1']);
    expect(filterBooks(books, 'harari').map((b) => b.id)).toEqual(['2']);
  });

  it('returns everything for a blank query', () => {
    expect(filterBooks(books, '   ')).toEqual(books);
  });
});

describe('findExistingBook', () => {
  const books = [book({})];

  it('detects duplicates by provider id or ISBN', () => {
    expect(findExistingBook(books, result({ id: 'dnb:333' }))).toBeDefined();
    expect(findExistingBook(books, result({ id: 'other', isbn: '9783462033748' }))).toBeDefined();
  });

  it('does not match unrelated books or missing ISBNs', () => {
    expect(findExistingBook(books, result({ id: 'other', isbn: '9783551551672' }))).toBeUndefined();
    expect(findExistingBook([book({ externalId: null, isbn: null })], result({ id: 'other' }))).toBeUndefined();
  });
});

describe('withStatus', () => {
  it('resets the read state when moving to the wishlist but keeps it otherwise', () => {
    const read = book({ isRead: true, readYear: 2024 });

    expect(withStatus(read, 'wishlist')).toMatchObject({ status: 'wishlist', isRead: false, readYear: null });
    expect(withStatus(read, 'owned')).toMatchObject({ status: 'owned', isRead: true, readYear: 2024 });
  });
});

describe('parseReadYear', () => {
  it('treats an empty text as unknown year', () => {
    expect(parseReadYear('  ', 2026)).toEqual({ valid: true, year: null });
  });

  it('accepts years in range and rejects everything else', () => {
    expect(parseReadYear('2024', 2026)).toEqual({ valid: true, year: 2024 });
    expect(parseReadYear('2026', 2026)).toEqual({ valid: true, year: 2026 });
    for (const text of ['1899', '2027', '20.5', 'abc', '-2024']) {
      expect(parseReadYear(text, 2026)).toEqual({ valid: false });
    }
  });
});
