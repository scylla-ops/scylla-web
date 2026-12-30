# `@scylla/ui` — agent guide

The design system: the primitives (adapted from shadcn/ui), the generic composites, the rune states,
the stores, i18n rendering and the theme tokens. **No business meaning.**

**Package** `packages/ui` · the bottom of the workspace

## Import rules — the hard one

- **`@scylla/ui` MUST NOT import another package of the workspace** (`ui-is-generic`, error).
  It is the bottom of the graph and depends on nobody.
- Everyone may import it, **through its entry points only** (`package-api-only`, error).
- **Test before adding anything here:** could this live in another product, unchanged? If it
  mentions a pipeline, a job, a role or an workspace, it is not UI — it belongs to the
  feature, or to the `shared/` folder of its extension.

## Entry points

| Import | What |
|---|---|
| `@scylla/ui` | the composites (`DataTable`, `ScyllaDialog`, `FeatureHeader`, `ScyllaForm`, `Widget`, `Chart*`, …) and `LucideIcon` |
| `@scylla/ui/primitives` | the primitives on bits-ui, adapted from shadcn/ui |
| `@scylla/ui/state` | rune states: `createSelection`, `createPagination`, `createFeatureSelection`, `createMeasuredHeight`, `createCompactContainer`, `createNow`, `createRevealHold`, `createDialogTarget` |
| `@scylla/ui/stores` | `createStore`, `toRune`, `selectionStore`, the theme store |
| `@scylla/ui/i18n` | `t`, `activeLocale`, `intlLocale` (the locale for `Intl`, `en` before the first activation), `formatNumber` (a decimal, a percent or a large number in the language of the UI), `setAppLocale` (writes nothing in the browser), `chooseAppLocale` (the choice of the person: it writes `scylla-locale`), `registerCatalogs`, `readCatalogs` (the messages of a locale, not activated), `plainMessage` |
| `@scylla/ui/utils` | `cn`, `toast`, `copyToClipboard` (writes, then toasts the result, with an optional second line), `matchesSearch` (case and accents do not count), `fuzzyMatch`, `prepareFuzzyText`, `prepareFuzzyQuery`, `normalizeText` (a search with typing errors) |
| `@scylla/ui/dnd` | the drag and drop of the app: `dragWithPointer`, `dragWithKeys`, `createDragGhost`, `pulseDrop`, the geometry (`zoneAt`, `insertIndex`, `edgeScroll`, `layoutBox`) and the motion of a drag. See "Drag and drop" |
| `@scylla/ui/structs` | `PaginationParams`, `PaginationInfo`, `OpenPaginationInfo` (a page of a list with no known total), `AnyPaginationInfo` (one of the two; `'totalCount' in info` tells them apart), `PaginatedList`, `pageOf` (one page of a list held whole), `PAGE_SIZE_OPTIONS`, `PageSizeChoice`, `decodePageSizeChoice`, `GlyphAvatar` and its constants (`GLYPH_SHAPES`, `SCYLLA_GLYPH_AVATAR`, `glyphAvatarKey`) — plain shapes, the only part a `domain/` may import |
| `@scylla/ui/styles.css` | Tailwind, the theme tokens, the `@source` of every package — imported once, by `apps/web` |
| `@scylla/ui/assets/*` | the logos |

## Structure

```
src/
  index.ts                 `@scylla/ui` — re-exports the groups below
  chart/                   ChartSegment, ChartDot, ChartLegendItem, ChartDelta, ChartHeatCell,
                           ChartSlot, ChartRing: the marks of the charts of a widget
  controls/                IconButton, RowActions, GatedButton, PasswordInput, SearchField,
                           SearchSelect, SegmentedControl,
                           ShareLinkButton, StableLabel, ColorPicker, ColorSwatches, IconPicker,
                           IconField, ContextMenu,
                           GhostItem, AddRow, Chip, GlyphAvatarEditor, GlyphAvatarDialog,
                           GlyphAvatarCredit
  data-display/            DataTable, Pagination, PaginationSlot, StatusShape, StatusTrail,
                           CopyableText, TruncatedText, HintHost, EntityIcon, ColorGlyph, CompactCard,
                           ListRow, Tile, DropSlot
  feedback/                ScyllaDialog, ErrorState, EmptyState, ListSkeleton,
                           ConfirmOperationAlertDialog, SecretRevealDialog
  forms/                   ScyllaForm, FormDialog, createFormState, FormItem types, FormActions,
                           FieldMessage, createFieldErrors, focusFirstInvalid, formMessages
  layout/                  PageFrame, PageHeader (and PageAction), FeatureHeader, ContextItem, DangerZone, PageTransition,
                           ScyllaLoadingScreen, ScreenStack (a second screen that slides over
                           the main one), PreviewBlock (a large centered preview with its
                           actions), keepFitted (an attachment: fits a view again at each resize),
                           followSections (an attachment: the section of an article that the
                           reader is in, for a table of contents), keepHeight (an attachment: a list that
                           a search makes shorter keeps its height), keepFocusInView (one listener
                           on the document, which the core installs: a control that a navigation
                           key focuses comes whole into view), keepFocusInPage (one listener too: a
                           focused control that goes away gives its focus to a near place),
                           ignoreSecondClick (one listener too: see "The second click")
  widget/                  Widget, WidgetGrid, WidgetState: the frame of a dashboard widget
  motion/                  page transitions, reduced motion, a spring easing, enter and exit
                           (fade and rise), fold and unfold (height and fade), a box that moves
                           its height between two parts (morph), reflow (the move of the items
                           of a list), swap (a cross-fade of a value), a count that rolls, the
                           slide of a second screen
  dnd/                     `@scylla/ui/dnd`: the drag and drop (the pointer and the keyboard, the
                           ghost that lifts, follows and settles, the zones and the places, the
                           pulse of a drop). Not in `@scylla/ui`: a node test of a presenter imports it
  editor/                  renderCodeMirror (an attachment), the CodeMirror theme (`flush`: no
                           frame, for an editor that fills a pane with its own borders)
  icon.ts                  LucideIcon (the prop type of an icon)
  primitives/              the primitives on bits-ui, one folder per primitive
  state/  stores/  i18n/  utils/  structs/     the entry points above
  assets/  styles.css
  locales/                 the catalog of these components
```

## Design tokens and Figma

The code is the source of truth, and the Figma library "scylla :: ui" follows it. After a change
of a token in `styles.css` (`:root`, `.dark`, `@theme inline`), run `pnpm tokens:export` and
commit `tokens/` with it. `pnpm tokens:check`, the CI step "Design tokens" and
`scripts/__test__/design-tokens.test.mjs` fail when `tokens/` is not the export. The full process
(the token files, Figma, a new component, the fleet) is in [`DESIGN-SYSTEM.md`](./DESIGN-SYSTEM.md).

## The catalog: `catalog/`

Each component that `@scylla/ui` or `@scylla/ui/primitives` exports has an entry in the visual
catalog (Storybook, `pnpm ui:catalog`), with its variants, sizes and states.
`__test__/catalog.test.ts` fails when a component has no story that imports it. A new component,
a new variant or a new state: add or change its entry in `catalog/src/` in the same change. How:
`catalog/AGENTS.md`.

## i18n: `registerCatalogs`

`@scylla/ui/i18n` holds the Lingui runtime of the app. The core registers its own catalog and
the catalogs of each extension (`@Extension({ catalogs })`) before `initializeAppLocale`. The
catalogs of this package register themselves.

A date, a time or a number that the user reads follows the language of the UI, also when it
changes after the first render (the language of the server comes after the load). Read the
locale with `intlLocale()` and format a number with `formatNumber`: both read the rune of the
locale, thus a template or a `$derived` that calls them renders again at a switch. Do not read
`i18n.locale` of Lingui for this, and do not call `toLocaleString()` or `toFixed()` for a text:
they use the language of the browser or no language.

## Reuse these — do not reinvent

