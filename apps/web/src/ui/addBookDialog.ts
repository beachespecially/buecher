import { authorsText, findExistingBook } from '../domain/books';
import type { Book, BookSearchResult, BookSearching, BookStatus } from '../domain/types';
import { describeError } from '../lib/describeError';
import { SearchController, type SearchState } from '../lib/searchController';
import { coverImage, emptyState, STATUS_TEXT } from './components';
import { h, setChildren } from './dom';
import { icon } from './icons';
import { openScanner } from './scannerDialog';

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

  let state: SearchState = { kind: 'idle' };
  const addingIds = new Set<string>();
  let errorMessage = '';

  const results = h('div', { class: 'sheet-results', 'aria-live': 'polite' });
  const errorLine = h('p', { class: 'form-message error', role: 'alert' });

  const controller = new SearchController(searchService, (next) => {
    state = next;
    renderResults();
  });

  const input = h('input', {
    type: 'search',
    class: 'search-input',
    placeholder: 'Titel, Autor oder ISBN',
    'aria-label': 'Titel, Autor oder ISBN',
    autocomplete: 'off',
    autocorrect: 'off',
    enterkeyhint: 'search',
    oninput: () => controller.setQuery(input.value),
  });

  const scanButton = h(
    'button',
    {
      class: 'icon-button',
      type: 'button',
      'aria-label': 'ISBN scannen',
      onclick: () =>
        openScanner({
          onScan: (isbn) => {
            input.value = isbn;
            controller.searchNow(isbn);
          },
        }),
    },
    icon('scan'),
  );

  const dialog = h(
    'dialog',
    { class: 'sheet', 'aria-label': targetStatus === 'owned' ? 'Buch hinzufügen' : 'Zur Wunschliste hinzufügen' },
    h(
      'header',
      { class: 'sheet-header' },
      h('h2', {}, targetStatus === 'owned' ? 'Buch hinzufügen' : 'Zur Wunschliste'),
      h('button', { class: 'button link', type: 'button', onclick: () => dialog.close() }, 'Fertig'),
    ),
    h('div', { class: 'sheet-search' }, input, scanButton),
    errorLine,
    results,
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
    const existing = findExistingBook(getBooks(), result);
    const meta = [authorsText(result.authors), result.publishYear?.toString()].filter(Boolean).join(' · ');

    const action = existing
      ? h(
          'span',
          { class: 'existing', role: 'img', 'aria-label': `Bereits in: ${STATUS_TEXT[existing.status].title}` },
          icon('check'),
        )
      : h(
          'button',
          {
            class: 'icon-button accent',
            type: 'button',
            'aria-label': `${result.title} hinzufügen`,
            disabled: addingIds.has(result.id),
            onclick: () => void add(result),
          },
          icon('plus'),
        );

    return h(
      'li',
      { class: 'book-row' },
      coverImage(result.coverUrl),
      h('div', { class: 'book-info' }, h('span', { class: 'book-title' }, result.title), meta && h('span', { class: 'book-meta' }, meta)),
      action,
    );
  };

  function renderResults(): void {
    errorLine.textContent = errorMessage;
    switch (state.kind) {
      case 'idle':
        setChildren(
          results,
          emptyState({
            icon: 'search',
            title: 'Buch suchen',
            description: 'Suche nach Titel, Autor oder ISBN – oder scanne den Barcode des Buches.',
          }),
        );
        break;
      case 'loading':
        setChildren(results, h('p', { class: 'loading', role: 'status' }, 'Suche läuft …'));
        break;
      case 'failed':
        setChildren(results, emptyState({ icon: 'alert', title: 'Suche fehlgeschlagen', description: state.message }));
        break;
      case 'loaded':
        setChildren(
          results,
          state.results.length === 0
            ? emptyState({
                icon: 'book',
                title: 'Keine Treffer',
                description: 'Versuche es mit einem anderen Suchbegriff oder der ISBN.',
              })
            : h('ul', { class: 'book-list' }, ...state.results.map(resultRow)),
        );
        break;
    }
  }

  renderResults();
  document.body.append(dialog);
  dialog.showModal();
  input.focus();
}
