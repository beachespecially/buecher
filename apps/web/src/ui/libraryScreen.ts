import type { AuthService } from '../data/authService';
import type { BookRepository } from '../data/bookRepository';
import { authorsText, filterBooks, withStatus } from '../domain/books';
import { DEFAULT_DIRECTION, sortBooks, type SortKey, type SortOrder } from '../domain/sorting';
import type { Book, BookSearchResult, BookSearching, BookStatus } from '../domain/types';
import { describeError } from '../lib/describeError';
import { openAddBookDialog } from './addBookDialog';
import { openBookDetailDialog } from './bookDetailDialog';
import { coverImage, emptyState, loadingMessage, readText, SORT_KEYS, SORT_LABELS, STATUS_TEXT } from './components';
import { instantiate, joinMeta, ref } from './template';

export interface LibraryDeps {
  repository: BookRepository;
  searchService: BookSearching;
  auth: AuthService;
}

/** Main screen: library and wishlist tabs with a filterable and sortable list of books. */
export function createLibraryScreen({ repository, searchService, auth }: LibraryDeps): HTMLElement {
  let books: Book[] = [];
  let tab: BookStatus = 'owned';
  let filter = '';
  let loadState: 'loading' | 'ready' | 'failed' = 'loading';
  let loadError = '';
  // Each list remembers its own sort order, because the read status is only available in the library.
  const sortOrders: Record<BookStatus, SortOrder> = {
    owned: { key: 'added', direction: DEFAULT_DIRECTION.added },
    wishlist: { key: 'added', direction: DEFAULT_DIRECTION.added },
  };

  const screen = instantiate('tpl-library-screen');
  const title = ref(screen, 'title');
  const content = ref(screen, 'content');
  const filterBar = ref(screen, 'filterBar');
  const filterInput = ref<HTMLInputElement>(screen, 'filter');
  const sortSelect = ref<HTMLSelectElement>(screen, 'sortSelect');
  const sortDirection = ref<HTMLButtonElement>(screen, 'sortDirection');
  const tabButtons = new Map<BookStatus, HTMLButtonElement>(
    Array.from(screen.querySelectorAll<HTMLButtonElement>('.tab'), (button) => [
      button.dataset.tab as BookStatus,
      button,
    ]),
  );

  const openAdd = () =>
    openAddBookDialog({
      targetStatus: tab,
      searchService,
      getBooks: () => books,
      onAdd: async (result: BookSearchResult) => {
        const added = await repository.add({
          title: result.title,
          authors: result.authors,
          isbn: result.isbn,
          publisher: result.publisher,
          publishYear: result.publishYear,
          coverUrl: result.coverUrl,
          externalId: result.id,
          status: tab,
        });
        books = [added, ...books];
        render();
      },
    });

  const openDetail = (book: Book) =>
    openBookDetailDialog({
      book,
      onMove: async (target, status) => {
        await repository.setStatus(target.id, status);
        books = books.map((entry) => (entry.id === target.id ? withStatus(entry, status) : entry));
        render();
      },
      onDelete: async (target) => {
        await repository.remove(target.id);
        books = books.filter((entry) => entry.id !== target.id);
        render();
      },
      onSetRead: async (target, read) => {
        await repository.setRead(target.id, read);
        books = books.map((entry) => (entry.id === target.id ? { ...entry, ...read } : entry));
        render();
      },
    });

  const load = async () => {
    loadState = 'loading';
    renderContent();
    try {
      books = await repository.list();
      loadState = 'ready';
    } catch (error) {
      loadState = 'failed';
      loadError = describeError(error);
    }
    render();
  };

  const bookRow = (book: Book): HTMLElement => {
    const row = instantiate('tpl-book-row');
    ref(row, 'button').addEventListener('click', () => openDetail(book));
    ref(row, 'cover').replaceWith(coverImage(book.coverUrl));
    ref(row, 'title').textContent = book.title;
    ref(row, 'meta').textContent = joinMeta(authorsText(book.authors), book.publishYear?.toString(), readText(book));
    return row;
  };

  function renderContent(): void {
    const text = STATUS_TEXT[tab];
    const booksOfTab = books.filter((book) => book.status === tab);
    const visible = filterBooks(booksOfTab, filter);

    filterBar.hidden = loadState !== 'ready' || booksOfTab.length === 0;

    if (loadState === 'loading') {
      content.replaceChildren(loadingMessage('Lade Bücher …'));
    } else if (loadState === 'failed') {
      content.replaceChildren(
        emptyState({
          icon: 'alert',
          title: 'Bücher konnten nicht geladen werden',
          description: loadError,
          action: { label: 'Erneut versuchen', onClick: () => void load() },
        }),
      );
    } else if (booksOfTab.length === 0) {
      content.replaceChildren(
        emptyState({
          icon: text.icon,
          title: text.emptyTitle,
          description: text.emptyDescription,
          action: { label: 'Buch hinzufügen', onClick: openAdd },
        }),
      );
    } else if (visible.length === 0) {
      content.replaceChildren(
        emptyState({ icon: 'search', title: 'Keine Treffer', description: `Nichts gefunden für „${filter.trim()}“.` }),
      );
    } else {
      const list = document.createElement('ul');
      list.className = 'book-list';
      list.append(...sortBooks(visible, sortOrders[tab]).map(bookRow));
      content.replaceChildren(list);
    }
  }

  /** Shows the sort options of the active list and the current order. */
  function renderSortControls(): void {
    const order = sortOrders[tab];
    sortSelect.replaceChildren(
      ...SORT_KEYS[tab].map((key) => new Option(`Sortieren: ${SORT_LABELS[key]}`, key)),
    );
    sortSelect.value = order.key;

    const isAscending = order.direction === 'asc';
    sortDirection.classList.toggle('descending', !isAscending);
    sortDirection.setAttribute(
      'aria-label',
      `Reihenfolge umkehren (aktuell ${isAscending ? 'aufsteigend' : 'absteigend'})`,
    );
    sortDirection.title = isAscending ? 'Aufsteigend' : 'Absteigend';
  }

  function render(): void {
    title.textContent = STATUS_TEXT[tab].title;
    for (const [status, button] of tabButtons) {
      if (status === tab) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');

      // Total of the list, independent of the filter. Not shown until the books are loaded.
      const label = STATUS_TEXT[status].title;
      const count = books.filter((book) => book.status === status).length;
      const span = button.querySelector('span');
      if (span) span.textContent = loadState === 'ready' ? `${label} (${count})` : label;
    }
    renderSortControls();
    renderContent();
  }

  filterInput.addEventListener('input', () => {
    filter = filterInput.value;
    renderContent();
  });
  sortSelect.addEventListener('change', () => {
    const key = sortSelect.value as SortKey;
    sortOrders[tab] = { key, direction: DEFAULT_DIRECTION[key] };
    renderSortControls();
    renderContent();
  });
  sortDirection.addEventListener('click', () => {
    const order = sortOrders[tab];
    sortOrders[tab] = { ...order, direction: order.direction === 'asc' ? 'desc' : 'asc' };
    renderSortControls();
    renderContent();
  });
  for (const [status, button] of tabButtons) {
    button.addEventListener('click', () => {
      tab = status;
      filter = '';
      filterInput.value = '';
      render();
    });
  }
  ref(screen, 'add').addEventListener('click', openAdd);
  ref(screen, 'signOut').addEventListener('click', () => {
    void auth.signOut().catch(() => window.alert('Abmelden ist fehlgeschlagen. Bitte versuche es erneut.'));
  });

  render();
  void load();
  return screen;
}
