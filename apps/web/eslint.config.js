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
      // innerHTML would allow XSS through titles from external book APIs; use textContent instead.
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML', message: 'Use textContent or a template from index.html.' },
        { property: 'outerHTML', message: 'Use textContent or a template from index.html.' },
        { property: 'insertAdjacentHTML', message: 'Use textContent or a template from index.html.' },
      ],
    },
  },
);
