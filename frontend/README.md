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
npm test
```

With Node.js 22.18+, `npm test` runs the frontend unit tests without services. To run the HTTP integration test, install the backend dependencies and start the local Docker services. Initialize the existing test schema using the [backend integration setup](../README.md#end-to-end-tests), then run:

```sh
npm run test:integration
```

The integration test builds and starts Nest on an ephemeral loopback port, requires the migrated `qik_ledger_test` database, and cleans up only its temporary data. It does not test native device UI.

Routes live in `src/app`; reusable UI and design tokens live in `src/shared`.
An Expo Router stack connects home (`/`), session (`/sign-in`), and accounts (`/accounts`).

## Connect to the GraphQL backend

Start the backend as described in the [project README](../README.md). For web or the iOS simulator, start Expo with:

```sh
EXPO_PUBLIC_GRAPHQL_URL=http://localhost:3000/graphql npm run web
```

For the Android emulator, use `http://10.0.2.2:3000/graphql` and `npm run android`. On a device, replace the host with a backend address reachable from that device. The URL is public app configuration; never put credentials in an `EXPO_PUBLIC_` variable.

For web, add the exact Expo origin shown in the terminal (for example, `http://localhost:8081`) to the backend's `CORS_ALLOWED_ORIGINS` and restart the backend. The home screen reports **Backend connected** when the anonymous GraphQL `health` query returns `OK`.

## Sign in and sign out

Choose **Open session** on the home screen and sign in using a seeded backend account. Android and iOS restore the session from Expo SecureStore after restarting. Web keeps the token in memory only, so refreshing signs you out. Sign-out removes the local token; it does not revoke an already issued JWT on the backend. Use an HTTPS GraphQL URL outside local development.

## View accounts

After signing in, return home and choose **View accounts**. The list displays account numbers, statuses, and balances for the current session. Choose **View details** on an account to see its full balance and opening date.

Choose **Create account** from the accounts list, select an account type and currency, and submit. The server assigns the owner and opens the account with a zero balance.

## Register a credit or debit

Open an active account, choose **Credit** or **Debit**, and enter the amount in the account's currency and a description. For example, `35.25` sends `3525` minor units. If confirmation is lost, use **Retry same movement** before leaving the screen. If you already left or reloaded, check your ledger before submitting a new movement.

## View transaction history

From an account's details, select **View transactions**. Filter by credit or debit and optionally enter UTC dates as `YYYY-MM-DD`. Both dates include the entire day, and applying filters returns to the first page.

## View the financial summary

Account details show the current balance and the account's all-time credit and debit totals. The totals come from the server rather than the current history page or its filters. After a movement is confirmed, the app requests fresh totals.
