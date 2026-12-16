import { BookSearchError, type BookSearchResult, type BookSearching } from '../domain/types';
import { parseIsbn } from '../domain/isbn';
import { checkedFetch, type FetchLike } from './http';

const SRU_URL = 'https://services.dnb.de/sru/dnb';
const MAXIMUM_RECORDS = 50;
const MAXIMUM_RESULTS = 25;
const MAXIMUM_QUERY_TERMS = 8;

const NS_SRW = 'http://www.loc.gov/zing/srw/';
const NS_DC = 'http://purl.org/dc/elements/1.1/';
const NS_XSI = 'http://www.w3.org/2001/XMLSchema-instance';

/** A raw Dublin Core record as returned by the DNB SRU interface. */
export interface DnbRecord {
  titles: string[];
  creators: string[];
  publishers: string[];
  dates: string[];
  languages: string[];
  isbnIdentifiers: string[];
  idn: string | null;
}

/**
 * `BookSearching` backed by the SRU interface of the Deutsche Nationalbibliothek (DNB).
 * Free without an API key and covers practically all books published in German-speaking countries.
 */
export class DnbService implements BookSearching {
  constructor(private readonly fetchFn: FetchLike = (input, init) => fetch(input, init)) {}

  async search(query: string, signal?: AbortSignal): Promise<BookSearchResult[]> {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return [];

    const isbn = parseIsbn(trimmedQuery);
    if (isbn) {
      const result = await this.lookup(isbn, signal);
      return result ? [result] : [];
    }

    const cql = cqlQuery(trimmedQuery);
    if (!cql) return [];
    const results = await this.fetchResults(cql, signal);
    return rank(results, trimmedQuery).slice(0, MAXIMUM_RESULTS);
  }

  async lookup(isbn: string, signal?: AbortSignal): Promise<BookSearchResult | null> {
    const results = await this.fetchResults(`num=${isbn}`, signal);
    return results[0] ?? null;
  }

  private async fetchResults(cql: string, signal: AbortSignal | undefined): Promise<BookSearchResult[]> {
    const response = await checkedFetch(this.fetchFn, searchUrl(cql), signal);
    return parseDnbResponse(await response.text());
  }
}

// MARK: - Query building

/** Builds an "all words" query restricted to books, e.g. `woe=harry and woe=potter and mat=books`. */
export function cqlQuery(text: string): string | null {
  const terms = searchTerms(text).slice(0, MAXIMUM_QUERY_TERMS);
  if (terms.length === 0) return null;
  return [...terms.map((term) => `woe=${term}`), 'mat=books'].join(' and ');
}

