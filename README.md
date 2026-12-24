This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Netlify

Connect this repository to a Netlify project and use the Next.js build preset.
Configure the server-only environment variables in the Netlify dashboard before
deploying. Netlify must use the repository build command (`npm run build`) and
the Next.js runtime support for server-side Route Handlers.

## Payment verification configuration

The server-side endpoints are:

- `POST /api/reservations` to create a persistent reservation
- `POST /api/reservations/recover` to recover it with reference and token
- `POST /api/reservations/payments/verify` to verify a transaction
- `POST /api/reservations/payments/notify` to retry Telegram delivery

Payment verification uses Helius's Solana Mainnet RPC endpoint and requires:

- `HELIUS_API_KEY`: Your Helius project API key. Keep this server-only.
- `TELEGRAM_BOT_TOKEN`: Your Telegram bot token. Keep this server-only.
- `TELEGRAM_CHAT_ID`: The Telegram chat that receives payment notices.

Copy `.env.example` to `.env.local` for local development and enter the values
yourself. `.env.local` and other secret-containing `.env*` files are ignored by
Git. Never add `NEXT_PUBLIC_` to any of these variables.

For Netlify, open the site in the Netlify dashboard, then use
**Project configuration → Environment variables**. Add the three variables
for the required deploy contexts and redeploy. Do not add credentials to
`netlify.toml` or commit them to Git.

For local Next.js development, use `npx netlify dev` so Netlify supplies the
Blobs execution context. A plain `npm run dev` does not automatically provide
Netlify Blobs credentials.

The Helius provider:

- Calls the fixed `https://mainnet.helius-rpc.com` endpoint.
- Checks the Solana Mainnet genesis hash.
- Requires `getSignatureStatuses` to report `finalized`.
- Requires `getTransaction` to report a successful transaction.
- Verifies the official USDT mint, receiving wallet ownership, raw USDT
  amount, and sender wallet.
- Returns pending results without changing a reservation to paid.

The server derives the expected amount from the reservation tier and payment
stage. It does not accept a frontend-submitted expected amount.

The application does not require `PAYMENT_STORE_URL` or
`PAYMENT_STORE_TOKEN`. Those variables belonged to the removed HTTP payment-store
integration. They are not used by the current verification flow.

Persistent reservation and transaction records use Netlify Blobs. The store is
site-wide, so records survive server restarts and new deployments. Conditional
`onlyIfNew` writes atomically prevent duplicate transaction claims, and
`onlyIfMatch` writes use ETags for compare-and-set reservation updates.

The create endpoint returns a UUID reservation reference and a 256-bit
recovery token. Only a SHA-256 hash of the recovery token is stored. Customers
retain both values and use them through the recovery endpoint to continue from
another browser or device. Knowing the reservation reference alone does not
authorize access.

Netlify Blobs is a platform primitive rather than a separate paid database.
Netlify's Free plan includes Blob storage, while function compute and bandwidth
consume Netlify credits. Check the project's current Netlify plan and usage
before production launch.

Telegram delivery is not durable transaction storage. A verified payment
remains valid when Telegram delivery fails; the UI offers a notification retry.
