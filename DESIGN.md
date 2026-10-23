---
version: alpha
name: Amarula Website
description: A website for Amarula that shares the app's precise, tactile instrument language.
colors:
  site-background: "#fafafa"
  site-foreground: "#171717"
  site-muted: "#525252"
  site-card: "#ffffff"
  site-section-background: "#efefef"
  site-input: "#f0f0f0"
typography:
  body:
    fontFamily: IBM Plex Mono
  display:
    fontFamily: IBM Plex Mono
  mono:
    fontFamily: IBM Plex Mono
rounded:
  base: 0.625rem
---

## Overview

Amarula's website introduces a music-making instrument, not a generic software service. Carry over the app's quiet precision, matte surfaces, recessed displays, and tactile controls. Use the same hardware references: Teenage Engineering's OP-1, EP-133, and TP-7. Take their legibility, material hierarchy, and economy of controls rather than copying their layouts or decorative markings.

The website gives the instrument room to breathe. Keep marketing copy sparse and readable; reserve app density for the embedded product interface.

## Colors

Use the shared semantic website variables for surrounding surfaces and text. Keep the palette neutral. Inside product previews, use the app's colors only for their original meanings: track identity, recording, transport state, clipping, errors, and signal readouts. The monochrome liquid-chrome wordmark is the website's material accent.

## Themes

Every page, navigation control, preview surround, and footer must work in light and dark themes. Product previews receive the website's resolved theme and keep the app's corresponding surface hierarchy.

| Semantic role | Light | Dark |
| --- | --- | --- |
| site-background | #fafafa | #101010 |
| site-foreground | #171717 | #fafafa |
| site-muted | #525252 | #b5b5b5 |
| site-card | #ffffff | #171717 |
| site-section-background | #efefef | #191919 |
| site-input | #f0f0f0 | #242424 |

## Typography

Use IBM Plex Mono throughout the website: headings, navigation, body copy, forms, account pages, and the footer text mask. Use weight and scale for hierarchy, and tabular numbers for time, BPM, dB, and changing values.

Keep the app's own typography inside the real UI previews. Do not restyle instrument controls to match a marketing headline. Preserve sentence case and readable line lengths rather than adding ornamental labels.

## Layout

Keep the persistent navigation vertically compact, flush with the top and side edges, and set on a translucent vibrancy surface with only its bottom corners rounded. Show the transparent app emblem beside the wordmark, dark in light theme and inverted in dark theme. Product always returns to the top of the landing page. Keep Pricing and Docs reachable at narrow widths, and leave anchor targets clear of the navigation.

Use generous space around a small number of product demonstrations. Alternate full-width section surfaces with contained content; paint backgrounds on the sections themselves rather than extending decorative layers outside a narrow container.

Suppress landing-page boundary overscroll while preserving ordinary page scrolling. Keep the hero demo's enlargement tied directly to scrolling. Give the hero enough height to preserve the mixer’s control proportions. Keep the hero in its arrangement view. It expands toward the usable viewport beneath the navbar with side gutters, holds at its maximum size for interaction, then yields to the next section through normal page scroll. Enable hero controls only at maximum size; static and reduced-motion fallbacks are already at that size. With reduced motion or without scroll-timeline support, show a static preview without a long empty scroll segment.

## Elevation & Depth

Treat the website as the quiet frame around the instrument. Use matte panels, gently recessed display wells, and raised pressable controls. Keep content itself flat. Give a button depth because it can be pressed, not to decorate ordinary text or every content block.

The shared footer extends its background behind the main page’s rounded bottom corners, including at the end of scrolling and with reduced motion. Apply this boundary consistently to every page using the footer. Keep its wordmark smaller and left-aligned, set the credits close to the side edges, right-align the link columns, and omit a tagline above the wordmark. Keep its shader clipped to the letterforms, invert its light/dark lighting relative to the page theme, and retain a legible static wordmark fallback. Make the Tracktion credit monochrome and blend its background into the footer in each theme. Pause shader work when the footer is hidden and render a still with reduced motion.

## Shapes

Carry over the app's soft, compact controls and rounded panels. Use the shared base radius rather than introducing a separate radius language for each page. Keep thin semantic boundaries where they clarify controls; avoid outlining every section.

## Components

Build product previews from the actual app components and shared UI styles. The website's checked-in demo bundle is regenerated from the sibling app checkout with a local example session and a website-only bridge. Ordinary website builds must remain independent of the native app and its build tools.

The preview bridge has no access to native files, recording, plugins, account credentials, or Awma's network service. Keep supported interactions local and label the preview honestly. Make detail previews interactive immediately, with no opt-in overlay. Initialize each frame in the resolved website theme before its first paint and show a matching loading state until the frame confirms readiness. Theme changes must preserve the local example session. Preserve page scrolling at the boundaries of embedded scroll areas.

Reuse the app's existing pressed keys, trays, screens, knobs, switches, and panel proportions inside previews. Preserve accessible names and keyboard controls. Do not install an automatic synthesizer to make a MIDI preview produce sound.

The hero's local performance uses explicitly provided website sample files. Start muted, with the sound toggle beside the theme control. Scripted collaborator cursors must be labeled as a demonstration, edit the example session itself, pause offscreen or when hidden, and yield control at maximum expansion. Provide a pause control and a static interactive fallback for reduced motion. Fade the header's quiet ruled texture on the same expansion timeline.

Use motion to explain scale or confirm an action. Keep frequent controls quick and free of spring overshoot. Respect reduced motion from the start, keep scrolling native, and avoid animated layout changes on large surfaces.

## Do's and Don'ts

- Do preserve the app's visual and behavioral identity inside product previews.
- Do keep the website's expressive typography separate from dense instrument typography.
- Do use visible focus and keep essential navigation available on touch screens.
- Don't use color as unrelated decoration.
- Don't claim that the browser preview records, runs plugins, or calls the live agent.
- Don't replace native page scrolling with wheel interception or scroll locking.

Use the Rare UI scroll-progress pill on the landing page to show the current section and open a compact section navigator. Preserve native page scrolling, visible focus, keyboard dismissal, and reduced motion. Pricing questions use native expandable disclosures with one answer open at a time.

Each documentation topic has its own page, title, canonical URL, active sidebar link, and previous/next navigation.

Use one shared navigation surface for public and signed-in pages. On the dashboard, it moves into the main pane as its top bar while the brand moves into the sidebar; avoid a second floating navigation layer. Preserve the sidebar’s expanded default, saved preference, and mobile overlay behavior. Disable the shared layout transition with reduced motion.
