# Chasing 5 historical tracker

React and Vite render the tracker. A Node server reads the master Google Sheet and exposes a read-only, same-origin snapshot at `/api/tracker`.

## Run locally

Use Node 22.12+.

```sh
npm ci
npm run dev
npm test
npm run lint
npm run build
npm start
```

Vite serves the API during development and preview. The production command serves the build and API on `PORT` (default `3000`).

## Deployment report

The previous React app fetched a published Dashboard CSV from the browser. The repository had no server integration or configured Google environment variables. The master workbook has Setup, Dashboard, Week 1 and a week template. The tracker reads populated `Week N` records directly, skips template placeholders and preserves the original workbook rows. It recalculates rounds and the website dashboard from the underlying records.

Deploy to a Node-capable host using `npm ci && npm run build` as the build command and `npm start` as the start command. Serve production over HTTPS. A static-only deployment cannot serve the Sheets-backed API.

1. Enable the Google Sheets API in the service account's Google Cloud project. Grant that account Viewer access to the master spreadsheet. The API requests the `spreadsheets.readonly` scope.
2. Put the service account JSON in the host's secret store as `GOOGLE_SERVICE_ACCOUNT_JSON`. The server uses `client_email` and `private_key`. For local use, put the single-line JSON value in `.env.local` with quotes around the entire value. Use `GOOGLE_SHEETS_ID` only to override the default master workbook, such as when testing against a copy.
3. Review the old workbook's Publish to web settings. Stop the publication once any remaining consumers have been migrated. Removing the CSV from the site does not revoke Google's publication.
4. Add the optional structured tabs below as needed. Existing week tabs work immediately once credentials are configured. The master workbook was inspected read-only, and production credentials and hosting were not configured as part of the implementation.
5. After deployment, check `/api/tracker` and confirm that the live history agrees with the workbook. Make an approved test edit and verify that the site reflects it within roughly two minutes on an open page. Check that the API response contains only public titles, dates, results and amounts.

The server caches a successful snapshot for 60 seconds and shares an in-flight refresh among concurrent requests in the same process. The browser requests a snapshot every 60 seconds. On failure the server serves its last successful snapshot with its original timestamp and retries on demand after a short cooldown. A cold failure returns a generic 503.

### Vercel

Import `ersavni/chasing5-website` with the repository root as the project root. The checked-in `vercel.json` sets the Vite preset, build command and output directory. `api/tracker.js` runs as a Node.js Vercel Function and uses the same handler as local development. Set Node.js 22.x or 24.x and configure `GOOGLE_SERVICE_ACCOUNT_JSON` as a sensitive environment variable for Production and for any Preview deployment that should read the master. The default workbook ID is already configured. Trigger a new deployment after changing environment variables. Verify `/api/tracker` and expand the pending bet on the deployed page.

## Master workbook schema

See the [Google Sheets integration contract](docs/spreadsheet-contract.md) for exact tabs, headers, field types, historical migration and reporting rules.

The original pre-tracker trial run is retained as an archive on the site and excluded from official calculations.
