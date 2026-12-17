import type { AuthService } from './data/authService';
import type { BookRepository } from './data/bookRepository';
import type { BookSearching } from './domain/types';
import { createAuthScreen } from './ui/authScreen';
import { loadingMessage } from './ui/components';
import { createLibraryScreen } from './ui/libraryScreen';
import { instantiate } from './ui/template';

export interface AppDeps {
  auth: AuthService;
  repository: BookRepository;
  searchService: BookSearching;
}

/** Shows the login screen or the library depending on the auth state. */
export function mountApp(root: HTMLElement, { auth, repository, searchService }: AppDeps): void {
  let shownUserId: string | null | undefined;

  root.replaceChildren(loadingMessage('Lade …'));

  auth.onChange((session) => {
    const userId = session?.user.id ?? null;
    // Token refreshes emit the same session again; keep the current screen (and its state) in that case.
    if (userId === shownUserId) return;
    shownUserId = userId;

    root.replaceChildren(
      userId === null ? createAuthScreen(auth) : createLibraryScreen({ repository, searchService, auth }),
    );
  });
}

/** Explains how to configure the app when the Supabase settings are missing. */
export function showConfigError(root: HTMLElement): void {
  root.replaceChildren(instantiate('tpl-config-error'));
}
