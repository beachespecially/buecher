import { authorsText, MIN_READ_YEAR, parseReadYear } from '../domain/books';
import type { Book, BookStatus, ReadState } from '../domain/types';
import { coverImage, otherStatus, STATUS_TEXT } from './components';
import { instantiate, ref } from './template';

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

  const dialog = instantiate<HTMLDialogElement>('tpl-detail-dialog');
  const errorLine = ref(dialog, 'error');
  const moveButton = ref<HTMLButtonElement>(dialog, 'move');
  const deleteButton = ref<HTMLButtonElement>(dialog, 'delete');

  dialog.setAttribute('aria-label', book.title);
  ref(dialog, 'cover').replaceWith(coverImage(book.coverUrl, 'large'));
  ref(dialog, 'title').textContent = book.title;
  ref(dialog, 'moveLabel').textContent = STATUS_TEXT[otherStatus(book.status)].moveAction;
  ref(dialog, 'details').append(
    ...(
      [
        ['Autor', book.authors.length > 0 ? authorsText(book.authors) : null],
        ['ISBN', book.isbn],
        ['Verlag', book.publisher],
        ['Erscheinungsjahr', book.publishYear?.toString() ?? null],
      ] as const
    ).flatMap(([label, value]) => (value === null ? [] : [detailEntry(label, value)])),
  );

  const run = async (action: () => Promise<void>) => {
    errorLine.textContent = '';
    moveButton.disabled = deleteButton.disabled = true;
    try {
      await action();
      dialog.close();
    } catch {
      errorLine.textContent = SAVE_ERROR;
      moveButton.disabled = deleteButton.disabled = false;
    }
  };

  moveButton.addEventListener('click', () => void run(() => onMove(current, otherStatus(current.status))));
  deleteButton.addEventListener('click', () => {
    if (window.confirm(`„${book.title}“ wirklich löschen?`)) void run(() => onDelete(current));
  });
  ref(dialog, 'close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());

  // Only books in the library can be read.
  const readSection = ref(dialog, 'readSection');
  if (book.status === 'owned') setUpReadSection(readSection);
  else readSection.remove();

  document.body.append(dialog);
  dialog.showModal();

  /** Checkbox "Gelesen" plus optional year. Changes are saved right away. */
  function setUpReadSection(section: HTMLElement): void {
    const maxYear = new Date().getFullYear();
    const checkbox = ref<HTMLInputElement>(section, 'readCheckbox');
    const year = ref<HTMLInputElement>(section, 'readYear');
    const yearField = ref(section, 'yearField');

    year.min = String(MIN_READ_YEAR);
    year.max = String(maxYear);
    year.placeholder = `z. B. ${maxYear}`;

    const showCurrent = () => {
      checkbox.checked = current.isRead;
      year.value = current.readYear?.toString() ?? '';
      yearField.hidden = !current.isRead;
    };
    showCurrent();

    const save = async (read: ReadState) => {
      errorLine.textContent = '';
      try {
        await onSetRead(current, read);
        current = { ...current, ...read };
      } catch {
        errorLine.textContent = SAVE_ERROR;
        // Show the state that is actually stored.
        showCurrent();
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
  }
}

function detailEntry(label: string, value: string): HTMLElement {
  const entry = instantiate('tpl-detail-entry');
  ref(entry, 'label').textContent = label;
  ref(entry, 'value').textContent = value;
  return entry;
}
