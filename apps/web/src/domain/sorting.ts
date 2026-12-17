import type { Book } from './types';

export type SortKey = 'added' | 'title' | 'author' | 'published' | 'read';
export type SortDirection = 'asc' | 'desc';

export interface SortOrder {
  key: SortKey;
  direction: SortDirection;
}

/** Direction that is the most useful when a sort key is picked. */
export const DEFAULT_DIRECTION: Record<SortKey, SortDirection> = {
  added: 'desc', // newest first
  title: 'asc',
  author: 'asc',
  published: 'desc', // newest first
  read: 'asc', // unread first
};

const collator = new Intl.Collator('de', { sensitivity: 'base', numeric: true });

type SortValue = string | number | null;

/**
 * Returns a sorted copy. Books without a value for the key (e.g. no author or year) always come last,
 * independent of the direction. Ties are resolved by title, then by newest first.
 */
export function sortBooks(books: Book[], { key, direction }: SortOrder): Book[] {
  const factor = direction === 'asc' ? 1 : -1;

  return [...books].sort((a, b) => {
    const valueA = sortValue(a, key);
    const valueB = sortValue(b, key);
    if (valueA === null || valueB === null) {
      if (valueA !== valueB) return valueA === null ? 1 : -1;
    } else {
      const result = compareValues(valueA, valueB);
      if (result !== 0) return result * factor;
    }
    return collator.compare(a.title, b.title) || Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

function sortValue(book: Book, key: SortKey): SortValue {
  switch (key) {
    case 'added':
      return Date.parse(book.createdAt);
    case 'title':
      return book.title;
    case 'author':
      return lastName(book.authors[0]);
    case 'published':
      return book.publishYear;
    case 'read':
      // Unread, then read without year, then read by year.
      if (!book.isRead) return 0;
      return book.readYear ?? 1;
  }
}

function compareValues(a: string | number, b: string | number): number {
  return typeof a === 'string' && typeof b === 'string' ? collator.compare(a, b) : Number(a) - Number(b);
}

/** Authors are stored as "First Last", so the last word is used for sorting by author. */
function lastName(author: string | undefined): string | null {
  const words = author?.trim().split(/\s+/);
  return words?.[words.length - 1] || null;
}
