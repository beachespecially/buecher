import type { Book, BookSearchResult, BookStatus } from './types';

export const MIN_READ_YEAR = 1900;

/** Moves a book to another list. Wishlist books cannot be read, so the read state is reset. */
export function withStatus(book: Book, status: BookStatus): Book {
  return status === 'wishlist' ? { ...book, status, isRead: false, readYear: null } : { ...book, status };
}

/** Parses the optional "read in" year. An empty text means "year unknown" (`null`). */
export function parseReadYear(text: string, maxYear: number): { valid: true; year: number | null } | { valid: false } {
  const trimmed = text.trim();
  if (!trimmed) return { valid: true, year: null };
  const year = Number(trimmed);
  if (!Number.isInteger(year) || year < MIN_READ_YEAR || year > maxYear) return { valid: false };
  return { valid: true, year };
}

/** Case- and diacritic-insensitive filter on title and authors. */
export function filterBooks(books: Book[], query: string): Book[] {
  const needle = normalize(query.trim());
  if (!needle) return books;
  return books.filter(
    (book) => normalize(book.title).includes(needle) || book.authors.some((author) => normalize(author).includes(needle)),
  );
}

/** Finds the book in the collection that matches a search result by provider id or ISBN. */
export function findExistingBook(books: Book[], result: BookSearchResult): Book | undefined {
  return books.find(
    (book) => book.externalId === result.id || (result.isbn !== null && book.isbn === result.isbn),
  );
}

export function authorsText(authors: string[]): string {
  return authors.join(', ');
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}
