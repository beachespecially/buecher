import type { Book, BookSearchResult } from './types';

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
