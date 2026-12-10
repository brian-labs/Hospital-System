# Hospital System UI

Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, talking to the Spring Boot API.

```bash
cp .env.example .env.local   # API address, default http://localhost:8080
npm install
npm run dev                  # http://localhost:3000
```

Screens so far: login, patient list and search, patient registration.
Permissions from the login response only show or hide actions; the API enforces them.
