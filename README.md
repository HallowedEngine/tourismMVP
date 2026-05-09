# Tourism MVP

Tourism MVP is an RMS/CRM hybrid product prototype for mid-market hotels in Turkey. It combines direct-booking campaigns, guest segmentation, and rule-based pricing suggestions into one local full-stack application.

## Product Focus

The goal is simple: help a 30-120 room hotel improve net revenue without increasing occupancy. The product targets three levers: reduce OTA dependency, surface repeat-guest opportunities, and make pricing decisions easier for hotel operators.

## Core Features

- OTA guest import and segmentation
- Post-stay direct-booking campaign workflow
- Campaign code tracking for conversion analysis
- KVKK-aware consent fields
- RMS-lite pricing suggestions based on occupancy and special dates
- Accept/reject tracking for price recommendations
- Revenue dashboard with occupancy, ADR, RevPAR, channel mix, OTA commission impact, and VAT-aware metrics

## Tech Stack

- Backend: Node.js, TypeScript, Express, Prisma
- Frontend: React, TypeScript, Vite, Tailwind CSS
- Database: SQLite for development, PostgreSQL-ready architecture
- Charts: Recharts

## Getting Started

### Requirements

- Node.js 18+
- npm

### Install

```bash
git clone https://github.com/HallowedEngine/tourismMVP.git
cd tourismMVP
npm install
copy packages\backend\.env.example packages\backend\.env
```

### Database

```bash
npm run db:migrate
npm run db:seed
```

### Run

```bash
npm run dev
```

The development servers run at:

- Backend: `http://localhost:3001`
- Frontend: `http://localhost:5173`

Demo account:

```text
Email: demo@grandtaksim.com.tr
Password: demo123
```

## Project Structure

```text
packages/
  backend/
    src/routes/       API routes
    src/services/     Pricing, email, and stats logic
    src/middleware/   Auth and error handling
    prisma/           Database schema and seed data
  frontend/
    src/pages/        Dashboard and workflow screens
    src/components/   Shared layout components
    src/services/     API client
    src/context/      Auth context
```

## API Areas

- `/api/auth`
- `/api/dashboard`
- `/api/guests`
- `/api/campaigns`
- `/api/pricing`
- `/api/import`

## Portfolio Notes

This repository shows full-stack product thinking: a specific buyer, measurable hotel metrics, a realistic local-market compliance context, and a working MVP architecture. Good next steps would be screenshots, sample import templates, stronger pricing tests, and a deployment guide.
