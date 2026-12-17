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
  is_read: false,
  read_year: null,
  created_at: '2026-01-01T00:00:00Z',
};

describe('book mapping', () => {
  it('maps a database row to a book and back to an insert row without user_id', () => {
    const book = toBook({ ...row, status: 'owned', is_read: true, read_year: 2024 });

    expect(book).toMatchObject({
      publishYear: 2004,
      coverUrl: 'https://example.com/c.jpg',
      externalId: 'dnb:333',
      isRead: true,
      readYear: 2024,
    });

    const { id, createdAt, ...newBook } = book;
    void id;
    void createdAt;
    const insertRow = toInsertRow(newBook);
    expect(insertRow).not.toHaveProperty('user_id');
    // New books always start unread; the database defaults apply.
    expect(insertRow).not.toHaveProperty('is_read');
    expect(insertRow).toMatchObject({ publish_year: 2004, cover_url: 'https://example.com/c.jpg', status: 'owned' });
  });
});

describe('SupabaseBookRepository updates', () => {
  const recordingClient = () => {
    const updates: unknown[] = [];
    const client = {
      from: () => ({ update: (values: unknown) => (updates.push(values), { eq: async () => ({ error: null }) }) }),
    } as unknown as SupabaseClient;
    return { updates, repository: new SupabaseBookRepository(client) };
  };

  it('resets the read state when moving a book to the wishlist', async () => {
    const { updates, repository } = recordingClient();
    await repository.setStatus('1', 'wishlist');
    await repository.setStatus('1', 'owned');
    expect(updates).toEqual([{ status: 'wishlist', is_read: false, read_year: null }, { status: 'owned' }]);
  });

  it('never stores a year for unread books', async () => {
    const { updates, repository } = recordingClient();
    await repository.setRead('1', { isRead: true, readYear: 2024 });
    await repository.setRead('1', { isRead: false, readYear: 2024 });
    expect(updates).toEqual([
      { is_read: true, read_year: 2024 },
      { is_read: false, read_year: null },
    ]);
  });
});

describe('SupabaseBookRepository.add', () => {
  const clientFailingWith = (code: string) =>
    ({
      from: () => ({
        insert: () => ({ select: () => ({ single: async () => ({ data: null, error: { code, message: 'x' } }) }) }),
      }),
    }) as unknown as SupabaseClient;

  const { id, created_at, is_read, read_year, ...insertable } = row;
  void id;
  void created_at;
  void is_read;
  void read_year;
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
