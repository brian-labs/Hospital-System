# Hospital Management System

[![CI](https://github.com/brian-labs/Hospital-System/actions/workflows/ci.yml/badge.svg)](https://github.com/brian-labs/Hospital-System/actions/workflows/ci.yml)

A full-stack hospital system: a Spring Boot REST API over a PostgreSQL schema, and a Next.js web app for front-desk, clinical and billing staff. A patient can be registered, booked, checked in, seen by a doctor, billed and charged in one connected flow, with every step guarded by role-based permissions.

|              |                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| **Live app** | <https://hospitalsystems.vercel.app>                                                                         |
| **API**      | <https://hospital-system-31wf.onrender.com> ([health](https://hospital-system-31wf.onrender.com/api/health)) |
| **Stack**    | Java 25 · Spring Boot 4 · PostgreSQL 17 · Flyway · Next.js 16 · TypeScript · Tailwind · shadcn/ui            |

> The API runs on a free Render instance that sleeps when idle. The first request after a quiet period can take 30–60 seconds while it wakes up.

- **Concurrency-safe by design:** unique indexes and row locks stop double booking and overpayment.
- **Rescheduling as a state machine:** doctor time off flags booked patients, and staff move them in one atomic step.
- **Tested and shipped:** a 53-table schema, 20 migrations, 25 backend test classes and 25 frontend unit tests, CI, and a live deployment.

## Screenshots

| Dashboard                                                                                                      | Doctor agenda                                                                                                        |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| ![Dashboard](https://raw.githubusercontent.com/brian-labs/Hospital-System/main/docs/screenshots/dashboard.png) | ![Doctor agenda](https://raw.githubusercontent.com/brian-labs/Hospital-System/main/docs/screenshots/agenda-week.png) |

| Rescheduling queue                                                                                                             | Weekly schedule                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| ![Rescheduling queue](https://raw.githubusercontent.com/brian-labs/Hospital-System/main/docs/screenshots/reschedule-queue.png) | ![Weekly schedule](https://raw.githubusercontent.com/brian-labs/Hospital-System/main/docs/screenshots/schedule-hours.png) |

## Contents

[Screenshots](#screenshots) · [Features](#features) · [Demo](#demo) · [Architecture](#architecture) · [Design decisions](#design-decisions) · [Security](#security-model) · [Run locally](#run-locally) · [Configuration](#configuration) · [API](#api-highlights) · [Deployment](#deployment) · [Testing](#testing-and-ci) · [Limitations and roadmap](#limitations-and-roadmap)

## Features

| Area               | What is built                                                                                                                                                                                                                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Front desk**     | Patient registration and search with generated MRNs. Book, check in, cancel and mark no-show. Bill a visit and take payment                                                                                                                                                                                                  |
| **Clinical**       | Doctor directory, weekly working hours, a day and week calendar of each doctor's bookings, visit notes (recording one completes the appointment)                                                                                                                                                                             |
| **Rescheduling**   | Closing a doctor's working block (it becomes Unavailable), or adding time off, flags booked patients as `RESCHEDULE_REQUIRED`. Reception or an admin moves them to a new slot or doctor. The old appointment is cancelled and linked to its replacement, with who moved it and when, and a history endpoint lists every move |
| **Billing**        | Service catalog, invoices, partial and full payments by method, with a balance that cannot go negative                                                                                                                                                                                                                       |
| **Administration** | Departments and department heads, staff, users, roles and editable role permissions                                                                                                                                                                                                                                          |
| **Access control** | Stateless JWT. Every endpoint declares the permission it needs, and the UI shows only what the signed-in user can use                                                                                                                                                                                                        |

Pharmacy, laboratory, inpatient care and payroll exist in the schema and migrations but have no API or screens yet. See [Limitations and roadmap](#limitations-and-roadmap).

## Demo

Sign in with one of these accounts. Each sees a different menu because the screens follow the permissions in their token.

| Username     | Password    | Role         | Can                                                      |
| ------------ | ----------- | ------------ | -------------------------------------------------------- |
| `admin`      | `Admin123!` | Admin        | Everything, including doctor time off and role editing   |
| `reception`  | `Demo123!`  | Receptionist | Register, book, check in, bill, take payment, reschedule |
| `dr.otieno`  | `Demo123!`  | Doctor       | View the agenda, record visit notes                      |
| `accountant` | `Demo123!`  | Accountant   | Invoices, payments, service catalog (no patient records) |

**The rescheduling flow (about two minutes):**

On the live site there are bookings to work with. On a fresh local demo database there are none yet: sign in as `reception` and book two or three patients with Dr Otieno first.

1. As `admin`, open **Schedules**, choose a doctor who has bookings, and add **time off** for one of those days. The form says how many booked patients it will affect.
2. The agenda hatches that day as "Away" and marks the patients **Needs reschedule**.
3. Sign in as `reception`. The dashboard shows how many patients need a new time.
4. Open the list and press **Reschedule**. The booking page hides times the doctor is away. Confirm a new slot.
5. The appointments list now shows the original as "Moved to appointment #N".

## Architecture

```mermaid
flowchart LR
    U[Hospital staff] --> W[Next.js app<br/>Vercel]
    W -->|REST + JWT| A[Spring Boot API<br/>Render]
    A --> D[(PostgreSQL<br/>Neon)]
    F[Flyway migrations] --> D
    CI[GitHub Actions] -.build and test.-> A
```

The API is a layered monolith organised by module (`identity`, `security`, `hr`, `patient`, `outpatient`, `finance`, `common`). Each request goes through three layers:

- **Controller:** HTTP concerns and request validation, mapped through DTOs. No business logic.
- **Service:** owns the transaction boundary and the business rules.
- **Repository:** persistence and queries (Spring Data JPA).

Every failure, including authentication and authorisation failures, goes through one exception hierarchy and is returned in a single response shape, so clients never see stack traces or ad-hoc errors.

The frontend uses the Next.js App Router. One `api()` helper attaches the token, unwraps the response envelope and turns failures into typed errors. See [`frontend/README.md`](frontend/README.md).

[![Schema overview](https://raw.githubusercontent.com/brian-labs/Hospital-System/main/docs/architecture/erd-preview.jpg)](https://raw.githubusercontent.com/brian-labs/Hospital-System/main/docs/architecture/full.jpg)

_Click the diagram for the full-resolution version._

The schema has 53 tables across Identity, Outpatient, Inpatient, Pharmacy, Laboratory, Finance, HR and System. The API implements Identity, Security, HR, Patients, Outpatient and Finance. The full-resolution diagram is [`docs/architecture/full.jpg`](docs/architecture/full.jpg), and the editable source is in `docs/architecture/`.

## Design decisions

**1. Rules live where they can be guaranteed.**
A rule that must hold for every caller and concerns a single row is a database constraint. A rule that depends on other rows or modules is enforced in the service layer, inside a transaction. Constraints protect the data from bugs that have not been written yet, but they cannot express workflow, and the service layer cannot be the only line of defence.

| Database                                                                   | Service layer                                          |
| -------------------------------------------------------------------------- | ------------------------------------------------------ |
| Unique usernames, MRNs and employee numbers                                | A booking must fall inside an available schedule block |
| Valid values on every status column                                        | No booking inside a doctor's time off                  |
| One appointment per doctor and per patient in a time slot (unique indexes) | Appointment state transitions                          |
| Non-negative amounts, coverage between 0 and 100%                          | A payment cannot exceed the outstanding balance        |

**2. Appointments are a state machine, and rescheduling is a transition, not an edit.**
An appointment moves `BOOKED → CHECKED_IN → COMPLETED`, or to `CANCELLED` or `NO_SHOW`. A schedule change moves it to `RESCHEDULE_REQUIRED`, a transition only the system can make. That state still holds the slot, and the only way out is `CANCELLED`, because rescheduling creates a **new** appointment and cancels the old one in a single transaction, linking the two and recording who did it and when. Booking and rescheduling share the same slot validation, so the two paths cannot drift apart. _Trade-off:_ history shows two rows instead of one edited row, which is what keeps the audit trail honest.

**3. Check-then-write operations take a row lock.**
Two people can try to pay the same invoice, or reschedule the same appointment, at the same moment, and both would pass a plain check. The service loads the invoice or appointment with a pessimistic write lock (`SELECT … FOR UPDATE`) inside the transaction, so competing requests for one record queue while the rest of the system is unaffected. _Trade-off:_ locks cost throughput, so they are scoped to a single row.

**4. Staff is the base table.**
Every employee has a `Staff` row, and `Doctors` extends it with clinical details. One person lives in one place, and staff who never log in simply have no user account. _Trade-off:_ an extra join on doctor queries, in exchange for a single source of truth for employment data.

**5. Schema changes are forward-only and reproducible.**
Migrations are versioned Flyway scripts. An applied migration is never edited; fixes ship as a new version. Roles, permissions and departments are seeded by migrations, so every environment starts identical, and CI proves it by rebuilding an empty database on every push. Demo data is a separate repeatable script that never runs in normal startup.

**6. Authentication is stateless, with permissions in the token.**
A filter validates a signed JWT on each request, and each endpoint declares the permission it needs. _Trade-off:_ because permissions are read from the token, a role change takes effect at the user's next login.

## Security model

- Passwords are hashed; the API never returns them.
- JWTs are signed with a secret supplied through the environment and expire after 60 minutes.
- Authorisation is enforced by the backend on every endpoint. The frontend hides actions the user cannot perform as a convenience only, never as a security boundary.
- CORS accepts only the origins listed in `CORS_ALLOWED_ORIGINS`.
- Secrets and database credentials are read from environment variables and are not committed.

## Run locally

**Prerequisites:** Java 25, PostgreSQL 17, Node.js 22.

**1. Backend**

```bash
git clone https://github.com/brian-labs/Hospital-System.git
cd Hospital-System

createdb hospital_db
export DB_USERNAME=<postgres user>
export DB_PASSWORD=<postgres password>
export JWT_SECRET=<at least 32 characters>

./mvnw spring-boot:run
```

Flyway applies all migrations on startup. The API is at <http://localhost:8080> and the Swagger UI at <http://localhost:8080/swagger-ui.html>.

**2. Demo data (optional)**

The `demo` profile loads sample logins, five patients and a doctor with weekly working hours from `src/main/resources/db/demo/R__demo_data.sql`. It uses a separate local database so your real one stays clean:

```bash
createdb hospital_demo
SPRING_PROFILES_ACTIVE=demo ./mvnw spring-boot:run
```

**3. Frontend**

```bash
cd frontend
cp .env.example .env.local     # NEXT_PUBLIC_API_URL=http://localhost:8080
npm install
npm run dev                    # http://localhost:3000
```

## Configuration

**Backend**

| Variable               | Purpose                                      | Default                                        |
| ---------------------- | -------------------------------------------- | ---------------------------------------------- |
| `DB_URL`               | JDBC connection string                       | `jdbc:postgresql://localhost:5432/hospital_db` |
| `DB_USERNAME`          | Database user                                | `postgres`                                     |
| `DB_PASSWORD`          | Database password                            | none, required                                 |
| `JWT_SECRET`           | Token signing secret, at least 32 characters | none, required                                 |
| `CORS_ALLOWED_ORIGINS` | Browser origins allowed to call the API      | `http://localhost:3000`                        |
| `PORT`                 | HTTP port (set by Render)                    | `10000` in the container                       |

**Frontend**

| Variable              | Purpose                                                                               |
| --------------------- | ------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL` | Base URL of the API. It is compiled in at build time, so changing it needs a redeploy |

## API highlights

The full, interactive reference is the Swagger UI. The rescheduling endpoints:

| Method and path                             | Permission               | Purpose                                                  |
| ------------------------------------------- | ------------------------ | -------------------------------------------------------- |
| `POST /api/doctors/{id}/unavailability`     | `SCHEDULE_WRITE`         | Add time off; booked patients in that window are flagged |
| `GET /api/doctors/{id}/unavailability`      | `SCHEDULE_READ`          | List a doctor's time off                                 |
| `GET /api/appointments/reschedule-required` | `APPOINTMENT_RESCHEDULE` | Patients who need a new time                             |
| `POST /api/appointments/{id}/reschedule`    | `APPOINTMENT_RESCHEDULE` | Move a patient to a new slot or doctor                   |
| `GET /api/appointments/reschedule-history`  | `APPOINTMENT_RESCHEDULE` | Every move, with who and when                            |

## Deployment

| Component | Host   | Notes                                                                                    |
| --------- | ------ | ---------------------------------------------------------------------------------------- |
| Frontend  | Vercel | Set `NEXT_PUBLIC_API_URL` to the API address                                             |
| API       | Render | Docker deployment from the root `Dockerfile` (multi-stage build, JRE-only runtime image) |
| Database  | Neon   | PostgreSQL; use a JDBC URL with `sslmode=require`                                        |

Set the backend variables from the [table above](#configuration) in Render's environment settings. Flyway creates the schema on the first start.

**Loading demo data into a hosted database.** The `demo` profile points at a local database, so do not enable it on Render. After the API has started once and created the schema, load the demo script directly:

```bash
psql "<neon connection string>" -v ON_ERROR_STOP=1 \
  -f src/main/resources/db/demo/R__demo_data.sql
```

Demo credentials are public and the data is fictional. Do not use them with real patient information.

## Testing and CI

```bash
./mvnw verify
```

The backend has 25 test classes. Repository and migration tests run against a real PostgreSQL instance, so constraints and migrations behave as they do in production. For example, one test asserts that the database rejects a duplicate username, and another that the rescheduling permission is granted to the right roles by its migration. Service rules, including the appointment state machine and the schedule-change logic, are unit-tested with Mockito. A security integration test checks that endpoints reject callers without the required permission.

GitHub Actions runs two jobs on every push and pull request: the backend build and tests against a PostgreSQL service container, and the frontend install, lint, unit tests and production build. The frontend has 25 unit tests (Vitest) for the scheduling logic that decides which times can be booked and which bookings a time-off block affects; run them with `npm test` in `frontend/`.

## Limitations and roadmap

**Known limitations**

- Removing a doctor's time off does not restore patients already marked "Needs reschedule"; they are rescheduled or cancelled.
- Tests need a PostgreSQL instance from the environment. Testcontainers would make them self-contained.
- The row locks are not yet covered by a test that fires simultaneous requests.
- JWT signing keys come from configuration, and key rotation is not implemented.
- The frontend tests cover only the scheduling logic. Components and pages are untested.

**Roadmap**

- [x] Schema design and ERD, Flyway migrations
- [x] Identity, JWT authentication, permission-based access control
- [x] HR: departments, staff, doctors
- [x] Patients, outpatient scheduling, appointments, visit notes
- [x] Doctor time off and appointment rescheduling with history
- [x] Finance: service catalog, invoices, payments
- [x] Web application for the modules above
- [x] CI and deployment (Vercel, Render, Neon)
- [ ] Pharmacy and laboratory APIs and screens (schema in place)
- [ ] Application audit log (table in place, not yet written to)
- [ ] Payroll, leave and rostering
- [ ] Concurrency tests and Testcontainers

## Project structure

```text
Hospital-System/
├── src/main/java/com/hospital_system/   API, one package per module
├── src/main/resources/db/
│   ├── migrations/                      Flyway migrations (V1 to V20)
│   └── demo/                            repeatable demo data script
├── src/test/                            unit, repository, migration and security tests
├── frontend/                            Next.js application
├── docs/architecture/                   ERD
├── .github/workflows/ci.yml             CI pipeline
└── Dockerfile                           API container image
```

## License

Released under the [MIT License](LICENSE).

## Author

**Brian Muigai** · Software engineering, full-stack development
[Portfolio](https://brianmuigai.vercel.app) · [LinkedIn](https://www.linkedin.com/in/brian-muigai/) · [GitHub](https://github.com/brian-labs)
