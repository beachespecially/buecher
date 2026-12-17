-- Read status of a book: only books in the library ("owned") can be read; the year is optional.
alter table public.books
  add column is_read boolean not null default false,
  add column read_year integer check (read_year between 1900 and 2100),
  add constraint books_read_year_requires_read check (is_read or read_year is null),
  add constraint books_read_only_when_owned check (status = 'owned' or (not is_read and read_year is null));
