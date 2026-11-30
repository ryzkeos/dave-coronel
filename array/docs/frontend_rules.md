# Frontend Rules and UI Logic (General)

Rules for any website or web app. Each rule comes from a real mistake or rework. Read it fully before writing code, and run the checklist at the end before reporting.

## 1. Working Style

- Replies are short, clear, professional. No em dashes. Avoid deep or uncommon words. Copyable commands are lowercase.
- Start with one sentence saying what you will do. Keep a task list. The last task is always checking the work.
- If the request is clear, start. If it is ambiguous, pick the simplest reading and state it in the final reply.
- One request item gives one visible change. Do not add features nobody asked for.
- Wording matters. "Its own wrapper" means each item gets a box, not one box around all. "Span the width" means fill the parent. "Justify" means equal space across the row. Re-read the sentence before building.
- Final report: what changed per area, what was and was not verified, one line on any interpretation. Do not recap steps. Never claim a check you did not run.

## 2. Process Rules

- Before editing, find every place the thing is used (grep). A change to one control type applies to all of them (all tables, all selects, all date inputs, all button rows), not just the page that was mentioned.
- Prefer a shared component over page level CSS. Fix it once, in the component, so every page follows.
- Edit with small, specific patterns. Never use greedy multi-line regex across files. After a bulk edit run `git diff --stat` and the typecheck.
- One logical change per commit. Run tests, typecheck and build before every PR.
- Update the docs and README when behavior or structure changes.

## 3. Stack and Structure

- React + TypeScript + Vite. Tests with vitest, testing-library and jsdom.
- Names: files, folders, variables, functions `snake_case`. Constants `UPPER_SNAKE_CASE`. Components and classes `PascalCase`. Hooks `use_*`.
- Folders: `pages` (one file per route), `components/{common,navigation,feature}`, `layouts`, `services`, `state`, `shared/{hooks,utils,constants}`, `styles`, `types`, `config`.
- All network calls go through one `api_service`. It turns every failure into one error type with a friendly message. Never show raw backend text, stack traces or codes to users.
- Pages never call `fetch` directly. Use one data hook with states: loading, error, success.
- Keep the API base in one place with an env override. In dev, proxy `/api` so cookies stay same origin.

## 4. Design Tokens and Themes

- All colors, spacing, radius, borders, shadows, type sizes, control height and touch target are CSS variables in one tokens file. Components use tokens only. No raw repeated colors.
- Light and dark themes both work. A component never assumes a background.
- Controls that sit side by side use the same height token (for example `--control_height`).
- Semantic colors (success, warning, danger, info) mean the same thing everywhere. Never use color alone for status. Tags carry text.
- Respect `prefers-reduced-motion`. Fall back to static or ellipsis.
- Every interactive element has a visible focus ring. Touch targets are at least 44px.
- Layer order is a short list of z-index tokens (sticky header, menu, modal, toast, picker layer). Floating layers rendered in a portal sit above modals.

## 5. UI Text Rules

- Title Case for headers, labels, placeholders, buttons, menu items, table headers, badges, toasts, and any phrase or one to two sentences. This includes backend messages and seed data shown in the UI.
- Sentence case for longer text.
- Minor words stay lowercase in Title Case (to, of, for, and, or, a, the, at, in, on, by, with) except at the start. Phrasal verbs are capitalized (Log In, Sign Up, Check In).
- Do not change user data, codes, emails, ticket numbers.
- Never show `undefined`, `null`, `[object Object]`, or a raw slug. Missing values show a placeholder or are hidden.
- The app name is written exactly as the user gave it, everywhere.

## 6. Native Controls Are Replaced

- No native dialogs (`alert`, `confirm`, `prompt`). Use one custom system: Modal, Toast, Confirm.
- Selects: custom chevron icon, native arrow hidden in every browser (`appearance:none`, `-webkit-appearance:none`, `-moz-appearance:none`, `::-ms-expand {display:none}`). The native option list may stay, say so in the report.
- Dates: a custom date field with a calendar icon and a calendar layer in a portal. Never `type="date"`, `time`, `month`, `datetime-local`. Value is `YYYY-MM-DD`. The input is read only, the layer supports arrow keys, Page Up and Down, Home and End, Escape, Today, Clear, min and max days disabled. Use UTC date math so time zones never shift a day. The layer flips above the field when there is no room below and stays inside the viewport.
- Hide browser extras in global CSS: date indicator, number spinners, search cancel button, `::-ms-reveal`, `::-ms-clear`, autofill buttons.
- Icon buttons for reveal password, help, clear, search, filter, calendar are custom icons from one `Icon` component. Icon-only buttons need `aria-label` and a `title`.
- One icon set, one component, named paths. Add missing icons there. Never paste ad hoc SVG into pages.
- Custom menus and pickers need keyboard support: arrows, Home, End, Escape (closes and returns focus), outside click closes, correct `aria-haspopup`, `aria-expanded`, roles.
- Keys handled inside a picker inside a modal must stop propagation so the modal does not close or steal focus.

