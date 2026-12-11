import js from '@eslint/js';
import importX from 'eslint-plugin-import-x';
import perfectionist from 'eslint-plugin-perfectionist';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist/', 'release/', 'node_modules/'] },

  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },

  // How imports are written and ordered (the user's standard; a copy is kept in MEMORY.md)
  {
    plugins: { 'import-x': importX, perfectionist },
    rules: {
      // Type imports get their own `import type { A }`, never mixed into a value import
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports', disallowTypeAnnotations: true },
      ],
      // No inline `import { a, type B }`: lift it to `import type { B }`
      'import-x/consistent-type-specifier-style': ['error', 'prefer-top-level'],

      'perfectionist/sort-imports': [
        'error',
        {
          type: 'alphabetical',
          order: 'asc',
          ignoreCase: true,
          // One blank line between groups, none inside a group
          newlinesBetween: 1,
          newlinesInside: 0,
          // Side-effect imports may move to their group
          sortSideEffects: true,
          // Path aliases: @/ ~/ # and the paths declared in tsconfig.json
          internalPattern: ['^@/.+', '^~/.+', '^#.+'],
          tsconfig: { rootDir: '.' },
          groups: [
            // 1. Type imports, always first and never mixed with value imports
            ['type-builtin', 'type-external'],
            ['type-tsconfig-path', 'type-internal'],
            'type-parent',
            ['type-sibling', 'type-index'],
            'type-import',

            // 2. Value imports
            ['side-effect', 'side-effect-style'],
            ['value-builtin', 'value-external'],
            ['value-tsconfig-path', 'value-internal'],
            'value-parent',
            ['value-sibling', 'value-index'],

            'ts-equals-import',
            'unknown',
          ],
        },
      ],
    },
  },

  // Last: turns off the rules Prettier handles and reports formatting as lint errors
  prettierRecommended,
);
