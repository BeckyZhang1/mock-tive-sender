# Mock Tive Sender

Tive trackers report temperature and location during pharmaceutical shipments.
This React app sends a report to the [PAXAFE API](https://github.com/BeckyZhang1/paxafe-integration-api) and displays the two readings once the worker saves them.

[Open the sender](https://mock-tive-sender-becky.vercel.app) · [API root](https://paxafe-integration-api-becky.vercel.app/) · [Swagger UI](https://paxafe-integration-api-becky.vercel.app/docs) · [Check sample outcomes](https://github.com/BeckyZhang1/paxafe-integration-api#sample-outcomes)

## Try it

1. Use the account 478 key from the submission for this walkthrough. Use the account 999 key for scenario 10. Enter it in **Test API key**. Changing the key clears the receipt, event ID and last submitted body.
2. Load a **Scenario** or click **Generate valid payload** for a fresh report. The optional **Account ID** affects generated reports only. Leave it blank to use the key’s account. Use a JavaScript safe integer if you set it.
3. Click **Send payload**. **Delivery** shows the POST receipt. A fresh event returns 202. **Processing** polls by event ID and shows the saved sensor and location JSON when the event reaches `completed`.
4. After completion, **Resend exact payload** returns 200 with the same ID and marks it as a duplicate. It resends the last submitted text, even if the editor changed. For a correction, change `Temperature.Celsius` and click **Send payload** with the same device and timestamp.

## Run locally

Install Git, Node.js 24 and npm. Start the [local API and worker](https://github.com/BeckyZhang1/paxafe-integration-api#run-locally) first.

```sh
git clone https://github.com/BeckyZhang1/mock-tive-sender.git
cd mock-tive-sender
npm ci
npm run dev -- --port 5173 --strictPort
```

Open [localhost:5173](http://localhost:5173). Use `local-dev-api-key-0001` for account 478 and `local-dev-api-key-0002` for account 999. Use account 999 for scenario 10.
The default target is `http://localhost:8000/api/webhook/tive`. Stop the development server with Ctrl+C.

To serve the production bundle in Docker, free port 5173 and run these commands from the sender root.

```sh
docker build --build-arg VITE_API_BASE_URL=http://localhost:8000 -t mock-tive-sender .
docker run --rm -p 127.0.0.1:5173:8080 mock-tive-sender
```

## Configuration

| Variable | Default | Where to change it |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8000` | Use an origin reachable from the browser in `.env.local` or at build time. Restart Vite or rebuild the site. |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | On the API, allow the exact page origin and recreate the Compose web container or redeploy the hosted API. |

Vite embeds `VITE_` values in the public bundle. The sender keeps the test key in page memory and sends it as `X-API-Key`.
For a hosted API URL change, update `connect-src` in [vercel.json](vercel.json) before rebuilding. See the [deployment settings](https://github.com/BeckyZhang1/paxafe-integration-api/blob/main/DEPLOYMENT.md#accounts-and-variables).

## Development

```sh
npm run lint
npm test
npm run build
```

ESLint checks the source. Vitest covers generation, requests and polling. TypeScript and Vite produce `dist/`.
Start with [the editor](src/main.tsx), [HTTP client](src/api.ts) or [generator](src/generate.ts).

## Troubleshooting

| Symptom | Action |
|---|---|
| Connection or CORS error | Check the exact browser origin and the API’s allowed origins. Use the final API URL because the sender rejects redirects. |
| 401 | Enter a valid key for this environment. |
| 403 | Use the key matching `AccountId`. Scenario 10 specifies account 999. To test inheritance, generate a new report with **Account ID** blank. |
| 404 | Use the submitting account’s key and the original event UUID. A different account also gets 404. |
| 422 | Scenario 2 shows the allowed latitude range (−90 to 90). Change `Location.Latitude` to 45 and click **Send payload**. Use the request ID to trace the failure in the API logs. |
| 429 | Wait for the limit to reset before retrying. [Rate limits](https://github.com/BeckyZhang1/paxafe-integration-api/blob/main/DEPLOYMENT.md#rate-limits) |
| Status unavailable or still pending | Automatic polling runs up to 18 checks. Confirm the [worker is running](https://github.com/BeckyZhang1/paxafe-integration-api/blob/main/DEPLOYMENT.md#start-and-stop), then paste the same event ID and click **Refresh**. |
| Receipt unknown | Check connectivity and click **Resend exact payload**. If the API already saved it, the receipt uses the original ID. |