## 7. Forms

- Floating label: inline at rest, on focus or value it floats up, left aligned, smaller, centered on the top border line with the form background so it breaks the border. Selects and date fields keep the label floated when they always show a value.
- Reserve a fixed height slot under each field for the error. Errors appear there so nothing moves. No permanent help text under fields. Use a help icon that opens a dialog.
- Fields with icons (eye, help, calendar, chevron) reserve right padding for them. Icons sit vertically centered on the input.
- Errors are linked with `aria-describedby`, and `aria-invalid` is set.
- Inline errors for fields, toasts for short non-field errors, modals only for decisions. Keep user input after a failed submit.
- Async buttons show a loading state and ignore double clicks.
- Side by side controls (promo input and Apply, search input and button) share the same height from one token. Remove the field's outer margin, align to the top (`align-items:start`) because the field owns an error slot, and verify by measuring.
- Filter panels: flex wrap grid (`flex:1 1 11rem`) so one field fills the row, two split, three split, and the last row stretches. Apply and Clear are right aligned.
- File uploads: hidden input opened by a button, raw body upload, server checks type, size and magic bytes, client checks only to save a trip. Show a circle image with initials fallback. Switch labels between Upload and Change, show Remove only when a file exists.

## 8. Layout and Balance Logic

Apply these by default.

1. Minimal look: quiet borders and backgrounds. List rows are one line with a bottom border, not boxed cards, unless a box is asked for.
2. One line rows: `display:flex; justify-content:space-between; flex-wrap:nowrap`, cells `min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap`. Give the row a minimum readable width and let its wrapper scroll sideways. The page never scrolls sideways.
3. Title left, actions right, vertically centered on one row.
4. A status tag sits right next to the title or number it describes, never on its own line.
5. Section headers share one pattern: heading left, note or tag right.
6. Primary actions are right aligned. Form cards inside narrow containers may span the full width.
7. Equal things share space evenly with `flex:1 1 <basis>`: filters, legends, export buttons, admin nav items, modal footers. Alone in a row means full width.
8. Buttons that are alone on a row on phones span the row. Two split it evenly. Check every button group in the app for this, not only the one mentioned.
9. Two column cards are equal width and equal height (`grid-template-columns:1fr 1fr; align-items:stretch`) and stack on small screens.
10. Wide pages may center a column using a percentage width (for example 80%) and use full width on phones.
11. Items that look level must be level. Compare `top`, `height`, `bottom` from `getBoundingClientRect()`. Do not trust the eye.
12. Long values that must stay on one line slide: slide to the end, pause, slide back, pause, repeat. Only when they exceed the box. Disable under reduced motion.
13. Header rows never wrap. On phones shorten labels with a long and short span pair, keep the full label in `aria-label`. Truncate the brand text, hide the user name, keep avatar and chevron.
14. Cards that hold a key figure and its details align the figure vertically to the middle of the details (for example a QR code beside two rows of facts).
15. Do not wrap a whole group in one box when each item needs a box. Do not give each item a box when the group needs one.

## 9. Tables

- Every table is inside a wrapper with `overflow:auto`, max width and max height, `role="region"`, an accessible name and keyboard focus. The wrapper scrolls, not the page.
- Alignment is automatic per column. Center a column when all body cells are short (20 characters or less) or are numbers, dates, tags, icons or buttons. Otherwise left align. Header and cells share the alignment. Numbers keep a consistent format.
- Long text truncates with ellipsis and a `title` or detail view.
- Row buttons are icon buttons with `aria-label`. The action column header is always "Actions". Destructive icons use the danger color. A disabled icon is dimmed and explains why in `title`.
- Loading and empty states replace the table. They are not rows. Use skeletons that match the final structure.

## 10. Header, Menus, Navigation

- Header right side is one row: icon links, theme toggle, profile block. Profile block has avatar (picture or initials), name, chevron down, only a left divider line, no background.
- The profile menu opens below the block and holds Home, Profile, role pages, Log Out. It is a real menu with keyboard support.
- Admin or tab navigation spans the parent width, items equal and centered, scrolls sideways if the items do not fit their minimum width.
- Visitors see no app header on landing and auth pages.
- Favicon is the app logo.
- When a flow needs a back and a next button: back left or right as the layout rule says, both on one row, split evenly on phones, short labels on phones.

## 11. States and Feedback

