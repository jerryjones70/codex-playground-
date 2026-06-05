# I&E Superintendent Control Center

A static, iPad-ready Progressive Web App (PWA) for I&E construction superintendents to track punch lists, SIPPs, startup readiness, lessons learned, and field photo attachments.

## GitHub Pages deployment

This repository includes a GitHub Actions workflow at `.github/workflows/pages.yml` that publishes the static app to GitHub Pages whenever `main` is updated. After the workflow runs, GitHub exposes the deployed URL in the workflow summary and in the repository **Settings → Pages** screen.

For a repository named `codex-playground-` under the `jerryjones70` account, the expected Pages URL is:

```text
https://jerryjones70.github.io/codex-playground-/
```

## Install on an iPad

1. Open the GitHub Pages URL in Safari on the iPad.
2. Tap the **Share** button.
3. Tap **Add to Home Screen**.
4. Launch **I&E Control** from the iPad home screen.

The app stores data locally in the browser with `localStorage` and caches the static assets with a service worker for offline field use.
