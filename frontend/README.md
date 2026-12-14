# Hospital System UI

Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, talking to the Spring Boot API.

```bash
cp .env.example .env.local   # API address, default http://localhost:8080
npm install
npm run dev                  # http://localhost:3000
```

Screens: login, dashboard, patients (list, search, register), appointments (list, booking, check-in, cancel, no-show), visit notes, invoices and payments.
Permissions from the login response only show or hide actions; the API enforces them.
