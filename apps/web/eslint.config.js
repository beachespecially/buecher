import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      'no-console': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      // innerHTML would allow XSS through titles from external book APIs; use the `h` helper instead.
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML', message: 'Use the `h` helper or textContent.' },
        { property: 'outerHTML', message: 'Use the `h` helper or textContent.' },
        { property: 'insertAdjacentHTML', message: 'Use the `h` helper or textContent.' },
      ],
    },
  },
);
