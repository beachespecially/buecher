import { BookSearchError } from '../domain/types';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Fetches `url` and throws a `BookSearchError` for non-2xx responses. */
export async function checkedFetch(
  fetchFn: FetchLike,
  url: string,
  signal: AbortSignal | undefined,
): Promise<Response> {
  const response = await fetchFn(url, signal ? { signal } : undefined);
  if (!response.ok) {
    throw new BookSearchError('serverError', `Der Server hat mit einem Fehler geantwortet (${response.status}).`);
  }
  return response;
}
