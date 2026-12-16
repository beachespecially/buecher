import { describe, expect, it } from 'vitest';
import { OpenLibraryService, parseOpenLibraryResponse, searchUrl } from './openLibraryService';
import { FallbackBookSearchService } from './fallbackBookSearchService';
import { BookSearchError, type BookSearchResult, type BookSearching } from '../domain/types';

const json = {
  numFound: 2,
  docs: [
    {
      key: '/works/OL1W',
      title: 'Der Schwarm',
      author_name: ['Frank Schätzing'],
      isbn: ['not-an-isbn', '3462033743', '9783462033748'],
      cover_i: 1011136,
      first_publish_year: 2004,
      publisher: ['Kiepenheuer & Witsch'],
      language: ['ger', 'eng'],
    },
    { key: '/works/OL2W' },
  ],
};

describe('parseOpenLibraryResponse', () => {
  it('parses documents and picks the first valid ISBN as ISBN-13', () => {
    const results = parseOpenLibraryResponse(json, null);

    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({
      id: '/works/OL1W',
      title: 'Der Schwarm',
      authors: ['Frank Schätzing'],
      isbn: '9783462033748',
      publisher: 'Kiepenheuer & Witsch',
      publishYear: 2004,
      coverUrl: 'https://covers.openlibrary.org/b/id/1011136-M.jpg',
      language: 'ger',
    });
  });

  it('tolerates missing fields and prefers the requested ISBN', () => {
    const sparse = parseOpenLibraryResponse(json, '9783551551672')[1];

    expect(sparse).toMatchObject({ title: 'Unbekannter Titel', authors: [], coverUrl: null, isbn: '9783551551672' });
  });

  it('throws invalidResponse for unexpected payloads', () => {
    expect(() => parseOpenLibraryResponse(null, null)).toThrow(BookSearchError);
    expect(() => parseOpenLibraryResponse({}, null)).toThrow(BookSearchError);
  });
});

describe('OpenLibraryService', () => {
  it('encodes the query in the URL', () => {
    const url = new URL(searchUrl('Harry & Potter'));
    expect(url.host).toBe('openlibrary.org');
    expect(url.searchParams.get('q')).toBe('Harry & Potter');
  });

  it('throws serverError for non-2xx responses', async () => {
    const service = new OpenLibraryService(async () => new Response('', { status: 503 }));
    await expect(service.search('schwarm')).rejects.toMatchObject({ kind: 'serverError' });
  });

  it('looks up valid ISBNs exactly', async () => {
    const urls: string[] = [];
    const service = new OpenLibraryService(async (url) => {
      urls.push(url);
      return Response.json(json);
    });

    const results = await service.search('978-3-551-55167-2');

    expect(new URL(urls[0] ?? '').searchParams.get('q')).toBe('isbn:9783551551672');
    expect(results).toHaveLength(1);
    expect(results[0]?.isbn).toBe('9783551551672');
  });
});

describe('FallbackBookSearchService', () => {
  const book = (title: string): BookSearchResult => ({
    id: title,
    title,
    authors: [],
    isbn: null,
    publisher: null,
    publishYear: null,
    coverUrl: null,
    language: null,
  });
  const stub = (results: BookSearchResult[], error?: Error): BookSearching => ({
    search: async () => {
      if (error) throw error;
      return results;
    },
    lookup: async () => {
      if (error) throw error;
      return results[0] ?? null;
    },
  });

  it('uses primary results when available', async () => {
    const service = new FallbackBookSearchService(stub([book('A')]), stub([book('B')]));
    expect((await service.search('x')).map((b) => b.title)).toEqual(['A']);
  });

  it('falls back when the primary has no hits or fails', async () => {
    const empty = new FallbackBookSearchService(stub([]), stub([book('B')]));
    expect((await empty.search('x')).map((b) => b.title)).toEqual(['B']);

    const failing = new FallbackBookSearchService(stub([], new Error('down')), stub([book('B')]));
    expect((await failing.lookup('9783551551672'))?.title).toBe('B');
  });

  it('reports the primary error when both sources fail', async () => {
    const service = new FallbackBookSearchService(stub([], new Error('primary')), stub([], new Error('fallback')));
    await expect(service.search('x')).rejects.toThrow('primary');
  });

  it('does not fall back when the request was aborted', async () => {
    const aborted = new DOMException('aborted', 'AbortError');
    const service = new FallbackBookSearchService(stub([], aborted), stub([book('B')]));
    await expect(service.search('x')).rejects.toBe(aborted);
  });
});
