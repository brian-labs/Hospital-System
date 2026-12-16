# Hospital Management System — Frontend

The frontend application for the Hospital Management System, built with **Next.js**, **TypeScript**, **Tailwind CSS**, and **shadcn/ui**. It provides a responsive interface for hospital staff to manage patients, appointments, clinical records, and billing operations through the Spring Boot REST API.

## Technology Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui
- **Backend:** Spring Boot REST API

## Features

### Authentication

- Staff login interface.
- Permission-aware navigation and actions based on the authenticated user's permissions.

### Dashboard

- Centralized overview of hospital operations.

### Patient Management

- View and search patient records.
- Register new patients.
- Access patient information.

### Appointment Management

- View and manage appointments.
- Book appointments.
- Check in patients.
- Cancel appointments.
- Record no-shows.

### Clinical Records

- View and manage visit notes.

### Billing

- View invoices.
- Manage patient payments.

## Getting Started

### Prerequisites

Ensure the following are installed:

- Node.js
- npm
- A running instance of the Hospital Management System Spring Boot API

### 1. Clone the Repository

```bash
git clone <repository-url>
cd <repository-directory>
```

### 2. Configure Environment Variables

Create your local environment configuration from the example file:

```bash
cp .env.example .env.local
```

Configure the backend API address in `.env.local`.

By default, the frontend expects the API at:

```env
http://localhost:8080
```

Use the environment variable name defined in `.env.example` when setting the API address.

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Development Server

```bash
npm run dev
```

Open the application at:

**<http://localhost:3000>**

## Backend Integration

The frontend communicates with the Spring Boot backend through REST API endpoints.

Ensure that:

- The backend is running and accessible.
- The configured API address is correct.
- Authentication requests can reach the backend.
- The backend is configured to allow requests from the frontend origin.

## Authorization and Security

The frontend uses permissions returned by the authentication response to control the visibility of navigation items and available actions.

**Important:** Frontend permissions are used for user-interface control only. They are not a security boundary. The Spring Boot API independently validates permissions and enforces authorization for protected operations.

## Project Structure

The application follows the Next.js App Router structure, with pages, reusable UI components, and shared utilities organized within the frontend source directory.

## Development

Start the development server:

```bash
npm run dev
```

The application supports Next.js development features, including automatic updates during development.

---

**Project:** Hospital Management System  
**Application:** Frontend  
**Architecture:** Next.js frontend integrated with a Spring Boot REST API
