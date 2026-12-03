# Turni

Weekly shift planner for a small café: who works when, how many hours, what it costs, and what needs fixing before the rota goes up on the wall.

**[Open the app](https://matteo-caridi.github.io/turni/)**

The café, "Caffè Alfieri" in Turin, and its seven people are made up. The interface is in Italian, like the people who would use it.

## What it does

- **Week view**: one row per person, one column per day, hours against the contract at the end of each row. Move between weeks; today is marked.
- **Checks while you plan**: overlapping shifts, less than 11 hours of rest between two shifts (the minimum in Italian law, D.Lgs. 66/2003), shifts on a day off or a holiday, weekly hours over the contract. Each problem is listed above the grid and links to the shift.
- **Move shifts** by dragging them, or with the keyboard: select a shift and press Alt + arrows to move it by a day or to another person. Every move is announced to screen readers.
- **Add, edit, delete** in a dialog with plain validation (start and end can't match, no shift over 12 hours, overnight shifts understood). Deleting offers Undo.
- **Copy last week** in one click, with Undo.
- **Summary**: planned hours, estimated cost, number of shifts, problems left.
- **Export** the week as CSV (semicolon-separated, opens in Excel in Italian) or print it.
- Light and dark theme from the system. The plan is saved in the browser.

## How it's built

- React 19, TypeScript in strict mode, Vite.
- The rules live in `src/domain` as plain functions with no React in them: `findConflicts(schedule, week)` returns every problem in a week, `describeConflict` turns one into a sentence. That's the part with the most tests.
- State is a single reducer (`src/state/schedule.ts`): add, update, move, remove, restore, copy week. Undo is just the previous state or the removed shift dispatched back.
- Drag and drop with dnd-kit, using the pointer only; the keyboard path is my own (Alt + arrows) because a grid of days and people maps naturally to arrow keys.
- The grid is a real `<table>` with row and column headers, so screen readers can tell where a shift sits.
- The dialog is the native `<dialog>`: focus trap and Escape come from the browser; focus goes back to where it was on close.
- Design tokens in two layers in `src/styles.css`: primitives (paper, ink, basil, amber, brick, night) and semantic tokens (canvas, surface, text, accent, warning, danger). Components only use the semantic ones; dark mode remaps that layer alone.
- Overtime is a property of the week, not of a shift, so it shows in the hours column and the list instead of turning every shift red.

## Development

```bash
npm ci
npm run dev       # http://localhost:5173/turni/
npm test          # Vitest + Testing Library
npm run lint      # oxlint and Prettier
npm run build
```

GitHub Actions runs lint, tests and build on every push and deploys `main` to GitHub Pages.

## Next

- Add days off and holidays from the interface (today they come from the demo data).
- Single-day view for phones.
- End-to-end tests with Playwright and axe.
