# Hospital Management System

[![CI](https://github.com/brian-labs/Hospital-System/actions/workflows/ci.yml/badge.svg)](https://github.com/brian-labs/Hospital-System/actions/workflows/ci.yml)

A full-stack Hospital Management System built to support hospital operations through a modular backend architecture and a modern web interface.

The system provides functionality for patient management, outpatient services, appointments, staff administration, pharmacy, laboratory operations, billing and payments, and role-based access control.

The project focuses on data integrity, secure access, maintainable architecture, transactional consistency, and reliable database migrations.

**Live application:** https://hospitalsystems.vercel.app  
**Backend API:** https://hospital-system-31wf.onrender.com  
**API health:** https://hospital-system-31wf.onrender.com/api/health

---

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [Architecture and Engineering Decisions](#architecture-and-engineering-decisions)
- [Database Design](#database-design)
- [Authentication and Security](#authentication-and-security)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Demo Data](#demo-data)
- [Testing and Continuous Integration](#testing-and-continuous-integration)
- [Deployment](#deployment)
- [Known Limitations and Future Improvements](#known-limitations-and-future-improvements)
- [Project Structure](#project-structure)
- [Author](#author)

---

## Project Overview

The Hospital Management System is a full-stack application designed to centralize common hospital workflows.

It consists of:

- A Spring Boot REST API responsible for business logic, authentication, authorization and data management.
- A Next.js frontend providing the user interface.
- A PostgreSQL database for persistent storage.
- Flyway for version-controlled database schema management.

The backend follows a layered architecture that separates HTTP concerns, business rules and persistence.

The application is designed around the principle that important business rules must be enforced on the server side, with database constraints providing additional protection for data integrity.

## Features

### Identity and Access Management
- User authentication using JWT.
- Role-based access control (RBAC).
- Permission-based authorization.
- Protected API endpoints.
- Staff accounts and role assignments.

### Human Resources
- Department management.
- Staff registration and administration.
- Doctor management.
- Staff and doctor information management.
- Employment-related records.

### Patient Management
- Patient registration.
- Patient search and lookup.
- Medical record number (MRN) generation.
- Patient information management.

### Outpatient Management
- Doctor schedules and availability.
- Appointment booking and management.
- Appointment status tracking.
- Patient check-in.
- Consultation and visit notes.
- Appointment rescheduling.
- Rescheduling history and audit information.

Appointment rescheduling is performed by authorized hospital staff rather than patients directly.

Doctors are unavailable on Saturdays and Sundays by default. Administrators can explicitly configure weekend working hours when required.

### Finance
- Service catalog.
- Invoice management.
- Payment recording.
- Payment methods.
- Financial records and transactions.

### Pharmacy and Laboratory
- Pharmacy-related functionality.
- Laboratory-related functionality.

### System and Auditing
- Centralized exception handling.
- Standardized API responses.
- Audit logging.
- Database migrations.
- Input validation.

---

## System Architecture

The application uses a client-server architecture.

```mermaid
flowchart TD
    A[Hospital Staff] --> B[Next.js Frontend]
    B -->|HTTPS / REST API| C[Spring Boot Backend]
    C --> D[Spring Security]
    D --> E[Business Services]
    E --> F[Spring Data JPA]
    F --> G[(PostgreSQL - Neon)]
    H[Flyway Migrations] --> G
    I[GitHub Actions CI] --> C
```

### Deployment Architecture

| Component | Technology | Hosting |
|---|---|---|
| Frontend | Next.js | Vercel |
| Backend | Spring Boot | Render |
| Database | PostgreSQL | Neon |
| Source control | Git | GitHub |
| CI/CD | GitHub Actions | GitHub |

### Backend Architecture

The backend follows a layered architecture:

**Controller layer**
- Handles HTTP requests and responses.
- Validates incoming request data.
- Maps requests and responses through DTOs.
- Delegates business operations to services.

**Service layer**
- Contains business rules.
- Coordinates operations across repositories.
- Defines transaction boundaries.
- Enforces workflow requirements.

**Repository layer**
- Handles database persistence.
- Provides data access operations.
- Executes queries through Spring Data JPA.

This separation keeps business logic independent of HTTP handling and database implementation details.

## Technology Stack

| Category | Technology |
|---|---|
| Backend language | Java 25 |
| Backend framework | Spring Boot 4.1.1 |
| Backend API | REST |
| Security | Spring Security, JWT |
| ORM | Spring Data JPA / Hibernate |
| Database | PostgreSQL 17 |
| Database migrations | Flyway |
| Frontend | Next.js 16 |
| Frontend language | TypeScript |
| UI styling | Tailwind CSS |
| Icons | Lucide React |
| Backend testing | JUnit, Mockito |
| Build tool | Maven |
| CI/CD | GitHub Actions |
| Backend deployment | Render |
| Frontend deployment | Vercel |
| Database hosting | Neon |
| Containerization | Docker |

## Architecture and Engineering Decisions

### 1. Business rules are enforced at the appropriate layer

Rules involving individual records and data consistency are protected by database constraints.

Rules involving multiple records or business workflows are enforced in the service layer within transaction boundaries.

This provides protection against invalid data while keeping business logic understandable and maintainable.

### 2. Staff is the foundation of employee management

Every employee has a Staff record.

Doctors extend the staff model with clinical information rather than maintaining a completely separate employee identity.

This reduces duplication and provides a consistent source of employment information.

### 3. Transaction boundaries protect business operations

Operations that modify multiple related records are handled transactionally.

For example, related financial operations should either complete together or roll back together when an error occurs.

### 4. Authentication is stateless

The backend uses signed JWTs to authenticate requests.

Authorization is based on assigned roles and permissions rather than relying on frontend visibility or session state.

Protected operations are enforced by the backend.

### 5. Database migrations are version-controlled

Flyway manages database schema changes through ordered SQL migrations.

The project uses a forward-only migration approach: existing applied migrations should not be edited; changes should be introduced through new migration versions.

This makes database changes reproducible across environments.

### 6. Appointment workflows enforce hospital rules

Appointment management includes scheduling, booking, check-in, consultation and rescheduling workflows.

Only authorized hospital staff can reschedule appointments on behalf of patients.

Doctor availability is determined by configured schedules and availability rules.

### 7. Auditability matters

Important operations are recorded through the application's audit functionality to support accountability and traceability.

---

## Database Design

The application uses PostgreSQL with a relational database model.

The database schema is managed through Flyway migrations, with versioned migration scripts covering the application's evolving requirements.

The design includes relationships between:

- Users and staff.
- Staff and departments.
- Staff and roles.
- Doctors and schedules.
- Patients and appointments.
- Appointments and consultation records.
- Services and invoices.
- Invoices and payments.
- Users and audit records.

### Entity Relationship Diagram

![Hospital Management System ERD](docs/architecture/full.jpg)

The complete schema diagram is available at:

[`docs/architecture/full.jpg`](docs/architecture/full.jpg)

## Authentication and Security

Security is enforced primarily by the backend.

Implemented security features include:

- JWT-based authentication.
- Stateless request authentication.
- Role-based access control.
- Permission-based endpoint authorization.
- Password hashing.
- Protected application endpoints.
- Centralized authentication and authorization error handling.
- CORS configuration for approved frontend origins.

Sensitive configuration is supplied through environment variables rather than committed to source control.

**Important:** The frontend must never be treated as the security boundary. Every protected operation must also be authorized by the backend.

---

## Getting Started

### Prerequisites

Install the following:

- Java 25
- PostgreSQL 17
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/brian-labs/Hospital-System.git
cd Hospital-System
```

### 2. Configure the backend

Create a PostgreSQL database:

```bash
createdb hospital_db
```

Configure the required environment variables:

```bash
export DB_URL=jdbc:postgresql://localhost:5432/hospital_db
export DB_USERNAME=your_postgres_username
export DB_PASSWORD=your_postgres_password
export JWT_SECRET=your_secure_secret
export CORS_ALLOWED_ORIGINS=http://localhost:3000
```

The JWT secret should be sufficiently long and cryptographically secure.

### 3. Start the backend

```bash
./mvnw spring-boot:run
```

Flyway applies the pending database migrations during application startup.

The backend will normally be available at:

```text
http://localhost:8080
```

API documentation:

```text
http://localhost:8080/swagger-ui.html
```

### 4. Configure the frontend

Open another terminal:

```bash
cd frontend
```

Create the local environment file:

```bash
cp .env.example .env.local
```

Configure:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
```

Install dependencies and start the frontend:

```bash
npm install
npm run dev
```

The frontend will normally be available at:

```text
http://localhost:3000
```

---

## Demo Data

The repository includes a separate demo SQL script:

```text
src/main/resources/db/demo/R__demo_data.sql
```

Demo data is separate from the versioned Flyway migrations and should be applied after the database schema has been created.

To load it into a local database:

```bash
psql -U your_postgres_username \
  -d hospital_db \
  -v ON_ERROR_STOP=1 \
  -f src/main/resources/db/demo/R__demo_data.sql
```

The demo script provides fictional accounts and records for testing hospital workflows.

Do not use fictional demo credentials or demo records as production credentials or real patient information.

---

## Testing and Continuous Integration

The backend uses JUnit and Mockito for testing.

The testing strategy includes:

- Service-layer unit tests.
- Business rule validation.
- Repository tests against PostgreSQL.
- Security integration tests.
- Database migration verification.

### Run tests

```bash
./mvnw verify
```

### Continuous Integration

GitHub Actions runs the CI workflow on repository pushes and pull requests.

The pipeline builds the backend, prepares a PostgreSQL test database and executes the configured test suite.

CI status:

[![CI](https://github.com/brian-labs/Hospital-System/actions/workflows/ci.yml/badge.svg)](https://github.com/brian-labs/Hospital-System/actions/workflows/ci.yml)

---

## Deployment

The application is deployed using separate hosting services.

### Frontend — Vercel

The Next.js frontend is deployed at:

https://hospitalsystems.vercel.app

Production environment variable:

```env
NEXT_PUBLIC_API_URL=https://hospital-system-31wf.onrender.com
```

### Backend — Render

The Spring Boot backend is deployed at:

https://hospital-system-31wf.onrender.com

The backend uses a Docker-based deployment.

Required environment variables:

```env
DB_URL=your_neon_jdbc_connection_string
DB_USERNAME=your_database_username
DB_PASSWORD=your_database_password
JWT_SECRET=your_secure_jwt_secret
CORS_ALLOWED_ORIGINS=https://hospitalsystems.vercel.app
```

### Database — Neon

PostgreSQL is hosted on Neon.

The backend connects to Neon using a JDBC connection string with SSL enabled.

Database credentials and secrets must remain private.

### Health check

The backend exposes a public health endpoint:

https://hospital-system-31wf.onrender.com/api/health

---

## Known Limitations and Future Improvements

The following are areas for continued development and production hardening:

- [ ] Add Testcontainers for self-contained integration tests.
- [ ] Add dedicated concurrency tests for critical check-then-write operations.
- [ ] Implement and verify JWT signing-key rotation.
- [ ] Improve automated monitoring and alerting.
- [ ] Establish and test automated database backup restoration.
- [ ] Add more comprehensive API integration and end-to-end tests.
- [ ] Review rate limiting and authentication abuse protection.
- [ ] Improve structured logging and production observability.
- [ ] Conduct a complete security review of all protected endpoints.
- [ ] Add performance testing for larger datasets.
- [ ] Document database recovery and deployment procedures.

---

## Project Structure

```text
Hospital-System/
│
├── src/
│   ├── main/
│   │   ├── java/
│   │   │   └── com/hospital_system/
│   │   └── resources/
│   │       └── db/
│   │           ├── migrations/
│   │           └── demo/
│   │
│   └── test/
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── docs/
│   └── architecture/
│       └── full.jpg
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── Dockerfile
├── pom.xml
├── mvnw
└── README.md
```

---

## Author

**Brian Muigai**

Software Engineering | Backend Development

- Portfolio: https://brianmuigai.vercel.app
- LinkedIn: https://www.linkedin.com/in/brian-muigai/
- GitHub: https://github.com/brian-labs

---

*This project was developed as a software engineering project to demonstrate backend development, relational database design, REST API development, authentication, authorization, testing, and full-stack application deployment.*
