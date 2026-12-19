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

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Payment verification configuration

The server-side endpoint is `POST /api/reservations/payments/verify`. It
uses Helius's Solana Mainnet RPC endpoint and requires:

- `HELIUS_API_KEY`: Your Helius project API key. Keep this server-only.
- `PAYMENT_STORE_URL`: The HTTPS base URL for the durable payment-store API.
- `PAYMENT_STORE_TOKEN`: The bearer credential for that API. Keep this
  server-only.

Copy `.env.example` to `.env.local` for local development and enter the values
yourself. `.env.local` and other secret-containing `.env*` files are ignored by
Git. Never add `NEXT_PUBLIC_` to any of these variables.

The Helius provider:

- Calls the fixed `https://mainnet.helius-rpc.com` endpoint.
- Checks the Solana Mainnet genesis hash.
- Requires `getSignatureStatuses` to report `finalized`.
- Requires `getTransaction` to report a successful transaction.
- Verifies the official USDT mint, receiving wallet ownership, and raw USDT
  amount.
- Returns pending results without changing a reservation to paid.

The payment-store API must implement these server-to-server endpoints:

- `POST /api/payment-transactions/claim`
- `POST /api/payment-transactions/verification`

The claim endpoint receives the reservation ID, transaction signature,
expected amount, and payment stage. It must atomically return
`{"status":"claimed"}`, `{"status":"duplicate"}`, or
`{"status":"conflict"}`. The verification endpoint receives the reservation ID,
transaction signature, stage, and complete verification result. It must
durably save the result and update the reservation status only for a verified
payment.

For Vercel, add `HELIUS_API_KEY`, `PAYMENT_STORE_URL`, and
`PAYMENT_STORE_TOKEN` to the project's Environment Variables settings for the
appropriate environments. The API key is not exposed to browser code.
