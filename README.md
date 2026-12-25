# Court Booking

[Bahasa Indonesia](README.id.md)

A web app for renting futsal, badminton, and padel courts. Renters see which hours are free, book, and pay. Owners manage their schedule, prices, and reports.

![A venue page with free and booked hours](docs/images/venue-desktop.png)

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
    D --> E{Signed payment webhook}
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

Open http://localhost:3010. The database is created and filled with demo data the first time.

| Role | Email | Password |
|---|---|---|
| Renter | `penyewa@demo.test` | `demo1234` |
| Owner of two venues | `pemilik@demo.test` | `demo1234` |
| Owner of one venue | `pemilik2@demo.test` | `demo1234` |

API documentation is at http://localhost:4010/docs.

<details>
<summary>Run it for development</summary>

You also need Node.js 24.

```bash
npm install
npm run services                 # PostgreSQL and Redis in Docker
npm run build -w api
npm run db:setup                 # tables and demo data
npm run dev:api                  # in one terminal
npm run dev:web                  # in another terminal
```

The defaults work without a `.env` file. See [.env.example](.env.example) for the settings.

</details>

## Screenshots

| Owner's schedule | Report |
|---|---|
| ![Daily schedule for every court](docs/images/schedule-desktop.png) | ![Income and occupancy](docs/images/report-desktop.png) |

| Home | Pick an hour | Schedule | Report |
|---|---|---|---|
| ![Home on a phone](docs/images/home-phone.png) | ![Hours on a phone](docs/images/venue-phone.png) | ![Schedule on a phone](docs/images/schedule-phone.png) | ![Report on a phone](docs/images/report-phone.png) |

## Built with

| Part | Tools |
|---|---|
| Website | Next.js 16, React 19, Tailwind CSS 4 |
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

`npm run test:e2e` needs a browser: run `npx playwright install chromium` once, or set `BROWSER_CHANNEL=chrome` to use your own Chrome.

They cover, among other things:

- 50 people booking the same hour at the same moment: exactly one succeeds.
- The database refusing overlaps without help from the application code.
- Webhooks that are repeated, forged, late, or out of order.
- One owner trying to read or change another owner's data.
- A renter who books and pays, and the owner who then sees it, on phone and desktop sizes.

## Limits

- Payments are simulated. No real payment service has been connected.
- Refunds are recorded, but the owner sends the money.
- Bookings are for whole hours, at most three in a row and 30 days ahead.
- Owner accounts come from the demo data. There is no page to register as an owner.
- There is no email, password reset, or phone notification.
- All venues, people, and addresses are fictional.
