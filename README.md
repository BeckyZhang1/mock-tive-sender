# Mock Tive sender

**[Sender](https://mock-tive-sender-gules.vercel.app) · [API docs](https://paxafe-integration-api-eight.vercel.app/docs) · [Database status](https://paxafe-integration-api-eight.vercel.app/health)**

The review environment uses a separate worker. Start the worker before submitting new data. A 202 receipt stays pending while the worker is off. Use synthetic samples and enter the test key in the sender at runtime.


A small React / TypeScript console for sending one snapshot, checking the HTTP receipt, and following the background job to both persisted PAXAFE readings. The public page accepts the reviewer's test key at runtime.

## Start locally

Run the sibling `paxafe-integration-api` with migrations and at least one worker. Use Node 24 and npm.

```sh
npm ci
npm run dev -- --port 5173 --strictPort
```

Open [localhost:5173](http://localhost:5173). The development endpoint defaults to http://localhost:8000. For another server, set VITE_API_BASE_URL in .env.local to its full origin, then restart Vite. Set SENDER_ORIGINS on the API to the exact browser origin, including the port. A static build needs the URL when it is built. Keep secrets out of all VITE_ variables.

A Docker alternative serves the production assets through nginx on port 8080 inside the container.

```sh
docker build --build-arg VITE_API_BASE_URL=http://localhost:8000 -t mock-tive-sender .
docker run --rm -p 127.0.0.1:5173:8080 mock-tive-sender
```

The URL must be reachable **by the browser**. The Compose database hostname and Docker service names are private. Use HTTPS for public builds.

## Three-minute walkthrough

1. Enter the account 478 test key. Select sample 1 and press **Send payload**. Read the POST status, latency and event ID. Then watch the separate GET panel. On completion check temperature 10.08, the accelerometer rounding, the WiFi address and the shipment-device warning.
2. Edit the temperature in the text area and press **Resend exact payload**. The sender repeats the previous text. Expect the same event ID and duplicate=true. Press **Send payload** to submit the edit and get another ID, even with the same device and timestamp.
3. Select #2 to see a field-level 422. Try #10 with the 478 key for a 403, then the 999 key for a successful receipt. An incorrect key gives 401. Delete the last brace from a sample to exercise a 400.
4. Select a generator account that matches the current key and generate a valid payload. The generator creates a 15-digit identifier with check digit, synchronized UTC and epoch, and consistent temperature and distance units. Generation and sending are separate actions.
5. Stop the API worker, generate and send a fresh event. Keep the ID, restart the worker and use the event refresh control. A pending receipt demonstrates durable intake during a processing outage.

### Original fixture expectations

The selector loads all 13 scenarios from the supplied sample file. The editor shows only the inner payload. Account selection affects generated snapshots only. The client deliberately keeps invalid and missing fields in samples.

| # | With account 478 on first submission |
|---|---|
| 1 | 202, shipment IMEI warning and both example readings |
| 2 | 422, latitude out of range |
| 3 | 202, GPS and 5 m High accuracy |
| 4 | 202, suspicious probe and 4.63 °C and speed warning if #3 completed first |
| 5 | 422, missing DeviceId |
| 6 | 202, confirmed seconds become milliseconds |
| 7 | 202, Cellular, 500 m Low, suspicious probe |
| 8 | 202, numeric strings converted with a warning |
| 9 | 422, longitude out of range |
| 10 | 403, or 202 with account 999 |
| 11 | 202, omitted account and optional fields |
| 12 | 202, conflicting UTC warning and preserved epoch |
| 13 | 422, missing DeviceId |

## Which account sent this?

The password field supplies X-API-Key. The API resolves the account from this key. Check the account in the POST receipt. **Next generated account** only selects the AccountId for the next click on **Generate valid payload**. Existing scenarios and the current editor keep their field values. Resending sends the previous body, including its original AccountId. When the key changes, the console discards the previous receipt and resend buffer. Use **Send payload** with the same editor contents to test a different key.

For a reproducible check, finish #1 using 478 and resend it for HTTP 200 and the original ID. Enter the 999 key and send the unchanged editor for HTTP 403. Paste the 478 event ID and press Refresh for HTTP 404. Scenario #11 omits AccountId, so each key can create a separate event and can see only its own ID.

## Request lifecycle

```mermaid
sequenceDiagram
  participant Page
  participant API
  participant Worker
  Page->>API: POST /api/webhook/tive
  API-->>Page: 202 after durable insert or 200 for terminal duplicate
  loop Until completed, dead_letter or polling limit
    Page->>API: GET /api/events/{id} with the same key
    API-->>Page: State, attempts and warnings
  end
  Note over API,Worker: Worker publishes both readings in one PostgreSQL transaction
  Page->>API: Refresh by event ID
  API-->>Page: Completed pair or safe failure details
```

* `src/main.tsx` owns the editor, selected scenario, last submitted string, acknowledgment and last status. The previous receipt stays tied to the last submission while editing. The key lives in React memory and changing it cancels polling and clears displayed results. Reloading clears page state.
* `src/api.ts` sends the exact editor string as application/json and uses X-API-Key on both requests. It rejects redirects and omits cookies. JavaScript reserializes a fixture when it enters the editor, so insignificant number formatting such as 10.0 may display as 10. Exact resend uses the stored editor text even after edits or network failure. A generated snapshot is created only on user action.
* The first GET is immediate. The delay grows from 600 ms to 3 s. Polling stops at completed or dead_letter, after 18 requests, on unmount or on key change. Each request times out after 10 seconds. A 503 on GET is retried. An uncertain POST leaves the last body available for manual resend. A polling timeout leaves the event ID available for refresh. The browser never logs or persists keys, snapshots or history.
* The API owns validation, idempotency, account isolation, durable state, replay and schema versioning. With the same account, the API collapses equivalent parsed objects in its retention window. Same-device corrections can produce new events. GET exposes only committed results. The UI shows the last failure, retry schedule and warnings separately from the receipt.

## Quality checks

```sh
npm run lint
npm test
npm run build
npm run preview -- --port 5173 --strictPort
```

Vitest covers exact bodies, fixture iteration, generation, cancellation, timeouts, account failures, retries and both final states. TypeScript checks the build. GitHub Actions runs these checks, builds the static container and requests its index page. This repository has no database or migration step.

## Validation policies

See [API assumptions](https://github.com/BeckyZhang1/paxafe-integration-api/blob/main/ASSUMPTIONS.md) for details. In sample 8 expect 10.5 °C and a conversion warning. In sample 4, after #3, check both the probe and speed warnings. Missing and invalid optional readings can be null. Use a fresh generated snapshot to check processing after a worker restart.

## Release

Use a Vercel Hobby project, use the Vite preset in vercel.json and publish dist after CI passes. The API release guide covers worker quotas and the review deadline. The optional render.reference.yaml describes a separate static hosting alternative. Set VITE_API_BASE_URL to the deployed HTTPS API origin and rebuild whenever it changes. Set that page's exact HTTPS origin in the API's SENDER_ORIGINS. Verify sample 1, duplicate, generated event, #2, #10 and a bad key from the deployed page. Confirm the browser requests the intended host. Keep test keys private and rotate them after evaluation.

For a blank result, check the displayed endpoint, CORS preflight, API /health and worker logs. For 401 check the key. For 403 compare the payload account with the key. For a duplicate, change a field or generate again. If the queue is delayed, copy the UUID and use Refresh after the worker resumes.
