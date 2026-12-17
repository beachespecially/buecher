import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { AuthService } from '../data/authService';
import type { BookRepository } from '../data/bookRepository';
import type { Book, BookSearching } from '../domain/types';
import { createLibraryScreen } from './libraryScreen';

const book = (id: string, title: string, status: Book['status'], overrides: Partial<Book> = {}): Book => ({
  id,
  title,
  authors: ['Autor'],
  isbn: null,
  publisher: null,
  publishYear: null,
  coverUrl: null,
  externalId: null,
  status,
  isRead: false,
  readYear: null,
  createdAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

// Screens and dialogs appended by a test must not leak into the next one (the templates stay).
afterEach(() => {
  document.querySelectorAll('body > .library, body > dialog').forEach((element) => element.remove());
});

// jsdom does not implement the modal dialog API.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

function setup(books: Book[], overrides: Partial<BookRepository> = {}) {
  const repository: BookRepository = {
    list: async () => books,
    add: async () => {
      throw new Error('unused');
    },
    setStatus: async () => undefined,
    setRead: async () => undefined,
    remove: async () => undefined,
    ...overrides,
  };
  const searchService: BookSearching = { search: async () => [], lookup: async () => null };
  const auth: AuthService = {
    onChange: () => () => undefined,
    signIn: async () => undefined,
    signUp: async () => ({ needsConfirmation: false }),
    signOut: async () => undefined,
  };
  return createLibraryScreen({ repository, searchService, auth });
}

const titles = (screen: HTMLElement) => Array.from(screen.querySelectorAll('.book-title'), (node) => node.textContent);

describe('library screen', () => {
  it('shows the total of each list in the tab bar, independent of the filter', async () => {
    const screen = setup([
      book('1', 'Eins', 'owned'),
      book('2', 'Zwei', 'owned'),
      book('3', 'Wunsch', 'wishlist'),
    ]);
    const tabLabels = () => Array.from(screen.querySelectorAll('.tab span'), (node) => node.textContent);

    expect(tabLabels()).toEqual(['Bibliothek', 'Wunschliste']);
    await flush();
    expect(tabLabels()).toEqual(['Bibliothek (2)', 'Wunschliste (1)']);

    const input = screen.querySelector<HTMLInputElement>('.filter-bar input');
    if (!input) throw new Error('filter input missing');
    input.value = 'eins';
    input.dispatchEvent(new Event('input'));
    expect(tabLabels()).toEqual(['Bibliothek (2)', 'Wunschliste (1)']);
  });

  it('shows the books of the active tab and switches to the wishlist', async () => {
    const screen = setup([book('1', 'Besitz', 'owned'), book('2', 'Wunsch', 'wishlist')]);
    await flush();

    expect(screen.querySelector('h1')?.textContent).toBe('Bibliothek');
    expect(titles(screen)).toEqual(['Besitz']);

    screen.querySelectorAll<HTMLButtonElement>('.tab')[1]?.click();

    expect(screen.querySelector('h1')?.textContent).toBe('Wunschliste');
    expect(titles(screen)).toEqual(['Wunsch']);
  });

  it('sorts the list and offers the read status only in the library', async () => {
    const screen = setup([
      book('1', 'B', 'owned', { publishYear: 2000 }),
      book('2', 'A', 'owned', { publishYear: 2020 }),
      book('3', 'C', 'owned', { isRead: true, readYear: 2023 }),
      book('4', 'W', 'wishlist'),
    ]);
    await flush();

    const select = screen.querySelector<HTMLSelectElement>('.sort-select');
    if (!select) throw new Error('sort select missing');
    const choose = (key: string) => {
      select.value = key;
      select.dispatchEvent(new Event('change'));
    };

    expect(Array.from(select.options, (o) => o.value)).toEqual(['added', 'title', 'author', 'published', 'read']);
    choose('title');
    expect(titles(screen)).toEqual(['A', 'B', 'C']);
    screen.querySelector<HTMLButtonElement>('.sort-direction')?.click();
    expect(titles(screen)).toEqual(['C', 'B', 'A']);
    choose('published');
    expect(titles(screen)).toEqual(['A', 'B', 'C']);

    screen.querySelectorAll<HTMLButtonElement>('.tab')[1]?.click();
    expect(Array.from(select.options, (o) => o.value)).toEqual(['added', 'title', 'author', 'published']);
  });

  it('shows the read status in the list', async () => {
    const screen = setup([book('1', 'Gelesen', 'owned', { isRead: true, readYear: 2023 }), book('2', 'Offen', 'owned')]);
    await flush();

    const meta = Array.from(screen.querySelectorAll('.book-meta'), (node) => node.textContent);
    expect(meta).toContain('Autor · Gelesen 2023');
    expect(meta).toContain('Autor');
  });

  it('marks a book as read with a year and clears the year when unmarked', async () => {
    const calls: unknown[] = [];
    const screen = setup([book('1', 'Buch', 'owned')], {
      setRead: async (id, read) => void calls.push([id, read]),
    });
    await flush();
    document.body.append(screen);

    screen.querySelector<HTMLButtonElement>('.book-row-button')?.click();
    const checkbox = document.querySelector<HTMLInputElement>('#read-checkbox');
    const year = document.querySelector<HTMLInputElement>('#read-year');
    if (!checkbox || !year) throw new Error('read controls missing');
    expect(year.closest('.field')?.hasAttribute('hidden')).toBe(true);

    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    year.value = '2024';
    year.dispatchEvent(new Event('change'));
    await flush();
    expect(titles(screen)).toEqual(['Buch']);
    expect(screen.querySelector('.book-meta')?.textContent).toBe('Autor · Gelesen 2024');

    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change'));
    await flush();

    expect(calls).toEqual([
      ['1', { isRead: true, readYear: null }],
      ['1', { isRead: true, readYear: 2024 }],
      ['1', { isRead: false, readYear: null }],
    ]);
    expect(year.value).toBe('');
  });

  it('does not offer the read status for wishlist books', async () => {
    const screen = setup([book('1', 'Wunsch', 'wishlist')]);
    await flush();
    document.body.append(screen);

    screen.querySelectorAll<HTMLButtonElement>('.tab')[1]?.click();
    screen.querySelector<HTMLButtonElement>('.book-row-button')?.click();

    expect(document.querySelector('#read-checkbox')).toBeNull();
  });

  it('shows an empty state with an add action when there are no books', async () => {
    const screen = setup([]);
    await flush();

    expect(screen.querySelector('.empty-state h2')?.textContent).toBe('Noch keine Bücher');
    expect(screen.querySelector<HTMLElement>('.filter-bar')?.hidden).toBe(true);
  });

  it('filters the list by title', async () => {
    const screen = setup([book('1', 'Der Schwarm', 'owned'), book('2', 'Sapiens', 'owned')]);
    await flush();

    const input = screen.querySelector<HTMLInputElement>('.filter-bar input');
    if (!input) throw new Error('filter input missing');
    input.value = 'sapiens';
    input.dispatchEvent(new Event('input'));

    expect(titles(screen)).toEqual(['Sapiens']);
  });

  it('renders titles as text and never as HTML', async () => {
    const malicious = '<img src=x onerror="alert(1)">';
    const screen = setup([book('1', malicious, 'owned')]);
    await flush();

    expect(titles(screen)).toEqual([malicious]);
    expect(screen.querySelector('.book-title img')).toBeNull();
  });
});

describe('templates', () => {
  it('renders titles from external sources as text, never as HTML', async () => {
    const screen = setup([book('1', '<b>fett</b>', 'owned', { authors: ['<i>x</i>'] })]);
    await flush();

    expect(screen.querySelector('.book-title b')).toBeNull();
    expect(screen.querySelector('.book-meta i')).toBeNull();
    expect(screen.querySelector('.book-meta')?.textContent).toBe('<i>x</i>');
  });
});
