import { builtinModules } from 'node:module';
import { defineConfig } from 'oxlint';

export default defineConfig({
  plugins: ['typescript', 'react'],
  categories: { correctness: 'error' },
  env: { browser: true },
  options: { reportUnusedDisableDirectives: 'warn' },
  overrides: [
    {
      files: ['server/mcp/ui/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}'],
      rules: {
        'no-redeclare': ['error', { builtinGlobals: false }],
        'react-hooks/rules-of-hooks': 'error',
        'react-hooks/exhaustive-deps': 'warn',
        'no-restricted-globals': ['error', 'process', 'Buffer', '__dirname', '__filename'],
        'no-restricted-imports': [
          'error',
          {
            paths: [
              ...new Set(
                builtinModules.flatMap((name) => [name, `node:${name.replace(/^node:/, '')}`]),
              ),
            ],
            patterns: ['@client/*', '@server/*', '@/*', '**/client/**'],
          },
        ],
      },
    },
  ],
});
