import { isAbortError, type BookSearchResult, type BookSearching } from '../domain/types';

/** Asks `primary` first and uses `fallback` when the primary source has no hits or fails. */
export class FallbackBookSearchService implements BookSearching {
  constructor(
    private readonly primary: BookSearching,
    private readonly fallback: BookSearching,
  ) {}

  search(query: string, signal?: AbortSignal): Promise<BookSearchResult[]> {
    return withFallback(
      () => this.primary.search(query, signal),
      () => this.fallback.search(query, signal),
      (results) => results.length === 0,
    );
  }

  lookup(isbn: string, signal?: AbortSignal): Promise<BookSearchResult | null> {
    return withFallback(
      () => this.primary.lookup(isbn, signal),
      () => this.fallback.lookup(isbn, signal),
      (result) => result === null,
    );
  }
}

async function withFallback<T>(
  primaryCall: () => Promise<T>,
  fallbackCall: () => Promise<T>,
  isEmpty: (value: T) => boolean,
): Promise<T> {
  let primaryError: unknown;
  try {
    const value = await primaryCall();
    if (!isEmpty(value)) return value;
  } catch (error) {
    if (isAbortError(error)) throw error;
    primaryError = error;
  }

  try {
    return await fallbackCall();
  } catch (error) {
    // Report the primary failure if there was one; it is the more relevant error for the user.
    throw primaryError ?? error;
  }
}
