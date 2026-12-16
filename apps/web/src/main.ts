import './styles.css';
import { mountApp, showConfigError } from './app';
import { loadConfig } from './config';
import { SupabaseAuthService } from './data/authService';
import { SupabaseBookRepository } from './data/supabaseBookRepository';
import { createSupabaseClient } from './data/supabaseClient';
import { DnbService } from './services/dnbService';
import { FallbackBookSearchService } from './services/fallbackBookSearchService';
import { OpenLibraryService } from './services/openLibraryService';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app element');

const config = loadConfig();
if (!config) {
  showConfigError(root);
} else {
  const client = createSupabaseClient(config);
  mountApp(root, {
    auth: new SupabaseAuthService(client),
    repository: new SupabaseBookRepository(client),
    // German books come from the DNB; Open Library covers everything else.
    searchService: new FallbackBookSearchService(new DnbService(), new OpenLibraryService()),
  });
}
