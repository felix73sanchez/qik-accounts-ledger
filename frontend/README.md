# Qik Accounts & Ledger — Frontend

The Expo app starts at the Qik home screen. It does not require the backend to run yet.

## Run locally

From this directory, run:

```sh
npm ci
npm start
```

Open the app in a supported Expo client or emulator, or run `npm run web` for the browser.

## Verify

```sh
npx tsc --noEmit
npm run lint
```

Routes live in `src/app`; reusable UI and design tokens live in `src/shared`.
The root layout renders the current route without introducing tabs before more screens exist.
