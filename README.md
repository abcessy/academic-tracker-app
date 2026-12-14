# Academic Deadline Tracker (AcadTrack)

A full-stack academic deadline, subject schedule, and reminder management web application built with React, TypeScript, Tailwind CSS, and Express.

**Live App:** [https://acadtrack-06mf.onrender.com](https://acadtrack-06mf.onrender.com)

---

## Features

- **Account Sign-In & Google OAuth:** Register and sign in with email/password or **Continue with Google** using Google Identity Services (with server-side token verification).
- **Student & Instructor Roles:** Switch between Student and Instructor workspace views.
- **Subjects & Weekly Schedules:** Create and manage courses with subject codes, instructors, and per-day class schedules.
- **Deadline Lifecycle & Live Countdowns:** Track assignments, quizzes, exams, and projects across **Pending**, **In Progress**, **Overdue**, and **Completed** states with live, minute-accurate countdowns.
- **Email & Browser Push Reminders:**
  - Sends automatic confirmation emails when a new task is created.
  - Dispatches scheduled reminders via **Email** (Brevo or Resend), **Browser Push Notifications**, or **Both**, with a delivery history outbox.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Vite
- **Backend:** Node.js, Express (`server.ts`), `tsx`
- **Auth & Notifications:** Google Identity Services OAuth 2.0, Brevo Transactional Email API, Resend API
- **Persistence:** JSON data store (`.data/academic-tracker.json`)

---

## Project Structure

```text
├── server.ts                  # Express API, reminder worker, and frontend server
├── index.html                 # App entry point
├── .env.example               # Environment variable template
├── tests/                     # Automated test suite
└── src/
    ├── domain/                # Entities, state machine, enums, and interfaces
    ├── application/           # Application services and DTO contracts
    ├── infrastructure/        # Auth, email, push, and JSON database adapters
    └── presentation/          # React pages, components, hooks, and utilities
```

---

## Local Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/abcessy/academic-tracker-app.git
   cd academic-tracker-app
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```
   *(If you encounter peer dependency conflicts on newer npm versions, run `npm install --legacy-peer-deps`.)*

3. **Configure environment variables:**
   Copy `.env.example` to `.env` and add your keys:
   ```env
   GOOGLE_CLIENT_ID="your-google-oauth-client-id.apps.googleusercontent.com"
   BREVO_API_KEY="your-brevo-api-key"
   EMAIL_FROM="your-verified-sender@gmail.com"
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Environment Variables

| Variable | Description |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Google OAuth 2.0 Web Client ID for **Continue with Google** |
| `BREVO_API_KEY` | Brevo API v3 key (`Transactional email: All`) for sending emails |
| `EMAIL_FROM` | Verified sender email address configured in Brevo |
| `RESEND_API_KEY` | Optional alternative email provider key |
| `PORT` | Server port (defaults to `3000` locally; provided automatically on Render) |

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite development server on port 3000 |
| `npm run build` | Build the production frontend bundle into `dist/` |
| `npm run start` | Start the production server (`tsx server.ts`) |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
