import { authorsText, MIN_READ_YEAR, parseReadYear } from '../domain/books';
import type { Book, BookStatus, ReadState } from '../domain/types';
import { coverImage, otherStatus, STATUS_TEXT } from './components';
import { h } from './dom';
import { icon } from './icons';

export interface BookDetailOptions {
  book: Book;
  onMove: (book: Book, status: BookStatus) => Promise<void>;
  onDelete: (book: Book) => Promise<void>;
  onSetRead: (book: Book, read: ReadState) => Promise<void>;
}

const SAVE_ERROR = 'Die Änderung konnte nicht gespeichert werden. Bitte versuche es erneut.';

/** Details of a single book with actions to mark it as read, move it between library and wishlist or delete it. */
export function openBookDetailDialog({ book, onMove, onDelete, onSetRead }: BookDetailOptions): void {
  let current = book;
  const errorLine = h('p', { class: 'form-message error', role: 'alert' });
  const buttons: HTMLButtonElement[] = [];

  const run = async (action: () => Promise<void>) => {
    errorLine.textContent = '';
    buttons.forEach((button) => (button.disabled = true));
    try {
      await action();
      dialog.close();
    } catch {
      errorLine.textContent = SAVE_ERROR;
      buttons.forEach((button) => (button.disabled = false));
    }
  };

  const moveButton = h(
    'button',
    { class: 'button', type: 'button', onclick: () => void run(() => onMove(current, otherStatus(current.status))) },
    icon('swap'),
    STATUS_TEXT[otherStatus(book.status)].moveAction,
  );
  const deleteButton = h(
    'button',
    {
      class: 'button danger',
      type: 'button',
      onclick: () => {
        if (window.confirm(`„${book.title}“ wirklich löschen?`)) void run(() => onDelete(current));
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

  /** Checkbox "Gelesen" plus optional year. Changes are saved right away. */
  function createReadSection(): HTMLElement {
    const maxYear = new Date().getFullYear();
    const checkbox = h('input', { id: 'read-checkbox', type: 'checkbox', checked: current.isRead });
    const year = h('input', {
      id: 'read-year',
      type: 'number',
      inputmode: 'numeric',
      min: MIN_READ_YEAR,
      max: maxYear,
      placeholder: `z. B. ${maxYear}`,
      value: current.readYear?.toString() ?? '',
    });
    const yearField = h(
      'div',
      { class: 'field', hidden: !current.isRead },
      h('label', { for: 'read-year' }, 'Gelesen im Jahr (optional)'),
      year,
    );

    const save = async (read: ReadState) => {
      errorLine.textContent = '';
      try {
        await onSetRead(current, read);
        current = { ...current, ...read };
      } catch {
        errorLine.textContent = SAVE_ERROR;
        // Show the state that is actually stored.
        checkbox.checked = current.isRead;
        year.value = current.readYear?.toString() ?? '';
        yearField.hidden = !current.isRead;
      }
    };

    checkbox.addEventListener('change', () => {
      yearField.hidden = !checkbox.checked;
      if (!checkbox.checked) year.value = '';
      void save({ isRead: checkbox.checked, readYear: null });
      if (checkbox.checked) year.focus();
    });

    year.addEventListener('change', () => {
      const parsed = parseReadYear(year.value, maxYear);
      if (!parsed.valid) {
        errorLine.textContent = `Bitte gib ein Jahr zwischen ${MIN_READ_YEAR} und ${maxYear} ein.`;
        year.value = current.readYear?.toString() ?? '';
        return;
      }
      void save({ isRead: true, readYear: parsed.year });
    });

    return h(
      'section',
      { class: 'read-section' },
      h('label', { class: 'checkbox-row', for: 'read-checkbox' }, checkbox, 'Gelesen'),
      yearField,
    );
  }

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
      book.status === 'owned' && createReadSection(),
      errorLine,
      moveButton,
      deleteButton,
    ),
  );

  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
