import type { BookStatus } from '../domain/types';
import type { SortKey } from '../domain/sorting';
import { h, type Child } from './dom';
import { icon, type IconName } from './icons';

export const STATUS_TEXT: Record<
  BookStatus,
  { title: string; icon: IconName; emptyTitle: string; emptyDescription: string; moveAction: string }
> = {
  owned: {
    title: 'Bibliothek',
    icon: 'library',
    emptyTitle: 'Noch keine Bücher',
    emptyDescription: 'Füge Bücher hinzu, die du besitzt.',
    moveAction: 'In die Bibliothek verschieben',
  },
  wishlist: {
    title: 'Wunschliste',
    icon: 'heart',
    emptyTitle: 'Wunschliste ist leer',
    emptyDescription: 'Füge Bücher hinzu, die du dir noch wünschst.',
    moveAction: 'Auf die Wunschliste verschieben',
  },
};

export function otherStatus(status: BookStatus): BookStatus {
  return status === 'owned' ? 'wishlist' : 'owned';
}

export const SORT_LABELS: Record<SortKey, string> = {
  added: 'Zuletzt hinzugefügt',
  title: 'Titel',
  author: 'Autor',
  published: 'Erscheinungsjahr',
  read: 'Lesestatus',
};

/** Sort keys offered per list; the read status only exists in the library. */
export const SORT_KEYS: Record<BookStatus, SortKey[]> = {
  owned: ['added', 'title', 'author', 'published', 'read'],
  wishlist: ['added', 'title', 'author', 'published'],
};

/** "Gelesen" or "Gelesen 2024" for read books, `null` otherwise. */
export function readText(book: { isRead: boolean; readYear: number | null }): string | null {
  if (!book.isRead) return null;
  return book.readYear === null ? 'Gelesen' : `Gelesen ${book.readYear}`;
}

/** Cover with a book icon as placeholder that stays visible if the image is missing or fails to load. */
export function coverImage(url: string | null, size: 'small' | 'large' = 'small'): HTMLElement {
  const cover = h('div', { class: `cover cover-${size}`, 'aria-hidden': true }, icon('book'));
  if (url) {
    const image = h('img', { src: url, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
    image.addEventListener('error', () => image.remove());
    cover.append(image);
  }
  return cover;
}

export function emptyState(options: {
  icon: IconName;
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}): HTMLElement {
  const children: Child[] = [
    icon(options.icon),
    h('h2', {}, options.title),
    h('p', {}, options.description),
    options.action && h('button', { class: 'button primary', type: 'button', onclick: options.action.onClick }, options.action.label),
  ];
  return h('div', { class: 'empty-state' }, ...children);
}
