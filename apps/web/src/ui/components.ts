import type { BookStatus } from '../domain/types';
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
