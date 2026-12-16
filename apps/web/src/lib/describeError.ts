import { AuthError } from '../data/authService';
import { DuplicateBookError } from '../data/bookRepository';
import { BookSearchError } from '../domain/types';

/** Turns any thrown value into a message that can be shown to the user (German). */
export function describeError(error: unknown): string {
  if (error instanceof BookSearchError || error instanceof DuplicateBookError || error instanceof AuthError) {
    return error.message;
  }
  // `fetch` rejects with a TypeError when the network is unreachable.
  if (error instanceof TypeError) {
    return 'Der Server ist nicht erreichbar. Bitte prüfe deine Internetverbindung und versuche es erneut.';
  }
  return 'Es ist ein unerwarteter Fehler aufgetreten. Bitte versuche es erneut.';
}
