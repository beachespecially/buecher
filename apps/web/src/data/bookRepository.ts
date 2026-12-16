import type { Book, BookStatus, NewBook } from '../domain/types';

export interface BookRepository {
  list(): Promise<Book[]>;
  add(book: NewBook): Promise<Book>;
  setStatus(id: string, status: BookStatus): Promise<void>;
  remove(id: string): Promise<void>;
}

/** Thrown when the book is already part of the user's collection. */
export class DuplicateBookError extends Error {
  constructor() {
    super('Dieses Buch ist bereits vorhanden.');
    this.name = 'DuplicateBookError';
  }
}
