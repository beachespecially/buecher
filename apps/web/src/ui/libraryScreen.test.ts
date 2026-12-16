import { describe, expect, it } from 'vitest';
import type { AuthService } from '../data/authService';
import type { BookRepository } from '../data/bookRepository';
import type { Book, BookSearching } from '../domain/types';
import { h } from './dom';
import { createLibraryScreen } from './libraryScreen';

const book = (id: string, title: string, status: Book['status']): Book => ({
  id,
  title,
  authors: ['Autor'],
  isbn: null,
  publisher: null,
  publishYear: null,
  coverUrl: null,
  externalId: null,
  status,
  createdAt: '2026-01-01T00:00:00Z',
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup(books: Book[]) {
  const repository: BookRepository = {
    list: async () => books,
    add: async () => {
      throw new Error('unused');
    },
    setStatus: async () => undefined,
    remove: async () => undefined,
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
  it('shows the books of the active tab and switches to the wishlist', async () => {
    const screen = setup([book('1', 'Besitz', 'owned'), book('2', 'Wunsch', 'wishlist')]);
    await flush();

    expect(screen.querySelector('h1')?.textContent).toBe('Bibliothek');
    expect(titles(screen)).toEqual(['Besitz']);

    screen.querySelectorAll<HTMLButtonElement>('.tab')[1]?.click();

    expect(screen.querySelector('h1')?.textContent).toBe('Wunschliste');
    expect(titles(screen)).toEqual(['Wunsch']);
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

describe('h', () => {
  it('sets properties, attributes and handlers and skips empty values', () => {
    let clicked = false;
    const button = h('button', { class: 'a', disabled: true, 'aria-label': 'x', hidden: false, onclick: () => (clicked = true) }, 'Text', null, false);
    button.click();

    expect(button.className).toBe('a');
    expect(button.getAttribute('aria-label')).toBe('x');
    expect(button.textContent).toBe('Text');
    expect(clicked).toBe(false); // disabled buttons do not dispatch click
  });
});