| Need | Use |
|---|---|
| Row selection | `createSelection(key)` over the single `selectionStore` — **no per-feature selection store**. For the rows only: never for a bulk action |
| Selection for a list header or a bulk action | `createFeatureSelection(key, () => ids, { deleteItem, reasonOf, onDeleteEnd })` → `headerProps` for `FeatureHeader`. The getter gives **only the rows on the screen**. See "The life of a selection" |
| The root of a page | `PageFrame`: the gaps, the space at the end (80 px), the width. `width="column"` (896 px, in the middle) for settings, one entity, a form; `fill` for a page with its own scroll area (an editor, the logs, the jobs). Never a hand-made root: `shell/__test__/page-frame.test.ts` of scylla-base fails on one |
| The header of a page | `PageHeader` (`title`, `leading`, `badges`, `description`, `meta`, `secondary`, `pinned`). The same component in each state: `loading` draws the bars, and an error shows under it. The main action is the last one, at the right, in `pinned`: it stays there on a phone |
| The main action of a page header | `PageAction` (`label`, `icon`, `allowed`, `deniedReason`, `variant`) in `pinned`. On a phone it is an icon with its name |
| The buttons at the end of a form page | `FormActions`: at the right, the main one last. `sticky` for a form that is longer than the view: the row is docked at the bottom of the view, over its whole width, on a phone too, with the buttons side by side. A field with the focus stays above it |
| The submit button of a form | `SubmitButton` (`label`, `pending`, `pendingLabel`, `icon`, `blocked`; `onclick` when there is no `<form>`): always active. See "Forms" |
| The error under a field | `FieldMessage` (`id`, `message`): it opens and closes, and takes no room when there is no error. Never a line of a fixed height |
| List header (count, clear, delete, new) | `FeatureHeader`, on `PageHeader`: `onNew` is the pinned action, `extraActions` the secondary ones, `pinnedActions` stays beside "New" on a phone. A button that goes away gives its focus to the next one: "Select all" to "Clear", "Clear" to "Select all", a delete of all the rows to "New" |
| A form | `FormItem[]` → `ScyllaForm`; `FormDialog` wraps it; `createFormState(() => items)` owns values/validation. Declare the ids in the item type (`readonly FormItem<'name' \| 'description'>[]`) and `onSubmit` receives a typed `FormValues` record — never re-index the values by hand. A field that is not text or a choice (an `IconField`) goes in the `leading` snippet of `ScyllaForm`, before the items, or in `trailing`, after them (a group picker); the owner keeps its value and sends it with the values. `onChanged` of `ScyllaForm` tells when the values differ from the first ones: a form that is a whole page uses it to ask before the user leaves |
| Pagination | `createPagination(options)` — local page merged with server `totalCount`/`totalPages`; `responsive: true` sizes the page to the container and its rows. The state is the first row shown: a new size keeps it on screen. A list that the client reads whole is cut with `pageOf`, so a resize sends no call |
| How much room the layout left a component | `createMeasuredHeight()` → `{ height, measure }`, and `{@attach measure}` on a container sized by the layout, never by its content |
| A table | `DataTable` (+ `createPagination`) — row keys are business ids, never indices. Give each column `meta.card` (see "`DataTable` on a phone") |
| A table that `DataTable` cannot express (rows of groups, a matrix) | `TableFrame` + `Table` + `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`. Never a `<table>` by hand. Inside a card that has its own border: no `TableFrame`, a `relative overflow-x-auto p-1.5` box; when the card has its own padding, add `-m-1.5`, thus the header starts at the same distance as the card title. A dense table of fixed sizes (a widget): `Table density="compact"` |
| The actions of a row of a list | `RowActions` (`name`: what the first column shows, it names the menu "Actions for {name}"; `primary`: one main action at most, an `IconButton`, with a `label` when a screen reader needs the name of the row too ("Send again {email}"), under the same tooltip; `children`: the other actions, `DropdownMenuItem`s with an icon and a label; `menuClass`: the width of the menu, `w-48` by default). The same actions show at each width and in a card. With no item for the person, `menu={false}`: an empty box keeps the place of the button, thus the main action has the same place in each row. See "The design of a table" for the column |
| The pages of a table | `PaginationSlot` under the table, outside its frame: the range on the left, `‹ page / pages ›` on the right. With `pageSizeChoice` and `onPageSizeChange`, « Rows per page » (Auto, `PAGE_SIZE_OPTIONS`) sits next to the range. In a narrow bar (a phone) the label hides and the picker stays: the bar is a container and stays on one line, thus give it a parent with a width. A list with no known total (pages by cursor) gives an `OpenPaginationInfo` (`itemCount`: the rows of the page): the range is "21–40", the right side is `‹ 2 ›` ("Page 2" for a screen reader), and the slot hides when there is no previous and no next page |
| The status of one run | `StatusShape` (`state`, `label`, `size`): the four dots of the logo take the form of the state. See "`StatusShape`" |
| A row of statuses in time (the last runs) | `StatusTrail`: one dot per item, oldest first, linked by lines; the last dot is a little bigger. Each dot has `data-item-id`; with `onSelect` it is a button |
| A password field | `PasswordInput`: an `Input` with a show / hide button (`aria-pressed`), hidden again after a submit. `ScyllaForm` uses it for `inputType: 'password'`. Never `<Input type="password">` |
| An action the user may not use | `GatedButton` with `allowed={can(…)}` |
| Give the link of a page to another person | `ShareLinkButton` (`url`, `hint`). The top bar of the core renders it for a route with `share`: a page does not render it. The link of one item of a page (a version of the release notes): `variant="ghost"` and `labels` |
| A table of contents that marks the section the reader is in | `{@attach followSections(onActive)}` on the article: it follows its `[data-section]` elements (also the ones that come later) in the nearest scroll container, and gives `''` at the top |
| The icon of an entity (a project, a runner): a glyph in a color, or an image | `EntityIcon` (`icon`, `color`, `image`, `size` 16, 20, 24, 32, 36, 48 or 72). A free color `#RRGGBB` goes through `iconColors` (`utils/color.ts`): under 3:1 with the card of the theme, the tile is solid with a white or near-black glyph. The glyphs of a picker are `ENTITY_GLYPHS` |
| An item of a dense grid: a smaller card | `CompactCard` (`title`, `icon`, `badge`, `subtitle`, `actions`, `footer`, `selected`, `interactive`): the icon, the title and the actions on one line, centered, then the footer. The cards of a row have the same height |
| An item of a list, one row each | `ListRow` (`title`, `icon`, `badge`, `subtitle`, `meta`, `actions`, `stacked`, `selected`, `interactive`): 48 px, each part centered on one line. `stacked` (a phone) puts the subtitle and `meta` on a second line, and the icon and the actions stay centered on the row |
| A small tile of an overview (the health of each item) | `Tile` (`title`, `icon`, `status`, `actions`, `selected`, `interactive`): the icon, the title and the status centered on both axes; `actions` in the top right corner |
| Drag an item to another place (cards, sections, widgets) | `@scylla/ui/dnd`: `dragWithPointer` on the root of the items, `dragWithKeys` on each handle, `createDragGhost` in the state of the drag. Never a native drag, never pointer listeners of your own. See "Drag and drop" |
| The place where a dragged item goes | `DropSlot` (`shape`: `card`, `row`, `header` or `tile`, from `DROP_SLOT_SHAPES`; `children`: a text, centered). Give it the shape of the item, so that the grid does not jump. With no text it is `aria-hidden`: a live region says the place |
| « New … » as the last item of a grid or a list | `GhostItem` (`label`, `shape`: `card`, `row` or `tile`, from `GHOST_ITEM_SHAPES`; `icon`, `Plus` by default; `href` for a link, else `onclick`): a dashed item, its content centered on both axes |
| The add action under the last row of a list | `AddRow` (`label`: the text of the header button; `href` or `onclick`; `shown`): a `GhostItem` of 56 px, 8 px under the list. Put it in one box with the list, with no gap, inside the box of `keepHeight`. A `DataTable` has 100% height: give it a `<div>` of its own beside the row, or the row goes out of the box. `shown` = the permission, the list loaded with rows, the last page, no search, no filter, no selection |
| A small item in a line: a name with its icon, or "+N" | `Chip` (`icon` snippet, `variant`: `default` or `more`, the button attributes): 28 px, rounded, the content centered |
| A glyph in a color with no tile (the folder of a group of projects) | `ColorGlyph` (`icon`, `color`, `label`, `class` for the size, 16 px by default): the outline in the color on its tint. A free color under 3:1 with the card fills the glyph, with a white or near-black outline (`iconColors`). No color: grey, with no fill |
| Choose the icon of an entity | `IconPicker` (`value`: an `IconChoice`, `onchange`, `title`, `recent`, and the default icon of the entity: `defaultGlyph`, `defaultColor`): the glyphs with a search, the colors of the theme, the free color, the image tab, and with `avatar` (a person or an App only) the Avatar tab: a `GlyphAvatarEditor` with no preview of its own, which gives `{ kind: 'avatar' }`. The owner puts it in a `ScyllaDialog` and saves. The free color is `ColorPicker`, which also works alone |
| A glyph avatar (DiceBear "Glyphs", the only style) of a person or an App | `GlyphAvatarEditor` (`value`, `onchange`, `recent`, `preview`, `square`): the 35 shapes and the Scylla head, the glyph and background paints (solid, linear or radial, with an angle), and flip, rotation and size behind "More". `GlyphAvatarDialog` puts it in a dialog (a sheet from the bottom on a phone) with Save. `glyphSvg` and `glyphDataUri` draw it in the browser with `@dicebear/core` 11 and `GlyphAvatar/glyph-style.json`. scylla-ce draws the same SVG with `dicebear-core` and the same file: `glyph-avatar.fixtures.json`, the same file in the two repositories, checks it. A change of the style is a change of the two copies. `GlyphAvatarCredit` is the credit that the license CC BY 4.0 of the style asks for: the editor and the account page show it. "Random" (`randomGlyphAvatar`) picks explicit values: the server keeps the options, never a seed |
| The icon in a form that creates or edits an entity | `IconField` (`value`, `onchange`, `recent`, `defaultGlyph`, `defaultColor`, `disabled`): a `PreviewBlock`, the label, the preview of 72 px, then "Change the icon" and Reset, all centered. The button opens the `IconPicker` (with no header) on a second screen (`ScreenStack`), with Back and the choice in 32 px beside the title "Icon". In a dialog with `screens`, the whole dialog slides and keeps its size; else (a page) the field is its own `ScreenStack` and makes room for the editor. Nothing is saved: the owner sends the choice with the other fields at the submit. The field keeps the URL of a new image after Back, and frees it when it goes away. Every create and edit form of an entity with an icon has it, and a dialog that holds it sets `screens` |
| A large centered preview with its actions under it (an icon, a photo) | `PreviewBlock` (`label`, `preview` and `actions` snippets, `class`, `data-*`): a `group` named by its label, one centered column: the label, the preview of 72 px (`EntityIcon size={72}`, an avatar of 72 px), the buttons of the size `sm` on one centered line. The look of the card of a person |
| A second screen that slides over the main one, with Back (an editor that needs room) | `ScreenStack` (`children`: the main screen, `stack`, `class`, `mainClass`, `screenClass`). A part in it calls `getScreenStack()` when it starts, then `open({ title, leading, content }, button)`. The main screen stays, `inert`, thus a form keeps its values; Back and Escape go back and give the focus to the button. The box has the height of the taller screen: a second screen that is not taller moves nothing. The box clips on the left and on the right (no horizontal scroll while a screen slides), and has `-mx-1 px-1` of its own for the focus rings: do not pass `m*` or `p*` in `class`. `createScreenStack()` gives the state to an owner that reads it (Escape of a dialog) |
| Choose a color, with no icon (the initials of a person) | `ColorSwatches` (`value`: a color of the theme or `#RRGGBB`, `onchange`, `recent`, `preview`): the colors of the theme (`SWATCH_COLORS`), then the free color in a popover with `ColorPicker`. `IconPicker`, the profile initials and the folder colors of the project groups use it, so each picker of the app offers the same colors. `onchange` comes at each move of the free color: a caller that saves at once waits for the end of the moves |
| The glyph or the initials on a solid tile of a color | `glyphOn(rgb)` (white or near-black, the one that contrasts more), with `colorIn(color, theme)`: a free color, or a color of the theme from `THEME_COLORS` (the tokens of `styles.css`, which `styles.test.ts` compares) |
| The search of a list, or a search in a dialog, a popover or a panel | `SearchField` (`value`, bindable; `label`: the name; `placeholder`; `onInput`; `onClear`; `id`; `class` on the root, for the width). A search icon at the left, `type="search"`, and one place at the right: the key `/` in an empty field (with `shortcut`, from `md` up), else the clear button ("Clear search"), with `swapIn` / `swapOut`; the text never moves. With no `shortcut`, the placeholder of an empty field takes the room of the clear button, once the button is gone. A placeholder must fit its field in each language, at 14 px and at 16 px (below `md`): one that is too long ends with an ellipsis only while the field has no focus; with the focus, the browser cuts it in a letter. Escape with text clears it and the event stops there (a dialog stays open); Escape with no text goes on. The clear button gives the focus back to the field. Default: 32 px from `md` up, 44 px below, 288 px wide from `md` up. In a list toolbar it is the first control, then the filters (12 px apart, `gap-3`), then the view options (sort, display) at the right end. `shortcut`: "/" from the page gives it the focus, and a "/" typed in a field, a dialog, a menu or a list of options stays there; only the main search of a page sets it, never in a layer. `aria-keyshortcuts` tells the key at each width; the key shows from `md` up. `size="sm"`: 32 px at each width, the width of its box, for a dialog, a popover or a panel. Never an `Input` with a search icon of your own |
| A select with a search | `SearchSelect`, with `options` as data. `row` draws a richer option. `chip` shows the choice as a chip in the field: the text of the field is then the search only, and the owner clears its value to remove the chip. Use `Select` only for a short fixed list |
| One choice out of a few: a filter, a mode, a period | `SegmentedControl`, with `options` as data (a count, a reserved count width, a dot, an icon). `fill` for equal columns over the full width, `size="sm"` in a toolbar. See "`SegmentedControl`". Not for real tabs (`Tabs`) or for a choice of several (`ToggleGroup type="multiple"`) |
| A text that changes with a state in a button or a row ("Save" → "Saving...", "Close" → "Reopen"), or a spinner in place of a label | `StableLabel` (`text`, `reserve`: the other texts of the place, `busy`): all the texts in one grid cell, the others invisible, thus the place has the width of the longest and nothing beside it moves. `busy` shows a spinner in place of the text, which stays the name of the button. See "Layout shifts" |
| A modal | `ScyllaDialog` (`open`, `onOpenChange`, `title`, `dismissible`, `busy`, `screens`, `size`, and `data-*` attributes, which go on its content). A dialog does not close while its call runs: give it `busy` (the pending state of the call, set at the click, before the call starts). Its close button is then off in its place, and Escape and a click outside do nothing; the caller turns off its own Cancel and Back, and they keep their place too. A dialog that shows a value one time (a secret) in place of its form keeps `busy` and its footer buttons off for 500 ms after the value shows (`createRevealHold` of `@scylla/ui/state`, started in the same update): the second click of a double click then does not land on the "Close" or "Open app" that took the place of the main action. `FormDialog` gives `busy` from `isPending`. `size` gives the width from 640 px up, from one scale: `md` 448 px (a message, a question or one choice, with no text field), `lg` 512 px (a form, each confirm: the default), `xl` 576 px (a form with a wide part: steps, a permission list, a value to copy), `2xl` 672 px (two columns, a preview of code), `4xl` 896 px (a work surface with panes). Never a `max-w-` class: `shell/__test__/dialog-family.test.ts` of scylla-base fails on one. Below 640 px a dialog and a confirm are a card: 16 px from each side, with the radius of a desktop (`DialogContent`, `AlertDialogContent`). Its width is `calc(100%-2rem)`, never `100vw`: `100%` of a fixed box is the view without its scroll bar, where the card is centered, and `100vw` counts the scroll bar of a desktop window. A confirm, as a dialog, is at most the height of the screen less 32 px and scrolls inside its card. `DialogHeader` keeps its text 16 px clear of the close button: 24 px of padding on the two sides of a phone (the title stays centered), on the right from 640 px up. A header with its own padding also sets `sm:pl-` (`SecretRevealChecklist`). A card with no padding (`p-0`) and a `DialogFooter` gives the footer `bottom-0`, `mb-0` and its own `pb-` with the selector of the sticky footer (`[&_[data-slot=dialog-footer]]:`, as `SecretRevealDialog`): else the card scrolls for 24 px. `screens` puts the content in a `ScreenStack`: an `IconField` in it opens its editor over the whole dialog, and Escape goes back first. With `stable` too, the `ScreenStack` takes the free height and its main screen is the column, so the footer stays at the bottom in each step. Every `ScyllaDialog` keeps its top edge at one place (10% of the screen) and the body scrolls under a sticky footer: only the bottom moves when the content changes. When a control of the body gets the focus (the first field at the opening, then Tab), the body scrolls until the control is 8 px above the footer (`keepFocusAboveFooter`, beside `ScyllaDialog`). A focus that a pointer gives (mouse, touch, pen) does not scroll: the control stays under the pointer until its click. A focus that goes back to the control that had it last (after a select, a menu or a confirm in a portal) does not scroll either. The first typed character in a text field that is partly under the footer scrolls it 8 px above the footer, also after a click; a button, a checkbox, a select or a range never moves. It measures the footer at each focus, thus a footer of one, two or three stacked buttons and a note needs no figure, and a dialog with no footer gets no padding. `stable` (the height of the largest state, measured at 1280 px, in rem) is for a dialog with tabs or steps between known sizes: from 640 px up it keeps that height and is centered for it, and its bottom edge stays 16 px or more above the bottom of a short screen, where the body scrolls. Below 640 px the card is narrower and its content taller, so a `stable` dialog takes all the room under its top edge: its bottom edge stays 16 px above the bottom of the screen at each step and tab, the body takes the free height and scrolls, and the footer stays at the bottom of the card. A dialog of a fixed height keeps its scroll position, so each part that one step shows (a step, the result that comes in place of a form) has `{@attach startStepAtTop}` (`@scylla/ui`, beside `ScyllaDialog`) on an element that is made again at each step: the body goes back to its top, and the new step, or Back, starts with its title in view. Tabs are not steps. The heights go to the classes as CSS variables (`--dialog-room`, `--dialog-stable`): a style has no media query. A footer of a `stable` dialog is a `DialogFooter`, so it sticks (the intro of the guided tour too). `IconPicker` `bodyClass` gives each tab a fixed height with a scroll. Never `Dialog` + `DialogContent` directly: `ScyllaDialog` rebuilds its content at each opening without recreating `DialogContent`, which is what keeps it closable; the same test of scylla-base fails on one. In a dialog of the app, each button that closes it ("Cancel", "Close", "Done", "OK", "Got it") has `data-dialog-dismiss`: the test fails on one with no mark, and an exception goes in its `NO_MARK` map with its reason |
| The item of a list that a dialog is about | `createDialogTarget<T>()` of `@scylla/ui/state`, never a `$state<T \| null>`: `open(item)`, `close()`, `current` (the item while the dialog is open: for `open` and for the action) and `shown` (it stays while the dialog closes: for the title, the texts and the content). Without it, the title loses the name ("Delete ?") and the content goes away during the exit animation |
| Confirm a destructive action | `ConfirmOperationAlertDialog`; its `title` names the item and the action ("Delete the secret “TOKEN”?", from `.shown` of the dialog target, so the name stays while the dialog closes), and its `continueLabel` says what the action does ("Deactivate"). The two are required. Its button is destructive; `variant="default"` for an action that takes nothing away ("Reactivate"). `isLoading` disables each button; `continueDisabled` disables only the main action (while its `body` loads), and "Cancel" stays on. `alternative` (`{ label, onSelect }`) adds a second action, `outline`, before the main one ("Keep" beside "Delete"): "Cancel" then goes to the left edge. Its "Cancel" has `data-dialog-dismiss`. Never an `AlertDialogContent` by hand: `shell/__test__/dialog-family.test.ts` of scylla-base fails on one |
| The menu of a right click on a row, a card or an item | `ContextMenu` (`groups`, `target`, `label`). See "`ContextMenu`" |
| An action that deletes, removes, revokes, disables or deactivates | The destructive variant, never a red class. See "Destructive actions" |
| The section of a settings page with the actions that cannot be undone | `DangerZone` (`title`, `description`, `action`: the destructive button, centered on the text or under it in a narrow card, `children`) |
| Show a one-time secret | `SecretRevealDialog` |
| The buttons of a dialog | `DialogFooter` (`AlertDialogFooter` in a confirm): on the right, 8 px apart, the control that closes or goes back (`outline`) then the main action, last. Below 640 px they are stacked, full width, the main action on top, 8 px apart: the footer has one `gap-2` in the two directions, so a caller adds no gap. `note` puts a short text on the left (a step count, a hint), `text-xs`, above the buttons on a phone and centered there, as the title |
| Error state | `ErrorState` (`title`, `message`, `size`, `onRetry`, `retrying`, `offline`, `children`, `class`): an icon tile in the tone of an error (grey with `offline`: nothing failed), a title in the text color, the message, and "Try again" when `onRetry` is set. Give `onRetry` only when a new try can give another answer: a query in error, `onRetry={() => void query.refetch()}` and `retrying={isRetrying(query)}` (`@scylla/core-sdk`: a fetch with no data clears `isError`, so the page keeps its error branch with this rule). While `retrying`, the button shows one spinner in its center (the icon and the label keep their room, hidden), keeps its size and its focus, and is `aria-disabled` (not `disabled`: a browser moves the focus off a button that becomes disabled; a click does nothing), and the state keeps the title and the message that it had before the retry (the page gives a text made from `query.error`, never its raw `message`, and there is none while the new try runs). No `onRetry` when a route parameter is missing, or when the item does not exist or the person cannot see it. One exception: when the server gives the same answer for an item that does not exist and for a refusal, or when only the code of the error tells it, keep "Try again": a new right can change the answer, and the state must not change while the new try runs. `size="compact"` in a container that has its own frame (a card, a table body, a panel). `children` goes under the action: a trace, or another way out. The state has `role="alert"`: put no other live region around it |
| A list, a table or a section with no item yet | `EmptyState` (`icon`, `title`, `description`, `action`: `{ label, onSelect, icon }`, `Plus` by default, `size`, `titleTag`). The action adds the first item in the context of the page (the project, the pipeline, the scope). Give it only to a person who can do it: with no `action`, no button shows, and the text tells who can do it. `children` goes under the action: other ways to begin, as the starters of a new pipeline. Never a bare sentence for an empty list. The icon and the title are one block, the text and the action are another, so a longer text does not move them. `size="compact"` (no frame, an icon of 16 px, an `h3`, an outline button) in a container that has its own frame (a card, a table body, a panel), and for a filter or a search with no match. `titleTag` changes the level of the title (`h2` full, `h3` compact by default) |
| A filter or a search with no match | A compact `EmptyState` with the icon `SearchX`, a title "No … matches", and an action that clears the filter and the search (icon `X`, no permission). The handler of the action gives the focus to the search field: give the `SearchField` an `id` and focus the element of that id. In a table, the frame and the header stay: the state goes in the body (`DataTable` `empty`) |
| A list or a table that loads | `ListSkeleton` (`rows`, `label`, "Loading…" by default; `variant="table"` with `rowHeight` and `cardsBelow` in px, and `rowClass` and `class` for its cards, else `rowClass` and `class`). See "Loading states" |
| Class names | `cn()` |
| Toasts | `toast` from `@scylla/ui/utils` (`svelte-sonner`). Below 640 px they show at the top, 8 px from the edges: the main action of a phone is at the bottom. `toastPlaceStore.setState({ away: true })` puts them at the top of a wide screen too, while something holds the bottom right corner (the card of a guided tour) |
| Light/dark | `getTheme` / `currentTheme()` (reactive): the theme on screen. `getThemePreference` / `currentThemePreference()` / `setThemePreference(choice, origin?)`: the choice of the user (`light`, `dark` or `system`), from `@scylla/ui/stores` |
| A store | `createStore` from `@scylla/ui/stores`; rune code reads it with `toRune(store)` |
| Translating | `t()` from `@scylla/ui/i18n`, over a `*.messages.ts` |
| A page transition | `PageTransition` — the core's router already wraps every page in it |
| A dashboard: a grid of widgets | `WidgetGrid` around `Widget`s (`size`: `xs`, `s`, `m`, `l`). See "Widgets" |
| A widget with no data to draw (loading, error, empty, offline, all clear, locked, missing) | `WidgetState` inside the `Widget`, with the same `size`. In the size `xs`, the title has up to two lines and the description is for the hint and a screen reader. Its `action` has a `RotateCw` icon by default; an empty state that adds the first item gives `icon: PlusIcon`. An error says that the server does not answer only with `unreachable`: a refused call is an answer |
| A mark of a chart: a bar, a legend, a change, a ring | The `Chart*` parts. See "Charts" |
| Panels the user can resize | `ResizablePaneGroup`, `ResizablePane`, `ResizableHandle` (`@scylla/ui/primitives`, on paneforge). See "`resizable`" below |
| The whole text of a cut line, or what an icon means | `data-hint={text}` on the element, never a native `title`. An empty `data-hint` is the text of the element itself (`TruncatedText`). `HintHost`, mounted once in `App.svelte`, shows it: after 300 ms under the pointer, on a keyboard focus, after a tap. A scroll closes it only when it moves the element. A hint equal to the visible text shows only when the text is cut. It is not a name: an icon alone also needs an `aria-label` or an `sr-only` text, and so does a reason that nothing else tells. Escape hides an open text and does nothing else, but in an open menu or dialog the same key also closes it: one Escape, one layer |
| A card that opens on hover and holds links | `HoverCard`, `HoverCardTrigger`, `HoverCardContent` (bits-ui `LinkPreview`). A `Tooltip` holds text only: it must not hold a link. See "`hover-card`" below |

