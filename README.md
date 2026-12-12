# Minute Test (1분 테스트)

Type one line of topic. AI writes a shareable personality test (10 questions, 6 result types) and gives you a link. No sign-up.

Live: https://minute-test.vercel.app

Built for the Merry Shipmas hackathon (Dec 12-19, 2026), Open build. Started from an empty folder on Dec 12, 2026 after kickoff.

## How it works
- `api/create.js`: takes a topic, asks the ASI:One API (`asi1`, falls back to `asi1-mini`) for a test as strict JSON, validates it, saves it to Vercel Blob as `t/<id>.json`. The same topic reuses the saved test, so the model is called only once per topic.
- `api/page.js`: serves `/t/<id>` with link-preview tags for the test or for a shared result (`?r=<type>`).
- `public/`: plain HTML/JS. People taking a test never call the model.

## Run tests
```
npm install
npm test
```

## Environment
- `ASI_ONE_API_KEY`: ASI:One API key (server only)
- `BLOB_READ_WRITE_TOKEN`: set by Vercel when the Blob store is connected
- `BLOB_PUBLIC_BASE`: public base URL of the Blob store
