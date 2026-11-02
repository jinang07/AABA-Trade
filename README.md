# AABA — Afro Arab Business Association Trade Gateway

Cross-border B2B trade platform connecting verified Indian exporters with African and Arab importers.

## Overview

AABA provides an end-to-end trade lifecycle platform featuring:

- **Masked Demand Generation**: Buyers post verified RFQs with HS codes, quantity, target price and destination ports while buyer contact details remain protected until a mutual quotation handshake is reached.
- **Mutual Handshake Verification**: Direct buyer WhatsApp, phone, and email unblur automatically upon quote acceptance.
- **Side-by-Side FOB / CIF Quoting**: Compare unit prices, landed value, production timelines, and sample offers without chasing spreadsheets.
- **Pro Exporter Subscriptions**: Tiered monetization supporting single RFQ lead passes (₹999 + GST) and Pro subscriptions (Annual & Monthly) with Gold Shield verification.
- **In-App Notification Engine**: Real-time alerts for requirement matching, quotations received, mutual acceptance handshakes, tender broadcasts, and anonymous catalog views.
- **Trade Document Vault**: Centralized management for Proforma Invoices, Commercial Invoices, Certificates of Origin, SASO Saber certificates, and inspection reports.
- **Payment & Compliance Tracking**: SWIFT reference tracking, escrow statuses, and ICEGATE e-BRC filing management for Indian export incentives.
- **GCC Tender Opportunities**: Real-time access to public and private sector tenders across the Gulf and Africa with Pro specification downloads.
- **Trade Knowledge Hub**: Practical guides on SASO Saber, India-UAE CEPA, Kenya PVoC, and ICEGATE compliance with actionable playbooks.
- **Hybrid Mobile Apps**: Native Android and iOS wrapper support powered by Capacitor.

---

## Tech Stack

- **Frontend**: TanStack Start (React 19 SSR), Vite 8, TanStack Router, TanStack Query, Tailwind CSS v4, Radix UI Primitives, Lucide Icons, Sonner
- **Mobile**: Capacitor 7 (Android & iOS)
- **Backend**: Django 5+, Django REST Framework, django-cors-headers, PostgreSQL
- **Authentication**: Token and session authentication via Django REST Framework

---

## Getting Started

### 1. Django Backend Setup

The backend code is located in the `backend/` directory:

```sh
cd backend

# Install dependencies
pip install -r requirements.txt

# Run database migrations
python manage.py migrate

# Seed initial trade data (populates demo profiles, tenders, and compliance articles)
python manage.py seed_data

# Start the Django development server (auto-binds to 0.0.0.0:8000 for LAN/mobile access)
python manage.py runserver 0.0.0.0:8000
```

The Django REST API will be available at `http://localhost:8000/api/` (Django Admin at `http://localhost:8000/admin/`).

### 2. Frontend Setup

In a new terminal window:

```sh
cd frontend

# Install node dependencies
npm install

# Start the frontend dev server (runs on port 8080)
npm run dev
```

Open `http://localhost:8080` in your browser.

---

## Testing & Quality Assurance

```sh
cd frontend

# Typecheck with TypeScript
npx tsc --noEmit

# Format code with Prettier
npm run format

# Production Build
npm run build

# Copy web assets to native Android / iOS projects
npx cap copy
```

---

## API Endpoints

- `POST /api/auth/register/` - Register new buyer or supplier account
- `POST /api/auth/login/` - Sign in and receive auth token
- `POST /api/auth/logout/` - Invalidate auth session
- `GET /api/auth/user/` - Current authenticated user & company profile
- `GET /api/profiles/` - List verified exporters and importers
- `GET /api/profiles/me/` - Retrieve or update logged-in profile
- `GET /api/rfq-requests/` - Live RFQ requirements
- `GET /api/rfq-quotes/` - Quotes submitted by exporters
- `GET /api/supplier-catalog/` - Product catalog with MOQs & photos
- `GET /api/arab-opportunities/` - GCC and African tender opportunities
- `GET /api/knowledge-articles/` - Trade compliance knowledge base