## Forms: the app checks the values, not the browser

`ScyllaForm` renders `<form novalidate>`: the browser shows no validation tooltip, in no
language. The checks are the app's, with translated messages:

- **The submit button is always active.** On submit, each wrong field shows its message and the
  focus goes to the first one; no call starts. Only a running call (`pending`) or a missing right
  (`blocked`) stops the button, never a value. `submit-buttons.test.ts` of scylla-base checks it.
- `required` is implicit: a field that is not `optional` says "Fill in this field." on a submit
  while it is empty.
- A form that is not a `ScyllaForm` does the same with `createFieldErrors(() => ({ name: isWrong &&
  message }))`: `check(form)` in `onsubmit` shows the messages and moves the focus, and
  `errorOf('name')` gives the text of the `FieldMessage`. Each control has `aria-invalid` and
  `aria-describedby`; a group (cards, a list) has `data-invalid`, and its first control takes the
  focus. The message leaves as soon as the value is right.
- **Nothing changed**: Save of an edit form sends no call, and a toast says "No changes to save."
  (`tellNoChanges` of `@shared/utils` in scylla-base).
- No reserved line under a field: the message opens, and the dialog may grow.
- The form tells which fields are required (RGAA 11.10). Before the fields, one line: "All
  fields are required." or, with an optional field, "All fields are required, except those
  marked (optional).". An optional field shows "(optional)" in its label, and a required one has
  `aria-required="true"`. A field that the person cannot fill (`disabled`, `readonly`) is
  neither, and a form with no required field shows no line. A form of one field shows no line
  either (RGAA 11.10 does not ask for it): the field keeps its `aria-required`. A `leading` or a
  `trailing` part counts as a field, and a field in the `footer` does not. Never write
  "(optional)" in an item's `label`: the form adds it. A test finds an optional field by its full
  label, `getByLabelText('Bio (optional)')`.
- `validate(value, values)` on an item gives the message descriptor of a wrong value, or
  `undefined`. The form shows it under the field (`aria-invalid`, `aria-describedby`) when the
  field loses the focus or when a submit is tried, and does not call `onSubmit` while there is
  one. `values` lets a confirmation compare itself with the new password.
- A dialog where the person typed closes only from its buttons (`ScyllaDialog`, from the first
  character; the text of a search does not count). A refusal of the server keeps the dialog open.
- `errors` (a prop) shows a message from the server under its field, e.g. a wrong current
  password.
- An input item takes `autocomplete` (always set it: `username`, `email`, `current-password`,
  `new-password`, `name`, …), `readonly`, and `description` (a hint under the field).
- `autofocus={false}` on a page with several forms: by default the first field takes the focus. With
  the id of an item, this field takes it at the mount, also from the page that leaves.
- `labelEnd` on an item is a snippet at the end of the row of its label, for an action on the value
  (the address that the sign-in page knows). It gets `value`, `isPending` and `restart()`, which
  empties the form and focuses the field: remove a `defaultValue` before the call. When the part
  goes away, keep an invisible copy of its text, so that the label does not wrap in another way.

## Rune states: `state/`

Four rules bite here:

- **A measure stays when its element goes away.** `createMeasuredHeight` gives `null` only before
  the first attach. The page size is part of a query key, and a page can show `ErrorState` in
  place of the measured element. If the height goes back to `null`, the key changes, the error
  goes away, the element comes back and the query fetches again. The result is a request loop.
  The value is the height of the content box, from the first read: the padding that gives room to
  a ring or a shadow (`-m-1 p-1`) does not count, thus it does not change the page size.
- **A list that arrives later is passed as a getter, not an array.** `createFeatureSelection`
  takes `() => string[]` and `createFormState` takes `() => items`. Capturing the value once
  freezes the helper on whatever the first, usually empty, render held.
- **The life of a selection.** `createFeatureSelection` owns its key: a new list starts with
  nothing selected, and an id that leaves the getter is dropped, also when it comes back. A bulk
  action thus takes only rows that the person sees. So the getter gives the rows on the screen: not
  the other pages of the list, not the cards of a folded section, and nothing while a skeleton or an
  error is in their place. A refresh keeps the data, so it keeps the selection. It needs an effect:
  call it during component initialisation, or in an `$effect.root`. During a page transition two
  lists have the same key: only the new one can take rows away (`claim` and `keepOnly` of the
  store). When a bulk delete ends, nothing stays selected in its list, and the selection of another
  list does not change. While it runs, `headerProps.deleting` is true in each list that shows one of
  its rows, also after a change of page: the store keeps the ids.
- **`toRune(store)`** (`stores/to-rune.adapter.svelte.ts`) is how rune code reads a store. It is built on
  `createSubscriber`, so the subscription starts only while something is reading and the helpers
  stay testable in plain TypeScript, outside any component.
- **Derive instead of mirroring.** `createPagination` derives its page size from the measured
  height, so there is no effect and no frame where the two disagree. Only "the user picked a
  size" is remembered, because nothing else records it.

DOM measurement is an **attachment**, never an effect: `createMeasuredHeight()` returns
`{ height, measure }` and the caller writes `{@attach measure}`.

The theme store keeps the choice of the user (`light`, `dark`, `system`) under the
`localStorage` key `scylla-theme`, which the inline script of `index.html` reads before the
first paint: keep the two in step (no value means dark). **No cookie and no storage key without
a registry entry:** a store, a state or a primitive of `@scylla/ui` that writes a new key adds
its entry to the tracker registry of scylla-base (`platform/trackers`), in the same change. A
key that is not exempt also names its consent purpose, and the consent framework of scylla-base
(`platform/consent`) then asks the user. Its test reads the files of this package too. `system` follows
`prefers-color-scheme`, also when it changes. `setThemePreference(choice, origin)` with an
origin spreads the new theme from that point as one circle (View Transitions API, 450 ms); with
no origin, no API or a reduced motion setting, the swap is instant. The account page of
scylla-base is the only place that changes the theme. The store also writes the color of the canvas
(`CANVAS_COLORS`, equal to `--sidebar`) in `<meta name="theme-color">`, and `styles.css` sets
`color-scheme` for the parts that the browser draws. `index.html` repeats both for the first paint:
`styles.test.ts` compares them.

The motion store (`stores/motion.store.ts`) keeps the choice of the user (`system`, `reduce`) under
the key `scylla-motion`. `reduce` sets `data-motion="reduce"` on `<html>`. **Reduced motion thus has
two sources**, the OS and the app. In a class, use `motion-reduce:` or `motion-safe:`; in
`styles.css`, `@variant motion-reduce`; in JavaScript, `prefersReducedMotion()`: each one reads the
two sources. In the `<style>` of a component, a bare `@media (prefers-reduced-motion: reduce)` needs
a second rule with `:global([data-motion='reduce'])`. `styles.test.ts` checks `styles.css`.

