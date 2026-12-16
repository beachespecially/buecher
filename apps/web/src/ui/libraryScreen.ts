import type { AuthService } from '../data/authService';
import type { BookRepository } from '../data/bookRepository';
import { authorsText, filterBooks } from '../domain/books';
import type { Book, BookSearchResult, BookSearching, BookStatus } from '../domain/types';
import { describeError } from '../lib/describeError';
import { openAddBookDialog } from './addBookDialog';
import { openBookDetailDialog } from './bookDetailDialog';
import { coverImage, emptyState, STATUS_TEXT } from './components';
import { h, setChildren } from './dom';
import { icon } from './icons';

export interface LibraryDeps {
  repository: BookRepository;
  searchService: BookSearching;
  auth: AuthService;
}

/** Main screen: library and wishlist tabs with a filterable list of books. */
export function createLibraryScreen({ repository, searchService, auth }: LibraryDeps): HTMLElement {
  let books: Book[] = [];
  let tab: BookStatus = 'owned';
  let filter = '';
  let loadState: 'loading' | 'ready' | 'failed' = 'loading';
  let loadError = '';

  const title = h('h1', {});
  const content = h('div', { class: 'content' });
  const filterInput = h('input', {
    type: 'search',
    class: 'search-input',
    placeholder: 'Titel oder Autor',
    'aria-label': 'Titel oder Autor filtern',
    autocomplete: 'off',
    oninput: () => {
      filter = filterInput.value;
      renderContent();
    },
  });
  const filterBar = h('div', { class: 'filter-bar' }, filterInput);
  const tabButtons = new Map<BookStatus, HTMLButtonElement>();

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
        books = books.map((entry) => (entry.id === target.id ? { ...entry, status } : entry));
        render();
      },
      onDelete: async (target) => {
        await repository.remove(target.id);
        books = books.filter((entry) => entry.id !== target.id);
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
    const meta = [authorsText(book.authors), book.publishYear?.toString()].filter(Boolean).join(' · ');
    return h(
      'li',
      {},
      h(
        'button',
        { class: 'book-row book-row-button', type: 'button', onclick: () => openDetail(book) },
        coverImage(book.coverUrl),
        h('div', { class: 'book-info' }, h('span', { class: 'book-title' }, book.title), meta && h('span', { class: 'book-meta' }, meta)),
      ),
    );
  };

  function renderContent(): void {
    const text = STATUS_TEXT[tab];
    const booksOfTab = books.filter((book) => book.status === tab);
    const visible = filterBooks(booksOfTab, filter);

    filterBar.hidden = loadState !== 'ready' || booksOfTab.length === 0;

    if (loadState === 'loading') {
      setChildren(content, h('p', { class: 'loading', role: 'status' }, 'Lade Bücher …'));
    } else if (loadState === 'failed') {
      setChildren(
        content,
        emptyState({
          icon: 'alert',
          title: 'Bücher konnten nicht geladen werden',
          description: loadError,
          action: { label: 'Erneut versuchen', onClick: () => void load() },
        }),
      );
    } else if (booksOfTab.length === 0) {
      setChildren(
        content,
        emptyState({
          icon: text.icon,
          title: text.emptyTitle,
          description: text.emptyDescription,
          action: { label: 'Buch hinzufügen', onClick: openAdd },
        }),
      );
    } else if (visible.length === 0) {
      setChildren(content, emptyState({ icon: 'search', title: 'Keine Treffer', description: `Nichts gefunden für „${filter.trim()}“.` }));
    } else {
      setChildren(content, h('ul', { class: 'book-list' }, ...visible.map(bookRow)));
    }
  }

  function render(): void {
    title.textContent = STATUS_TEXT[tab].title;
    for (const [status, button] of tabButtons) {
      if (status === tab) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    renderContent();
  }

  const tabBar = h(
    'nav',
    { class: 'tab-bar', 'aria-label': 'Bereiche' },
    ...(['owned', 'wishlist'] as const).map((status) => {
      const button = h(
        'button',
        {
          class: 'tab',
          type: 'button',
          onclick: () => {
            tab = status;
            filter = '';
            filterInput.value = '';
            render();
          },
        },
        icon(STATUS_TEXT[status].icon),
        h('span', {}, STATUS_TEXT[status].title),
      );
      tabButtons.set(status, button);
      return button;
    }),
  );

  const screen = h(
    'div',
    { class: 'library' },
    h(
      'header',
      { class: 'app-header' },
      title,
      h('div', { class: 'header-actions' },
        h('button', { class: 'icon-button', type: 'button', 'aria-label': 'Buch hinzufügen', onclick: openAdd }, icon('plus')),
        h(
          'button',
          {
            class: 'icon-button',
            type: 'button',
            'aria-label': 'Abmelden',
            onclick: () => void auth.signOut().catch(() => window.alert('Abmelden ist fehlgeschlagen. Bitte versuche es erneut.')),
          },
          icon('logout'),
        ),
      ),
    ),
    filterBar,
    h('main', {}, content),
    tabBar,
  );

  render();
  void load();
  return screen;
}
