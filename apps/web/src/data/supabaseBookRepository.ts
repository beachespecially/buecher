import type { SupabaseClient } from '@supabase/supabase-js';
import type { Book, BookStatus, NewBook } from '../domain/types';
import { DuplicateBookError, type BookRepository } from './bookRepository';

/** A row of `public.books`. */
export interface BookRow {
  id: string;
  title: string;
  authors: string[];
  isbn: string | null;
  publisher: string | null;
  publish_year: number | null;
  cover_url: string | null;
  external_id: string | null;
  status: BookStatus;
  created_at: string;
}

const UNIQUE_VIOLATION = '23505';

export function toBook(row: BookRow): Book {
  return {
    id: row.id,
    title: row.title,
    authors: row.authors,
    isbn: row.isbn,
    publisher: row.publisher,
    publishYear: row.publish_year,
    coverUrl: row.cover_url,
    externalId: row.external_id,
    status: row.status,
    createdAt: row.created_at,
  };
}

/** `user_id` is not sent: the database fills it with `auth.uid()`, so it cannot be spoofed by the client. */
export function toInsertRow(book: NewBook): Omit<BookRow, 'id' | 'created_at'> {
  return {
    title: book.title,
    authors: book.authors,
    isbn: book.isbn,
    publisher: book.publisher,
    publish_year: book.publishYear,
    cover_url: book.coverUrl,
    external_id: book.externalId,
    status: book.status,
  };
}

export class SupabaseBookRepository implements BookRepository {
  constructor(private readonly client: SupabaseClient) {}

  async list(): Promise<Book[]> {
    const { data, error } = await this.client
      .from('books')
      .select('*')
      .order('created_at', { ascending: false })
      .returns<BookRow[]>();
    if (error) throw error;
    return data.map(toBook);
  }

  async add(book: NewBook): Promise<Book> {
    const { data, error } = await this.client
      .from('books')
      .insert(toInsertRow(book))
      .select()
      .single<BookRow>();
    if (error) {
      throw error.code === UNIQUE_VIOLATION ? new DuplicateBookError() : error;
    }
    return toBook(data);
  }

  async setStatus(id: string, status: BookStatus): Promise<void> {
    const { error } = await this.client.from('books').update({ status }).eq('id', id);
    if (error) throw error;
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.client.from('books').delete().eq('id', id);
    if (error) throw error;
  }
}