`motion/` holds the transitions. `prefersReducedMotion()` is not optional decoration: the
`@variant motion-reduce` rules of `styles.css` neutralise CSS animations and each
transition that moves (`transition-transform`, `transition-all`, `transition-[height,scale]`), but a
Svelte transition writes inline styles from JavaScript and that query never sees it — every
transition here asks and collapses its duration to zero. `springEasing({ bounce, duration })`
gives a spring as an easing, with the parameters of the design tools: the thumb of
`SegmentedControl` and the rail tile of the core use it.

Each element that appears, goes away or moves after the first paint has a motion, and the same
kind of element has the same motion everywhere. Use these presets, never a new duration:

| What changes | Use | Time |
|---|---|---|
| A part that appears in its place: an empty state, a banner over the page, the content that replaces a skeleton | `in:enter` (fade and a rise of 4 px) | 200 ms, ease out |
| A part that covers another one, or fills a box of a fixed size: a curtain, a photo, the label in a button | `in:fadeIn` (fade, no move) | 200 ms, ease out |
| A part out of the flow that goes away: an overlay, a floating bar | `out:exit` (fade) | 150 ms, ease in |
| A part that opens or closes in the flow: a message under a field, a folding section, a banner, a row of a list | `in:unfold` and `out:fold` (height and fade) | 220 ms in, 150 ms out |
| A part that takes the place of another in the flow, or of nothing: the cards of a section of the projects page and its folded line of chips, the links of a section of the second sidebar | `{@attach morphHeight}` and `MORPH_BOX_CLASS` on the box, `in:enter` and `out:exit` on each part | the box: as `unfold` to grow, as `fold` to shrink |
| The items of a keyed `{#each}` that change places when one comes, goes or moves (rows, the widgets of the dashboard, the cards of the projects page) | `animate:reflow` (a slide from the old box; `{ still: true }` keeps a dragged item still) | 200 ms, ease out |
| The content of a tab that becomes active | `{@attach enterOnActivate}` (`TabsContent` has it) | as `enter` |
| A number that changes | `createCountRoll(() => count)` (`rollIn`, `rollOut`, `pulse`) | 370 ms spring in, 220 ms out |
| A value that takes the place of another, as an icon | `swapIn` and `swapOut` | 240 ms spring in, 120 ms out |
| A modal (dialog, alert dialog, sheet) and its backdrop | `MODAL_TIMING_CLASS` (`dialog/dialog-variants.ts`) | 200 ms ease out in, 150 ms ease in out |
| A dragged item: the lift, the follow of the pointer, the flight into its slot or back | `createDragGhost()` of `@scylla/ui/dnd` (`ghost.style` on the item) | lift 200 ms, settle 220 ms spring |
| The place that got a dropped item | `pulseDrop(element)` of `@scylla/ui/dnd` (one ring of `--primary`) | 450 ms |
| A second screen that comes over the main one, and goes back (`ScreenStack`) | `in:screenIn` and `out:screenOut` on the second screen (a slide from the end side and a fade), `SCREEN_BEHIND_CLASS` and `SCREEN_AWAY_CLASS` on the main one (a quarter of its width to the start, and a fade) | 220 ms ease out, the two together |

- **No motion at the first paint.** A Svelte transition is local: it plays when its own block
  (`{#if}`, `{#each}`, `{#key}`, `{#await}`) changes, not when a block above it is created. The
  router renders each page in a new `{#key}` (`RouteEntry`), thus a page plays only the page
  transition when it mounts, and its parts play their motion on a change. A test that renders a
  component at its root has no block above it: the root element plays its `in:`.
- **The primitives `Card`, `Badge`, `TableFrame` and `TableRow` have `in:enter`.** A card or a
  table that replaces a skeleton, and a row that comes after the first render, fade in with no
  code in the feature. A row has no exit: a new page of rows would wait for the old one.
- **`fold` and `unfold` take in the gap of a flex column** around the part (`row-gap`), so the
  parts around do not jump. A gap of another layout (a grid, `space-y`) is not taken in: put the
  space in the padding of the part.
- **An `out:` keeps the element in the DOM while it runs**, `inert`. In jsdom the animation never
  ends (`setup.ts`), thus the element stays. A test that checks that an element went away sets
  `prefers-reduced-motion: reduce` (`window.matchMedia`): each preset then has a duration of 0
  and the element goes at once. The end-to-end tests run with reduced motion.
- **`morphHeight` moves the box once, never the two parts one after the other.** With `unfold`
  on one part and `fold` on the other, the two heights add up while they move, and `slide`
  measures the new part before the content it loads (a widget zone, data): the box first grows,
  then shrinks, and jumps at the end. The box measures the new part in the first frame, follows it
  while it moves (`height-move.ts`: a new end keeps the place and the speed, and never goes past
  the end). It keeps following the new part up to 1 s after the swap: data that loads after the
  move moves the box again, with no jump. Then the box has no height of its own.
- `swapIn` and `swapOut` need the two values in one grid cell (`grid` on the parent,
  `col-start-1 row-start-1` on the child) in a `{#key}`, so the place keeps its size. So does the
  count roll.
- **The labels of the rail open in a cascade** (`SIDEBAR_FADE`, `primitives/sidebar/sidebar-variants.ts`).
  When the rail opens, each label fades in and slides 8 px to the right, as `enter` (200 ms,
  `ENTER_EASING`), after a delay of `30 ms + 20 ms × min(step, 7)`: the last label ends at 370 ms.
  The step is the CSS variable `--rail-step` of the label or of a parent: the rail of the core
  sets it, and no variable is step 0 (the brand). When the rail closes, all the labels go
  together, to the left, in 120 ms. This closing duration is an intended exception to the
  duration presets (`EXIT_MS`): the edge of the closing rail must not cut a label that is easy to see.
  Only `opacity` and `translate` move: the width of the rail
  (`SIDEBAR_MOTION`) and the layout do not change. Out of a rail `group`, a label stays still and
  visible. The class string is a literal, because Tailwind reads the class names as plain text: a
  class built with `${…}` gets no CSS. Its values are the `RAIL_LABEL_*` constants beside it, and
  `sidebar-variants.test.ts` keeps the two equal.

### Drag and drop: `@scylla/ui/dnd`

One drag for the whole app. The projects page (the cards, the groups, the pins) and the dashboard
editor (the widgets, the kinds of the palette) use it. A new drag uses it too.

- **`dragWithPointer(() => options)`** is an attachment on the root of the items. `pick(target)`
  gives the item of a press, or null. A mouse or a pen starts the drag after 5 px
  (`DRAG_SLOP_PX`), a finger after a hold of 250 ms (`TOUCH_HOLD_MS`), so that a click stays a
  click and a quick move of a finger scrolls the page. Then `start(item, at, from)`, `move(at)`
  for each move (and for a scroll under the pointer), and `end(drop)`: `true` on a release,
  `false` on Escape, a lost pointer or a lost window. Near the top and the bottom of the
  scroller, the page scrolls, faster near the edge. The click after a drop does nothing.
- **`dragWithKeys(() => options)`** is an attachment on the handle of an item: Space or Enter
  lifts, the arrow keys step (`step(-1 | 1)`), Space drops, Escape cancels, and a focus that
  leaves drops. Give the handle `aria-describedby` with the keys, and say each place in a live
  region.
- **`createDragGhost()`** is the lifted item. `lift(box, taken, at)` keeps the point where the
  person took it; the item grows to 1.03, gets a larger shadow and leans up to 2° with the speed
  of the pointer, then goes back to 0. `follow(at)` moves it on a light spring (about 1 frame
  late). `reshape(size)` gives it the shape of a slot of another size. `settle(box)` flies it
  into its slot (220 ms, a spring), `back()` flies it to where it was taken. Put `ghost.style` on
  the item (`position: fixed`). A reduced motion has no lean, no spring and no flight.
- **The pointer decides, never the center of the item.** `zoneAt(zones, point)` gives the zone
  under the pointer: the whole box of a section and a margin of 24 px around it. A box under the
  pointer takes the drop at once, also next to the zone of the slot; in a gap, the zone of the
  slot keeps its margin. `insertIndex(items, point, { current, columns })` gives
  the place: the middle of each item, with a hysteresis of 25 % around the slot, so the slot does
  not swing. A list compares the height; a grid finds the row, then compares the width.
- **Measure the places with `layoutBox(element)`**: the box where its positioned parent puts an
  element, with no transform. An item that slides (`animate:reflow`) does not move a place.
- **A drop at the place of the item does nothing**: no change, no "moved" feedback. A drop at a
  new place sends the item into its slot, then `pulseDrop` rings the place once.

### Layout shifts: the UI stays still on a click

A click moves the UI as little as possible. Only the content that the click is about moves (a
section that opens, a row that goes), in one motion of the table above, with no overshoot and no
jump at its end. All the rest stays where it is, first of all the element under the pointer.

- **A button keeps its place and its size when a state or a mode changes.** Swap its content in
  place, disable it rather than remove it, and keep the room of a part that comes and goes. A
  label that changes ("Save" → "Saving...") is a `StableLabel` with the other labels in
  `reserve`; a spinner takes the place of the label (`busy`), it is not added beside it. One
  button for two states (`Close` / `Reopen`), not two buttons in an `{#if}`. The `outline`
  variant has a border of 1 px: a button that changes to it from another variant gets
  `border border-transparent` in the other state.
- **In a row aligned to the right, a part that comes goes on the left of the row** (the actions
  of a selection in `FeatureHeader`), so the parts on its right do not move.
- **A part that shows on hover keeps its room:** `invisible` and `group-hover:visible`, never
  `hidden` and `group-hover:flex`. An icon that it replaces is in the same grid cell.
- **A row that comes after a click goes in reserved space, or over the page.** A Save that waits
  for a change is there and disabled from the start. A hint, a drop zone or a bar of a mode is an
  overlay (`absolute`, `fixed`), or it takes a place that is already there.
- **A mode (edit, reorder, select) changes everything in one frame**, with the same heights and
  paddings in the two modes: the room of its handles is kept out of the mode too.
- **A dialog has one size in all its tabs and states**, and a loading state has the size of the
  content that comes after it (a skeleton of the real size).
- **The size of a dialog depends only on what is known at the click.** Its box is there from the
  first frame, and the wait, the data, the empty text and the error use the same box. Three cases:
  - The shape of the content is known: the wait is a `ListSkeleton` with the same rows.
  - The length of a list is not known: the list scrolls in a box with a fixed `h-*`, never a
    `max-h-*` alone. A box that clips keeps the room of the rings (`relative -m-1 p-1`).
    A box that scrolls with no control inside takes a tab stop, in each state: `tabindex="0"`,
    `role="group"`, an `aria-label` and a focus ring. Without it, the keyboard cannot scroll it:
    the focus loop of a dialog does not stop on it.
  - A list only illustrates a number (the people who hold a role): it does not scroll. It shows
    the names that fit, then "+N". The number is known at the click and gives the rows.
  - The states have other heights (a form, then its result): `stable` of `ScyllaDialog` has the
    height of the tallest one, and the root of each state is `flex-1`.
- **No line is reserved under a field.** This is a decision of the product. A message under a field
  takes no room at rest: it opens when it comes (`FieldMessage`), and the dialog can grow.
- **An error text is never cut**: no `line-clamp` and no `truncate` on it. A `title` does not show
  on a touch screen or on a keyboard focus.
- **A summary that follows the choices** ("After you save") is not under a field: it has a
  minimum height (`min-h-*`), the room of its text at the opening in French, at 1280 px and at
  375 px, with one empty line at most. It is never cut: a longer text makes the dialog grow.
- **The limit:** a dialog can grow when a person adds a row, opens a part or gets a message under a
  field. It does not change its size when data arrives.
- **A preview takes the box of what it previews** (the text stays below it, `invisible`), so
  the parts under it do not move.
- **The scroll area of the frame keeps the room of its scroll bar** (`[scrollbar-gutter:stable]`
  in `ShellFrame`): a page that grows does not get narrower.

Test it with `expectNoLayoutShift(action, elements, { within, align })` of `@test/layout.ts`: it
fails when the action replaces a watched element, or changes the texts or the size classes of a
part that can push it. jsdom has no layout, thus also check the change in a browser: read the
rect of the controls around the click at each animation frame (`requestAnimationFrame`) for one
second, before and after the click.

### `primitives/` — the primitives

The primitives, on **`bits-ui`**. They are adapted from the React components of shadcn/ui (MIT,
see `primitives/README.md`): the Tailwind class strings were copied, then changed where the design
needed it. They are our code now, not vendored code: no CLI and no upstream update manage them. Import them from `@scylla/ui/primitives`. A primitive is ported when its
first consumer needs it — there is no primitive here without a consumer.

**`command`** (`primitives/command/`) is on `Command` of bits-ui. `CommandInput` puts `autofocus` on the
`<input>` element, because `DialogContent` gives the focus to the `[autofocus]` element, and the bits-ui
input removes this attribute.

**`resizable`** (`primitives/resizable/`) is on **`paneforge`** (listed in the `vendor-ui` chunk and a
peer dependency, like bits-ui). `ResizablePaneGroup` and `ResizableHandle` are wrappers;
`ResizablePane` is paneforge's `Pane` aliased, and `ResizablePaneApi` is its `PaneAPI` type.

