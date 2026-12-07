---
plan: fix-tsc-errors
status: review
branch: feature/fix-tsc-errors
pr: '#32'
implemented: 2026-12-07
---

# Feature: Zero TypeScript errors + typecheck gate

## What & Why
`npx tsc --noEmit` reports 28 errors on main (Dec 2026). `npm run build` is plain `vite build`, which strips types without checking them, so these errors have built up unnoticed and `strict` / `noUnused*` are not enforced in practice. Fixing them and adding a typecheck gate turns the TypeScript settings in CLAUDE.md into a real check.

## Scope
The 28 errors fall into five groups:

1. **Missing File System Access API types (4 errors):** `queryPermission` and `requestPermission` do not exist on `FileSystemDirectoryHandle` (`src/db/queries.ts:10,28,49`), and `showDirectoryPicker` does not exist on `Window` (`src/pages/Settings.tsx:72`).
2. **`makeCat()` called with no args (15 errors, TS2554):** in `exportHelpers.test.ts`, `txHelpers.test.ts`, `CatBreakdownModal.test.tsx`, `Home.test.tsx` and `Search.test.tsx`. The cause is `makeCat(overrides: Partial<Category>)` in `src/test-utils/setup.ts`, which has no default value.
3. **`ctx` possibly undefined (7 errors, TS18048):** in `txHelpers.test.ts`, `ManageCats.test.tsx` and `Settings.test.tsx`. These come from destructuring `vi.mocked(openM).mock.calls[0]`, whose second item is optional.
4. **Unsafe cast (1 error, TS2352):** `importHelpers.test.ts:80` casts `Transaction` to `Record<string, unknown>`.
5. **Unused `CATS` (1 error, TS6133):** in `src/data/cats.ts:5`. See Open Questions.

The plan also adds a typecheck gate. See Open Questions.

## Out of Scope
- Changing any runtime behaviour, or File System Access logic beyond its types.
- Adding a CI workflow.
- Loosening `tsconfig` (`skipLibCheck`, turning off `strict` or `noUnused*`, `// @ts-ignore`, `// @ts-expect-error`). Fixes must be real fixes.

## Technical Approach
1. **FS Access types:** add an ambient declaration file `src/types/fs-access.d.ts`. It declares `queryPermission` and `requestPermission` on `FileSystemHandle` (both take `{ mode?: 'read' | 'readwrite' }` and return `Promise<PermissionState>`), and `showDirectoryPicker` as optional on `Window`. Do not add a new dependency. Check that `tsconfig` `include` picks the file up, and that `'showDirectoryPicker' in window` still narrows correctly.
2. **`makeCat`:** change the signature to `makeCat(overrides: Partial<Category> = {})`. That one change fixes all 15 errors. Do not edit each call site. Check whether `makeTx` has the same problem and fix it the same way.
3. **`ctx`:** in each test, assert that it is defined before use, either with `expect(ctx).toBeDefined()` plus a non-null `ctx!`, or by destructuring with a typed default. Pick one pattern and use it in all three files.
4. **Cast:** change it to `as unknown as Record<string, unknown>`, or better, type the read through `Transaction` so no cast is needed.
5. **`CATS`:** follow the answer to Open Question 1.
6. **Gate:** follow the answer to Open Question 2. Update the "Tests" section of CLAUDE.md, which currently says tsc "is not yet a gate", and update the "pre-existing tsc errors" notes in `.claude/agents/{coder,tester,linter}.md`, so they say tsc must stay at 0 errors.

## Acceptance Criteria
- [ ] `npx tsc --noEmit` reports 0 errors.
- [ ] No `@ts-ignore`, `@ts-expect-error`, `any`, or `tsconfig` loosening is added.
- [ ] `npx vitest run` passes every test (277 or more).
- [ ] `npm run build` succeeds.
- [ ] The typecheck gate is wired in as decided in Open Question 2, and CLAUDE.md and the agent files are updated to match.

## Edge Cases
- The ambient FS Access types must not clash with `lib.dom.d.ts` declarations already in TS 6. If TS 6 already declares `FileSystemHandle` without these methods, extend the interface by declaration merging. Do not redeclare it.
- After `makeCat` gets a default, check that no test relied on the missing argument causing a type error on purpose.
- `CATS` is referenced in CLAUDE.md ("private unexported seed list"). Update that line whichever way Open Question 1 goes.

## Open Questions
_None — resolved by user (2026-12-07):_
1. **`CATS`: delete it.** Remove the unused seed list from `src/data/cats.ts` (and the now-unused `Category` import if nothing else uses it). Update the `cats.ts` line in CLAUDE.md's folder map so it no longer mentions `CATS`, and the "Category system" section bullets that mention `CATS`.
2. **Gate: as recommended.** Add `"typecheck": "tsc --noEmit"` and change `"build"` to `"tsc --noEmit && vite build"`, so type errors fail the build.
