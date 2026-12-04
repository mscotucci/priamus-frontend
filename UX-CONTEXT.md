# UX context — Priamus Trips frontend

Reusable UX conventions. Single-screen details live in the mockups, behaviour in the slice `SPEC.md`. The conventions marked "to confirm" are a starting point taken from the mockups and are settled at the grilling of the first slice that meets them.

## Reference mockups

- The mockups of May 2026 in `E:\Priamus` are binding for layout and look: `Layout Shell _standalone_.html` (shell: sidebar, top bar, drawer under 900px) and `Pannello Segreteria _standalone_.html` (list page). A new screen starts from them; a screen they do not show (login, users) is drawn in their style, and every departure is put to Michele as a question.
- They are JavaScript bundles: open them through a local HTTP server, not as files.

## Style stack

- Angular (latest stable), standalone, zoneless, signals-first.
- Tailwind CSS 4 for layout only. Everything visual comes from the project's design system: tokens, `pt-` component classes, guidelines. No UI component library.
- Behaviour comes from native HTML (`<dialog>`, `popover`, `<details>`, `<input type="date">`) wrapped in dumb components under `shared/components`. Angular CDK enters only when a concrete case needs it.
- Light and dark themes, both complete; the theme is `data-theme` on the root element.
- Every colour is a token. No Tailwind palette colour and no hard-coded colour, in the app or in mockups.
- The same concept has the same icon in both areas: the trips are `route` in the back-office navigation and in the driver's bar (decided by Michele 2026-12-04).
- Icons: line icons on a 24px grid, stroke 1.8, as SVG through one shared icon component; no icon font, no emoji.
- The page ground is `bg`; content sits on `surface` cards with a 1px `border`. No shadows except under a floating menu.
- A label above a value is small, uppercase and muted (`pt-label`); the page title is large and in sentence case.
- Above the page title the top bar shows the breadcrumb (`pt-breadcrumb`): the levels above the page, from the section, in sentence case and separated by "›"; a level that is a page is a link in the primary colour, the section is plain text; the page itself is the title, never a level. It departs from the reference mockups, whose uppercase eyebrow read as part of the title (decided by Michele 2026-11-18).

## Design system grammar

- A component is a base class plus size and colour modifiers (`pt-btn pt-btn--sm pt-btn--primary`); states come from HTML and ARIA attributes.
- Sizes are `sm` (30px), `md` (36px, default) and `lg` (44px, touch), the same on every control, and `xl` (56px), which is the driver area's own: the root `pt-driver` gives it to the controls under it and `pt-btn--xl` to the main button; colours are `primary`, `danger`, `warn`, `success`, `info` and the neutral default.
- Three modifiers are the grammar's only exceptions, taken from the reference mockups: `pt-pill--purple` (the pill of a flat-rate price), `pt-stat--highlight` (the one stat card that stands out, in the primary colour) and `pt-row--anomaly` (a table row with an open anomaly).
- The driver look adds two modifiers of the choice card: `pt-choice--solid` (the checked card is filled in the primary colour) and `pt-choice--stacked` (title over hint, centred, for a row of short cards).
- A component enters the catalogue when a reference mockup or an approved screen uses it.
- A focused field shows one ring flush with its border, never an inner and an outer one; buttons and links show the detached ring only for the keyboard.
- The open list of a select is the design system's menu, through the browser's customisable native select.

## Two areas

- **Back-office** (secretariat, desktop first): dense tables, filters, drawers. Navigation is a column on the left; the current user and "Esci" sit at its bottom.
- **Driver app** (phone and tablet first, used in the cab): one task per screen, large touch targets (no control under 44px), no table. It never shows prices, rates or totals.
- The driver app takes its look from the May screenshots of the driver app (large cards with wide corners, the primary action card on the home, section icons) and none of their greeting, emoji or connection pill: the app does not work without network (decided 2026-11-23). A page has a bar with a back arrow and a centred title, or the brand and "Esci" on the home; its main button stays at the bottom of the screen.
- A driver form is a guided page like the contract's (`pt-question`), at driver size: one question open at a time, a tap on a card answers it and opens the next with no "Avanti", the choices (search and cards) sit inside the question, an answered question is a line with its answer and "Modifica". The question that opens is brought to the top of the screen without the page jumping. Changing an answer empties only the answers that no longer hold (decided 2026-11-23).
- What a driver does again is offered before it is asked: a form opens with the answers of the driver's last use proposed or already given; the last ended trip can be repeated from the home, and the other past trips from the button "Ripeti un viaggio" at the top of "Nuovo viaggio", which lists them in a dialog (Michele, 2026-12-04). A proposal is never saved by itself (decided 2026-11-23).
- A driver adds a trip, starts it and ends it, and each act leads back to the home, which shows what is in progress first; an end alone leads to "Viaggio concluso", whose two buttons lead to a new trip with the same answers or to the home. An act that cannot be done now is not offered, and a notice says why (decided 2026-11-24).
- The driver app is navigated through a bar attached to the bottom edge, shown on its top-level pages only (the home and "I miei viaggi"; a task page keeps its back arrow and its main button), never floating and without shadow: "Home", "Nuovo viaggio" (a raised round button in the primary colour, in the middle) and "I miei viaggi", each with icon and label; icons alone are not enough for drivers (decided by Michele 2026-12-04).
- On a screen 900px wide or more a driver page is the same content in one centred column of 640px, its main button at the end of the column (decided 2026-11-23).
- Every page of both areas works at phone width (375 px) without the page scrolling horizontally: wide tables scroll inside their own container.

