import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
      // FastAPI `detail` can be an array or object; rendering it crashes React.
      'no-restricted-syntax': ['error', {
        selector: "MemberExpression[property.name='detail'][object.property.name='data'][object.object.property.name='response']",
        message: 'Use errorDetail(err) from @/lib/errorDetail (or translateError) instead of reading response.data.detail.',
      }],
    },
  },
  {
    // Helpers that parse the structured detail on purpose
    files: ['src/lib/errorDetail.js', 'src/lib/fieldErrors.js', '**/*.{test,spec}.{js,jsx}'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // Vitest globals for test files
    files: ['**/*.{test,spec}.{js,jsx}', 'src/test/**/*.{js,jsx}'],
    languageOptions: {
      globals: {
        ...globals.browser,
        describe: 'readonly',
        it: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
        vi: 'readonly',
      },
    },
  },
])