- Every async view has four states: loading (skeleton), error (with retry), empty (icon, title, hint), data. Never show empty before the first request finishes.
- No layout shift while loading. Reserve space.
- Toasts for success and short errors. Auto close, accessible live region.
- Disable actions that are not allowed and say why. The server decides the rule (for example `can_cancel`) and sends a flag. The client does not guess business rules.
- Format dates, numbers, currency and percent in one place. Dates from the server are parsed and shown in the right time zone. Plain calendar dates are handled as UTC parts.

## 12. Responsive Rules

- Mobile first. No fixed widths for main layouts. Use flex, grid, `minmax`, `clamp`, percentages, `rem`.
- Add a breakpoint only when the layout truly needs one. Typical: 40rem for phones, 48 to 56rem for two column layouts.
- Layout changes use CSS, not JS. Do not build two versions of one component.
- Check every changed page at 1100px and 390px, and also once at about 320px and one tablet width.
- On phones: modal footers split the width, pager buttons split the width, header buttons fill the row, export buttons fill the row, field rows go to one or two columns.
- Media scales inside its container. QR codes and images center on phones and fill the width when asked.

## 13. Accessibility

- Semantic HTML first. Lists stay lists (`ul` and `li`, remove bullets with a class). Do not put a role on `li`.
- Custom controls get roles, names and states.
- Modals: trap focus, make the page `inert`, count nested dialogs (ref count) so closing one does not unlock the page, return focus on close.
- Labels on every input. Errors linked to inputs. Contrast is enough in both themes.
- Selects, pickers and menus work with keyboard only.

## 14. Performance

- Lazy load big pages. Debounce search. Paginate big lists. Optimize images. Do not re-render without reason.

## 15. Security (Frontend Side)

- The frontend never enforces security. Hidden buttons are not protection. The backend checks roles.
- No secrets in the bundle, URLs or browser storage. Cookies are HttpOnly.
- Never render untrusted HTML. Treat server data as untrusted. Private images are served only to the owner and versioned in the URL so updates show.
- Only allow safe upload types (no SVG). Server checks magic bytes and size.

## 16. Testing and Verification

- Test behavior by role and accessible name, not markup. Update tests when text or structure changes on purpose.
- Mock API by `"METHOD /path?exact_query"`. If a service builds the query in a new order, update the mocks.
- Add tests for each new component, rule, empty state, error state and keyboard behavior.
- Visual check with headless chromium: mock auth and data routes, start the dev server in the background, take screenshots at desktop and phone width, kill the server after. Use `getBoundingClientRect()` for alignment. Open hidden panels (filters, menus, pickers) before screenshots. If a screenshot is blank or a 404 page, fix the script (route, auth mock, wait time) and retry before judging the UI.
- Before reporting: tests, typecheck, build, screenshots viewed. State what was not verified.

## 17. Mistakes To Avoid

- Fixing one page when the rule applies app wide. Always grep for every usage.
- Greedy regex edits that rewrote the wrong files.
- Using native date, number, search or select visuals. Hide them in all browsers and use custom icons.
- A picker cut off by a modal or table. Render layers in a portal with a high z-index.
- A nested dialog that unlocked the page too early.
- Errors that push fields down. Reserve an error slot.
- Side by side controls of different heights. Use one height token and measure.
- Buttons that do not span the row on phones when alone.
- Wrapped headers on phones.
- A legend or list wrapped in one box when each item needed its own.
- Gradient text with clipped descenders. Add bottom padding.
- Tags placed on a new line instead of next to the title.
- Mocks that no longer match query order.
- Items a few pixels off. Measure instead of looking.
- Time zone shifts on plain dates. Use UTC parts.
- Showing raw server errors or `undefined`.
- Guessing business rules in the client.
- Claiming checks that were not run.
- Treating a blocked tool (proxy, permissions) as a failure. Report it and use the working alternative.

## 18. New Project Checklist

1. Create the project root and only the folders the app needs.
2. Tokens first: colors (light and dark), spacing, radius, type, control height, touch target, z-index layers.
3. Build common components before pages: Button, IconButton, Icon, TextField, SelectField, DateField, Modal, Confirm, Toast, TableWrapper, Skeleton, EmptyState, ErrorState, Marquee, ResponsiveLabel, Menu, Avatar.
4. Add global CSS that hides native control parts.
5. Set up the API service, error type, data hook and auth state.
6. Build pages with all four data states, Title Case text and the balance rules.
7. Check every page at 1100px and 390px, light and dark.
8. Run tests, typecheck, build. Fix, then report with what was and was not checked.
9. Write the README: install, usage, ports, other device access, version history from v0.1.

## 19. Screen Fit Rules (Added After Review)

These came from a review of a calendar app. Apply them to every app screen.

