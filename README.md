# To-do list

A to-do list on one web page: React and TypeScript, with no server and no database. What a person types stays in their own browser.

## Run it on your computer

You need Node 22.

```
cd frontend && npm ci && npm run dev
```

## Test it

```
cd frontend && npm ci && npm test && npm run build
cd ../e2e && npm ci && npx playwright install chromium && npx playwright test
```

The second line goes through the built page in a browser and checks accessibility (WCAG 2.2 AA, as far as a program can tell).

## Put it on AWS

`infra/` describes what the page needs there, and `.github/workflows/release.yml` releases it when a person asks. Read [`infra/README.md`](infra/README.md) first.

## Before real users

- Have people test it on the phones and browsers that your users have.
- If it shows money, rates or legal words, have someone who knows check them.
- If it starts to send what people type, or to keep it anywhere but in their own browser, it needs a server, sign-in and a privacy notice. This page has none.
