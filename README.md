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

## Local configuration

Copy the example environment file and replace the placeholders with your own credentials:

```bash
cp .env.example .env.local
```

Required configuration:

- `DATABASE_URL`: MongoDB connection string.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: admin login credentials.
- `ADMIN_SESSION_SECRET`: a private random secret of at least 32 bytes, used to sign admin sessions. Generate one with `openssl rand -base64 32` and add it to `.env.local`.
- `USER_SESSION_SECRET`: a separate private random secret of at least 32 bytes, used to sign customer sessions.
- `NEXT_PUBLIC_FLW_PUBLIC_KEY`: Flutterwave public key for checkout.
- `FLW_SECRET_KEY`: Flutterwave secret key for server-side payment verification. Do not prefix it with `NEXT_PUBLIC_`.
- `NEXT_PUBLIC_EMAILJS_SERVICE_ID`, `NEXT_PUBLIC_EMAILJS_TEMPLATE_ID`, and `NEXT_PUBLIC_EMAILJS_PUBLIC_KEY`: EmailJS credentials for order notifications.

Use Flutterwave test keys during development. Generate a separate value for each session secret. Never commit `.env.local`, or paste private keys, session secrets, or database passwords into source files or chat.

For the EmailJS template, set **To Email** to `{{to_email}}` (not your own fixed email address). The checkout sends `to_email`, `to_name`, `order_id`, comma-formatted `total`, `phone_number`, and `delivery_date` as template parameters.

## Customer and admin access

Customers sign in with the email entered at checkout and the last six digits of the phone number entered at checkout. Flutterwave's payer email is used only as transaction data and does not replace the customer's login email. Admins use their separately configured admin credentials to review orders and update their status.

Customer-facing order numbers use the format `ID-XXXXXX`; the full database ID remains internal.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
