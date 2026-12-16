import { describe, expect, it } from 'vitest';
import { filterBooks, findExistingBook } from './books';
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
