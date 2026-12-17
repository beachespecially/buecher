import type { BookStatus } from '../domain/types';
import type { SortKey } from '../domain/sorting';
import { instantiate, ref } from './template';

/** Names of the symbols in the icon sprite in index.html (`#icon-NAME`). */
export type IconName = 'library' | 'heart' | 'search' | 'alert' | 'book';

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
  const cover = instantiate('tpl-cover');
  cover.classList.add(`cover-${size}`);
  const image = ref<HTMLImageElement>(cover, 'image');
  if (url) {
    image.src = url;
    image.addEventListener('error', () => image.remove());
  } else {
    image.remove();
  }
  return cover;
}

export function loadingMessage(text: string): HTMLElement {
  const loading = instantiate('tpl-loading');
  ref(loading, 'text').textContent = text;
  return loading;
}

export function emptyState(options: {
  icon: IconName;
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}): HTMLElement {
  const root = instantiate('tpl-empty-state');
  ref(root, 'icon').setAttribute('href', `#icon-${options.icon}`);
  ref(root, 'title').textContent = options.title;
  ref(root, 'description').textContent = options.description;

  const action = ref<HTMLButtonElement>(root, 'action');
  if (options.action) {
    action.textContent = options.action.label;
    action.addEventListener('click', options.action.onClick);
    action.hidden = false;
  }
  return root;
}
