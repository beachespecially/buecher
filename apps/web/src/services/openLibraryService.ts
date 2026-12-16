import { BookSearchError, type BookSearchResult, type BookSearching } from '../domain/types';
import { parseIsbn } from '../domain/isbn';
import { checkedFetch, type FetchLike } from './http';

const BASE_URL = 'https://openlibrary.org/search.json';
const RESULT_LIMIT = 20;
const FIELDS = 'key,title,author_name,isbn,cover_i,first_publish_year,publisher,language';

interface OpenLibraryDocument {
  key: string;
  title?: string;
  author_name?: string[];
  isbn?: string[];
  cover_i?: number;
  first_publish_year?: number;
  publisher?: string[];
  language?: string[];
}

/** `BookSearching` backed by the Open Library search API (no API key required). */
export class OpenLibraryService implements BookSearching {
  constructor(private readonly fetchFn: FetchLike = (input, init) => fetch(input, init)) {}

  async search(query: string, signal?: AbortSignal): Promise<BookSearchResult[]> {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return [];

    // A valid ISBN is looked up exactly instead of as free text.
    const isbn = parseIsbn(trimmedQuery);
    if (isbn) {
      const result = await this.lookup(isbn, signal);
      return result ? [result] : [];
    }
    return this.fetchResults(trimmedQuery, null, signal);
  }

  async lookup(isbn: string, signal?: AbortSignal): Promise<BookSearchResult | null> {
    const results = await this.fetchResults(`isbn:${isbn}`, isbn, signal);
    return results[0] ?? null;
  }

  private async fetchResults(
    query: string,
    preferredIsbn: string | null,
    signal: AbortSignal | undefined,
  ): Promise<BookSearchResult[]> {
    const response = await checkedFetch(this.fetchFn, searchUrl(query), signal);
    return parseOpenLibraryResponse(await response.json().catch(() => null), preferredIsbn);
  }
}

export function searchUrl(query: string): string {
  const url = new URL(BASE_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('fields', FIELDS);
  url.searchParams.set('limit', String(RESULT_LIMIT));
  return url.toString();
}

export function parseOpenLibraryResponse(json: unknown, preferredIsbn: string | null): BookSearchResult[] {
  const docs = (json as { docs?: unknown } | null)?.docs;
  if (!Array.isArray(docs)) {
    throw new BookSearchError('invalidResponse', 'Die Antwort des Servers konnte nicht gelesen werden.');
  }
  return docs
    .filter((doc): doc is OpenLibraryDocument => typeof doc?.key === 'string')
    .map((doc) => toSearchResult(doc, preferredIsbn));
}

function toSearchResult(doc: OpenLibraryDocument, preferredIsbn: string | null): BookSearchResult {
  return {
    id: doc.key,
    title: doc.title ?? 'Unbekannter Titel',
    authors: doc.author_name ?? [],
    isbn: preferredIsbn ?? firstValidIsbn(doc.isbn ?? []),
    publisher: doc.publisher?.[0] ?? null,
    publishYear: doc.first_publish_year ?? null,
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
    language: doc.language?.[0] ?? null,
  };
}

function firstValidIsbn(candidates: string[]): string | null {
  for (const candidate of candidates) {
    const isbn = parseIsbn(candidate);
    if (isbn) return isbn;
  }
  return null;
}
