import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import svelte from 'eslint-plugin-svelte'
import svelteParser from 'svelte-eslint-parser'
import { globalIgnores } from 'eslint/config'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scyllaRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * The ESLint configuration of a Scylla workspace: scylla-web itself, or a repo that mounts it as
 * a submodule. A host lints its own code only.
 */
export const scyllaEslintConfig = rootDir => {
  // `scylla` in a host repo, empty in scylla-web itself.
  const mountedAt = relative(rootDir, scyllaRoot).split('\\').join('/')

  return tseslint.config([
    // ── Ignored paths ────────────────────────────────────────────────────────────
    globalIgnores([
      'dist',
      // Auto-generated protobuf files: contain intentional `any` and @ts-nocheck
      'extensions/*/src/generated/**',
      // Lingui compiled message catalogs
      '**/locales/**',
      // v8 coverage output — the HTML reporter ships its own vendored scripts
      'coverage/**',
      // The first prototype of the extension layout, kept for reference. Not part of the workspace.
      'extension-poc/**',
      // The catalog of @scylla/ui: Storybook stories, in no tsconfig of the app. `svelte-check`
      // and the build of the catalog check them (`pnpm ui:catalog:build`).
      'catalog/**',
      ...(mountedAt ? [`${mountedAt}/**`] : []),
    ]),

    {
      files: ['**/*.ts'],
      extends: [
        js.configs.recommended,
        // Type-aware rules: catches floating promises, misused promises, etc.
        // Requires parserOptions.projectService below.
        tseslint.configs.recommendedTypeChecked,
      ],
      languageOptions: {
        ecmaVersion: 2020,
        globals: globals.browser,
        parserOptions: {
          // Automatically resolves the right tsconfig per file (v8+ feature).
          projectService: true,
          tsconfigRootDir: rootDir,
        },
      },
      rules: {
        // ── Unused code ───────────────────────────────────────────────────────────
        // Prefix with _ to intentionally suppress (e.g. `_unusedParam`).
        '@typescript-eslint/no-unused-vars': [
          'error',
          {
            args: 'all',
            argsIgnorePattern: '^_',
            varsIgnorePattern: '^_',
            caughtErrorsIgnorePattern: '^_',
          },
        ],

        // ── Async correctness ─────────────────────────────────────────────────────
        // Prevent fire-and-forget promises (very common source of silent bugs).
        '@typescript-eslint/no-floating-promises': 'error',
        // Prevent passing async callbacks where void is expected (e.g. onClick).
        '@typescript-eslint/no-misused-promises': [
          'error',
          { checksVoidReturn: { attributes: false } },
        ],

        // ── Import hygiene ────────────────────────────────────────────────────────
        // Enforce `import type` for type-only imports (required by verbatimModuleSyntax).
        '@typescript-eslint/consistent-type-imports': [
          'error',
          { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
        ],

        // ── Disable overly noisy "unsafe" rules ───────────────────────────────────
        // These fire heavily on anything that interacts with the generated protobuf
        // layer (which uses internal `any` types). Structural safety is enforced by
        // TypeScript strict mode in tsconfig instead.
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-return': 'off',
        // Enum comparisons between domain ↔ gRPC enums (same values, different types).
        '@typescript-eslint/no-unsafe-enum-comparison': 'off',
      },
    },

    // ── Tests ──────────────────────────────────────────────────────────────────────
    // `expect(repository.method)` reads a mock off an object and never calls it
    // unbound. `unbound-method` flags every such assertion, with no true positive.
    {
      files: ['**/*.test.ts'],
      rules: {
        '@typescript-eslint/unbound-method': 'off',
      },
    },

    // ── The Svelte query bindings come from @scylla/core-sdk ──────────────────────
    // `createQuery` from `@tanstack/svelte-query` reads its client from Svelte
    // context. The re-export in `@scylla/core-sdk` binds the app's client; the two
    // are indistinguishable at the call site, so the wrong import fails at runtime.
    {
      files: ['{apps,packages,sdks,extensions}/*/src/**/*.{ts,svelte}'],
      ignores: ['sdks/core-sdk/src/query/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                name: '@tanstack/svelte-query',
                message:
                  'Import createQuery / createMutation from @scylla/core-sdk — they carry the ' +
                  "app's QueryClient.",
              },
              {
                name: '@lucide/svelte/icons/trash',
                message: 'Use @lucide/svelte/icons/trash-2: the app has one delete icon.',
              },
            ],
          },
        ],
      },
    },

    // ── Svelte ────────────────────────────────────────────────────────────────────
    // `.svelte` files are invisible to `tsc -b`; `pnpm typecheck` runs svelte-check
    // after it for exactly that reason. Here we only need the parser and the
    // plugin's own rules.
    ...svelte.configs.recommended,
    // `.svelte` files skip type-aware linting on purpose: svelte-eslint-parser's
    // bridge to the TypeScript program is known to scale badly on large projects
    // (sveltejs/eslint-plugin-svelte#1084 — minutes per run, sometimes far worse,
    // versus seconds for plain `.ts`). `svelte-check` (run separately in
    // `typecheck`) covers their type correctness. `.svelte.ts` files also match the
    // `**/*.ts` block, so they keep the type-aware rules.
    //
    // Do not set `extraFileExtensions` here: with `projectService`, each change of
    // this list between two files reloads the TypeScript server. A full lint goes
    // from 30 s to 4 minutes, with the same messages.
    {
      // `.svelte.ts` (rune files, no template) still need this parser: runes
      // syntax (`$state`, `$derived`...) is not valid plain TypeScript.
      files: ['**/*.svelte', '**/*.svelte.ts'],
      plugins: { '@typescript-eslint': tseslint.plugin },
      languageOptions: {
        parser: svelteParser,
        globals: globals.browser,
        parserOptions: {
          parser: tseslint.parser,
          tsconfigRootDir: rootDir,
        },
      },
      rules: {
        '@typescript-eslint/consistent-type-imports': [
          'error',
          { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
        ],
      },
    },
  ])
}
