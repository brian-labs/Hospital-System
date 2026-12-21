# Hospital Management System: Web App

The web client for the [Hospital Management System](../README.md): a Next.js application for front-desk, clinical and billing staff, backed by a Spring Boot REST API.

|              |                                                                              |
| ------------ | ---------------------------------------------------------------------------- |
| **Live app** | <https://hospitalsystems.vercel.app>                                         |
| **API**      | <https://hospital-system-31wf.onrender.com>                                  |
| **Stack**    | Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui |
| **Tests**    | Vitest, 25 unit tests for the scheduling logic, run in CI                    |

Demo accounts and the rescheduling walkthrough are in the [main README](../README.md#demo). The API runs on a free Render instance, so the first request after a quiet period can take up to a minute.

## Screenshots

| Dashboard | Doctor agenda |
| --- | --- |
| ![Dashboard](https://raw.githubusercontent.com/brian-labs/Hospital-System/main/docs/screenshots/dashboard.png) | ![Doctor agenda](https://raw.githubusercontent.com/brian-labs/Hospital-System/main/docs/screenshots/agenda-week.png) |

| Rescheduling queue | Working hours |
| --- | --- |
| ![Rescheduling queue](https://raw.githubusercontent.com/brian-labs/Hospital-System/main/docs/screenshots/reschedule-queue.png) | ![Working hours](https://raw.githubusercontent.com/brian-labs/Hospital-System/main/docs/screenshots/schedule-hours.png) |

## Contents

[Screens](#screens) · [How it is built](#how-it-is-built) · [Design choices](#notable-design-choices) · [Run locally](#run-locally) · [Testing](#testing) · [Configuration](#configuration) · [Deployment](#deployment) · [Limitations](#limitations-and-next-steps)

## Screens

| Route | What it does | Needs |
| --- | --- | --- |
| `/login` | Sign in | none |
| `/dashboard` | Today's appointments, quick actions, and a notice when patients need rescheduling | any user |
| `/patients`, `/patients/new`, `/patients/[id]` | Search, register and view patients | `PATIENT_READ` / `PATIENT_WRITE` |
| `/appointments` | List, filter by date, check in, cancel, mark no-show, "Needs reschedule" queue and history | `APPOINTMENT_READ` |
| `/appointments/new` | Book an appointment, or move a flagged patient with `?reschedule=ID` | `APPOINTMENT_WRITE` / `APPOINTMENT_RESCHEDULE` |
| `/appointments/[id]/visit-note` | Record or read the consultation note | `VISITNOTE_READ` / `VISITNOTE_WRITE` |
| `/doctors`, `/doctors/[id]` | Doctor directory, details, register a doctor | `DOCTOR_READ` |
| `/schedules` | Per doctor: **Agenda** (day and week calendar), **Working hours**, **Time off** | `SCHEDULE_READ` / `SCHEDULE_WRITE` |
| `/invoices`, `/invoices/[id]` | Invoices and payments | `INVOICE_READ` / `PAYMENT_WRITE` |
| `/services` | Service catalog | `SERVICE_READ` |
| `/staff`, `/staff/[id]`, `/departments`, `/users` | Staff, departments, users, roles and role permissions | `STAFF_READ`, `DEPARTMENT_READ`, `USER_READ` |

The menu is built from the user's permissions, so a user never sees a screen they cannot open.

## How it is built

```text
src/
├── app/                  routes (one folder per screen)
├── components/           shared components; ui/ holds the shadcn primitives
│   ├── app-shell.tsx         sidebar navigation, header and sign-out
│   ├── doctor-agenda.tsx     the day and week time-grid calendar
│   ├── schedule-editor.tsx   weekly working hours and their bookings
│   └── unavailability-panel.tsx   doctor time off
└── lib/
    ├── api.ts            the only place that calls fetch
    ├── session.ts        read, write and clear the signed-in session
    ├── useSession.ts     hook that gates a page on being signed in
    ├── navigation.ts     menu definition and the can() permission check
    ├── slots.ts          free-slot calculation for the booking page
    ├── schedule.ts       week and date helpers
    ├── lookups.ts        shared hooks for doctor and patient name lookups
    ├── errors.ts         turns any failure into a readable message
    ├── format.ts         dates and money
    ├── types.ts          API types
    └── *.test.ts         unit tests, next to the code they cover
```

**One API helper.** `api<T>()` adds the bearer token, unwraps the API's `{ data }` envelope, and throws a typed `ApiRequestError` (status, code, message, field details). A 401 clears the session and returns the user to the login page, because tokens last 60 minutes. Screens never call `fetch` directly.

**Permissions are a convenience, not security.** The login response carries the user's permissions. `can()` hides menu items and buttons the user cannot use, but the API checks every request, so editing the UI in the browser gains nothing.

**Forms** use react-hook-form with zod schemas. Failures from the API show next to the form instead of a generic error.

## Notable design choices

**Calendar as a time grid.** The doctor agenda places each booking at its real time in a 30-minute grid, shades working hours, hatches time off, and folds long empty stretches (a lunch break) into a thin strip so a busy day stays on one screen. Each day is fetched with its own request, so paging can never cut a day short. On a phone the week becomes one expandable row per day.

**Slot logic mirrors the backend, which stays the authority.** The booking page hides slots that are in the past, already taken, outside working hours, or inside a doctor's time off. That is only a convenience: the server validates every booking again and its error is shown if the two disagree. Because the rules are duplicated on purpose, they are the part of the frontend that is unit-tested.

**Rescheduling reuses the booking screen.** `/appointments/new?reschedule=ID` keeps the patient fixed, lets the doctor change, and confirms through the reschedule endpoint. One screen, one slot picker, so the two flows cannot drift apart.

**Cache Components.** The app enables Next.js `cacheComponents`, which prerenders pages at build time. Anything that depends on the current time or the signed-in user is read only after the session gate, so the build never bakes in a stale date.

## Run locally

Requires Node.js 22 and a running API, local or hosted.

```bash
cd frontend
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:8080
npm install
npm run dev                     # http://localhost:3000
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build (type-checks and prerenders) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest) |

## Testing

```bash
npm test
```

Two test files in `src/lib/` cover the scheduling logic with 25 tests:

- **`slots.test.ts`:** which half-hour slots can be booked, given working blocks, taken slots, past times, blocks that are unavailable or on leave, and doctor time off (whole-day and partial windows).
- **`schedule.test.ts`:** week and date arithmetic across month and year ends, overlap detection for working blocks (touching blocks are allowed), which appointments count as upcoming, and which bookings fall inside a block.

The tests pin the clock with fake timers and read dates as local calendar dates, so they pass in any time zone. They were also checked by changing the rules on purpose (an inclusive end time, touching blocks counted as overlapping, the week starting on Sunday), and each change makes a test fail.

CI runs `npm ci`, `npm run lint`, `npm test` and `npm run build` on every push and pull request.

## Configuration

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Base URL of the API |

`NEXT_PUBLIC_` values are compiled into the bundle at build time, so changing one needs a rebuild. The API must also allow this app's origin in its `CORS_ALLOWED_ORIGINS`.

## Deployment

The app is deployed on Vercel with the project's root directory set to `frontend`. Set `NEXT_PUBLIC_API_URL=https://hospital-system-31wf.onrender.com` in the project's environment settings and redeploy.

## Limitations and next steps

- **Tests cover the logic, not the screens.** There are no component or end-to-end tests. A Playwright test of the booking and rescheduling flow is the most valuable next addition.
- **Session in `sessionStorage`.** It clears when the tab closes and there is no refresh token, so users sign in again after 60 minutes. A token in browser storage is readable by any script on the page, so an httpOnly cookie would be safer.
- **Data fetching is plain `useEffect` and `fetch`.** A query library would add caching and retries. The week agenda makes seven requests, which a "bookings between two dates" endpoint would reduce to one.
- **Role changes apply at the next login,** because permissions are read from the token.
- **Accessibility:** controls are labelled and keyboard-reachable, but the calendar has not been audited with a screen reader.

## License

Released under the [MIT License](LICENSE).

## Author

**Brian Muigai** · Software engineering, full-stack development
[Portfolio](https://brianmuigai.vercel.app) · [LinkedIn](https://www.linkedin.com/in/brian-muigai/) · [GitHub](https://github.com/brian-labs)
