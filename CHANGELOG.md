# Changelog

All notable changes to the Lyndrix UI shell are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/). Releases before 1.9.0 are described in
the [GitHub release notes](https://github.com/lyndrix-platform/lyndrix-ui/releases).

## [1.12.2]

### Fixed

- **Settings, System info:** the database status badge said "Datenbank" in every
  language. It uses the translated service name now (the catalog key
  `boot.service.database`, served by core since before 1.13).

## [1.12.1]

### Fixed

- **Sidebar:** the counter of the "Settings" entry cut its label off in a narrow
  sidebar. It sits on the icon now.

## [1.12.0]

Settings in one place, laid out like the settings of Home Assistant. Works with
Lyndrix core 1.13.x; English texts for the new labels come with core 1.13.1.

### Added

- **Settings overview** with **Repairs** and **Updates** on top, each with a
  count, and the rest in named categories (extensions, account and access,
  system) with an icon and a one-line description.
- **Repairs:** plugins that failed, are blocked or report a problem, a missing
  Vault or database connection, an instance that is not ready. Built from the
  existing `/api/plugins`, `/api/health` and `/api/system/info`.
- **Updates:** plugins with a newer release, "update all" and the progress of
  running operations.
- Plugin management has a **Configuration** tab (formerly Settings › Plugins).
- **Security** (formerly auth providers) offers the PIN approval settings when
  `lyndrix.plugin.pin_approval` is installed.

### Changed

- **Sidebar:** the entries "Users" and "Plugins" and the "Core / Plugins" health
  summary are gone. "Settings" leads to all of it and shows a badge while there
  are repairs or updates. The profile menu no longer links to user management.
- `/plugins` and `/users` keep working and lead back to the settings.
  `/settings?section=plugins` redirects to `/plugins?tab=config`.

## [1.11.0]

### Added

- **`PinDialog`** for plugin bundles (`window.__lyndrix_ui.PinDialog`, also
  exported from `@lyndrix/ui`; shared UI contract 1.1.0): a modal numeric keypad
  with OK and delete, an error line, a lockout countdown (`lockedUntil`, epoch
  milliseconds) and an idle close after 30 seconds. It does not show or announce
  how many digits were entered, uses no input field, works with touch, mouse and
  a physical keyboard, keeps the focus inside and closes with Escape. Plugins
  check that it exists before using it, so they can name an older shell.
- **`Dialog`** takes an optional `className` for its panel.
- **Tests:** component tests run in jsdom (new development dependency).

### Notes

- Texts can be passed as `labels`; without them the shell asks for `ui:pin.*`
  and falls back to English.

## [1.10.1]

### Fixed

- **Settings › Info:** "UI Shell" showed 1.4.3 on every release since then. The
  version was a constant in the source that no release updated; the build now
  takes it from `package.json`, the same value the release is tagged with.

## [1.10.0]

Plugin kinds and tags in the plugin manager, and a configurable start page. Both
build on Lyndrix core 1.13.0 (plugin API 1.15.0) and stay compatible with older
cores: without the new fields the plugin manager looks as before and the start
page stays `/dashboard`.

### Added

- **Plugin manager:** installed plugins and marketplace entries show their kind
  (app, connector, card, dashboard, notifier, service, theme) and their tags.
  Both tabs can be filtered by kind, tag and free text; the filters live in the
  URL (`?tab=&kind=&tag=&q=`), so a filtered view can be linked. Installed
  plugins are grouped by kind when more than one kind is present.
- **Start page:** after login, and wherever the shell goes "home", it opens the
  user's own choice (preference `home.route`), else the system default
  (`home_route` of `GET /api/me/access`, set with the core setting `HOME_ROUTE`),
  else the built-in dashboard. A target is only used if it is a same-origin path
  to a page the shell serves and the user may open; a disabled plugin or a
  revoked permission falls back to `/dashboard`.
- **Settings › Profile:** a "Start page" card to pick the system default, the
  built-in dashboard, or any plugin page the user may open.
- **Sidebar:** navigation entries that point to the same page with different
  query strings (for example `?dashboard=<id>`) are marked active one at a time.
- **Tests:** `npm test` runs unit tests for the start-page resolver, the plugin
  filters and the navigation matching.

### Changed

- **Login:** the SSO callback and the login page return to the start page
  instead of always `/dashboard`. A `next` target is only followed if it is a
  same-origin path.
- **Sidebar logo and permission bounces** lead to the start page. A bounce from
  the start page itself goes to `/dashboard`, so it cannot loop.

### Notes

- The texts for these features ship with core 1.13.0. On an older core the shell
  falls back to built-in German texts for them.

## [1.9.0]

A design and accessibility pass over the whole shell. Nothing was removed from the
public surface plugins build on: every existing `lx-*` class, `--lx-*` token,
`window.__lyndrix_*` global and `@lyndrix/ui` export is still there. Several shared
classes changed how they render; those are listed under **Changed** because
plugins inherit them.

### Added

- **Design context:** `PRODUCT.md` describes who the shell is for and how it should
  feel, as the reference for future UI work.
- **Tokens:** `--lx-z-nav`, `--lx-z-panel`, `--lx-z-header`, `--lx-z-drawer`,
  `--lx-focus-ring`, `--lx-touch-target`, `--lx-content-veil` and
  `--lx-warning-text`. All have fallbacks in `src/index.css`, so a core that does
  not emit them yet needs no change.
- **Classes:** `.lx-dialog`, `.lx-dialog-overlay`, `.lx-dialog--fill` and
  `.lx-toast-stack`.
- **Tailwind:** opacity modifiers work on token colours (`bg-lx-accent/10`),
  `z-nav` … `z-toast` map to the layer tokens, and `coarse:` targets touch pointers.
- **Shell components:** one `Dialog`, `Tabs`, `Switch`, `PageHeader`, loading and
  error blocks, and shared overlay behaviour (Escape, focus trap, focus return).
  These are internal to the shell and not part of `@lyndrix/ui`.
- **Dashboard:** a strip at the top names plugins that report a fault.
- **Notifications:** mark all as read, clear all (with confirmation), error and
  empty states.
- **Boot screen:** a failed start offers a reload.

### Changed

- **Content veil:** the content area sits on a veil of the background colour
  (`--lx-content-veil`, 72 %) so titles and labels stay readable over the theme's
  backdrop image. Set the token to `transparent` to turn it off.
- **Touch targets:** under `pointer: coarse`, `.lx-btn`, `.lx-tab`, `.lx-input`
  and `.lx-select` are at least 44 px high, `.lx-btn--sm` 36 px, and
  `.lx-icon-btn` 44 × 44 px. Plugin pages on phones and tablets get taller
  controls.
- **Focus and motion:** links, buttons, tabs and switches show a focus ring on
  keyboard focus (zero specificity, so a component's own focus style wins), and
  `prefers-reduced-motion` is honoured. Both apply to plugin content too.
- **`.lx-btn--primary`:** the label uses `--lx-on-accent-text` instead of
  `--lx-bg`. Dark themes look the same; light themes get a dark label on the
  accent instead of white.
- **`.lx-tabs`:** the rule under the tab row is an inset shadow instead of a
  border, and the row scrolls sideways when it does not fit.
- **`html.lx-glass-all .lx-card`:** a sticky, fixed or absolute card keeps its
  position, and `.lx-card-accent` keeps its stripe.
- **Settings `Field` (`@lyndrix/ui`):** the label is tied to its control. Props
  are unchanged. Settings cards no longer lift on hover.
- **Profile menu:** the password form moved to Settings › Profile; the menu links
  there. The Users entry only shows with `feature:users.view`.
- **Plugin management:** "Install plugin" is the primary action and "Update all"
  secondary. Removing a custom repository asks first.
- **Sidebar health:** disabled plugins no longer count as a fault.
- **Sign-in and Vault screens:** one shared frame; the Vault screens use the
  standard buttons and inputs.
- **Toasts:** announced to screen readers, dismissible, above every other layer;
  errors stay for 12 seconds instead of 4.
- **Text:** sign-in, Vault screens, profile menu, notifications and error states
  go through the translation catalog. Keys the core catalog does not carry yet
  fall back to the previous German text.
- **Micro text sizes** follow the UI scale instead of fixed pixel sizes.

### Fixed

- Below 768 px there was no profile menu, no sign-out and no notifications.
- The plugin settings dialog opened from the profile menu was confined to the
  header, with its title and close button off screen.
- 54 classes of the form `bg-[var(--lx-…)]/NN` generated no CSS, so tinted
  backgrounds and borders were missing.
- A plugin list that was still loading, or had failed to load, was shown as "No
  plugins installed" on the dashboard and the plugin page; the user list had the
  same problem.
- Plugins in `error`, `degraded` or `blocked` state were shown in grey on the
  plugin page.
- Dialogs had no dialog role, did not close on Escape and did not hold focus.
- A crashed view stayed crashed after navigating to another page.
- Sign-in showed the raw backend error; a wrong password and an unreachable
  server now each have their own message.
- API keys and sessions were revoked with a single click.
- The settings page scrolled sideways on phones.
- Embedded services flashed white while loading in dark themes.
- `<html lang>` did not follow the UI language.
- `npm run lint` passes (it reported 9 errors before).
