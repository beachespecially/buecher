import { isAbortError, type BookSearchResult, type BookSearching } from '../domain/types';
import { describeError } from './describeError';

export type SearchState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'loaded'; results: BookSearchResult[] }
  | { kind: 'failed'; message: string };

/** Debounced search that cancels outdated requests. Framework-free so it can be unit tested. */
export class SearchController {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private abortController: AbortController | undefined;

  constructor(
    private readonly service: BookSearching,
    private readonly onChange: (state: SearchState) => void,
    private readonly debounceMs = 400,
  ) {}

  setQuery(query: string): void {
    this.cancel();
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      this.onChange({ kind: 'idle' });
      return;
    }
    this.timer = setTimeout(() => void this.run(trimmedQuery), this.debounceMs);
  }

  /** Runs the search immediately, e.g. after a barcode scan. */
  searchNow(query: string): void {
    this.cancel();
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      this.onChange({ kind: 'idle' });
      return;
    }
    void this.run(trimmedQuery);
  }

  dispose(): void {
    this.cancel();
  }

  private cancel(): void {
    clearTimeout(this.timer);
    this.abortController?.abort();
    this.abortController = undefined;
  }

  private async run(query: string): Promise<void> {
    const controller = new AbortController();
    this.abortController = controller;
    this.onChange({ kind: 'loading' });

    try {
      const results = await this.service.search(query, controller.signal);
      if (controller.signal.aborted) return;
      this.onChange({ kind: 'loaded', results });
    } catch (error) {
      if (controller.signal.aborted || isAbortError(error)) return;
      this.onChange({ kind: 'failed', message: describeError(error) });
    }
  }
}
