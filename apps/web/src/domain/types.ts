/** A book of the signed-in user. */
export type BookStatus = 'owned' | 'wishlist';

export interface Book {
  id: string;
  title: string;
  authors: string[];
  isbn: string | null;
  publisher: string | null;
  publishYear: number | null;
  coverUrl: string | null;
  /** Identifier at the metadata provider, used to detect duplicates. */
  externalId: string | null;
  status: BookStatus;
  /** Only books in the library ("owned") can be read. */
  isRead: boolean;
  /** Year the book was read; only set if `isRead`. */
  readYear: number | null;
  createdAt: string;
}

export interface ReadState {
  isRead: boolean;
  readYear: number | null;
}

export type NewBook = Omit<Book, 'id' | 'createdAt' | 'isRead' | 'readYear'>;

/** A book found at a metadata provider, not yet part of the user's collection. */
export interface BookSearchResult {
  id: string;
  title: string;
  authors: string[];
  isbn: string | null;
  publisher: string | null;
  publishYear: number | null;
  coverUrl: string | null;
  /** ISO 639-2 code of the edition's language (e.g. "ger"), if the provider tells. */
  language: string | null;
}

export interface BookSearching {
  /** Free-text search by title, author or ISBN. */
  search(query: string, signal?: AbortSignal): Promise<BookSearchResult[]>;
  /** Looks up a single book by its ISBN-13. */
  lookup(isbn: string, signal?: AbortSignal): Promise<BookSearchResult | null>;
}

export class BookSearchError extends Error {
  constructor(
    readonly kind: 'invalidResponse' | 'serverError',
    message: string,
  ) {
    super(message);
    this.name = 'BookSearchError';
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
