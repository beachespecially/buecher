import { authorsText, findExistingBook } from '../domain/books';
import type { Book, BookSearchResult, BookSearching, BookStatus } from '../domain/types';
import { describeError } from '../lib/describeError';
import { SearchController, type SearchState } from '../lib/searchController';
import { coverImage, emptyState, loadingMessage, STATUS_TEXT } from './components';
import { openScanner } from './scannerDialog';
import { instantiate, joinMeta, ref } from './template';

export interface AddBookOptions {
  targetStatus: BookStatus;
  searchService: BookSearching;
  /** Current collection, used to mark books that are already present. */
  getBooks: () => Book[];
  /** Adds the book and updates the collection. Rejects if adding fails. */
  onAdd: (result: BookSearchResult) => Promise<void>;
}

/** Sheet to search for books by title, author or ISBN (or scan an ISBN) and add them to the collection. */
export function openAddBookDialog(options: AddBookOptions): void {
  const { targetStatus, searchService, getBooks, onAdd } = options;

  const dialog = instantiate<HTMLDialogElement>('tpl-add-dialog');
  const input = ref<HTMLInputElement>(dialog, 'query');
  const results = ref(dialog, 'results');
  const errorLine = ref(dialog, 'error');

  const dialogTitle = targetStatus === 'owned' ? 'Buch hinzufügen' : 'Zur Wunschliste';
  ref(dialog, 'title').textContent = dialogTitle;
  dialog.setAttribute('aria-label', targetStatus === 'owned' ? 'Buch hinzufügen' : 'Zur Wunschliste hinzufügen');

  let state: SearchState = { kind: 'idle' };
  const addingIds = new Set<string>();
  let errorMessage = '';

  const controller = new SearchController(searchService, (next) => {
    state = next;
    renderResults();
  });

  input.addEventListener('input', () => controller.setQuery(input.value));
  ref(dialog, 'close').addEventListener('click', () => dialog.close());
  ref(dialog, 'scan').addEventListener('click', () =>
    openScanner({
      onScan: (isbn) => {
        input.value = isbn;
        controller.searchNow(isbn);
      },
    }),
  );
  dialog.addEventListener('close', () => {
    controller.dispose();
    dialog.remove();
  });

  const add = async (result: BookSearchResult) => {
    addingIds.add(result.id);
    errorMessage = '';
    renderResults();
    try {
      await onAdd(result);
    } catch (error) {
      errorMessage = describeError(error);
    } finally {
      addingIds.delete(result.id);
      renderResults();
    }
  };

  const resultRow = (result: BookSearchResult): HTMLElement => {
    const row = instantiate('tpl-search-result-row');
    ref(row, 'cover').replaceWith(coverImage(result.coverUrl));
    ref(row, 'title').textContent = result.title;
    ref(row, 'meta').textContent = joinMeta(authorsText(result.authors), result.publishYear?.toString());

    const existing = findExistingBook(getBooks(), result);
    const marker = ref(row, 'existing');
    const addButton = ref<HTMLButtonElement>(row, 'add');
    if (existing) {
      marker.setAttribute('aria-label', `Bereits in: ${STATUS_TEXT[existing.status].title}`);
      marker.hidden = false;
      addButton.remove();
    } else {
      marker.remove();
      addButton.setAttribute('aria-label', `${result.title} hinzufügen`);
      addButton.disabled = addingIds.has(result.id);
      addButton.addEventListener('click', () => void add(result));
    }
    return row;
  };

  function renderResults(): void {
    errorLine.textContent = errorMessage;
    switch (state.kind) {
      case 'idle':
        results.replaceChildren(
          emptyState({
            icon: 'search',
            title: 'Buch suchen',
            description: 'Suche nach Titel, Autor oder ISBN – oder scanne den Barcode des Buches.',
          }),
        );
        break;
      case 'loading':
        results.replaceChildren(loadingMessage('Suche läuft …'));
        break;
      case 'failed':
        results.replaceChildren(emptyState({ icon: 'alert', title: 'Suche fehlgeschlagen', description: state.message }));
        break;
      case 'loaded': {
        if (state.results.length === 0) {
          results.replaceChildren(
            emptyState({
              icon: 'book',
              title: 'Keine Treffer',
              description: 'Versuche es mit einem anderen Suchbegriff oder der ISBN.',
            }),
          );
          break;
        }
        const list = document.createElement('ul');
        list.className = 'book-list';
        list.append(...state.results.map(resultRow));
        results.replaceChildren(list);
        break;
      }
    }
  }

  renderResults();
  document.body.append(dialog);
  dialog.showModal();
  input.focus();
}