- **Sizes are percent** of the group (`defaultSize`, `minSize`, `maxSize`), not pixels.
- **A panel that can close** is `collapsible` with `collapsedSize={0}`. Bind the pane
  (`bind:this`) to get `collapse()` / `expand()`, and listen to `onCollapse` / `onExpand` to know
  of a drag that closed or opened it. Keep `defaultSize` constant: it is part of the pane
  constraints, and a change resets the layout of the whole group.
- **A size that lasts** between visits: give the group an `autoSaveId`. paneforge saves one
  layout per set of panes, keyed by their `order` and constraints (not their ids): two modes
  of one pane need different constraints, or they share a layout.
- **A pane that comes and goes** (an `{#if}`, an `{#each}`, a `{#key}`) needs an `id` and an `order`,
  or the group cannot place it. A change of the number of panes resets the layout of the
  group, unless `autoSaveId` restores it.
- **The handle** has the `separator` role, named "Resize panel" (`aria-label` replaces it).
  The group draws no border: the handle is the line between two panes.
- **Animation is in the group's classes**, not in JavaScript: a pane eases its `flex-grow`
  (200 ms) when it collapses, expands or changes size, but not while a pointer drags a handle
  (`data-active="pointer"` on the handle, read with `:has()`), so the drag follows the pointer.
  A pane that collapses during a drag still shrinks smoothly. `motion-reduce` removes it.

**`hover-card`** (`primitives/hover-card/`) is on `LinkPreview` of bits-ui, the name that bits-ui
gives to the hover card of Radix. `HoverCard` and `HoverCardTrigger` are aliased, `HoverCardContent`
is a wrapper in a portal.

- The trigger is an `<a>`. Give it your element with the `child` snippet, for example a `<button>`.
  The trigger has `aria-expanded` and `data-state="open"` while the card is open.
- The card opens on hover and on a focus from the keyboard, after `openDelay` (700 ms by default).
- As in Radix, the card is for a pointer. It is at the end of `<body>`, so Tab from the trigger
  does not go into it, and it closes when the trigger loses the focus. A keyboard reads the card,
  but does not use its links: put each link also on a page that a keyboard can open.

The sidebar (`Sidebar*`, `setSidebar` / `getSidebar`) keeps its open state in a Svelte context
that `SidebarProvider` creates. `sidebar.state.svelte.ts` holds it; the mobile layout uses the
`svelte/reactivity` `MediaQuery`.

What a port has to get right, all of it invisible to the compiler:

- **`tsc` sees only a `.svelte` file's default export.** Anything a `.ts` must import — a `cva`
  config, a variant type — lives in a `.ts` beside it (`button-variants.ts`), never in
  `<script module>`.
- **`asChild` is bits-ui's `child` snippet**, and it rides through `...rest`. The trigger's props
  land *on* the caller's element: `<TooltipTrigger>{#snippet child({ props })}<Button {...props}/>`.
  The merged `data-slot` wins over the Button's own — `data-variant` is what still identifies it.
- **Parts that carry no styling are aliased from bits-ui in `index.ts`**, not wrapped.
  `Dialog`, `DialogTrigger`, `DialogClose`, `DialogPortal`, `AlertDialog`, `AlertDialogTrigger`,
  and `Portal` (renders its children at the end of `<body>`, above everything).
- **`AlertDialogAction` / `AlertDialogCancel` are plain `Button`s**, not bits-ui's own, which close
  the dialog on click. Every confirmation here keeps the dialog open and disabled while its
  mutation runs; the parent owns `open`. Do not "fix" this.
- **`DialogContent` and `AlertDialogContent` have one column, `grid-cols-[minmax(0,1fr)]`, and
  `break-words`.** An automatic column grows with a word that has no space (an address, a name),
  and pushes the title, the text and the buttons out of the card. A `grid` inside a dialog has the
  same column.
- The alert dialog is a **real** `role="alertdialog"` that ignores an outside click.
- **A modal content (`DialogContent`, `AlertDialogContent`, `SheetContent`) renders its element
  through the `child` snippet of bits-ui.** With `children`, bits-ui keeps `pointer-events: none`
  on `<body>` until the exit animation ends, and a click in that time is lost. With `child`, the
  lock ends when the modal closes. The overlay and the content also get `CLOSING_LAYER_CLASS`
  (`dialog/dialog-variants.ts`): while they fade out, the pointer goes through them. The test
  "gives the page back to the pointer when it closes" of each of the three fails without this.
- **bits-ui drops ARIA roles Radix set, and the wrapper puts them back.** The tooltip content had
  no `role="tooltip"`; the select trigger had every piece of the combobox pattern —
  `aria-haspopup`, `aria-expanded`, `aria-activedescendant` — but no `role="combobox"`. Nothing
  breaks loudly: `aria-describedby` still carries the tooltip text, the button still opens. Check
  the role when you port a primitive, and add it to *our* wrapper when it is missing.
- **Use `SearchSelect` before the `Combobox` parts.** The people field of `AddMembersDialog` uses
  the parts, because it holds chips and free text. The parts have these traps:
  - Below 640 px, `ComboboxContent` has the width of its field.
  - `Combobox.Input` does not open on a click. Open the list in `onclick`.
  - The default of `allowDeselect` is `true`. Set it to `false`, or a second pick clears the value.
  - Enter does not pick an option with an empty value. Give each option a value that is not empty.
  - bits-ui keeps the typed text after a close, and writes the label after a pick. `ComboboxInput`
    shows only its `value` prop, so the owner holds the text.
  - Enter with no highlighted row closes the list. Prevent the default in `onkeydown` to stop this.
  - bits-ui does not set `aria-controls` or `aria-haspopup`. Set them on the input.
  - A row of a floating list has no accessible name in jsdom, because the list has no position. A
    test reads the row with `findFloating`, and a field in the list with its placeholder.
- **A submenu is in a portal, as its menu.** bits-ui puts `DropdownMenuSubContent` in the menu,
  `absolute`. The menu is a `relative` scroller, thus it clips the submenu, which is beside it:
  the submenu opens, but it is not visible. `dropdown-menu.test.ts` fails when the submenu is in
  the menu. Below 640 px, there is no room beside the menu: the submenu opens under its item.
- **A menu gives the focus to its field marked `autofocus`.** Without this field, the menu takes the
  focus. If the field mounts after the menu opens, the field must also take the focus when it
  mounts (`{@attach}`), because Svelte's `autofocus` does nothing while another element has the focus.
- **CSS variable names change**: `--radix-*-content-transform-origin` becomes
  `--bits-floating-transform-origin`, and the select's available-height/anchor-width variables
  likewise. Nothing fails loudly if you miss one.
- **A centered modal does not slide.** Tailwind 4 centers it with the CSS `translate` property.
  tw-animate-css moves it with `transform`. The browser applies the two, thus the shadcn classes
  `slide-in-from-left-1/2` and `slide-in-from-top-[48%]` move the modal in from the left. Use
  `CENTERED_DIALOG_CLASS` (`dialog/dialog-variants.ts`): fade and zoom only.
  `dialog/centered-dialog.test.ts` fails when a source file has a centering translate and a slide.
- **Radix's `Indicator` parts become an `{#if}` in a children snippet** (checkbox, select item),
  because bits-ui hands the state to the snippet instead of mounting a separate node. The
  checkbox takes `indeterminate`: it then shows a dash and has `aria-checked="mixed"`.
- **An item that the user picks shows the pointer, as a button does** (`styles.css`). The shadcn
  classes give `cursor-default` to the items of a menu, a select and a command list: we use
  `cursor-pointer`. A disabled item does not show the pointer.
- **Highlight styles need `data-highlighted:`, not just `focus:`.** bits-ui never moves DOM focus
  into a listbox; it tracks the active option with `aria-activedescendant`.
- Composed primitives are driven from a `*.fixture.svelte`: their parts are components, so a
  `createRawSnippet` cannot build them.

Three things about testing them, all in the shared harness so nobody re-derives them:

- **`setup.ts` clears `document.body.style.pointerEvents` before every test.** bits-ui locks the
  page behind an open dialog and the lock outlives unmounting, which made the *next* test in the
  file fail with an error pointing at an innocent line.
- **`setup.ts` stubs `Element.prototype.animate`.** jsdom has no Web Animations API, and a Svelte
  `transition:` runs on it. The stub stays *running* rather than resolving, so a leaving node is
  still observable.
- **`findFloating(role, name?)` / `findTooltip()` from `@test/render.ts`** for anything in a
  floating layer — tooltip content, select options. floating-ui has no layout to measure in jsdom,
  so it leaves the wrapper at `visibility: hidden` forever: `getByRole` skips the subtree, *and*
  the accessible-name algorithm ignores its text, which is why the helper matches `name` against
  the element's text. Do not fall back to `getByText` — that would keep passing if the element
  lost its role, which is exactly the regression above.

An open-outside click is still out of `userEvent`'s reach; use `fireEvent.pointerDown(document.body)`,
which is what the dismiss layer listens for.

In `vite.config.ts`, `vendor-ui` holds bits-ui and everything it pulls (`@floating-ui`,
`tabbable`, `runed`, `svelte-toolbelt`), lucide and `svelte-sonner`. `clsx` goes in
`vendor-svelte`, because the Svelte runtime imports it too: in `vendor-ui` it made a circular
chunk.

## The design of a table

The primitives `primitives/table/` hold the one design of a table; `DataTable` is built on them.
The rows are **inset**: `TableFrame` (`rounded-2xl`, `border`, `bg-card`) keeps a 6 px margin
around the header and the rows. The header is a grey pill (`bg-muted`, 32 px, the labels in
`text-xs`, not uppercase). The rows are rounded (10 px) and 2 px apart: there is no line between
them. A row with `onclick` is `bg-muted/40` on hover; a selected row (`data-state="selected"`) is
`bg-primary/[0.07]` with an inset 3 px bar of `--primary`, which follows the rounded corner.

- **`density="compact"`** on `Table` is for a dense table with fixed sizes (a widget of the
  dashboard): no row gap, a header with no pill, no height and no padding (`text-xs
  text-muted-foreground`), cells with no padding, no radius and no `whitespace-nowrap`, rows
  with no hover and no selected look. The caller sets the row height on `TableRow` (`h-[26px]`):
  the height of a `tr` is a minimum. `Table` gives the density to its parts in a Svelte context
  (`table-density.ts`), and each part chooses its base classes, thus a class of the caller wins
  (`pr-2`, `pb-1.5`). Never style the parts with a descendant selector on the table: it beats
  the classes of the callers.
- **A row of a list is 56 px high.** `DataTable` sets it (`min-h-14` on a data row, which is a
  grid). A list on the `Table` primitives writes `h-14` on each body `TableRow`: the height of a
  `tr` is a minimum, and `min-height` does nothing there. The padding of a cell takes 20 px, thus
  its content is 36 px at most: a title line of 20 px and a caption line of 16 px with no gap, or
  an avatar or a tile of 32 or 36 px. A row whose data wraps (several role chips, a warning)
  grows. The pipelines table is the exception: 80 px, for its history chart. `TableCell` has no
  default height: a table that is not a list of items (`PermissionGrid`, `MarkdownView`) keeps
  its own rows.
- **The actions of a row are the last column**, aligned to the right, with a fixed width and no
  visible header: 64 px for the menu only, 100 px for one main action and the menu (the `px-4` of
  the cell, 32 px for each control, 4 px between them). In a `DataTable`, `size` = `minSize` and
  `meta: { align: 'right', card: 'actions', srOnlyHeader: true }`: `srOnlyHeader` keeps the header
  ("Actions") for the screen readers. A table with a fixed column gives no `size` to one column or
  more: when each column has a `size`, `buildGridTemplate` makes them all grow, and the fixed one
  too. In a `Table`, `TableHead class="w-16"` holds an `sr-only`
  text. Never an empty `th`.
- **Each header and each cell starts at the left**, a date and a count too: `DataTable` has no
  centered column. Only the row actions are at the right. A cell with two lines is
  `flex flex-col items-start`. The exceptions are not lists: the boxes of a permission grid and the
  figures of a `compact` table of a widget.
- **A caller sets no height and no text size on `TableHead`**: 32 px and `text-xs` in each table.
- The background goes on the **cells**: a `tr` does not clip it to the rounded corners. A row
  that has its own color writes `[&>td]:bg-…`.
- A cell does not wrap (`whitespace-nowrap`). A cell with long text writes `whitespace-normal`.
- A column that hides at a breakpoint leaves the row without its `last:` corner: the cell before
  it writes `max-md:rounded-r-[10px]`.
- The header of `DataTable` sticks. `computePageSize` counts the frame as 48 px
  (`state/responsive-page-size.ts`): keep it in step with these classes. The content can make a
  row taller, thus `createPagination` reads the height from the rows on screen
  (`measured-row-height.state.svelte.ts`: the tallest row and the gap, a value that only grows).
  `rowHeight` is the estimate until a row is on screen.
- An empty `DataTable` shows one row with a compact `EmptyState` ("No results", icon `SearchX`).
  A page gives its own state with the `empty` snippet: a search with no match and its action, or
  a first item to add. This row has no `data-part="data-table-row"`: it is not a measured row,
  because its height is not the height of a row. Do not put `morphHeight` on the body: the rows
  must stay the direct children of the `tbody`.
- The skeleton of a `DataTable` page is `ListSkeleton variant="table"`: its `rowHeight` is
  `DATA_TABLE_SKELETON_ROW_PX` by default (the row of `DEFAULT_ROW_HEIGHT`, with no gap). The
  frame classes are in `primitives/table/table-frame.ts`: the frame and the skeleton share them.

## Loading states

A skeleton has the shape and the size of the content that comes after it: data that comes does
not move the page.

