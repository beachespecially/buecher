import type { AuthService } from '../data/authService';
import { describeError } from '../lib/describeError';
import { instantiate, ref } from './template';

/** Login and registration form (e-mail + password). Signing in is reported through `AuthService.onChange`. */
export function createAuthScreen(auth: AuthService): HTMLElement {
  const screen = instantiate('tpl-auth-screen');
  const heading = ref(screen, 'heading');
  const form = ref<HTMLFormElement>(screen, 'form');
  const email = ref<HTMLInputElement>(screen, 'email');
  const password = ref<HTMLInputElement>(screen, 'password');
  const message = ref(screen, 'message');
  const submit = ref<HTMLButtonElement>(screen, 'submit');
  const toggle = ref<HTMLButtonElement>(screen, 'toggle');

  let isRegistering = false;
  let isBusy = false;

  const render = () => {
    heading.textContent = isRegistering ? 'Konto erstellen' : 'Anmelden';
    submit.textContent = isRegistering ? 'Registrieren' : 'Anmelden';
    toggle.textContent = isRegistering ? 'Ich habe schon ein Konto' : 'Neues Konto erstellen';
    password.setAttribute('autocomplete', isRegistering ? 'new-password' : 'current-password');
    submit.disabled = isBusy;
  };

  const showMessage = (text: string, isError: boolean) => {
    message.textContent = text;
    message.className = isError ? 'form-message error' : 'form-message';
    message.setAttribute('role', isError ? 'alert' : 'status');
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void (async () => {
      isBusy = true;
      showMessage('', false);
      render();
      try {
        if (isRegistering) {
          const { needsConfirmation } = await auth.signUp(email.value.trim(), password.value);
          if (needsConfirmation) {
            showMessage('Fast geschafft! Bitte bestätige deine E-Mail-Adresse über den Link in der Mail.', false);
          }
        } else {
          await auth.signIn(email.value.trim(), password.value);
        }
      } catch (error) {
        showMessage(describeError(error), true);
      } finally {
        isBusy = false;
        render();
      }
    })();
  });

  toggle.addEventListener('click', () => {
    isRegistering = !isRegistering;
    showMessage('', false);
    render();
  });

  render();
  return screen;
}
