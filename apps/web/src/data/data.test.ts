import { describe, expect, it } from 'vitest';
import { DuplicateBookError } from './bookRepository';
import { SupabaseBookRepository, toBook, toInsertRow, type BookRow } from './supabaseBookRepository';
import { loadConfig } from '../config';
import type { SupabaseClient } from '@supabase/supabase-js';

const row: BookRow = {
  id: 'abc',
  title: 'Der Schwarm',
  authors: ['Frank Schätzing'],
  isbn: '9783462033748',
  publisher: 'Fischer',
  publish_year: 2004,
  cover_url: 'https://example.com/c.jpg',
  external_id: 'dnb:333',
  status: 'wishlist',
  created_at: '2026-01-01T00:00:00Z',
};

describe('book mapping', () => {
  it('maps a database row to a book and back to an insert row without user_id', () => {
    const book = toBook(row);

    expect(book).toMatchObject({ publishYear: 2004, coverUrl: 'https://example.com/c.jpg', externalId: 'dnb:333' });

    const { id, createdAt, ...newBook } = book;
    void id;
    void createdAt;
    const insertRow = toInsertRow(newBook);
    expect(insertRow).not.toHaveProperty('user_id');
    expect(insertRow).toMatchObject({ publish_year: 2004, cover_url: 'https://example.com/c.jpg', status: 'wishlist' });
  });
});

describe('SupabaseBookRepository.add', () => {
  const clientFailingWith = (code: string) =>
    ({
      from: () => ({
        insert: () => ({ select: () => ({ single: async () => ({ data: null, error: { code, message: 'x' } }) }) }),
      }),
    }) as unknown as SupabaseClient;

  const { id, created_at, ...insertable } = row;
  void id;
  void created_at;
  const newBook = {
    title: insertable.title,
    authors: insertable.authors,
    isbn: insertable.isbn,
    publisher: insertable.publisher,
    publishYear: insertable.publish_year,
    coverUrl: insertable.cover_url,
    externalId: insertable.external_id,
    status: insertable.status,
  };

  it('turns unique violations into DuplicateBookError', async () => {
    await expect(new SupabaseBookRepository(clientFailingWith('23505')).add(newBook)).rejects.toBeInstanceOf(
      DuplicateBookError,
    );
  });

  it('rethrows other errors', async () => {
    await expect(new SupabaseBookRepository(clientFailingWith('42501')).add(newBook)).rejects.toMatchObject({
      code: '42501',
    });
  });
});

describe('loadConfig', () => {
  it('requires both values and a secure URL', () => {
    expect(loadConfig({})).toBeNull();
    expect(loadConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull();
    expect(loadConfig({ VITE_SUPABASE_URL: 'http://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' })).toBeNull();
    expect(loadConfig({ VITE_SUPABASE_URL: 'not a url', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' })).toBeNull();
  });

  it('strips paths from the URL', () => {
    expect(
      loadConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co/rest/v1/', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' })?.supabaseUrl,
    ).toBe('https://x.supabase.co');
  });

  it('accepts https URLs and local http URLs', () => {
    expect(loadConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' })).toEqual({
      supabaseUrl: 'https://x.supabase.co',
      supabasePublishableKey: 'k',
    });
    expect(loadConfig({ VITE_SUPABASE_URL: 'http://127.0.0.1:54321', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' })).not.toBeNull();
  });
});
