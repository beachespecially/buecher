import { describe, expect, it } from 'vitest';
import { sortBooks, type SortOrder } from './sorting';
import type { Book } from './types';

const book = (title: string, overrides: Partial<Book> = {}): Book => ({
  id: title,
  title,
  authors: [],
  isbn: null,
  publisher: null,
  publishYear: null,
  coverUrl: null,
  externalId: null,
  status: 'owned',
  isRead: false,
  readYear: null,
  createdAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

const titles = (books: Book[], order: SortOrder) => sortBooks(books, order).map((b) => b.title);

describe('sortBooks', () => {
  it('sorts by title ignoring case and diacritics, in both directions', () => {
    const books = [book('zebra'), book('Äpfel'), book('Birne')];

    expect(titles(books, { key: 'title', direction: 'asc' })).toEqual(['Äpfel', 'Birne', 'zebra']);
    expect(titles(books, { key: 'title', direction: 'desc' })).toEqual(['zebra', 'Birne', 'Äpfel']);
  });

  it('sorts by the last name of the first author and puts books without author last', () => {
    const books = [
      book('A', { authors: ['Yuval Noah Harari'] }),
      book('B'),
      book('C', { authors: ['J. K. Rowling'] }),
      book('D', { authors: ['Frank Schätzing', 'Andere'] }),
    ];

    expect(titles(books, { key: 'author', direction: 'asc' })).toEqual(['A', 'C', 'D', 'B']);
    // Missing values stay last when reversing.
    expect(titles(books, { key: 'author', direction: 'desc' })).toEqual(['D', 'C', 'A', 'B']);
  });

  it('sorts by publication year with unknown years last', () => {
    const books = [book('old', { publishYear: 1998 }), book('unknown'), book('new', { publishYear: 2024 })];

    expect(titles(books, { key: 'published', direction: 'desc' })).toEqual(['new', 'old', 'unknown']);
    expect(titles(books, { key: 'published', direction: 'asc' })).toEqual(['old', 'new', 'unknown']);
  });

  it('sorts by read status: unread, then read without year, then by year', () => {
    const books = [
      book('read-2024', { isRead: true, readYear: 2024 }),
      book('unread'),
      book('read-2020', { isRead: true, readYear: 2020 }),
      book('read-no-year', { isRead: true }),
    ];

    expect(titles(books, { key: 'read', direction: 'asc' })).toEqual(['unread', 'read-no-year', 'read-2020', 'read-2024']);
    expect(titles(books, { key: 'read', direction: 'desc' })).toEqual(['read-2024', 'read-2020', 'read-no-year', 'unread']);
  });

  it('sorts by date added and breaks ties by title without mutating the input', () => {
    const books = [
      book('B', { createdAt: '2026-02-01T00:00:00Z' }),
      book('A', { createdAt: '2026-02-01T00:00:00Z' }),
      book('C', { createdAt: '2026-03-01T00:00:00Z' }),
    ];
    const copy = [...books];

    expect(titles(books, { key: 'added', direction: 'desc' })).toEqual(['C', 'A', 'B']);
    expect(books).toEqual(copy);
  });
});
