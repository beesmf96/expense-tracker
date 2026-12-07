---
plan: transactions-test-coverage
status: review
branch: feature/transactions-test-coverage
pr: '#30'
implemented: 2026-12-06
---

# Feature: Transactions page test coverage

## What & Why
The Transactions page is the core data view — users spend the most time here. It has the worst test coverage in the app (72% statements, 43% branches). The gaps are testable: i18n rendering, generated transaction badges, note display, and the swipe-to-change-month interaction. Closing these gaps reduces regression risk on the most critical user flow.

## Scope
- Add tests for **i18n** (Chinese locale renders `zh` labels)
- Add tests for **generated (recurring) transactions** — `freq-badge` renders
- Add tests for **transaction notes** — note text renders in `row-sub`
- Add tests for **swipe navigation** — `onTouchStart`/`onTouchEnd` triggers `changeMonth`
- Add tests for **MonthNav interaction** — clicking MonthNav's controls inside the rendered Transactions page changes `viewY`/`viewM`
- Add tests for **multiple categories** — correct color/icon per transaction

## Out of Scope
- Standalone MonthNav component tests / a separate `MonthNav.test.tsx` (interaction is covered only via the Transactions page)
- Recurring transaction generation logic (covered in `recurring.test.ts`)
- Touch event mocking edge cases (e.g. multi-touch, cancelled gestures)
- Auto-backup / Settings interactions

## Technical Approach

### i18n test
- Set `lang.value = 'zh'`, render with a category that has `zh` label
- Assert `getByText` matches the Chinese label

### Generated transaction badge
- Seed `txs.value` with a tx where `freq !== 'none'` and `isGenerated: true`
- Assert `.freq-badge` element exists in the row

### Note rendering
- Seed a tx with a non-empty `note` field
- Assert `.row-sub` contains the note text

### Swipe navigation
- Use `fireEvent.touchStart` / `fireEvent.touchEnd` with `clientX` values
- Verify `changeMonth` is called with the correct delta (left = +1, right = -1)
- Verify no call when `swipeNav.value` is `false`
- Verify no call when delta < 50px

### MonthNav interaction
- Render with `MonthNav` visible
- Click month picker → assert `viewY`/`viewM` signals change

### Multiple categories
- Seed multiple txs with different categories
- Assert each row has the correct icon emoji and color style

## Acceptance Criteria
- [ ] Transactions.tsx branch coverage ≥ 90%
- [ ] All new tests pass with `npm test`
- [ ] No new lint violations
- [ ] Full pipeline passes (build → tester → linter → meta → land)

## Edge Cases
- `swipeNav.value === false` — swipe events must be ignored
- Delta < 50px — must not trigger `changeMonth`
- `navigator.vibrate` may be undefined — must not throw
- Month boundary (December → January) — `changeMonth` handles the rollover, but we test the signal is called correctly, not the date math itself

## Open Questions
_None — resolved:_
- `navigator.vibrate`: stub it with `vi.fn()`; assert it IS called on a valid swipe and NOT called when the swipe is ignored (`swipeNav` false or delta < 50px). Also cover the undefined case (no throw). Restore the original in `afterEach`.
- MonthNav: test interaction through the rendered Transactions page only; no separate MonthNav test file.
