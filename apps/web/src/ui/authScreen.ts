import type { AuthService } from '../data/authService';
import { describeError } from '../lib/describeError';
import { h } from './dom';
import { icon } from './icons';

/** Login and registration form (e-mail + password). Signing in is reported through `AuthService.onChange`. */
export function createAuthScreen(auth: AuthService): HTMLElement {
  let isRegistering = false;
  let isBusy = false;

  const email = h('input', {
    id: 'email',
    type: 'email',
    name: 'email',
    autocomplete: 'email',
    inputmode: 'email',
    required: true,
  });
  const password = h('input', {
    id: 'password',
    type: 'password',
    name: 'password',
    minlength: 8,
    required: true,
  });
  const message = h('p', { class: 'form-message', role: 'status' });
  const submit = h('button', { class: 'button primary', type: 'submit' });
  const toggle = h('button', { class: 'button link', type: 'button' });
  const heading = h('h1', {});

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

  const handleSubmit = async (event: Event) => {
    event.preventDefault();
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
  };

  toggle.addEventListener('click', () => {
    isRegistering = !isRegistering;
    showMessage('', false);
    render();
  });

  const form = h(
    'form',
    { class: 'auth-form', onsubmit: (event) => void handleSubmit(event) },
    h('label', { for: 'email' }, 'E-Mail'),
    email,
    h('label', { for: 'password' }, 'Passwort'),
    password,
    message,
    submit,
    toggle,
  );

  render();
  return h(
    'main',
    { class: 'auth-screen' },
    h('div', { class: 'auth-brand', 'aria-hidden': true }, icon('library')),
    heading,
    form,
  );
}