/** Splits the input into plain words; CQL operators and punctuation are dropped so user input cannot break the query. */
export function searchTerms(text: string): string[] {
  return text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

export function searchUrl(cql: string): string {
  const url = new URL(SRU_URL);
  url.searchParams.set('version', '1.1');
  url.searchParams.set('operation', 'searchRetrieve');
  url.searchParams.set('recordSchema', 'oai_dc');
  url.searchParams.set('maximumRecords', String(MAXIMUM_RECORDS));
  url.searchParams.set('query', cql);
  return url.toString();
}

// MARK: - Parsing

export function parseDnbResponse(xml: string): BookSearchResult[] {
  const seenIsbns = new Set<string>();
  const results: BookSearchResult[] = [];

  for (const record of parseRecords(xml)) {
    const result = toSearchResult(record);
    // The DNB lists the same edition several times (e.g. print and reprint records).
    if (!result?.isbn || seenIsbns.has(result.isbn)) continue;
    seenIsbns.add(result.isbn);
    results.push(result);
  }
  return results;
}

export function parseRecords(xml: string): DnbRecord[] {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (document.getElementsByTagName('parsererror').length > 0) {
    throw new BookSearchError('invalidResponse', 'Die Antwort des Servers konnte nicht gelesen werden.');
  }

  return Array.from(document.getElementsByTagNameNS(NS_SRW, 'record'), (element) => {
    const texts = (name: string) =>
      Array.from(element.getElementsByTagNameNS(NS_DC, name), (node) => (node.textContent ?? '').trim()).filter(
        Boolean,
      );
    const identifiers = Array.from(element.getElementsByTagNameNS(NS_DC, 'identifier'));
    const identifiersOfType = (type: string) =>
      identifiers
        .filter((node) => node.getAttributeNS(NS_XSI, 'type') === type)
        .map((node) => (node.textContent ?? '').trim())
        .filter(Boolean);

    return {
      titles: texts('title'),
      creators: texts('creator'),
      publishers: texts('publisher'),
      dates: texts('date'),
      languages: texts('language'),
      isbnIdentifiers: identifiersOfType('tel:ISBN'),
      idn: identifiersOfType('dnb:IDN')[0] ?? null,
    };
  });
}

/** Records without title, IDN or ISBN are skipped because they cannot be added meaningfully. */
export function toSearchResult(record: DnbRecord): BookSearchResult | null {
  const rawTitle = record.titles[0];
  if (!rawTitle || !record.idn) return null;

  const isbn = firstValidIsbn(record.isbnIdentifiers);
  const title = cleanTitle(rawTitle);
  if (!isbn || !title) return null;

  const publisher = record.publishers[0];
  const year = Number.parseInt((record.dates[0] ?? '').slice(0, 4), 10);

  return {
    id: `dnb:${record.idn}`,
    title,
    authors: authors(record.creators),
    isbn,
    publisher: publisher ? cleanPublisher(publisher) : null,
    publishYear: Number.isNaN(year) ? null : year,
    // The DNB cover service is behind a bot check that blocks browsers, so covers come from Open Library
    // (best effort: 404 for unknown ISBNs, which the UI shows as placeholder).
    coverUrl: `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`,
    language: record.languages[0] ?? null,
  };
}

function firstValidIsbn(identifiers: string[]): string | null {
  for (const identifier of identifiers) {
    // Identifiers look like "978-3-551-55167-2 Pp. : DM 26.00"; only the first token is the ISBN.
    const isbn = parseIsbn(identifier.split(' ')[0] ?? '');
    if (isbn) return isbn;
  }
  return null;
}

/** Turns `[Original title] ; Title : Subtitle / Author ; translator` into `Title : Subtitle`. */
export function cleanTitle(rawTitle: string): string {
  const withoutOriginal = rawTitle.replace(/^\[[^\]]*\]\s*;\s*/, '');
  const slash = withoutOriginal.indexOf(' / ');
  return (slash >= 0 ? withoutOriginal.slice(0, slash) : withoutOriginal).trim();
}

/** Keeps the authors (role "Verfasser") and converts "Last, First" to "First Last". Falls back to all creators. */
export function authors(creators: string[]): string[] {
  const parsed = creators.map((creator) => {
    const match = /^(.*) \[([^\]]*)\]$/.exec(creator);
    return { name: match?.[1] ?? creator, role: match?.[2] ?? null };
  });
  const verfasser = parsed.filter((creator) => creator.role === 'Verfasser');
  return (verfasser.length > 0 ? verfasser : parsed).map((creator) => displayName(creator.name));
}

function displayName(invertedName: string): string {
  const [lastName, firstName] = invertedName.split(/,(.*)/s).map((part) => part.trim());
  return lastName && firstName ? `${firstName} ${lastName}` : invertedName;
}

/** "Hamburg : Carlsen" -> "Carlsen" */
function cleanPublisher(publisher: string): string {
  const separator = publisher.lastIndexOf(' : ');
  return separator >= 0 ? publisher.slice(separator + 3) : publisher;
}

// MARK: - Ranking

/** The DNB returns hits unordered, so results are ranked locally by how well they match the query words. */
export function rank(results: BookSearchResult[], query: string): BookSearchResult[] {
  const terms = searchTerms(query).map(fold);
  const fullQuery = terms.join(' ');

  const score = (result: BookSearchResult): number => {
    const title = fold(result.title);
    const authorText = fold(result.authors.join(' '));
    let total = 0;
    for (const term of terms) {
      if (title.includes(term)) total += 2;
      if (authorText.includes(term)) total += 1;
    }
    if (title.includes(fullQuery)) total += 3;
    if (title.startsWith(fullQuery)) total += 2;
    // The DNB also lists many translations; German editions are what the user most likely wants.
    if (result.language === 'ger') total += 3;
    return total;
  };

  // Equal scores prefer shorter titles (the plain edition over boxed sets and anthologies);
  // remaining ties keep the order returned by the DNB (sort is stable).
  return results
    .map((result) => ({ result, score: score(result) }))
    .sort((a, b) => b.score - a.score || a.result.title.length - b.result.title.length)
    .map(({ result }) => result);
}

function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}
