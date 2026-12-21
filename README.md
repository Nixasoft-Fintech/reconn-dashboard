# NexaFin Reconciliation Dashboard

A React + Vite frontend for bank reconciliation operations. The app helps finance teams upload source files, monitor reconciliation jobs in real time, review matched/unmatched transactions, manage companies, and inspect historical reconciliation runs.

## Overview

This dashboard connects to a separate reconciliation backend (configured via `VITE_API_URL`) and provides two reconciliation workflows:

- **Dashboard (Mode 1):** Reconcile using VA Transaction, Fund Request, and Account Statement files.
- **Dashboard 1 (Mode 2):** Reconcile using an Organization Report and Account Statement files, with a transaction type filter (`All`, `Credit`, `Debit`).

## Key Features

- **Authentication**
  - Mobile-number + password login.
  - Cookie-based session handling (`credentials: include`).
  - Automatic access-token refresh on `401` responses (with redirect to login when refresh fails).

- **Reconciliation workflow**
  - Upload reconciliation files from the UI.
  - Submit jobs to the backend and track processing status.
  - Real-time status updates via Server-Sent Events (SSE) with reconnect handling.
  - Retry support for failed jobs when the backend marks them as retryable.
  - Summary cards and reconciliation metrics after job completion.

- **Transaction review**
  - Transaction tabs/tables for reconciliation results (e.g., fund requests, VA transfers, payouts, UPI payouts, NXPayouts, bank transactions).
  - CSV export for supported transaction views.
  - Manual settlement actions (where supported by the workflow).

- **Operations pages**
  - **Companies:** Create, list (paginated), edit, and delete companies.
  - **History:** View reconciliation history and open job details.

- **UI/UX**
  - Protected routes with a shared dashboard layout (sidebar + header).
  - Toast notifications for success/error/info states.
  - Loading skeletons and upload progress overlay.

## Tech Stack

- **Frontend:** React 19, React Router 7
- **Build tool:** Vite 8
- **Charts/Icons:** Recharts, Lucide React
- **Linting:** ESLint 10
- **Logging utility:** loglevel

## Project Structure

```text
src/
  components/
    auth/          # Protected/Public route guards
    dashboard/     # Summary cards, upload modal, transaction tabs, skeletons
    layout/        # Dashboard layout, header, sidebar
  pages/
    auth/          # Login page
    companies/     # Company management
    dashboard/     # Mode 1 and Mode 2 dashboards
    history/       # Reconciliation history and details
  services/
    reconciliation/ # API client and domain-specific service modules
  styles/          # Shared styling
  utils/           # Reconciliation metric/format helpers
```

## Prerequisites

- **Node.js** (LTS recommended)
- **npm** (comes with Node.js)
- A running instance of the reconciliation backend API

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Create a `.env` file in the project root (or update the existing one):

   ```env
   VITE_API_URL="http://localhost:8000"
   ```

   - `VITE_API_URL` should point to the backend base URL.
   - The app uses this value for REST calls and SSE status streaming.

3. **Start the development server**

   ```bash
   npm run dev
   ```

4. Open the app in your browser (Vite will print the local URL, typically `http://localhost:5173`).

## Available Scripts

- `npm run dev` — Start the Vite development server
- `npm run build` — Build the app for production
- `npm run preview` — Preview the production build locally
- `npm run lint` — Run ESLint

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | Yes | Base URL of the reconciliation backend API (e.g., `http://localhost:8000`) |

## Routing (Main Pages)

- `/login` — Login page (public)
- `/` — Dashboard (Mode 1, protected)
- `/dashboard-1` — Dashboard 1 (Mode 2, protected)
- `/companies` — Company management (protected)
- `/history` — Reconciliation history (protected)
- `/history/:jobId` — Reconciliation job details (protected)

## Backend Integration Notes

- API requests are made to `${VITE_API_URL}` (for example `/api/auth/login`, `/api/auth/refresh`, reconciliation endpoints).
- Authentication is cookie-based; requests include credentials.
- The frontend listens to reconciliation job status updates via SSE and includes reconnection logic for interrupted streams.
- File uploads are submitted as multipart/form-data from the upload modal.

## Deployment

A `vercel.json` rewrite is included for SPA routing (all routes rewrite to `index.html`), which supports client-side routing on refresh/deep links.

For production deployments:

1. Set `VITE_API_URL` to the deployed backend URL.
2. Run `npm run build`.
3. Deploy the generated `dist/` output to your static hosting provider.

## Notes

- This repository contains the frontend only; it requires the corresponding backend service to function.
- Reconciliation behavior (matching rules, job statuses, retry eligibility, summary calculations) is determined by the backend API responses.
