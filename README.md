# Court Booking

[Bahasa Indonesia](README.id.md)

A web app for renting futsal, badminton, and padel courts. Renters see which hours are free, book, and pay. Owners manage their schedule, prices, and reports.

![Home page with a court in perspective and the list of venues](docs/images/home-desktop.png)

## The problem

Many courts are booked through chat. Two people can ask for the same hour, a promise to pay is forgotten, and the owner keeps the schedule by hand. This app answers three questions reliably:

- **Is this hour really free?** PostgreSQL itself refuses overlapping bookings, so one hour can never be sold twice.
- **What if someone books but does not pay?** The hour is held for 10 minutes and then released.
- **What if the payment arrives late, or twice?** The booking is restored when the hour is still free. Otherwise the money goes on the owner's refund list.

## How a booking works

```mermaid
flowchart TD
    A[Renter picks an hour] --> B{Does it overlap?}
    B -- Yes --> C[Refused: pick another hour]
    B -- No --> D[Held for 10 minutes]
    D --> E{Payment checked}
    E -- Paid in time --> F[Confirmed]
    E -- No payment --> G[Expired: the hour is free again]
    G -- Money arrives late --> H{Still free?}
    H -- Yes --> F
    H -- No --> I[Refund]
    F --> J[Shown in the owner's schedule]
    F -- Cancelled --> K[Refund by the rules]
```

Refund rules: 100% when cancelled at least 24 hours ahead, 50% from 6 to 24 hours, nothing after that. If the owner cancels, the renter always gets everything back.

## Run it

You need [Docker](https://www.docker.com/).

```bash
docker compose up --build
```

Open http://localhost:3010. The app starts empty:

1. Create an account, then choose **Daftarkan tempat** to register a venue with its first court, prices, and bank account.
2. Renters create their own accounts and book.

### Payments

| Setting | What renters see |
|---|---|
| Nothing (default) | The venue's bank account. The owner confirms the transfer under **Transfer masuk**, and the hours stay held for up to 12 hours meanwhile. |
| `MIDTRANS_SERVER_KEY` in `.env` | The Midtrans payment page: QRIS, e-wallets, cards, and virtual accounts. Set the notification URL to `<your site>/api/webhooks/midtrans`. |

Behind HTTPS, also set `SECURE_COOKIES=true` and `SITE_URL`.

API documentation is at http://localhost:4010/docs.

<details>
<summary>Run it for development</summary>

You also need Node.js 24.

```bash
npm install
npm run services                 # PostgreSQL and Redis in Docker
npm run build -w api
npm run db:setup                 # tables
npm run dev:api                  # in one terminal
npm run dev:web                  # in another terminal
```

The defaults work without a `.env` file. See [.env.example](.env.example) for the settings.

</details>

## Screenshots

| Pick an hour | Report |
|---|---|
| ![Free and booked hours for every court](docs/images/venue-desktop.png) | ![Income and occupancy](docs/images/report-desktop.png) |

| Home | Pick an hour | Schedule | Report |
|---|---|---|---|
| ![Home on a phone](docs/images/home-phone.png) | ![Hours on a phone](docs/images/venue-phone.png) | ![Schedule on a phone](docs/images/schedule-phone.png) | ![Report on a phone](docs/images/report-phone.png) |

## Built with

| Part | Tools |
|---|---|
| Website | Next.js 16, React 19, Tailwind CSS 4, Motion |
| API | NestJS 12, Drizzle ORM, OpenAPI |
| Data | PostgreSQL 18, Redis 8 with BullMQ |
| Tests | Vitest, Supertest, Playwright, GitHub Actions |

```
apps/api    NestJS API, database schema, and tests
apps/web    Next.js website
e2e         Browser tests
docs        Technical decisions and pictures
```

The main choices and their drawbacks are explained in [docs/keputusan.md](docs/keputusan.md) (in Indonesian).

## Tests

```bash
npm run services && npm test     # API tests against a real PostgreSQL and Redis
npm run test:e2e                 # browser tests, while the app is running
```

The browser tests need sample data. It is never added on its own: load it into an empty database with a password you choose.

```bash
export SAMPLE_PASSWORD=choose-a-password
docker compose exec -e SAMPLE_PASSWORD api node dist/db/sample.js
```

`npm run test:e2e` needs a browser: run `npx playwright install chromium` once, or set `BROWSER_CHANNEL=chrome` to use your own Chrome.

They cover, among other things:

- 50 people booking the same hour at the same moment: exactly one succeeds.
- The database refusing overlaps without help from the application code.
- Bank transfers that the owner confirms, rejects, or finds too late.
- Webhooks that are repeated, forged, late, or out of order.
- One owner trying to read or change another owner's data.
- A renter who books and pays, and the owner who then sees it, on phone and desktop sizes.

## Limits

- The Midtrans connection is tested against a local stand-in that signs notifications the same way. It has not been used with a live Midtrans account.
- Refunds are recorded, but the owner sends the money.
- Bookings are for whole hours, at most three in a row and 30 days ahead.
- There is no email, forgotten-password link, or phone notification.
- The venues and people in the pictures are fictional.