## Lists and detail (back-office)

- A list page carries, top to bottom: title and main action, saved views, the figures of the current selection (stat cards), filter chips, the table, its total; views above figures as in the reference "Pannello Segreteria" (decided 2026-11-27 with the trip list).
- A filter on a registry that can be long (customers, drivers, vehicles, locations) is a chip whose menu can be searched; a filter over past records (trips) offers deactivated entries too, since old records use them (decided 2026-11-27).
- A wide table fits a 1280 px window beside the navigation without scrolling sideways: when a row has a short identifier (a trip number), that identifier is the link opening the drawer, instead of an action column (decided 2026-11-27); in a table such a link is underlined, so it reads as one among plain values (Michele, 2026-11-27).
- An open menu (a popover) closes when the page scrolls or the window resizes, as a native select does (Michele, 2026-11-27).
- Filters apply as soon as a value is picked and drive the table, the figures and the total together. A searchable list queries the API, never filters on the client.
- Lists that can grow are paged by the server.
- A column that has a filter is not sorted: its header is plain text, with no sort control.
- In a filter row the search field and the filter chips have the same height.
- A row's action buttons keep their short visible label ("Modifica") and are described by the element that names the row, its name alone (`aria-describedby` to its id), so a screen reader tells one row's "Modifica" from another's.
- A row with an open anomaly is highlighted. In a list that has a view of its anomalies (the trip list) the row keeps its place in the other views and the view gathers the anomalies, oldest first, with the action that resolves each in its row and a count on its chip; a warning banner over the views says how many there are and opens that view (decided 2026-11-30).
- Opening a row shows its detail in a drawer over the list, which keeps its state: search, filters, sort and page (confirmed by Michele on 2026-11-27 with the trip list).
- Rich entities (contract) are edited on their own page; a vehicle, four fields, is edited in a dialog (decided 2026-11-16), and so is a driver, four fields (decided 2026-11-19); a customer's own data are edited in a dialog, and its page, when contracts arrive, exists to hold its contracts (decided 2026-11-18); a single decision or a short form of a few fields in a dialog over the list, which keeps its state. A dialog with typed values closes with its cancel button or Escape, not by clicking outside.
- A configuration made of choices (a contract) is a guided page, as in the reference mockup `contratto_progressive_v5.html`: one numbered question card per question (`pt-question`), the next appearing when the previous is answered, an answered one showing its answer boxed like a selected choice card (`pt-question__answer`), with "Modifica" (decided 2026-11-19: the small pill of the mockup did not read as the answer); a question reopened with "Modifica" also offers "Annulla modifica", which closes it on the answer it had (decided 2026-11-19); the answers are choice cards (`pt-choice`: radio or checkbox, title, hint). Changing an answer clears only the answers that no longer apply (decided 2026-11-18). With the keyboard, the arrows move the selection of a single-choice question without confirming it; Space or Enter confirms, as a click does (decided 2026-11-18). A question whose choice opens fields to fill (the minimum) is confirmed only by its "Conferma": there the arrows, Space, Enter and a click all just select (decided 2026-11-19). Esc in a reopened question does what "Annulla modifica" does; on a "Modifica" the up and down arrows move the focus to the "Modifica" of the question before or after, and Enter reopens it (decided 2026-11-20). The keys are told with `pt-kbd` keys in `pt-keys` lines, never beside an action so the cards do not crowd: the page's own keys once under the introduction ("Da un «Modifica»: ↑ ↓ passa a un'altra domanda · Invio modifica"); a question's keys under its actions, only while it is open (`app-contract-keys`): "↑ ↓ scegli · Invio o Spazio conferma" on a single choice, "↑ ↓ scegli · Tab vai ai campi, poi «Conferma»" on a question that opens fields, plus "Esc annulla la modifica" once reopened (decided 2026-11-20).
- A list of items inside a guided question (the rates of a contract: per location, per pair, per vehicle) is one compact row per item, its name above its summary with "Modifica" and "Togli", rows that wrap on narrow screens; each item is added and edited in a dialog. No table inside a question card: it does not fit the card (decided 2026-11-21).
- A row of such a list may carry a third line, "Vale in …", listing the places it applies on, and an opt-in "Duplica" beside "Modifica" and "Togli"; the rate dialogs are wide (`pt-dialog--lg`, 672px) so a fieldset of places fits (decided 2026-11-23).
- A page that edits an entity guards against leaving with unsaved changes: a dialog "Uscire senza salvare?" for in-app navigation, the browser's own prompt for reload or close. Not after a save, not after a deliberate discard, not on session expiry (decided 2026-11-18). "Esci" on such a page asks with the same dialog before the session is closed (decided 2026-11-18). Dialogs need no guard: they close only through their cancel button or Escape.
- Destructive actions ask for confirmation in a dialog. An action the user may not perform is not rendered, never shown disabled.

