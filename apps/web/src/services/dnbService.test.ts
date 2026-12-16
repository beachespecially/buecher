import { describe, expect, it } from 'vitest';
import { authors, cleanTitle, cqlQuery, parseDnbResponse, rank } from './dnbService';
import type { BookSearchResult } from '../domain/types';

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<searchRetrieveResponse xmlns="http://www.loc.gov/zing/srw/"><version>1.1</version><numberOfRecords>4</numberOfRecords><records>
<record><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>[Harry Potter and the Philosopher's Stone] ; Harry Potter und der Stein der Weisen / J.K. Rowling ; aus dem Englischen von Klaus Fritz</dc:title>
  <dc:creator>Rowling, J. K. [Verfasser]</dc:creator>
  <dc:creator>Fritz, Klaus [Übersetzer]</dc:creator>
  <dc:publisher>Hamburg : Carlsen</dc:publisher>
  <dc:date>1998</dc:date>
  <dc:language>ger</dc:language>
  <dc:identifier xsi:type="tel:ISBN">978-3-551-55167-2 Pp. : DM 26.00</dc:identifier>
  <dc:identifier xsi:type="tel:ISBN">3-551-55167-7 Pp. : DM 26.00</dc:identifier>
  <dc:identifier xsi:type="dnb:IDN">958577617</dc:identifier>
</dc></recordData></record>
<record><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>Harry Potter und der Stein der Weisen (Nachdruck)</dc:title>
  <dc:identifier xsi:type="tel:ISBN">978-3-551-55167-2</dc:identifier>
  <dc:identifier xsi:type="dnb:IDN">111</dc:identifier>
</dc></recordData></record>
<record><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>Ohne ISBN</dc:title>
  <dc:identifier xsi:type="dnb:IDN">222</dc:identifier>
</dc></recordData></record>
<record><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>Der Schwarm</dc:title>
  <dc:creator>Schätzing, Frank</dc:creator>
  <dc:identifier xsi:type="tel:ISBN">3462033743</dc:identifier>
  <dc:identifier xsi:type="dnb:IDN">333</dc:identifier>
</dc></recordData></record>
</records></searchRetrieveResponse>`;

const book = (title: string, authorNames: string[] = []): BookSearchResult => ({
  id: title,
  title,
  authors: authorNames,
  isbn: null,
  publisher: null,
  publishYear: null,
  coverUrl: null,
  language: null,
});

describe('parseDnbResponse', () => {
  it('parses records, cleans fields and skips records without ISBN and duplicate ISBNs', () => {
    const results = parseDnbResponse(xml);

    expect(results.map((r) => r.id)).toEqual(['dnb:958577617', 'dnb:333']);
    expect(results[0]).toEqual({
      id: 'dnb:958577617',
      title: 'Harry Potter und der Stein der Weisen',
      authors: ['J. K. Rowling'],
      isbn: '9783551551672',
      publisher: 'Carlsen',
      publishYear: 1998,
      coverUrl: 'https://covers.openlibrary.org/b/isbn/9783551551672-M.jpg?default=false',
      language: 'ger',
    });
    // Creator without role marker is used as fallback; ISBN-10 is converted.
    expect(results[1]).toMatchObject({ authors: ['Frank Schätzing'], isbn: '9783462033748' });
  });

  it('throws on malformed XML', () => {
    expect(() => parseDnbResponse('<broken')).toThrow();
  });
});

describe('cleanTitle and authors', () => {
  it('removes the original title and the statement of responsibility', () => {
    expect(cleanTitle('[Orig] ; Titel : Untertitel / Autor ; Übersetzer')).toBe('Titel : Untertitel');
    expect(cleanTitle('Nur Titel')).toBe('Nur Titel');
  });

  it('keeps only "Verfasser" and converts "Last, First"', () => {
    expect(authors(['Rowling, J. K. [Verfasser]', 'Fritz, Klaus [Übersetzer]'])).toEqual(['J. K. Rowling']);
    expect(authors(['Fritz, Klaus [Übersetzer]'])).toEqual(['Klaus Fritz']);
  });
});

describe('cqlQuery', () => {
  it('builds an all-words query and strips operators and punctuation', () => {
    expect(cqlQuery('Der Schwarm')).toBe('woe=Der and woe=Schwarm and mat=books');
    expect(cqlQuery('"harry" (potter) = or')).toBe('woe=harry and woe=potter and woe=or and mat=books');
    expect(cqlQuery(' "()= ')).toBeNull();
  });
});

describe('rank', () => {
  it('ranks title and author matches above unrelated hits', () => {
    const unrelated = book('Die Mars-Box', ['Detlef Schirrow']);
    const match = book('Der Schwarm', ['Frank Schätzing']);
    const partial = book('Schwarm der Bienen', ['Anna Imker']);

    const ranked = rank([unrelated, partial, match], 'schwarm schatzing');

    expect(ranked.map((r) => r.title)).toEqual(['Der Schwarm', 'Schwarm der Bienen', 'Die Mars-Box']);
  });

  it('prefers German editions over translations with the same match', () => {
    const chinese = { ...book('Qun = Der Schwarm', ['Frank Schätzing']), language: 'chi' };
    const german = { ...book('Der Schwarm : Roman', ['Frank Schätzing']), language: 'ger' };

    expect(rank([chinese, german], 'der schwarm schatzing').map((r) => r.language)).toEqual(['ger', 'chi']);
  });
});