1. The parts that do not wait for data render for real: a static title and description, the
   toolbar, the tabs, `FeatureHeader` (with no count), a back link. Only the parts that wait are
   `Skeleton`s.
2. The root of the skeleton has the classes of the root of the content (maximum width, grid
   columns, gaps, bottom padding). One skeleton block for each real block, at its height.
3. A text line keeps its line box: `h1` 40 px, `text-sm` 20 px, `text-xs` 16 px; the bar in it is
   28, 16 and 12 px high (`h-7`, `h-4`, `h-3`). Widths are fixed classes (`w-56`, `w-72`). An
   avatar or an icon tile keeps its size and radius. A button is `h-8`. A card is `rounded-xl`.
4. A table is `ListSkeleton variant="table"` (`rows`, `rowHeight` in px): the frame of a table, a
   header pill of 32 px, then rows 2 px apart, each with three bars. Its height is
   14 + 32 + rows x (rowHeight + 2) px, as the real table. The default
   `rowHeight` is the 56 px of a list row: set it only for a table with another height (the
   pipelines), from one constant beside that table.
   In a narrow box the skeleton is cards, with no frame. **A skeleton card has the height, the gap
   and the corners of the real card**, and comes at the same width:
   - `rowClass` gives the height of the usual card, measured in a browser with no optional line, at
     each width of the box where the list is cards. When a text of the card takes fewer lines in a
     wider box, add a step: `h-[142.5px] @min-[500px]:h-[120.5px]` (the cards are in a
     `@container`: the step is a width of the box, not of the window). Exact values: a half pixel
     counts on each card. Each list has one constant for it, beside its columns or its card
     component. The default is 136 px. A change of the real card needs a new measure. Measure in
     each language: when its steps are far from the English ones, the constant has one value for
     each language (`USER_SKELETON_CARD`).
   - `cardsBelow` is `cardLayoutWidthOf(columns)`: give it when the columns need more than 640 px.
     A test compares the constant with the columns.
   - The gap (10 px) and the corners (16 px) are those of `DataTable`. A list with its own cards
     gives its own: `class="gap-3" rowClass="h-[114px] rounded-xl"` (the apps and the runners).
5. Rows: the page size when the page has `createPagination`, else 5; 2 in a card.
6. One `role="status"` with `aria-busy="true"` and the label "Loading…" for each skeleton
   (`ListSkeleton` has them). No spinner for a page. `.skeleton` waits 250 ms, then breathes:
   add no other timing. The frame of the table form waits 250 ms too (`.skeleton-frame`), so a
   fast load shows no empty frame.
7. `ListSkeleton header` is only for a page whose header waits for data.

The skeleton goes at once, with no `out:`. The content comes with `in:enter`: `Card`,
`TableFrame` and `TableRow` have it, a plain `div` root gets it. The skeleton frame of a table has
no `in:enter`. A transition plays only when its own block comes: put `in:enter` on an element that
is a direct child of the block that replaces the skeleton. An element in a nested `{#if}`,
`{#key}` or `{#each}` that comes at the same time shows with no fade.

## `StatusShape`

The four dots of the logo, drawn on a canvas, take a form per state (`StatusState`, in
`data-display/status-state.ts`): `pending` / `idle` a hollow dashed ring in `muted-foreground` (an SVG that fades over the canvas; never a grid of dots, it reads as a drag grip); `running` the
marbles run round a circle (as the old Windows spinner: slow at the top, fast below, so they
catch up and part); `success` one disc; `failed` and `orphaned` a ×; `skipped` and `cancelled` a
slash. Its accessible name is `label`; `data-state` gives the state to a test.

- **A change of state is a move, never a jump.** Leaving running, the marbles go on from where
  they are, at their speed, and the way out depends on the new state (a spiral into the disc, a
  shot into the cross, a line that shrinks into the slash). Joining running, each form has its
  own way in. `status-shape.engine.test.ts` fails when a dot moves more than 10 units (of 400)
  in a frame.
- **Five files, five roles**: `status-shape.forms.ts` the forms and the colors of each state
  (theme tokens `--status-*`), `status-shape.raster.ts` the metaballs into pixels,
  `status-shape.engine.ts` the springs and the moves (plain TypeScript, no DOM),
  `status-shape.loop.ts` one animation loop for every shape of the page, and
  `status-shape.attachments.svelte.ts` the canvas, the colors of the theme, and no drawing off
  screen.
- **The raster is the hot path**: typed arrays and plain loops, run for each pixel of the box
  around the dots, each frame. Keep it so.
- Reduced motion (the OS or the app): every change is instant, nothing breathes or runs. A change of
  the setting applies to the shapes on the page (`setReduced`).
- jsdom has no canvas: `test/setup.ts` gives no 2D context, and the shape keeps its name only.

## `ShareLinkButton`

The button of the top bar that gives the link of the page: outline, 32 px, a `Link` icon, a
tooltip below it. `url` gives the link (default: the address of the page at the click); `null`
hides the button. `hint` is the second line of the toast, e.g. who can open the link. In a list
of items that each have a link (the versions of the release notes), use `variant="ghost"` and
give `labels` (`copy`, `share`) that name the item: the buttons then do not have the same name.

- **A computer copies, a phone shares.** With a coarse pointer and `navigator.share`, the label is
  "Share link" and a click opens the share sheet of the system. Else the label is "Copy link" and
  a click writes the clipboard. A computer can have `navigator.share`: it still copies.
- A copy or a share swaps the link icon for the check (`text-status-passed`, `swapIn` and
  `swapOut`) for 2 s and a toast ("Link copied",
  "Link shared") with `hint`. A refused copy shows the error of `copyToClipboard` and tells to
  copy the address from the address bar. A cancelled share sheet (`AbortError`) tells nothing;
  a share that fails for another reason copies.
- The focus stays on the button. The toaster (`aria-live="polite"`) announces the result.

## `SegmentedControl`

A toggle group of one choice (`ToggleGroup` of bits-ui: the radios, the arrow keys, Enter and
Space). The selected background is not on the segment: it is one thumb under the segments
(`data-part="segmented-thumb"`), which moves to the new segment.

- **The thumb measures the segments** (`thumb.attachments.svelte.ts`, `offsetLeft` and
  `offsetWidth`, not `getBoundingClientRect`, which a transform of the page changes). A
  ResizeObserver on the track and the segments makes it follow a new label or count. A new
  value stretches it: the leading edge goes first, then both edges settle on a spring
  (`thumb-motion.ts`, plain TypeScript, tested in node). A resize in the middle of a move
  settles from where the thumb is. With reduced motion, the thumb goes to its place at once.
- **A count of 0 is not faded.** Its text keeps a contrast of 4.5:1; only the dot of the segment
  is lighter.
- **The value is bound with a function binding** on `ToggleGroup`. A click on the selected
  segment makes bits-ui clear its value; the setter ignores it, thus the segment stays selected.
  With a plain `value` prop and `onValueChange`, bits-ui keeps the cleared value and shows no
  selection.
- **A count rolls** (`motion/count-roll.ts`): the old number leaves and the new one enters,
  up when the count grows. The chip is `aria-hidden` and an `sr-only` copy gives the current
  count to the name of the radio: the leaving number stays in the DOM during its transition (and
  in jsdom, where the animation never ends), and must not go into the name.
- **The height is the height of a field**: 32 px (`default`: a track of 2 px, `p-0.5`, and
  segments of 28 px) and 28 px (`sm`: segments of 24 px). The count chip never makes a segment
  taller: 18 px in `default`, 16 px in `sm` (`h-4 min-w-4 px-1`). A skeleton of the control
  keeps these sizes (`h-8 rounded-full`, or bars of `h-7` in a `p-0.5` box).
- **An option with a count of 0** fades its dot and its count, never its label: the label keeps its
  contrast, and the focus ring its color.
- **With no room, the segments scroll on their one line** (`scrollRow`, a fade on the side with
  more, no scroll bar), as the tabs do. Do not wrap them.
- **`reserveCount`** keeps the width of the chip for this number: an invisible copy of it is in
  the grid cell of the count. With no `count` yet, the chip is `invisible`, the name of the radio
  has no number, and the segment has the paddings of a counted segment. Thus a count that comes
  after the load does not move the controls beside the control.
- **A dot with `pulse`** grows a ring when its count grows.
- **`iconOnly`** shows only the icon of each option that has one, for a container that is too
  narrow for the labels. The label stays the name of the radio (`sr-only`) and is its tooltip
  (`title`); the segment keeps the height of the label line. The caller decides it from the width
  of its container, never on a click: `createCompactContainer` (the node list of a job page).
  A label that comes back fades in (`ENTER_MS`, the opacity only); the segment takes its new
  width at once, because the switch occurs while a pane is resized.
- `prefers-reduced-motion`: no stretch, no bounce, no roll and no pulse. The thumb slides in
  150 ms and the colors change in 150 ms.

## Widgets

The design is the page "Dashboard · widget set (proposal)" of the design file (node `1686:339`).
The Figma copies of `Widget`, `WidgetState` and `Chart/*` are local copies there, until the
library "scylla :: ui" publishes its page Widget.

- **The grid has 8 columns, or 2 columns below 768 px of its own width.** `WidgetGrid` is a
  container (`@container`), and the classes use the container variant `@3xl:`, not the viewport.
  The sidebar takes part of the screen, thus the viewport does not tell the room of the grid.
- **The numbers are in `widget-size.ts`, in one place.** `WIDGET_GRID` gives the columns, the
  row height and the gap of each layout: 98 px rows and 16 px gaps (wide), 80 px rows and 12 px
  gaps (narrow). `WIDGET_SPANS` gives the cells of each size. The components read them through
  CSS variables (`widgetGridStyle`, `widgetSpanStyle`) and the classes `col-span-(--…)`. Do not
  write a span or a row height as a literal class.
- **A widget places itself.** `Widget` sets its own span from its `size`. `grid-flow-row-dense`
  fills a hole with a later small widget.
- **A widget has a border and a faint fill**: `bg-muted/30`, no shadow. The fill parts the
  widget from the page in the two themes. Do not use `bg-card`: in the light theme, `--card` is
  the color of the page. Only the dashboard uses `Widget`, so the fill changes no other page.
- **The header is one line of 20 px** (`WidgetHeaderLine`): the icon, the title (an `h3`), `meta` and
  `aside` at the end. The title takes its room first, then `aside`, then `meta`. A part with no room
  goes away whole, never cut; a screen reader still reads it. Thus `aside` holds a count or a state,
  and a status that matters is also in the content. A control (a button, a link) goes in `action`: it
  always shows, and a long title is cut, with its whole text in a hint. A content with its own title
  uses `WidgetHeaderLine` too. In the size `xs` the header is small (12 px
  text), and the content is centered under it. `bare` keeps the header for the screen readers
  only, for a content that shows its own title. `shortTitle` is one word that replaces the title in
  `xs` on the narrow grid; the name of the widget stays `title`. A chart gives the names of its colors in `legend`,
  not in `aside`: with no room, they go under the title.
- **A widget with a chart gives its values as a table** (`data`, a `ChartData`): the marks show them
  on a hover only, or not at all. A button at the end of the header opens the table in a dialog. In
  the size `xs`, the header has no room: the small chart (`side`) is the button. A `bare` widget puts
  a `ChartDataButton` in its own header. Give `data` only while the chart shows.
- **`@container/widgets` is the grid.** An element with its own container (`@container/card`) names
  the grid in its classes: `@max-3xl/widgets:`. A class with no name reads the nearest container.
- **The padding is 24 px (16 px on a phone), 12 × 20 px for `xs`.** The corners are 16 px.
- **The size of a phone is not the size of the design for `l`.** The design draws `l` 370 px
  high on a phone. Four rows of 80 px and three gaps give 356 px.
- **`WidgetState` replaces the content, not the widget.** The header stays: the user still sees
  which widget it is. Each state has a generic title and description; a widget gives its own
  texts (`title`, `description`). The action (Retry, Choose data) does not show in the size
  `xs` of the wide grid. On the narrow grid, only `l` keeps the icon of the state, `xs` and `s` give
  the description to a screen reader only, and `xs` shows its action: a retry is an icon beside the
  title, another action ("Add a runner") takes the line. `loading` is a `status` with a skeleton
  for each size.

## Charts

The `Chart*` parts are marks, not charts: the widget draws its chart with them.

- **`ChartTone`** names a color: the states of a run (`passed`, `failed`, `running`, `queued`,
  `canceled`, `skipped`) and `primary`, `info`, `warning`, `muted`, `outline` (a grey ring: it did not occur). `chart-tone.ts` maps it to
  the theme tokens. Do not give a mark a color class of its own.
- **`ChartSegment` takes its size from the caller** (`class`): a bar, a part of a stacked bar,
  the fill of a meter, a cell of a strip.
- **`ChartDelta` does not compute.** The widget gives the text ("+3.4 pts"), the direction and
  the tone. `deltaTrend(change, better)` gives the direction and the tone from a change.
- **`ChartRing` holds at most 3 arcs** over a muted track. `ringArcs` (plain TypeScript, tested
  in node) places them: a gap after each arc when there are several, a minimum length so that a
  small part stays visible. The value in the middle is HTML over the SVG, not an SVG `text`.
  `label` is the accessible name of the ring.

## A part under a list

A list that a search, a filter or a tab makes shorter moves the part under it. Put
`{@attach keepHeight(() => items.length)}` on the box of the list: it keeps its largest height, at
most the one of the window, and
measures again when the count of its items or its width changes. While the list loads, a part under
it does not show: the skeleton does not have the number of rows of the list
(`WorkspaceMembers.page.svelte`).

