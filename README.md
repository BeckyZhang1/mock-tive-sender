# Mock Tive sender

Send a Tive tracking snapshot, inspect the HTTP receipt and follow the worker to the stored sensor and location pair.
The application uses React, TypeScript, Vite and Vitest.

[Hosted sender](https://mock-tive-sender-becky.vercel.app) · [API repository](https://github.com/BeckyZhang1/paxafe-integration-api) · [API documentation](https://paxafe-integration-api-becky.vercel.app/docs)

## Features

- Load one of 13 original scenarios into an editable JSON body.
- Generate a valid snapshot with a new IMEI and matching UTC and epoch timestamps.
- Resend exactly the previous request body to check duplicate detection.
- Poll the event, inspect warnings and compare both normalized readings.

See [sample outcomes](https://github.com/BeckyZhang1/paxafe-integration-api#sample-outcomes) and [mapping assumptions](https://github.com/BeckyZhang1/paxafe-integration-api/blob/main/ASSUMPTIONS.md).

## Quick start

1. Install Node.js 24 and npm. Start the [API stack](https://github.com/BeckyZhang1/paxafe-integration-api#quick-start), including the worker.
2. Open the sender directory and run the following commands.

```sh
npm ci
npm run dev -- --port 5173 --strictPort
```

3. Visit [localhost:5173](http://localhost:5173).
4. When changing hosts, set VITE_API_BASE_URL in .env.local and restart Vite. Set SENDER_ORIGINS on the API to the exact page origin and restart the web service.

To serve the built assets with Docker instead, run the following from the sender directory.

```sh
docker build --build-arg VITE_API_BASE_URL=http://localhost:8000 -t mock-tive-sender .
docker run --rm -p 127.0.0.1:5173:8080 mock-tive-sender
```

The browser must resolve the API host. Use a host port for local development and HTTPS for deployed origins.

## Usage

1. Enter the assigned key in the masked field. The page holds it in memory. Changing the key clears the previous receipt and resend buffer.
2. Choose a scenario or select the account and click **Generate valid payload**. Changing the generator selector leaves the current editor contents and authenticated account intact.
3. Edit the inner JSON if needed, then press **Send payload**. You can deliberately send malformed JSON to check error handling.
4. Check the POST receipt, account, latency and UUID. Follow the processing panel for attempts, warnings and both outputs. Save the event ID to look up the result later.
5. Press **Resend exact payload** to reuse the previous body, even after an edit. A completed duplicate returns 200 and the same ID. Use **Send payload** for a correction.

## Configuration

| Variable | Where | Value |
|---|---|---|
| VITE_API_BASE_URL | Sender build | Defaults to http://localhost:8000. Use https://paxafe-integration-api-becky.vercel.app in production. |
| SENDER_ORIGINS | API runtime | Exact browser origin. Use https://mock-tive-sender-becky.vercel.app in production. |

All VITE_ values are public. Rebuild after changing the API origin.
The API key enters the page at runtime and is sent in X-API-Key.
See [deployment and worker controls](https://github.com/BeckyZhang1/paxafe-integration-api/blob/main/DEPLOYMENT.md).

## Development

```sh
npm run lint
npm test
npm run build
npm run preview -- --port 5173 --strictPort
```

- `src/main.tsx` owns the editor, receipt and result display.
- `src/api.ts` handles authenticated requests, cancellation and bounded polling.
- `src/generate.ts` creates synthetic readings and consistent derived units.

## Troubleshooting

| Symptom | Cause | Action |
|---|---|---|
| Blank result or CORS failure | Unreachable API, domain redirect or origin mismatch | Open the displayed API docs, check the exact two origins and rebuild after a URL change. |
| 401 | Missing or incorrect key | Enter the active key without surrounding whitespace. |
| 403 | Body account conflicts with the key | Match AccountId to the assigned account. See [account checks](https://github.com/BeckyZhang1/paxafe-integration-api#api-reference). |
| 429 | Per-account request quota reached | Wait for Retry-After before using the same body or refreshing the ID. |
| Stays pending | Worker is stopped or delayed | Ask the operator to check the queue. Paste the event UUID and press Refresh after processing resumes. |