1. The app fits the screen. Set `html, body, #root` to the full height (`100dvh`), `body { overflow: hidden }`, header as a fixed height flex item, and the body area as `flex: 1; min-height: 0`. The window never scrolls.
2. Every panel knows its height. A panel gets a share of its parent (`grid-template-rows: minmax(0, 3fr) minmax(0, 2fr)`), has `min-height: 0`, and scrolls inside itself (`overflow: auto`) when its content is bigger. Without `min-height: 0` on every flex or grid parent in the chain, the child grows past the screen.
3. The side navigation stretches to the full height of the body area and scrolls inside itself. It is not a short floating box.
4. The page area (`main`) is the one place that scrolls when a page is long (Settings, Upcoming). Wide content scrolls only inside its own wrapper, never the parent.
5. A fixed grid, such as a month, fills its panel with `1fr` rows, so the cells grow and shrink with the screen height. Cell content must work at the smallest cell (number left, count right, no stacked content that needs height).
6. Where a form shares a panel with other things, its multi line field takes the leftover height (`flex: 1`), and the buttons stay at the bottom.
7. On phones, compact in this order: smaller paddings and gaps, smaller grid rows, error text only when there is an error, one line notes, priority as a colored dot (keep the text for screen readers with `font-size: 0`), shorter labels, icon only buttons below 360px. Keep the list panel at least 7rem. If the screen is still too small (for example a 640px tall phone), the page area scrolls. That is the last fallback, not the plan.
8. Fixed bars (toast region, bottom navigation) must not cover each other. Lift the toast above the bottom bar on phones.
9. Measure it. For each size (1440x900, 1280x720, 820x1100, 390x844, 360x640) read `scrollHeight - clientHeight` of the window and of `main`, and the top and bottom of each panel. Window scroll must be 0. Page area scroll must be 0 on the common sizes.

## 20. List and Table Alignment Rules

- A list of records with several values per row is a real table with fixed columns (`table-layout: fixed`, a `colgroup`), so every value lines up in its column. Do not build rows from flex boxes.
- The table sits in a wrapper, the wrapper scrolls, the header is sticky, and the last column header is "Actions".
- Titles and long text are left aligned and truncated. Time, tags, dots, icons and buttons are centered.
- On phones, shrink the columns (smaller widths, dots instead of tags, smaller icon buttons) before allowing horizontal scroll.

## 21. Button Rules (Added After Review)

- Buttons in a row are justified: each takes an equal share (`flex: 1 1 0; min-width: 0`). One button fills the row, two split it, three split it. This is the default for form actions, dialog footers, confirm dialogs and landing buttons. Do not right align a lone button.
- Simplify as the width shrinks: long label, then short label, then icon only. Keep an `aria-label` that says the full action.

## 22. Placeholder and Label Rules (Added After Review)

- The resting label of a multi line field sits at its upper left, where the first line of text starts. Single line fields keep it vertically centered, since that is the first line.
- On focus or when it has text, every label floats onto the top border as before.

## 23. Naming and Branding Rules

- Do not show the product name as a big hero label on the landing page. The headline sells the idea. The name appears small in the header and in the page title.
- Dialog titles name the action (Log In, Sign Up), not the product.
- When asked to rename, change every place: UI text, page title, package names, cookie name, database file name, console messages, README. Do not rename code symbols such as `Array.from`.

## 24. Panels, Profile Block and Alignment

- A panel that holds a form needs a minimum row height or its own scroll, so its action button is never clipped by the parent.
- Calendar day cells center the date number. Small counts sit in the top right corner.
- Rows that mix large and small text use `align-items: center`, so both sit on the same middle line.
- The header profile block uses one click actions (profile link and a Log Out icon button), not a dropdown menu.

## 25. Custom Controls and Rows

- Do not use native date, time or datetime inputs. Use `DateField`, `TimeField` and `DateTimeField`. Stored values stay simple: `YYYY-MM-DD`, `HH:MM`, `YYYY-MM-DDTHH:mm`.
- Layers over the page (calendar, time picker) use `Popover`. It flips above when there is no room below, becomes a bottom sheet under 40rem, and returns focus to the field. Escape calls `preventDefault`, and `Modal` ignores Escape when it is already handled.
- A parent that holds one kind of component (buttons, nav items, stat cards) is a `Row` with an explicit `justify`. Children keep their natural size. Do not stretch them with flex grow or fixed widths.
- Button groups, modal footers and form actions use `between`, so a lone button is centered. Nav items and stat cards use `around`. Chips and tags use `center`.
- Keep non button children (such as a hidden file input) outside the Row, so `:only-child` still works.

## 26. Button Rows and Photo Edit

- A row of buttons uses `Row` with `row_buttons`. The buttons grow to share the row evenly, and a lone button spans the full width. Icon buttons are not part of this rule.
- The landing page fills the screen with `position: fixed; inset: 0`. Optional blocks (chips, preview) hide on short screens instead of making the page scroll.
- A profile picture is changed with a small edit icon button on its lower right. It has a label, a larger touch area and a loading state. Do not add separate Change Photo or Remove Photo buttons.
