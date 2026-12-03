# Changelog

All notable changes to the Lyndrix UI shell are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/). Releases before 1.9.0 are described in
the [GitHub release notes](https://github.com/lyndrix-platform/lyndrix-ui/releases).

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
