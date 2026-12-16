import { authorsText } from '../domain/books';
import type { Book, BookStatus } from '../domain/types';
import { coverImage, otherStatus, STATUS_TEXT } from './components';
import { h } from './dom';
import { icon } from './icons';

export interface BookDetailOptions {
  book: Book;
  onMove: (book: Book, status: BookStatus) => Promise<void>;
  onDelete: (book: Book) => Promise<void>;
}

/** Details of a single book with actions to move it between library and wishlist or delete it. */
export function openBookDetailDialog({ book, onMove, onDelete }: BookDetailOptions): void {
  const errorLine = h('p', { class: 'form-message error', role: 'alert' });
  const buttons: HTMLButtonElement[] = [];

  const run = async (action: () => Promise<void>) => {
    errorLine.textContent = '';
    buttons.forEach((button) => (button.disabled = true));
    try {
      await action();
      dialog.close();
    } catch {
      errorLine.textContent = 'Die Änderung konnte nicht gespeichert werden. Bitte versuche es erneut.';
      buttons.forEach((button) => (button.disabled = false));
    }
  };

  const moveButton = h(
    'button',
    { class: 'button', type: 'button', onclick: () => void run(() => onMove(book, otherStatus(book.status))) },
    icon('swap'),
    STATUS_TEXT[otherStatus(book.status)].moveAction,
  );
  const deleteButton = h(
    'button',
    {
      class: 'button danger',
      type: 'button',
      onclick: () => {
        if (window.confirm(`„${book.title}“ wirklich löschen?`)) void run(() => onDelete(book));
      },
    },
    icon('trash'),
    'Buch löschen',
  );
  buttons.push(moveButton, deleteButton);

  const details: [string, string | null][] = [
    ['Autor', book.authors.length > 0 ? authorsText(book.authors) : null],
    ['ISBN', book.isbn],
    ['Verlag', book.publisher],
    ['Erscheinungsjahr', book.publishYear?.toString() ?? null],
  ];

  const dialog = h(
    'dialog',
    { class: 'sheet', 'aria-label': book.title },
    h(
      'header',
      { class: 'sheet-header' },
      h('h2', {}, 'Details'),
      h('button', { class: 'button link', type: 'button', onclick: () => dialog.close() }, 'Fertig'),
    ),
    h(
      'div',
      { class: 'detail' },
      coverImage(book.coverUrl, 'large'),
      h('h3', {}, book.title),
      h(
        'dl',
        {},
        ...details
          .filter((entry): entry is [string, string] => entry[1] !== null)
          .flatMap(([label, value]) => [h('dt', {}, label), h('dd', {}, value)]),
      ),
      errorLine,
      moveButton,
      deleteButton,
    ),
  );

  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
