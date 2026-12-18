# Hospital Management System — Frontend

A responsive web application for the Hospital Management System, built with **Next.js, TypeScript, Tailwind CSS and shadcn/ui**.

The frontend provides hospital staff with a centralized interface for managing patients, appointments, clinical workflows, staff operations and financial records through a Spring Boot REST API.

**Live application:** <https://hospitalsystems.vercel.app>

**Backend API:** <https://hospital-system-31wf.onrender.com>

**Main repository:** <https://github.com/brian-labs/Hospital-System>

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Testing](#testing)
- [Application Architecture](#application-architecture)
- [Backend Integration](#backend-integration)
- [Authentication and Authorization](#authentication-and-authorization)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Running the Application](#running-the-application)
- [Production Deployment](#production-deployment)
- [Project Structure](#project-structure)
- [Future Improvements](#future-improvements)

---

## Overview

The frontend is the presentation layer of the Hospital Management System.

It communicates with the Spring Boot backend through REST API endpoints and provides role-aware interfaces for different categories of hospital staff.

The application follows the Next.js App Router architecture and uses reusable components, shared API utilities and TypeScript interfaces to maintain consistency across the application.

The frontend is designed to provide:

- Responsive layouts for different screen sizes.
- Consistent reusable UI components.
- Clear navigation between hospital modules.
- Permission-aware navigation and actions.
- Centralized API communication.
- Consistent loading, validation and error states.

## Features

### 1. Authentication and Access Control

- Staff login interface.
- JWT-based authentication.
- Authenticated session handling.
- Permission-aware navigation.
- Protected application pages and actions.
- Logout functionality.

### 2. Dashboard

- Centralized overview of hospital operations.
- Operational statistics.
- Quick access to frequently used modules.
- Role-aware dashboard content.

### 3. Patient Management

- Patient registration.
- Patient search and lookup.
- Patient information viewing.
- Patient record management.
- Medical record number (MRN) support.

### 4. Appointment Management

- Appointment booking.
- Appointment listing and filtering.
- Appointment status management.
- Patient check-in.
- Appointment cancellation.
- No-show recording.
- Appointment rescheduling.
- Rescheduling history.

Appointment rescheduling is available to authorized hospital staff. Patients cannot independently reschedule their appointments.

### 5. Doctor and Schedule Management

- Doctor information and availability.
- Weekly schedule visibility.
- Appointment schedule management.
- Available and booked appointment slots.
- Schedule navigation.

### 6. Clinical Records

- Patient visit information.
- Consultation notes.
- Clinical record viewing and management.

### 7. Billing and Payments

- Invoice viewing.
- Patient billing information.
- Payment management.
- Payment status visibility.

### 8. Staff and Administration

- Staff-related information.
- Role-aware access to administrative functionality.
- Department and staff management interfaces where authorized.

---

## Technology Stack

| Category          | Technology           |
| ----------------- | -------------------- |
| Framework         | Next.js 16           |
| Architecture      | App Router           |
| Language          | TypeScript           |
| Styling           | Tailwind CSS         |
| UI Components     | shadcn/ui            |
| Icons             | Lucide React         |
| API Communication | Fetch API            |
| Backend           | Spring Boot REST API |
| Authentication    | JWT                  |
| Unit Testing      | Vitest               |
| Deployment        | Vercel               |
| Version Control   | Git and GitHub       |

---

## Testing

The frontend uses **Vitest** for automated unit testing.

Current unit tests focus on scheduling logic, including:

- Determining which appointment time slots are available for booking.
- Identifying which existing bookings are affected by doctor time-off blocks.
- Validating scheduling-related business rules.

### Running Tests

Run the frontend unit tests:

```bash
npm test
```

Run lint checks:

```bash
npm run lint
```

### Current Test Coverage

The current automated tests cover scheduling utilities located in `src/lib/`.

The test suite includes two test files:

- `slots.test.ts`
- `schedule.test.ts`

These tests verify the scheduling logic that determines available booking times and the appointments affected by doctor time-off blocks.

**Testing limitations:** React components, application pages and end-to-end user workflows are not currently covered by automated tests. These remain areas for future testing improvements.

---

## Application Architecture

The frontend follows a component-based architecture using the Next.js App Router.

Its main responsibilities are:

**Pages and layouts**

- Provide application routes and page layouts.
- Organize navigation between modules.
- Render the appropriate interface for each workflow.

**Reusable components**

- Shared buttons, forms, dialogs and tables.
- Consistent status badges and alerts.
- Reusable loading and error interfaces.

**API layer**

- Centralized communication with the backend.
- Attaches authentication tokens to protected requests.
- Handles API responses and request errors.
- Provides a consistent interface for frontend modules.

**Type definitions**

- TypeScript interfaces for API responses and application data.
- Shared types to improve consistency and reduce runtime mistakes.

### Request flow

```mermaid
flowchart TD
    A[Hospital Staff] --> B[Next.js Pages]
    B --> C[Reusable UI Components]
    C --> D[API Utility]
    D --> E[JWT Authorization Header]
    E -->|HTTPS Requests| F[Spring Boot REST API]
    F --> G[Authentication and Authorization]
    G --> H[Business Services]
    H --> I[(PostgreSQL Database)]
    F -->|JSON Response| D
    D --> C
    C --> B
```

---

## Backend Integration

The frontend communicates with the Spring Boot backend through REST endpoints.

The API base URL is configured through an environment variable:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
```

For production, the frontend uses:

```env
NEXT_PUBLIC_API_URL=https://hospital-system-31wf.onrender.com
```

The shared API utility handles:

- HTTP requests.
- JSON request and response handling.
- Authentication headers.
- API error handling.
- Network error handling.

Protected requests include the JWT access token in the Authorization header:

```http
Authorization: Bearer <access-token>
```

The backend remains responsible for validating authentication and enforcing permissions.

## Authentication and Authorization

The application uses JWT authentication integrated with the Spring Boot backend.

After successful authentication, the frontend uses the authenticated user's information and permissions to determine which navigation items and actions should be available.

Authorization responsibilities are separated:

**Frontend**

- Controls navigation visibility.
- Displays or hides permission-dependent actions.
- Handles authenticated application state.
- Provides appropriate user feedback.

**Backend**

- Validates JWT tokens.
- Enforces role and permission requirements.
- Protects sensitive API operations.
- Rejects unauthorized requests.

Frontend visibility controls are not a substitute for backend authorization.

---

## Getting Started

### Prerequisites

Ensure the following are installed:

- Node.js
- npm
- Git
- A running instance of the Hospital Management System backend, or access to the deployed API.

### 1. Clone the repository

The frontend is located inside the main Hospital Management System repository.

```bash
git clone https://github.com/brian-labs/Hospital-System.git
cd Hospital-System/frontend
```

### 2. Configure environment variables

Create your local environment file:

```bash
cp .env.example .env.local
```

Set the backend API URL:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
```

Make sure the backend is running and accessible at the configured address.

### 3. Install dependencies

```bash
npm install
```

### 4. Start the development server

```bash
npm run dev
```

Open the application:

<http://localhost:3000>

The Next.js development server supports automatic updates when application files are changed.

### 5. Run frontend tests

```bash
npm test
```

---

## Production Deployment

The frontend is deployed on **Vercel**.

**Production URL:** <https://hospitalsystems.vercel.app>

### Production configuration

Configure the following environment variable in Vercel:

```env
NEXT_PUBLIC_API_URL=https://hospital-system-31wf.onrender.com
```

Ensure the backend CORS configuration allows the deployed frontend origin:

```env
CORS_ALLOWED_ORIGINS=https://hospitalsystems.vercel.app
```

After changing environment variables, redeploy the application for the changes to take effect.

### Deployment architecture

| Component   | Platform        |
| ----------- | --------------- |
| Frontend    | Vercel          |
| Backend API | Render          |
| Database    | Neon PostgreSQL |
| Source code | GitHub          |

The frontend is deployed independently from the backend, allowing each application to be maintained and deployed separately.

---

## Project Structure

The frontend follows the Next.js App Router structure.

```text
frontend/
│
├── public/
│
├── src/
│   ├── app/
│   │   ├── login/
│   │   ├── dashboard/
│   │   └── ...
│   │
│   ├── components/
│   │   ├── ui/
│   │   └── ...
│   │
│   ├── lib/
│   │   ├── api.ts
│   │   ├── slots.ts
│   │   ├── slots.test.ts
│   │   ├── schedule.ts
│   │   └── schedule.test.ts
│   │
│   └── ...
│
├── .env.example
├── package.json
├── tsconfig.json
├── next.config.ts
└── README.md
```

The structure separates application routes, reusable components, shared utilities and unit tests.

---

## Future Improvements

Potential areas for continued frontend development include:

- [ ] Add component and page-level tests.
- [ ] Add comprehensive end-to-end tests for critical hospital workflows.
- [ ] Improve accessibility and keyboard navigation.
- [ ] Add more detailed form validation and feedback.
- [ ] Improve loading states and skeleton interfaces.
- [ ] Add automated UI regression testing.
- [ ] Optimize large data tables and pagination.
- [ ] Improve mobile and tablet usability.
- [ ] Add more comprehensive frontend error monitoring.
- [ ] Improve automated frontend build and deployment checks.

---

## Author

**Brian Muigai**

Software Engineering | Full-Stack Development

- Portfolio: <https://brianmuigai.vercel.app>
- LinkedIn: <https://www.linkedin.com/in/brian-muigai/>
- GitHub: <https://github.com/brian-labs>

---

_Part of the Hospital Management System full-stack project. Built with Next.js and TypeScript, integrated with a Spring Boot REST API._
