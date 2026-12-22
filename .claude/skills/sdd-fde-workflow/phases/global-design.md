# 4. Global design

**Goal:** set the look, layout and interaction rules that all features share.
**Needs:** `requirements.md`, `plan.md`
**Creates:** `docs/sdd/design.md`, `docs/sdd/layout.html`

## Steps

1. Look for an existing brand, design system or component library and use it. If there is none, ask for a direction.
2. List the screens the requirements call for, and how users move between them.
3. Write `design.md`, then build `layout.html` from it.
4. Check that `layout.html` renders and its navigation works. If no browser is available, say it wasn't checked visually.

If the product has no UI, say so and ask whether to cover the API or CLI conventions instead or skip the phase. Either way, write a `design.md` that says there is no UI, and leave out `layout.html`.

## design.md outline

- **Principles:** three at most
- **Screens:** name, purpose, IDs covered
- **Navigation:** the main flows
- **Tokens:** colour, type, spacing
- **Shared components:** with their states
- **Patterns:** loading, empty, error, success, forms, confirmations
- **Responsive and accessibility:** breakpoints, contrast, keyboard, focus
- **Open questions**

## layout.html rules

- One self-contained file that opens with a double-click: inline CSS and JS, no build step, no CDN.
- Shows the app shell and the main screens, using the tokens as CSS variables.
- Works at phone and desktop widths, with semantic HTML and visible focus.
- Uses sample data that is clearly fake. It is a mock-up, not production code.

**Done when:** every user-facing requirement has a screen and the two files agree, or `design.md` says there is no UI.