- A file download is an outline button with the download icon and the format as its label ("Excel", "PDF"): in the top bar when it takes the page's whole selection, small in a row when it takes that row; it is not offered when there is nothing to export (decided 2026-12-03 with "Rendiconti").

- System settings live on the administrator's page "Impostazioni" (navigation group "Sistema"): one card per setting, each with its own "Salva" (decided 2026-11-20).

## Feedback

- A result computed from values the user is editing (the simulation of a contract) is removed as soon as one of those values changes, and the user computes it again: a result that no longer matches the page is never shown (decided 2026-11-20).
- Loading a list: the page title stays, a loading indicator replaces the table — when the list opens and when its search, filters, sorting or page change. When the same list is read again after a write, the table stays (so the focus stays where it was) and a small indicator shows at the end of the filter row until the new rows arrive. A button that is saving changes its label and is disabled, without an indicator; a row action that runs at once (enable) is marked `aria-disabled` instead, so it keeps the focus.
- A list that fails to load: an alert with "Riprova" replaces the table.
- Data that others change while a page is open (trips, statements, the driver's home) can be read again on demand: an outline button "Aggiorna" with the `refresh` icon in the top bar of a list page, an icon-only "Aggiorna" beside the close button of a drawer, an icon-only one in the driver's app bar. While the read runs the button is disabled and the table stays, as for any reload (Michele, 2026-12-04).
- A list a driver chooses from (vehicles, customers, locations) is read again each time its question opens, and the customers' list ends with "Aggiorna l'elenco" (Michele, 2026-12-04).
- A create, edit or delete that succeeds: a toast at the bottom right that dismisses itself after 4 seconds, one at a time. Loading never shows a toast, and neither does an error: errors are notices in the page.
- The refusal of a save shows as a notice at the top of its page, which is brought into view when it appears: the save can be pressed from the end of a long page (decided 2026-11-22).
- A select of a dialog whose options could not be read says so under itself, and opening the dialog again reads them again (decided 2026-11-22).
- A reversible, non-destructive row action (enable) runs at once without confirmation; its failure shows as a notice above the table.
- While saving, the form's buttons are disabled and the primary one shows progress.
- A text field (search, filter, form, amount) has `autocomplete="off"`: no browser suggestion under it. The login page alone keeps the browser's and password manager's filling of user name and password (Michele, 2026-12-04).

## Errors and validation

- In a form every input and select has the same height, and a button beside a field is as tall as the field.
- Forms validate before submit with the frontend's own Italian messages under each field.
- Server field errors (400 with `errors`) appear under the matching field.
- Domain errors (`errorCode`) appear as an alert at the top of the form or list, with the backend `detail`; the form stays open with the entered values.
- Failures without a usable body show a generic Italian message.

## Language

- No user-facing text is hard-coded: every label and message goes through the translation file. Italian (`it`) is the only language delivered; no language switcher.
- Translation keys are lowercase, dot-separated, grouped by feature (`common.actions.save`, `identity.users.list.title`), in one `it.json`.
- Dates and numbers follow Italian conventions through locale-aware formatting (`24/04/2026`, `1.248,50 €`); never formatted by hand.
- Texts owned by the backend (error messages) are shown as received; user-entered data are never translated.
- Code and identifiers are English and use the terms of the backend glossary (`Trip`, `Driver`, `Contract`, `Rate`).
