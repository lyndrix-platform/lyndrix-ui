# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Infrastructure operators and administrators: self-hosters and IT-ops people who run
their servers, containers, IaC pipelines, monitoring and ITSM records through Lyndrix
plugins every day. They are technically fluent, work mostly on a desktop browser, and
reach for the Android app (a Capacitor WebView that remote-loads this same UI) when
they are away from the desk.

Secondary audiences, both real but not the optimisation target:

- Restricted users (viewer-style groups) who see a permission-filtered subset of the
  same shell.
- Plugin authors, whose React bundles render inside this shell and consume its
  `lx-*` classes, `--lx-*` tokens and the shared `@lyndrix/ui` surface.

## Product Purpose

`lyndrix-ui` is the React shell of the Lyndrix platform. It signs the user in, shows
platform state (core, Vault, plugins), and hosts every plugin's UI: as a routed page,
an embedded external service, or a floating panel. Success is an operator who gets
from "something needs attention" to the right plugin screen without thinking about
the shell around it.

## Positioning

Lyndrix is plugin-first: the core boots, secures (Vault, IAM) and coordinates, and
every capability arrives as a plugin installed by git tag. The shell is therefore a
host, not a feature set — its navigation, dashboard and panels are assembled at
runtime from what the installed plugins declare and from what the signed-in user is
permitted to see.

## Operating Context

- Served two ways: baked into `lyndrix-core` under `/app`, or from its own container
  behind the core API. Both are same-origin with the API.
- Production has no internet access. Fonts, icons and libraries are bundled; nothing
  loads from a CDN at runtime.
- The core can be single-instance or clustered; the shell shows boot, restart and
  plugin warm-up/maintenance states rather than failing requests.
- Before normal use there are bootstrap screens: Vault setup, Vault unseal, login
  (credentials plus optional SSO redirect providers).
- The Android app runs the same UI edge-to-edge in a WebView, so safe-area insets and
  touch input are first-class.
- Two UI languages today, German (default) and English; catalogs are served by the
  core, English is the source of truth.

## Capabilities and Constraints

- Sidebar, dashboard launchpad and routes are filtered by server-derived access
  (`GET /api/me/access`); the API enforces regardless.
- Plugins contribute routed React pages, runtime navigation entries (iframe, new tab
  or in-shell route) and floating, per-user pinnable panels.
- Theming is server-driven: the core emits `--lx-*` CSS variables per theme and mode
  (dark and light); users can override tokens per browser and edit themes in the
  built-in theme editor. Glass surfaces and a themed backdrop image are part of that
  system.
- **Public contract — must not break:** the `lx-*` CSS classes in `src/index.css`,
  the `--lx-*` token names, the `window.__lyndrix_*` globals and the `@lyndrix/ui`
  exports. Plugin bundles ship no Tailwind of their own and depend on these. The
  shared component classes are mirrored in `lyndrix-core` for the NiceGUI stack.
- Locale strings live in `lyndrix-core`, not in this repository. A string added here
  needs a catalog key there; until then `t(key, { defaultValue })` is the bridge.
- In-app navigation is client-side only (History API); a full reload cold-loads the
  SPA before plugin routes register.
- Releases are tag-driven Docker images built from the `package.json` version.

## Brand Commitments

- Name and mark: Lyndrix, with the logo in `public/logo.svg` / `LyndrixLogo`.
- The app shares its identity with the public homepage: deep navy surfaces, a cyan
  primary accent with sky-blue and violet companions, and the cyan-to-blue gradient
  on the wordmark.
- Typeface is a theme decision, not a shell decision. The built-in default theme sets
  JetBrains Mono as the UI face (the homepage's "developer's font" positioning) and
  ships a themed backdrop image per mode; the Inter stack in `src/index.css` is only
  the offline/first-paint fallback. Layouts must hold with either.
- The instance name shown in the shell is operator-configurable.

## Evidence on Hand

- Homepage pattern reference: `.design-sync/guidelines/homepage-patterns.md` and
  `.design-sync/conventions.md`.
- Platform and plugin documentation lives in the `lyndrix-core` repository (`docs/`).
- No user research, analytics or usability-test data exists in this repository;
  future work must not invent any.

## Product Principles

1. **The shell recedes.** Plugin content is the task; shell chrome stays quiet,
   predictable and out of the way.
2. **State is never ambiguous.** Booting, degraded, maintenance, inactive, no
   permission — each has a visible, named state instead of a blank or a spinner.
3. **One vocabulary for host and plugins.** A control looks and behaves the same
   whether the shell or a plugin rendered it; new styling goes through tokens and
   shared classes, never one-off values.
4. **Works where operators are.** Offline-safe, usable on a phone in the Android
   wrapper, and legible in both dark and light themes.
5. **Additive evolution.** Plugins are deployed independently of the shell, so the
   public class/token surface only grows.

## Accessibility & Inclusion

Best effort, no formal conformance target: fix clear failures (unreadable contrast,
missing focus indication, controls that cannot be reached by keyboard or touch,
motion that ignores `prefers-reduced-motion`) as they are found, without committing
to a WCAG level.
