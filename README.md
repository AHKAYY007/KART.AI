# KART 🛒

KART turns an occasion into a shareable shopping list. Describe what you need,
adjust the suggestions, then send friends a link so they can pay for individual
items.

> **Describe it, share it and your friends pay it.**

## Run KART locally

### Requirements

- [Bun](https://bun.sh/) 1.3.13 or newer
- Node.js 20 or newer (required by the Next.js toolchain)

### Install and start

```bash
git clone https://github.com/AHKAYY007/KART.AI.git
cd KART.AI
bun install
bun run dev
```

Open [http://localhost:3000](http://localhost:3000). The development server
reloads as you edit files.

To stop the server, press **Ctrl+C** in the terminal.

## Using the app

1. On the landing page, describe an occasion or select an example prompt.
2. KART builds a cart. On the owner page, use the refinement box to request a
   change (for example, “Make the dinner more vegan”), edit an item's name,
   price, or quantity, and add available catalog items.
3. Select **Copy share link** to copy the friend-facing link. Share that link,
   not the URL with `?owner=1`: the owner link enables editing in the browser
   session that created the cart.
4. Friends open the shared cart, choose **Clear this item**, and complete
   checkout. The activity panel shows the ordering agent's progress.

The owner cart uses the original light design; the friend-facing shared cart
uses the dark design.

## Build and lint

Run a production build before deploying:

```bash
bun run build
bun run start
```

`bun run start` serves the production build on
[http://localhost:3000](http://localhost:3000). Stop it with **Ctrl+C**.

Run ESLint with:

```bash
bun run lint
```

## Integrations and environment variables

The cart is encoded in the share URL, so KART does not need a database to
generate or share the cart. The frontend can use demo fallbacks when cart
generation or checkout endpoints return `404`. Real generation, checkout, and
merchant ordering require their API routes and server-side credentials.

Create a local `.env.local` file in the project root for the integrations you
have configured:

```dotenv
GROQ_API_KEY=replace-with-your-groq-api-key
LLM_MODEL=replace-with-a-supported-model-name
STRIPE_SECRET_KEY=replace-with-your-stripe-secret-key
APP_URL=http://localhost:3000
MERCHANT_BASE_URL=http://localhost:3001
```

Only set variables for integrations you have configured. `MERCHANT_BASE_URL`
must point to the merchant service expected by the agent. Use the corresponding
production URLs when deploying. Restart the dev server after changing
`.env.local`.

**Never commit `.env.local` or real credentials.** Environment files are
ignored by Git. Configure production credentials in your hosting provider's
environment-variable settings instead.

## Project map

```text
app/
  page.tsx                    Landing page and cart generation prompt
  c/[data]/                   Encoded cart, owner tools, and shared cart view
  api/cart/generate/          Cart-generation endpoint (when configured)
  api/checkout/               Checkout endpoint (when configured)
  agent/run/                  Merchant ordering agent endpoint (when configured)
lib/
  api.ts                      Frontend API clients and demo fallbacks
  cart.ts                     Cart types and URL encoding/decoding
  catalog.ts                  Available demo merchant items
```

Cart data lives in the base64url-encoded `/c/[data]` URL. Cleared-item progress
is stored in the current browser, not a shared database, so progress is not
synchronized between different visitors' devices.

## Commit and push changes

The GitHub repository is `https://github.com/AHKAYY007/KART.AI`, and the main
branch is `main`. From the repository directory, review your changes and push
them with:

```bash
git status
git add README.md
git commit -m "Document setup and project workflow"
git push origin main
```

For code changes, replace `README.md` with the specific files you intend to
commit. Review `git status` before committing so local environment files,
credentials, or unrelated changes are not included.

If you have cloned the repository but do not have an `origin` remote yet, add
it once:

```bash
git remote add origin https://github.com/AHKAYY007/KART.AI.git
```

## Deployment

Build the app with `bun run build`, then deploy it to a Next.js-compatible host.
Set the production environment variables for any integrations you enable. For
example, Stripe checkout needs `STRIPE_SECRET_KEY` and `APP_URL`; generation
needs `GROQ_API_KEY` and `LLM_MODEL`; agent ordering needs `MERCHANT_BASE_URL`.
Keep all credentials server-side.
