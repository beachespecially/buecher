import type { SupabaseClient } from '@supabase/supabase-js';
import type { Book, BookStatus, NewBook, ReadState } from '../domain/types';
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
  is_read: boolean;
  read_year: number | null;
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
    isRead: row.is_read,
    readYear: row.read_year,
    createdAt: row.created_at,
  };
}

/** `user_id` is not sent: the database fills it with `auth.uid()`, so it cannot be spoofed by the client. */
export function toInsertRow(book: NewBook): Omit<BookRow, 'id' | 'created_at' | 'is_read' | 'read_year'> {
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
    // The database rejects read books on the wishlist, so the read state is reset together with the status.
    const update = status === 'wishlist' ? { status, is_read: false, read_year: null } : { status };
    const { error } = await this.client.from('books').update(update).eq('id', id);
    if (error) throw error;
  }

  async setRead(id: string, { isRead, readYear }: ReadState): Promise<void> {
    const { error } = await this.client
      .from('books')
      .update({ is_read: isRead, read_year: isRead ? readYear : null })
      .eq('id', id);
    if (error) throw error;
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.client.from('books').delete().eq('id', id);
    if (error) throw error;
  }
}
