import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchController, type SearchState } from './searchController';
import type { BookSearchResult, BookSearching } from '../domain/types';

const sample: BookSearchResult = {
  id: '1',
  title: 'Der Schwarm',
  authors: [],
  isbn: null,
  publisher: null,
  publishYear: null,
  coverUrl: null,
  language: null,
};

describe('SearchController', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = (search: BookSearching['search']) => {
    const states: SearchState[] = [];
    const service: BookSearching = { search, lookup: async () => null };
    const controller = new SearchController(service, (state) => states.push(state), 400);
    return { controller, states };
  };

  it('resets to idle for a blank query without calling the service', () => {
    const search = vi.fn(async () => [sample]);
    const { controller, states } = setup(search);

    controller.setQuery('   ');

    expect(states).toEqual([{ kind: 'idle' }]);
    expect(search).not.toHaveBeenCalled();
  });

  it('debounces typing and only searches for the last query', async () => {
    const search = vi.fn(async () => [sample]);
    const { controller, states } = setup(search);

    controller.setQuery('sch');
    await vi.advanceTimersByTimeAsync(200);
    controller.setQuery('schwarm');
    await vi.advanceTimersByTimeAsync(400);

    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith('schwarm', expect.any(AbortSignal));
    expect(states).toEqual([{ kind: 'loading' }, { kind: 'loaded', results: [sample] }]);
  });

  it('publishes failures with a user-facing message', async () => {
    const { controller, states } = setup(async () => {
      throw new TypeError('Failed to fetch');
    });

    controller.searchNow('schwarm');
    await vi.advanceTimersByTimeAsync(0);

    expect(states.at(-1)).toMatchObject({ kind: 'failed' });
  });

  it('ignores results of outdated requests', async () => {
    let resolveFirst: (results: BookSearchResult[]) => void = () => undefined;
    const search = vi
      .fn<BookSearching['search']>()
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
      .mockImplementationOnce(async () => [{ ...sample, title: 'Neu' }]);
    const { controller, states } = setup(search);

    controller.searchNow('alt');
    controller.searchNow('neu');
    await vi.advanceTimersByTimeAsync(0);
    resolveFirst([{ ...sample, title: 'Alt' }]);
    await vi.advanceTimersByTimeAsync(0);

    expect(states.at(-1)).toEqual({ kind: 'loaded', results: [{ ...sample, title: 'Neu' }] });
  });
});
