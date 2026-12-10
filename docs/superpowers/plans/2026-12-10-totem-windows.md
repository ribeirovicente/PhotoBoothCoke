# Totem Windows Frontend Implementation Plan

> **For agentic workers:** Implement this plan task by task in the current workspace. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a portrait, touch friendly Windows totem frontend for the approved fixed snow globe scene.

**Architecture:** Add `/totem` as a separate entry view inside the existing React client. Reuse the existing webcam hook and capture function. Keep the current photo booth flow intact. Show a framing preview until subject extraction and final composition are implemented.

**Tech Stack:** React, TypeScript, Vite, existing browser camera APIs and CSS.

**Spec:** `docs/totem-windows-architecture.md`

## Global Constraints

- The totem runs in a browser on Windows at localhost.
- The approved 9:16 scene stays a fixed asset.
- Guest controls must work by touch and fit portrait screens.
- The framing preview must not be presented as a finished export.

## Review Focus

- Webcam denied or occupied: show a useful recovery message and retry action.
- Camera stream: stop it when leaving the capture screen.
- Capture in progress: prevent duplicate shots and navigation.
- Small portrait screens: keep the primary action reachable.
- New session: discard the previous photo.

---

### Task 1: Dedicated totem flow

**Files:** Create `client/src/totem/TotemApp.tsx`, `client/src/totem/TotemCamera.tsx`; modify `client/src/main.tsx`.

- [x] Add a separate `/totem` entry and state flow: welcome, camera, review, preview.
- [x] Reuse camera capture with countdown, retry and developer test upload.
- [x] Keep photo in memory and clear it on a new session.
- [x] Run `npm run typecheck`.

### Task 2: Portrait touch UI

**Files:** Create `client/src/styles/totem.css`; update `client/src/main.tsx`.

- [x] Build the welcome, camera, review and framing preview layouts around the fixed asset.
- [x] Support 9:16 and smaller viewports with reachable touch buttons.
- [x] Run `npm run build` and inspect the screens in a browser.

### Task 3: Operating notes

**Files:** Update `README.md`; create `docs/totem-windows-architecture.md`.

- [x] Document Windows launch, test route, current preview limitation and next composition seam.
- [x] Verify `git diff --check` and diagnostics.
