# Mock Tive Sender

Tive trackers report temperature and location during pharmaceutical shipments.
This React app sends a report to the [PAXAFE API](https://github.com/BeckyZhang1/paxafe-integration-api) and displays the two readings once the worker saves them.

[Open the sender](https://mock-tive-sender-becky.vercel.app) · [Explore the API](https://paxafe-integration-api-becky.vercel.app/docs) · [Check sample outcomes](https://github.com/BeckyZhang1/paxafe-integration-api#sample-outcomes)

## Try it

1. Enter the assigned **Test API key**. The page keeps it in memory. Changing it clears the receipt and resend buffer.
2. Pick one of 13 scenarios or click **Generate valid payload**. Leave **Account ID** blank to inherit the account from the key. The field applies only to the next generated report.
3. Click **Send payload**. A new report returns HTTP 202 and an event ID. Watch **Processing** for `completed`, then compare the sensor and location JSON. Save the ID to look it up later.
4. Click **Resend exact payload**. A completed duplicate returns 200 with the original ID. Edit `Temperature.Celsius` and use **Send payload** to submit a correction. The worker flags different reports for the same device and time.

The editor sends exactly what you type. Try invalid JSON to see the API’s error message.
Resending uses the last submitted text, even when you have edited the current report.

## Run locally

Install Git, Node.js 24 and npm. Start the [local API and worker](https://github.com/BeckyZhang1/paxafe-integration-api#run-locally) first.

```sh
git clone https://github.com/BeckyZhang1/mock-tive-sender.git
cd mock-tive-sender
npm ci
npm run dev -- --port 5173 --strictPort
```

Open [localhost:5173](http://localhost:5173) and use `local-dev-api-key-0001` for the local samples.
Expect the request panel to show `http://localhost:8000/api/webhook/tive`. Stop the server with Ctrl+C.

To serve the production bundle in Docker, free port 5173 and run these commands from the sender root.

```sh
docker build --build-arg VITE_API_BASE_URL=http://localhost:8000 -t mock-tive-sender .
docker run --rm -p 127.0.0.1:5173:8080 mock-tive-sender
```

## Configuration

| Variable | Default | Where to change it |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8000` | Set the browser-accessible API origin in `.env.local` or at build time. Restart Vite or rebuild the site. |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | On the API, allow the exact page origin and restart the web service. |

Vite embeds `VITE_` values in the public bundle. Enter the key only in the masked field.
See [deployment settings](https://github.com/BeckyZhang1/paxafe-integration-api/blob/main/DEPLOYMENT.md) for production URLs and browser connection policies.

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
| Connection or CORS error | Check the displayed host, the browser origin and the API’s allowed origins. Requests reject redirects. |
| 401 or 403 | Check the key and the report’s explicit `AccountId`. Scenario 10 needs the second account. |
| 422 | Fix the field shown in the error. Scenario 2 has an invalid latitude. |
| 429 | Wait for the limit to reset before retrying. |
| Polling stops | After 18 checks, paste the event ID and click **Refresh**. If it stays pending, check the [worker](https://github.com/BeckyZhang1/paxafe-integration-api/blob/main/DEPLOYMENT.md#start-and-stop). |