## The width of the container, not of the window

The sidebar takes a part of the window: at 768 px, a page has 422 px. A list and a grid of cards
read the width of their own box, and all change at the same width. One list has its own width: the
roles are cards under 800 px (`ROLE_CARDS_BELOW_PX`), as the names, the chips of the permissions
and the holders do not fit in 640 px. A table of permissions, which has one column for each action,
is a list under 560 px (`PERMISSION_CARDS_BELOW_PX`):

- A list of rows is cards under `CARD_LAYOUT_WIDTH_PX` (640 px): `DataTable`, `ListSkeleton`, and
  `createCompactContainer(CARD_LAYOUT_WIDTH_PX)` for a plain `Table`.
- A grid of cards has `CARD_GRID_CLASS` (`layout/card-grid.ts`): 280 px for a card at least, three
  cards in a row at most. It needs no `@container`, which moves a `fixed` child (a dragged card).
- In a test, `sizeBoxes(width)` of `test/layout.ts` gives a width to each box.

## `DataTable` on a phone

Below `CARD_LAYOUT_WIDTH_PX` (640 px) of its **own** width, `DataTable` renders one card per row
instead of a table. It measures its box, not the viewport: the sidebar takes part of the screen.
A table whose columns do not fit is a list of cards too, on a wider screen (`cardLayoutWidthOf`):
its limit is the sum of the `minSize` of its columns and the 14 px of its frame (padding and border).
So a `DataTable` does not scroll to the side: give a `minSize` to each column, the room of its text.
A plain `Table` sizes its columns from their text: one long name pushes the actions out of the
frame. Give `TABLE_NAME_COLUMN_CLASS` to the head and the cells of the names,
`TABLE_TEXT_COLUMN_CLASS` to those of the other long texts, and `@container` to the `TableFrame`.
Check it at 1024 px with the sidebar open, in French.
`ListSkeleton` does not know the columns: give it the same limit with `cardsBelow` (see "Loading
states", rule 4).
The same cell snippets render in both layouts. Each column says where it goes in the card with
`meta.card`:

| `meta.card` | Place in the card |
|---|---|
| `title` | the top line. Several title columns sit side by side; the last one takes the free width |
| `actions` | the right end of the top line |
| `body` | full width, under the top line |
| `meta` (default) | the bottom line, after the column header as a label |
| `hidden` | not shown |

- **A click on a card is a click on the row** (`onRowClick`): on a phone a tap selects, like a
  click on the web. A selected card has `data-state="selected"`.
- **A cell that must render differently in a card** reads `getDataTableLayout().isCard` while it
  initialises (a Svelte context). `JobSource` uses it to start at the left edge. The actions of a
  row are the same in a card and in a table: they do not read it.
- Body and meta cells are aligned left in a card, even when the cell centres itself for the
  table (`*:justify-start`).

`FeatureHeader` has its own phone layout, from the viewport (`max-width: 639px`): "New" is an
icon (`newIcon`, `Plus` by default) with its label for screen readers only, and when something is
selected, "Select all", "Clear" and Delete go into a bar fixed at the bottom of the screen
(`data-part="feature-header-selection-bar"`). Without a selection there is no bar. The bar is one
line. It stays above the pagination: `PageFrame fill` gives the height of its last line in
`--page-footer`, and `--page-float`, the space that the scroll area of the list keeps at its end so
that the bar covers no row.
The confirmation of Delete names the count and the kind, from `label` and `pluralLabel` ("Delete 3
secrets?"). It follows the selection while it is open, and closes when nothing is left. The message
after it counts only what `onDeleteSelection` says it deleted (`BulkDeleteResult`), and has the reasons
of the refusals under the counts. While the delete
runs, the red button stays in its place, off, with the reason. A dialog that closes takes no click,
so `FeatureHeader` stops the second click of a double click on "Delete": it would go to the page.
A mode that takes no selection turns "Select all" off in its place (`selectDisabled`), and "New"
off with `canNew` and its reason: the buttons do not move. If this mode does not show the selection,
do not give `onClearSelection` and `onDeleteSelection`: they leave, and come back after it.

## `ContextMenu`

The menu of a right click. Put `<ContextMenu {groups} />` inside the element that opens it: a row
of a table, a card. It finds the nearest ancestor that matches `target`, by default
`CONTEXT_MENU_TARGET`: a `TableRow`, a row or a card of `DataTable`, or an element with
`data-context-menu-target`. Give the actions of the buttons and of the kebab menu of the row,
with the same handlers: the menu adds no action of its own.

- **`groups` is data.** A group is a list of items, and a separator goes between two groups. A
  falsy item is left out: write `canRun && { … }`. An item is an action (`label`, `icon`,
  `iconColor`, `onSelect`, `variant`, `disabled`, `shortcut`, `checked`) or a submenu (`label`,
  `icon`, `value`, `groups`), one level deep. `iconColor` draws the icon with `ColorGlyph`: the
  folder of a group of projects.
- **The two menus of a row are one family.** The context menu has the measures of the
  `DropdownMenu` primitives: do not give it a height, a radius, a padding or a shadow. An item has
  the label and the icon of the same item in the kebab menu.
- **The menu sorts the destructive actions.** They go last, after a separator, wherever the
  caller puts them.
- **The browser keeps its menu** on a field, on a real link (`a[href]`: open in a new tab, copy the
  address), on a text that the user selected in the element before the click, and when no item is
  left (no permission). On macOS, the browser selects the word under the pointer before it sends
  `contextmenu`: the selection is thus read on `pointerdown`.
- **The keyboard:** Shift+F10 and the Menu key open the menu of the row that has the focus,
  under the start of the row, also when the focus is on a link of the row. The arrows, Home, End, Enter and Space move and select (bits-ui).
  ArrowRight opens a submenu and ArrowLeft closes it. Escape closes the menu, and the focus goes
  back to the element that had it, unless an action gave it to a dialog. Tab closes the menu and
  goes to the control after the element that had the focus, and Shift+Tab to the control before it,
  as in a kebab menu. After a right click, Tab goes to the first control of the row, and Shift+Tab
  to the control before the row.
- **The position:** the menu opens under the pointer (`pointerAnchor`) or under the row
  (`elementAnchor`), a point inside the viewport. floating-ui moves the menu sideways, and puts it
  above the point when there is no room below. The menu stays 8 px from the sides and 20 px from
  the bottom, for its shadow. Do not use `side="right"`: at 375 px, the menu fits on no side of a
  pointer at the center, and the window cuts it.
- **It closes** on a click outside, on a right click out of its element, on a scroll, on a
  resize and on a move of the history. A route change unmounts it. While it is open, the element
  has `data-context-menu="open"`: `TableRow`, the cards of `DataTable`, `CompactCard`, `ListRow` and
  `Tile` keep the look of a hovered row. An element of a feature sets this look itself.
- **A click outside only closes the menu**, as for a kebab menu: the page gets no press and no
  click. The page stays live under the menu (`preventScroll={false}`), so that a right click opens
  the menu of another row at once, or moves the menu in the same row.
- **The release of the right button selects no item.** On macOS and Linux, the menu opens on the
  press, and bits-ui selects the item under a release for any button.
- `shortcut` is a hint only. The menu does not bind the key.

## Destructive actions

An action that deletes, removes, revokes, disables or deactivates something has one look in all
the app: red, and the red comes from a variant.

| Where | Use |
|---|---|
| A menu | `DropdownMenuItem variant="destructive"`. The destructive items are the last items, after a `DropdownMenuSeparator` |
| A context menu | `variant: 'destructive'` on the action. `ContextMenu` puts the destructive actions last, after a separator |
| A button that stands alone: in a header, a settings section, a `DangerZone`, the footer of a dialog | `Button variant="destructive"` |
| An action on each row of a table or a list | A destructive item of the menu of `RowActions`, never a button in the row |
| An action in a side panel or on a row of a form | `IconButton variant="destructive"`, or `Button variant="ghost-destructive"` |
| The confirmation | `ConfirmOperationAlertDialog`: its button is destructive |

- Do not make an action red with a class (`text-destructive`, `hover:bg-destructive-subtle`).
  Use the variant.
- The icon of a delete is `trash-2`. Lint refuses the import of `trash`.
- A control that removes a row or a value of a form that is not saved yet (an argument, a chip)
  is not destructive.
- `extensions/scylla-base/src/shell/__test__/destructive-actions.test.ts` reads the labels of the
  actions of scylla-base. It fails when an action with a destructive label has no destructive
  variant, when a class makes an action red, when a destructive menu item is not at the end
  after a separator, or when a `RowActions` holds a destructive button.

## Rules that bite here

- **All titles use one font, and `styles.css` sets it.** Its `@layer base` gives `font-display`
  and `font-medium` to `h1` to `h6`, to `[role='heading']` and to `[data-slot='card-title']`, and
  one size to each `h1` that is not in a card title. A utility replaces a rule of `@layer base`.
  Thus a title has no font class and no weight class, and an `h1` has no size, `leading-*` or
  `tracking-*` class. `layout/__test__/title-font.test.ts` fails when it has one. Text that is a
  title is a heading element: a `p` with a large or bold class keeps Funnel Sans.
- **A text has a size of the scale**, never `text-[13px]`. `__test__/type-scale.test.ts` fails on
  one, and its list `ALLOWED_SIZES` holds the exceptions with their reason: the nodes of a graph,
  which have a computed size, and the letter of an avatar of 16 px.

  | Class | Size | Use |
  |---|---|---|
  | `text-2xs` | 10 px | a mark of 24 px or less: a small avatar, the axis of a drawing. Never a text to read |
  | `text-xs` | 12 px | a help text, a label, a badge, the header of a table, dense facts |
  | `text-sm` | 14 px | the body, the controls, the rows |
  | `text-base` | 16 px | the title of a card, an input on a phone |
  | `text-lg` | 18 px | the title of a dialog only |
  | `text-xl` | 20 px | the title of a section |
  | `text-2xl`, `text-3xl` | 24 and 32 px | the title of a page on a phone and on a desktop, a figure |
  | `text-5xl` | 48 px | the one figure or sentence of a large widget |

  A size sets a line height too. Write a `leading-*` after the size when the height counts.
- **A section label is in sentence case**: `text-xs font-medium text-muted-foreground`, with no
  `uppercase` and no `tracking-*`. The same test fails on one.
- **A pill is a `Badge`.** `default`: what is new, or the user. `tint` with a `tone`: a status, or a
  mark of a feature. `secondary`: a value, a role, a count (`size="count"`). `outline`: a version or
  a note. The color of a status is in the fill, the icon or the dot; **its text stays
  `text-foreground`**: a text in the tone has less than 4.5:1 in the light theme. A control that
  looks like a badge takes `badgeVariants()`. A caller sets no height, radius or weight; only a
  badge with a button in it sets a height.
- **A color class names a token of the theme** (`text-success`, `bg-info/5`), never a color of
  the default palette of Tailwind (`text-green-500`, `bg-black`, `text-white`). A palette color
  does not change with the theme. A new color is a new token in `styles.css`. The dim layer
  behind a modal, a sheet or the tour is `bg-overlay/<opacity>`, and a line on it is
  `overlay-foreground`: the two tokens are the same in the two themes.
  `__test__/theme-colors.test.ts` fails when a class string of `apps`, `packages`, `sdks`,
  `extensions` or `catalog` names a palette color.
- **A choice card centers its control.** A radio, a checkbox or a switch in a `Label` (a card
  with a title and a description, or a row) is centered vertically on the whole label, not on
  the line of the title: `items-center` on the label, and no `items-start`, `items-baseline`,
  `self-start` or top margin between the label and the control.
  `extensions/scylla-base/src/shell/__test__/choice-cards.test.ts` fails when a label of
  scylla-base or of `@scylla/ui` does not obey this rule. It also reads each class of these two
  packages that places a control by a selector (`[role=checkbox]`, `data-slot=field-content`),
  for example the variants of a `Field`, and fails when this class puts the control on the
  first line.
- **A card header centers its action.** `CardAction` is centered vertically on the title and
  the description (`self-center`), not on the line of the title. `DangerZone` and the
  `SettingsSection` of scylla-base put the action beside the text, or under it when the card is
  too narrow for both (a phone): the header is `flex flex-wrap items-center`, and the text is a
  block with `grow basis-64`.
- **A denied `GatedButton` is `aria-disabled`, not `disabled`.** A `disabled` button cannot
  take the focus. Then a keyboard or screen reader user cannot get the reason, and a dialog
  cannot give the focus back to the button. The denied button stays focusable,
  `aria-describedby` points to the reason, and the tooltip opens on hover and on focus. A
  click, Enter or Space does nothing, and it is `type="button"`, thus it submits no form. It is
  the same element when `allowed` changes. In a test, check `aria-disabled="true"`:
  `toBeDisabled()` reads only the `disabled` attribute.
- **An element that scrolls is `relative`.** This applies to each class string with
  `overflow-auto`, `overflow-x-auto`, `overflow-y-auto` or a `*-scroll` value. An `absolute`
  element (an `sr-only` text, a hidden input of bits-ui, a badge) gets its position from the
  nearest positioned ancestor. If the scroller is not positioned, this ancestor is outside the
  scroller, for example the `main` of `PageTransition`. Then the scroller does not clip the
  element, and the element does not move when the scroller scrolls. The element stays at its
  position in the full list, below the visible part. Thus it makes the scroll area of the page
  larger, and the page shows an empty zone below its end. Put `relative` in the same class
  string as the `overflow-*` class. `layout/__test__/scroll-container.test.ts` fails when a
  class string has a scroll class and no `relative`, `absolute`, `fixed` or `sticky`. An
  element that gets its position from a different class string goes in `POSITIONED_ELSEWHERE`
  of that test, with the reason. `dialog-content.svelte` and `alert-dialog-content.svelte` are
  the only ones: they are `fixed` through `CENTERED_DIALOG_CLASS`. Do not add `relative` to
  them: `cn()` keeps the last position class, thus `relative` replaces `fixed`.
- **A page that scrolls with the frame ends with 80 px (`pb-20`), which `PageFrame` gives.** The `main` of
  `PageTransition` is `absolute` and has the height of the view. A page that is taller goes out
  of this `main`, and the padding of the frame does not go below an absolute box. Thus, without
  its own padding, the last element of the page touches the bottom edge of the window. An
  overlay of the shell (`shell.overlays`) can also float in the last 56 px of the view, at the
  right: the Feedback launcher of the Enterprise build. 80 px holds this zone and a gap. A root
  with `min-h-full` also gets `shrink-0`: else the flex column of the `main` shrinks it to the
  height of the view, and the content goes out below its padding. A page that fills the view
  (`h-full`, with its own scroll area: an editor, the logs, the list of jobs) does not get it,
  because the padding takes height from its content. The frame cannot add this space for all
  pages: a page with its own scroll area has the same content height as a page that is taller
  than the view, thus only the page knows which of the two it is: `fill`.
- **The frame keeps the band of the overlays free below a page that fills the view.** A module
  gives the height of this band in `shell.bottomInset` (the Feedback launcher: 56 px). The frame
  sets it in `--shell-bottom-inset` on its scroll area (`0px` with no such overlay), and its
  bottom padding is at least this value. Thus the last row of a page that fills the view (the
  pagination of the jobs, the buttons of an editor) stays above the launcher. An element of a
  page that is `fixed` to the bottom of the view adds `var(--shell-bottom-inset,0px)` to its
  `bottom`, as the selection bar of `FeatureHeader` on a phone.
- **Between a `sticky` element and its scroller, use `overflow-clip`, not `overflow-hidden`.**
  `overflow-hidden` makes a scroll container. The `sticky` element then sticks in that box,
  which does not scroll, and it moves away with the content. `overflow-clip` clips the same
  way, also on the rounded corners, but it does not make a scroll container. The table of
  pipelines of the dashboard uses it.
- **One focus ring: the base layer of `styles.css` draws it.** Each `button`, `a[href]`, `summary`,
  range field and `[tabindex='0']` shows a solid outline of 2 px in `--ring`, 2 px away, on a
  keyboard focus. A raw control adds no class for it. Only a control with a border keeps its own
  (`outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50`: the
  fields), and a control in a box with no room takes a solid inset ring. Never a ring with an alpha
  alone, never a ring of its own with the outline too (`outline-none` turns it off), and never
  `outline-none` on a button or a link with nothing in its place:
  `src/__test__/focus-ring.test.ts` fails. A segment with no gap to its neighbours adds
  `focus-visible:relative focus-visible:z-10`.
- **A button whose call runs takes `pending`, not `disabled`.** `Button pending` is `aria-disabled`
  and `aria-busy`, looks disabled, and does nothing on a click or a submit. A browser takes the
  focus off a button that becomes `disabled`. `ErrorState` and the "Show more" buttons use it.
- **The second click of a double click does not go behind a dialog.** The first click on "Cancel"
  closes the dialog, and the second one would open what is under the pointer.
  `ignoreSecondClick(document)`, which `startCore` installs one time, stops a press at the same
  point for 500 ms after a click in a dialog. Write no local guard.
- **The focus never falls on `body`.** `keepFocusInPage(document)`, which `startCore` installs one
  time, acts when the focused control goes away (a "Try again" that worked, a deleted row, the last
  "Show more"): the focus goes to the first `[data-focus-home]`, else to the first heading, of the
  nearest part that is still in the page. A control of a dialog or a menu that closed gives it back
  to the last control of the page. A component that places the focus itself wins. Mark with
  `data-focus-home` the control that is the next step, when a heading is not enough ("Add a widget"
  of an empty dashboard).
- **A box that clips gives room to the focus ring, the border and the shadow of its content.**
  A box clips all that is outside its padding box: the focus ring (`ring-[3px]` is a
  `box-shadow` outside the border), the outline of a focused control, and a `shadow-xs` at rest.
  A box clips when it has a scroll class, `overflow-hidden` or `overflow-clip`, when it is a pane
  of paneforge (an inline `overflow: hidden`), and the window clips too. `overflow-y-auto` also
  makes `overflow-x` `auto`, thus the box clips on the left and on the right too.
  - **The room is 4 px.** It holds the largest ring: the base outline (2 px, 2 px away), `Button`
    (`ring-2` + `ring-offset-2`), a field (`ring-[3px]`), `shadow-xs` (2 px). A control with a negative margin needs its margin
    in addition: "More" of the glyph avatar editor (`-ml-1.5`) needs 10 px.
  - **Give the room with `-m-1 p-1` on the box that clips.** The content keeps its place. Put
    the `pr-*` for the scroll bar after `p-1` (`-m-1 p-1 pr-2` replaces `pr-1`). Read the five
    traps:
    1. A negative margin replaces a margin of the box (`mt-*`, `mx-auto`, `space-y-*` of its
       parent). Write the sum.
    2. A fixed `h-*`, `w-*`, `min-w-*` or `max-h-*` on the same box includes the padding
       (`box-sizing: border-box`). Add 8 px to keep the content size: `h-[19.75rem]` for 308 px
       (the body of `IconPicker` in `AppIconForm`), `last:min-w-26` for 96 px (the last cell of a
       `DataTable` card).
    3. On a scroller with a `sticky` header, a vertical padding moves the header by 4 px and
       changes `clientHeight`. Use `-mx-1 px-1` there only.
    4. An `absolute` child with `inset-*-0` follows the padding box. Give it `inset-*-1`. In a
       grid, an `absolute` child on a grid line (`col-start-1`) counts its inset from that line,
       not from the padding box: give it `col-start-auto` too (the screen of `ScreenStack` that
       slides back).
    5. `cn()` drops `px-1` when a caller passes a `p-*` class. The margin then stays alone and
       moves the box. A part that takes `class` and clips owns its horizontal margin and padding
       (`ScreenStack`): a caller does not pass `m*` or `p*`, and puts a card around it.
  - **A control that the keyboard focuses comes whole into view, 4 px from the edge.** A browser
    scrolls a control that is out of view. It does not scroll one that is partly in view: its ring
    stays cut. `keepFocusInView` does it: one listener on the document, which `startCore` and the
    catalog install one time. A scroller needs no class and no attachment, and a new one gets it
    too.
    - It acts only on a focus that comes while Tab, an arrow key, Home, End or a Page key is down.
      A press of a pointer and a focus from a script (the opening of a dialog, the focus back
      after a menu) move nothing.
    - It moves each scroller that cuts the control, the innermost first, at once.
    - It never moves a box with `overflow: hidden` or `clip`, the scroller behind a `sticky` part
      (on the axis where the part sticks) or behind a `fixed` part, or an axis on which the
      control is larger than the room.
  - **The 4 px come from CSS.** Tab, a script `focus()`, `scrollIntoView({ block: 'nearest' })` of
    a list (the arrow keys of a command list) and `keepFocusInView` all read the scroll margin of
    the control. The padding of the scroller does not count there, thus `-m-1 p-1` alone does not
    keep the ring whole. The base layer of
    `styles.css` gives each control (`a[href]`, `button`, the fields, `summary`, `[tabindex]`,
    `[role=option]`, the menu items) `scroll-margin: 0.25rem`: a scroller needs no class for this,
    and a new one gets it too. A `scroll-m*` class on a control wins.
  - **A field that turns off its own ring is in a box that shows it**: `focus-within:border-ring
    focus-within:ring-[3px] focus-within:ring-ring/50` on the box (the people of "Add members", a
    field with chips). The box is larger than the field, so the field takes a scroll margin that
    holds the box and its ring: `scroll-m-3`, or `scroll-my-8` for the hidden radio of a row.
    `scroll-container.test.ts` fails when a file has a ring on `focus-within:`,
    `has-[:focus-visible]:` or `has-focus-visible:` and no `scroll-m*` class. It does not measure
    the margin: measure it in a browser.
  - **A link that covers its row** has a ring larger than its text too. When the height of the row
    is fixed, the link can draw its ring on an `::after` over the row (`focus-visible:after:ring-2`)
    with a scroll margin that holds the row (`ProjectCardPipelineRow`): the same test fails with no
    `scroll-m*` class. When the texts of the row wrap, no fixed margin holds it: the link itself is
    `absolute inset-0`, with its ring and its name from the title (`aria-labelledby`), and the base
    margin is enough (`NotificationRow`).
  - **A part over the content of a scroller adds a scroll padding of its height on its side**: a
    sticky header, a fade, a band of the shell. Else the keyboard stops a control under it.
    `DataTable`: `scroll-pt-10` on its frame (6 px of padding and the 34 px header).
    `GlyphScrollArea`: `scroll-pb-10` (its fade). The page scroller of the shell:
    `scroll-pb-(--shell-bottom-inset)`. A sticky footer of `ScyllaDialog` has its own
    attachment (`keepFocusAboveFooter`).
  - **A box that clips only for its rounded corners does not clip.** Give the first and the last
    child the inner radius (the zoom buttons of a graph: `FLOW_CONTROLS_CLASS` of scylla-base).
    `Badge` does not clip: a long text clips itself in a `truncate` span. A row that clips only
    what goes past its end takes `overflow-x-clip` with `-mx-1 px-1` and 8 px more width (the
    status bar of scylla-base: `w-[calc(100%+0.5rem)]`).
  - **A `ResizablePane` that cannot collapse takes `overflow-visible!` with `min-w-0`**, and its
    `ResizablePaneGroup` too (`JobLogWorkspace`). The important class wins over the inline style
    of paneforge. A pane that collapses keeps the clip. A row of the pane that can be wider than
    the pane at its minimum size clips itself with `overflow-x-clip` (the header of the node
    list of a job): else it paints over the handle and the next pane.
  - **A control at the edge of the window takes `focus-visible:ring-inset`** (the separator of
    the rail), or an inset outline (`focus-visible:-outline-offset-2`). No padding can help
    there. A control that fills a box with `overflow-hidden` takes `focus-visible:ring-inset`
    too.
  - **How to check.** `layout/__test__/scroll-container.test.ts` fails when a class string with a
    scroll class has no padding utility and its file is not in `NO_RING_ROOM`, with a reason. It
    cannot see `overflow-hidden` or the layout. It also has two limits: `NO_RING_ROOM` is keyed by
    file, so a new bare scroller in a listed file passes; and any padding utility passes (`p-0`,
    `pt-2` alone, `[&>*]:p-1`), so check the side where the ring meets the edge.
    `e2e/focus-rings.e2e.ts` measures in a real
    browser: `clippedParts(page)` of `e2e/clipped.ts` focuses each control, reads each part at
    rest, and gives each ring, border or shadow that a box cuts. `clippedWhileKeying(page, keys)`
    presses real keys and measures the focused control after each key: a side that the scroller
    can still scroll counts there. At rest, the window edge cuts
    only a box that is out of the window: the shadow of a part inside the window is not compared
    with the window edge, so check a floating card near the edge by eye. In a browser, read the box of
    the control, its `box-shadow` and `outline`, and the padding box of each ancestor that clips.
- **`selectionStore` is keyed by feature.** `createSelection('jobs')` and
  `createSelection('users')` are independent. Never add a second selection store. The key names no
  project, and the store lives as long as the tab: never give its ids to a server call, read
  `createFeatureSelection`.
- It, `dialogHoldStore` and `contextStore` (scylla-base, `@platform/context`) are the app's **only**
  global UI stores (`permissionsStore` in `@platform/authz` holds the permissions). Everything else
  is TanStack Query (server state) or local `$state`.
- **`dialogHoldStore`** has one field, `held`. While it is true, every `ScyllaDialog` keeps open on
  Escape and on a click outside, hides its close button and each control with
  `data-dialog-dismiss`, and stops its focus trap. A dialog that has a control that closes it (Cancel,
  Close) marks that control with `data-dialog-dismiss`. The guided tour of scylla-base sets the store.
- **Never put server state in a shared store.**
- A component used by ≥ 2 features moves here and gets exported from its group barrel — when
  it passes the test above. A component used by one stays in that feature.
- `primitives/` keeps the shadcn/ui API (part names, `data-slot`, variants), so that a reader
  who knows shadcn knows them. Prefer composing over editing; if you must edit, keep that API.
- Adding to `@scylla/ui` needs a second real usage. One usage stays inline.
- `data-part` marks the inner parts of a composite that code outside may point at:
  `feature-header-new` and `feature-header-selection-bar` (`FeatureHeader`), `code-snippet-copy` (`CodeSnippet`),
  `secret-reveal-secret` / `-next-step` / `-confirm` (`SecretRevealChecklist`), `data-table-row`
  (`DataTable`, in a table and in cards), `row-actions-menu` (the menu button of `RowActions`). The
  onboarding tour of scylla-base uses the three parts `feature-header-new`, `data-table-row` and
  `row-actions-menu`. Keep them; do not use `data-slot` for this, a primitive
  sets its own.

## Before done

`pnpm typecheck && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
— all clean.
New strings: `pnpm extract && pnpm compile`. After moving a component between modules:
`node scripts/restore-translations.mjs`.
