import type { Session, SupabaseClient } from '@supabase/supabase-js';

export interface AuthService {
  /** Calls `listener` with the current session right away and again whenever the user signs in or out. */
  onChange(listener: (session: Session | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  /** Returns `true` if the user must confirm the e-mail address before signing in. */
  signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }>;
  signOut(): Promise<void>;
}

/** An error whose message is already meant for the user. */
export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-Mail oder Passwort ist falsch.',
  email_not_confirmed: 'Bitte bestätige zuerst deine E-Mail-Adresse über den Link in der Bestätigungsmail.',
  user_already_exists: 'Für diese E-Mail-Adresse gibt es bereits ein Konto.',
  weak_password: 'Das Passwort ist zu schwach. Bitte wähle mindestens 8 Zeichen.',
  signup_disabled: 'Neue Registrierungen sind deaktiviert.',
  email_address_invalid: 'Die E-Mail-Adresse ist ungültig.',
  over_request_rate_limit: 'Zu viele Versuche. Bitte warte einen Moment.',
  over_email_send_rate_limit: 'Zu viele E-Mails angefordert. Bitte warte einen Moment.',
};

export function describeAuthError(error: { code?: string | undefined; message: string }): string {
  return (error.code && MESSAGES[error.code]) || 'Die Anmeldung ist fehlgeschlagen. Bitte versuche es erneut.';
}

export class SupabaseAuthService implements AuthService {
  constructor(private readonly client: SupabaseClient) {}

  onChange(listener: (session: Session | null) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => listener(session));
    return () => data.subscription.unsubscribe();
  }

  async signIn(email: string, password: string): Promise<void> {
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw new AuthError(describeAuthError(error));
  }

  async signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
    const { data, error } = await this.client.auth.signUp({ email, password });
    if (error) throw new AuthError(describeAuthError(error));
    return { needsConfirmation: data.session === null };
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) throw new AuthError(describeAuthError(error));
  }
}
