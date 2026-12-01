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

## Authentication configuration

Set `MONGODB_URI`, `AUTH_ACCESS_TOKEN_SECRET`, and `AUTH_SECRET` in `.env.local`. Both authentication secrets must be separate, private random values of at least 32 bytes and must remain the same across all application instances. For Vercel, add all three values in **Project Settings → Environment Variables** for each deployment target; the app can build without them locally but authentication and database-backed routes will fail at runtime. Access tokens last 15 minutes. Rotating refresh tokens are stored as hashes and expire 30 days after sign-in.

## Text-to-speech configuration

The book audio reader uses TTSforFree. Configure `TTSFORFREE_API_KEY` and `TTSFORFREE_VOICE` in `.env.local`. Keep both values server-side; do not prefix them with `NEXT_PUBLIC_`. Restart the development server after changing environment variables. See [docs/text-to-speech.md](./docs/text-to-speech.md) for the request flow, API contracts, and troubleshooting.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
