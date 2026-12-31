<div align="center">

#  LocalSpace

### Your Business. Your Space. One Marketplace.

A marketplace where Nigerian Local businesses sell products and take service bookings, without building their own website. Just create your own buiness space and you are all set to go.



</div>

---

##  Features

|  For customers |  For sellers |
|---|---|
| Browse stores and service providers | Register as a store, a service provider, or both (**Duo**) |
| Search the marketplace | Manage products, sub products and services |
| Product pages with variants, price and stock | Publish live or save as a draft |
| Cart and checkout with delivery or pickup options | Set delivery rates |
| Book a service with a date and time slot | Track orders and bookings |
| Pay with Paystack | Dashboard with sales insights and charts |
| Order emails and an AI support chat | Share your business page |

**Accounts:** email or Google sign-in, forgot and reset password, and role-based access to seller pages. Email sign-up, login and password reset are protected by Cloudflare Turnstile CAPTCHA.

##  Tech Stack

| Layer | Tools |
|---|---|
| Framework | Next.js (App Router), React, TypeScript |
| Styling and UI | Tailwind CSS, Framer Motion, Lucide icons, Recharts |
| Database | PostgreSQL (hosted on Supabase) |
| Auth | Supabase Auth |
| Bot protection | Cloudflare Turnstile |
| Payments | Paystack |
| Images | Cloudinary |
| Email | Nodemailer (Gmail SMTP) |
| AI support | Groq |
| Hosting | Vercel |

##  Getting Started

### You need

- Node.js 20.9 or later
- A [Supabase](https://supabase.com/) project
- [Cloudinary](https://cloudinary.com/), [Paystack](https://paystack.com/) and [Groq](https://groq.com/) keys
- A [Cloudflare Turnstile](https://www.cloudflare.com/turnstile) site key and secret key
- A Gmail account with an app password

### Install

```bash
git clone https://github.com/testimonyokegbe-debug/local-space.git
cd local-space
npm install
```

### Configure

Create `.env.local` in the project root:

```env
# Database
DATABASE_URL=

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# CAPTCHA (Cloudflare Turnstile site key)
NEXT_PUBLIC_TURNSTILE_SITE_KEY=

# App
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Payments
PAYSTACK_SECRET_KEY=

# Images
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Email
SMTP_USER=
SMTP_PASS=
CONTACT_TO_EMAIL=

# AI support chat
GROQ_API_KEY=
```

> **Note:** the app expects its database tables to exist already. The SQL schema is not yet included in this repository.

> **CAPTCHA:** add the Turnstile **Secret Key** in Supabase under Authentication → Attack Protection, not in `.env.local`.

### Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

##  Project Structure

```text
local-space/
├── app/
│   ├── (main)/
│   │   ├── customer/     customer home
│   │   ├── store/        stores, products, cart
│   │   ├── Service/      service providers and booking
│   │   └── seller/       dashboard, catalogue, orders, bookings
│   ├── api/              API route handlers
│   └── auth/             sign-in callback and password actions
├── components/           shared and seller UI
├── lib/                  database, payments, email, Supabase
└── proxy.ts              session and route protection
```

## 🔌 API Overview

| Area | Routes |
|---|---|
| Catalogue | `/api/products`, `/api/services`, `/api/search` |
| Businesses | `/api/stores`, `/api/business-space` |
| Orders | `/api/orders`, `/api/orders/verify` |
| Bookings | `/api/bookings`, `/api/bookings/verify` |
| Seller | `/api/seller/dashboard`, `/api/seller/orders`, `/api/seller/bookings` |
| Payments | `/api/banks`, `/api/paystack/webhook` |
| Other | `/api/uploads`, `/api/contact`, `/api/support` |

##  Business Model

- **Transaction commission:** 0.75% on orders. At online checkout the buyer covers it along with the Paystack fee, so the seller gets the full amount.
- **Seller subscriptions:** planned.


##  Author

**Testimony Okegbe**
[GitHub](https://github.com/testimonyokegbe-debug) · [LinkedIn](https://www.linkedin.com/in/testimony-okegbe-338175406/)

---

<div align="center">
<sub>Built in Nigeria 🇳🇬 for local businesses.</sub>
</div>