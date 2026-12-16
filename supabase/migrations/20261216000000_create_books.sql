-- Books of a user: either owned ("owned") or on the wishlist ("wishlist").
create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 500),
  authors text[] not null default '{}',
  isbn text check (isbn ~ '^[0-9]{13}$'),
  publisher text,
  publish_year integer check (publish_year between 0 and 3000),
  cover_url text check (cover_url ~ '^https://'),
  external_id text,
  status text not null check (status in ('owned', 'wishlist')),
  created_at timestamptz not null default now()
);

-- A user can own a book only once, whether it is identified by ISBN or by the provider's id.
create unique index books_user_isbn_key on public.books (user_id, isbn) where isbn is not null;
create unique index books_user_external_id_key on public.books (user_id, external_id) where external_id is not null;
create index books_user_status_created_idx on public.books (user_id, status, created_at desc);

alter table public.books enable row level security;

create policy "Users can read their own books"
  on public.books for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add books for themselves"
  on public.books for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own books"
  on public.books for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own books"
  on public.books for delete to authenticated
  using ((select auth.uid()) = user_id);
