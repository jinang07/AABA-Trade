# Project Brief: AABA Cross-Border B2B Trade Platform

> **Platform:** Afro Arab Business Association (AABA) Trade Gateway  
> **Status:** Production-Ready & Feature Complete (Web + Android / iOS Hybrid)  
> **Local Endpoints:** Frontend: `http://localhost:8080/` | Backend API: `http://localhost:8000/api/`  
> **Last Updated:** October 2026

---

## 1. Executive Summary & Mission

The **AABA Trade Gateway** is a modern, full-stack, cross-border B2B trade and export-import platform designed specifically to catalyze high-volume commerce between **Indian manufacturers/exporters** and **importers across Africa and the Arab world (GCC: UAE, Saudi Arabia, Qatar, Kuwait, Oman, Kenya, Egypt, etc.)**.

Traditional cross-border trade between India and the Middle East/Africa suffers from unvetted broker spam, opaque commission markups, leakage of proprietary buyer contact details, non-transparent quotation comparisons, and disconnected post-order document workflows.

AABA solves these bottlenecks with an end-to-end digital corridor featuring:

- **Trade Privacy Protection & Masked Demand:** Importers post verified RFQs with exact specifications, target prices, and destination ports without exposing their direct contact information to brokers.
- **Mutual Handshake Verification:** Direct buyer contact information (WhatsApp, email, and phone) is strictly blurred and unlocked only when a mutual quotation handshake is reached (i.e. buyer accepts or shortlists the quote).
- **Pro Monetization & Supplier Tiers:** Monetized lead access via single RFQ passes (₹499) and unlimited Monthly Pro subscriptions (₹4,999/month), elevating verified suppliers to Gold/Pro status with priority listing.
- **Structured FOB / CIF Quoting:** Side-by-side comparative quotes specifying unit prices, Incoterms, lead times, sample commitments, and ports of loading.
- **5-Stage Shipment Milestones:** End-to-end transparent progress tracking from contract execution to customs clearance.
- **Unified Trade Document Vault:** Immutable, multi-party vault for critical bills of lading, certificates of origin, SASO Saber certificates, and SGS inspection reports.
- **Financial Realisation Tracking:** Regulatory compliance covering SWIFT tracking and ICEGATE e-BRC filing for Indian export incentive claims.

---

## 2. Target Personas & Value Proposition

### 1. African & Arab Importers / Buyers

- **Corridor:** UAE, Saudi Arabia, Qatar, Oman, Kuwait, Kenya, Nigeria, South Africa.
- **Pain Point:** Unvetted suppliers, broker spam, lack of standardized quality guarantees, opaque pricing.
- **Value:** Verified supplier discovery, masked RFQ posting with zero unsolicited broker spam, side-by-side quote evaluation, and automated milestone tracking for peace of mind.

### 2. Indian Manufacturers & Exporters

- **Corridor:** Gujarat (Morbi ceramics, Surat textiles, Rajkot engineering), Maharashtra, Tamil Nadu, Punjab.
- **Pain Point:** Costly trade delegations, middlemen slicing margins, unreliable payment collection, complex GCC compliance (SASO Saber, MoIAT).
- **Value:** Direct access to genuine, funded GCC & African buyers, verified tender opportunities, compliance guides, and ICEGATE e-BRC tracking for DGFT export incentives.

---

## 3. End-to-End Trade Lifecycle Architecture

```
[1. Demand Generation]
  Importer posts verified RFQ (HS Code, Target Price, Specs, Port)
  Buyer company & contact details remain privacy-masked
            │
            ▼
[2. Pro Exporter Quoting & Lead Access]
  Exporters browse Live RFQs (Pro subscription / single-lead unlock)
  Exporters submit competitive FOB/CIF quotation with Incoterms & samples
            │
            ▼
[3. Buyer Review & Mutual Handshake]
  Buyer compares quotes side-by-side in "My Needs" dashboard
  Buyer accepts / shortlists quote ──> Mutual Handshake Verified!
  Buyer WhatsApp, phone & email unblurred for direct communication
            │
            ▼
[4. Automated Trade Contract & Order Creation]
  Standardized contract generated (e.g. AABA-20261004-9842)
  Buyer & Supplier matched into tracking room
            │
            ▼
[5. 5-Stage Milestone Progression]
  Stage 1: Contract Signed
  Stage 2: Production Completed
  Stage 3: Quality Clearance (SGS / BV / Intertek)
  Stage 4: Bill of Lading (B/L) Issued / On Board
  Stage 5: Customs Cleared & Delivered
            │
            ▼
[6. Vault & Realisation]
  Shared Document Vault: Upload & inspect BL, CI, PL, COO, SASO
  Payment Tracking: SWIFT bank remittance & ICEGATE e-BRC filing
```

---

## 4. Monetization & Subscription Model

AABA incorporates a dual-tier monetization engine:

| Plan             | Pricing        | Target Audience                  | Key Capabilities                                                                                                                                                     |
| :--------------- | :------------- | :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Free / Basic** | ₹0             | Registered suppliers             | Browse public catalog, view masked RFQs, receive inbound inquiries, basic directory profile                                                                          |
| **Pay-Per-Lead** | ₹499 / RFQ     | Occasional exporters             | Unlock direct quoting & buyer contact unblurring on a single target RFQ                                                                                              |
| **Monthly Pro**  | ₹4,999 / month | Active exporters & manufacturers | Unlimited quotes on all open RFQs, priority recommendation to GCC/Africa buyers, Gold Shield verification badge, full access to Tender Opportunities & Knowledge Hub |

### Subscription Features:

- **Subscription Management Modal:** Mobile-responsive modal (`SubscriptionModal.tsx`) with clear plan comparison, instant Razorpay checkout integration, and active subscription status card.
- **Teaser / Gated Content:**
  - **Knowledge Hub (`knowledge.tsx`):** Provides actionable compliance overviews (SASO Saber, CEPA, e-BRC, PVoC) with a high-conversion upgrade banner unlocking full documentation and compliance checklists.
  - **Tender Opportunities (`opportunities.tsx`):** Displays public tender previews while locking exact tender budgets, issuing authorities, and specification documents behind Pro membership.
- **Premium Supplier Highlighting:** Pro suppliers (such as _Telco Jari_) feature a Gold Shield badge, high-priority placement in search results, and direct buyer trust signals.

---

## 5. Technology Stack & System Architecture

### 1. Frontend Web & SSR

- **Core Framework:** React 19 with TanStack Start (SSR React architecture) and Nitro 3 server engine.
- **Build Tool:** Vite 8 with Hot Module Replacement (HMR).
- **Routing:** `@tanstack/react-router` v1 (type-safe file-system routing with layouts, search validation, and protected routes).
- **State & Caching:** `@tanstack/react-query` v5 with optimistic updates and background revalidation.
- **Styling:** Tailwind CSS v4 using semantic color tokens and dark/light mode support.
- **Component Primitives:** Radix UI primitives (`@radix-ui/react-*`), custom UI components (`@/components/ui/*`), and Lucide React icons.
- **Forms & Validation:** Controlled state components with strict TypeScript schema validations.
- **UX & Feedback:** Sonner toast notification system.

### 2. Cross-Platform Mobile Layer (Capacitor)

- **Engine:** Capacitor 7 (`@capacitor/core`, `@capacitor/cli`).
- **Platforms:** Android (`frontend/android`) & iOS (`frontend/ios`).
- **Plugins:** `@capacitor/splash-screen`, `@capacitor/status-bar`, `@capacitor/keyboard`, `@capacitor/haptics`.
- **Synchronization:** Automated static web asset copying via `npx cap copy`.

### 3. Backend & Database

- **Framework:** Django 5+ & Django REST Framework (DRF) under `backend/`.
- **Database:** SQLite (local development) / PostgreSQL ready with foreign key integrity.
- **Authentication:** Django Token Authentication & Session management.
- **Cross-Origin Access:** `django-cors-headers` configured for multi-origin dev and mobile web views.
- **Seed Data Pipeline:** `python manage.py seed_data` generating realistic Indo-Arab trade entities, active orders, and opportunities.

---

## 6. Brand & Design System

The application design follows an international trade color scheme:

| Design Token                  | Hex Code  | Purpose                                                              |
| :---------------------------- | :-------- | :------------------------------------------------------------------- |
| **`midnightNavy`**            | `#061834` | Primary dark headers, hero gradients, dialog headers, and navigation |
| **`brandBlue`**               | `#144891` | Primary buyer brand color, interactive CTAs, focus rings             |
| **`brandOrange` / `saffron`** | `#F78F1E` | Primary exporter brand color (Afro Saffron), Pro badges, accents     |
| **`arabianTeal`**             | `#0D9488` | "Verified Exporter" tier badges, completed milestones                |
| **`goldShield`**              | `#D97706` | "Gold Shield" verified tier badges, tender value highlights          |
| **`canvas`**                  | `#F8FAFC` | Page body background (clean Slate canvas)                            |
| **`cardBg`**                  | `#FFFFFF` | Card surface and dialog backgrounds                                  |
| **`textPrimary`**             | `#0F172A` | Primary typography and headings                                      |
| **`textSecondary`**           | `#475569` | Subtitles, descriptive text, metadata                                |

---

## 7. What Has Been Built & Delivered

### 1. Unified Custom UI Components

- **Zero Native Select Elements:** Replaced every browser-native `<select>` and `<option>` tag across the application (`post-rfq.tsx`, `settings.tsx`, `live-rfqs/$rfqId.tsx`, `orders/$orderId.tsx`) with accessible Radix UI select components (`@/components/ui/select`).
- **Interactive Password Visibility:** Added password eye icon toggle (`Eye` / `EyeOff` from `lucide-react`) on the authentication screen (`src/routes/auth.tsx`) with accessible `aria-label` and seamless keyboard navigation.

### 2. Trade Privacy & Handshake Protocol

- **Masked RFQs:** Buyer identities remain protected on open demand lists.
- **Blurred Contact Information:** Contact details are obscured behind privacy glass until a quote is accepted.
- **Mutual Handshake Simulator:** Added simulation toggle on the RFQ detail view to demonstrate instant quote acceptance and unmasking.

### 3. Monetization & Subscriptions

- **Subscription Modal (`SubscriptionModal.tsx`):** Responsive modal supporting single RFQ unlock (₹499) and Monthly Pro (₹4,999/mo).
- **Streamlined Subscription Experience:** Removed the redundant "Cancel — Revert to Free" button; active subscribers receive a clean status card and Close button.
- **Telco Jari Premium Supplier:** Set up Telco Jari (`Jinang Jain`) with verified Gold tier and active monthly Pro subscription.

### 4. Gated Content & Upgrades

- **Knowledge Hub (`knowledge.tsx`):** Displays practical article summaries with high-value trade playbook upgrade prompts.
- **Tender Opportunities (`opportunities.tsx`):** Presents public tender previews with locked commercial terms and specification downloads for Pro members.

### 5. Mobile & Responsive Optimization

- **Responsive Dialogs:** Resolved mobile dialog overflowing and clipping by utilizing fluid typography, responsive padding (`p-3 sm:p-4`), and scrollable containers (`min-h-0`, `max-h-[90vh]`).
- **Capacitor Integration:** Configured native Android and iOS wrappers with synchronized assets and hardware plugin hooks.

### 6. Codebase Quality & Hygiene

- **Removed Unused Artifacts:** Cleaned up unused legacy scripts and placeholder imagery.
- **100% Type-Safe:** Passes `npx tsc --noEmit` with 0 TypeScript errors.
- **Prettier Formatted:** Consistent code formatting enforced throughout the codebase.
- **Production Build:** Successfully verified with `npm run build` and Nitro server packaging.

---

## 8. Directory Structure

```
build-your-dream-app-374-main/
├── .gitignore                         # Global git ignore (backend + frontend)
├── PROJECT_BRIEF.md                   # This master project brief & tracking file
├── README.md                          # Quick start guide
├── backend/                           # Django 5+ REST Framework backend
│   ├── manage.py                      # Django CLI management script
│   ├── requirements.txt               # Python dependencies
│   ├── setup_postgres.py              # Automated PostgreSQL database initializer & migrator
│   ├── aaba_backend/                  # Core settings, URLs, WSGI configuration
│   ├── apps/
│   │   ├── accounts/                  # User models, auth endpoints, verification tiers
│   │   └── trade/                     # RFQs, quotes, orders, milestones, tenders, knowledge
│   └── management/commands/seed_data.py # Demo trade data seeder
└── frontend/                          # React 19 / TanStack Start Vite frontend
    ├── package.json                   # Dependencies and build scripts
    ├── vite.config.ts                 # Vite bundler configuration
    ├── tsconfig.json                  # Strict TypeScript configuration
    ├── capacitor.config.ts            # Capacitor mobile configuration
    ├── android/                       # Native Android project
    ├── ios/                           # Native iOS project
    ├── public/                        # Static assets (favicons, emblem, manifest)
    └── src/
        ├── components/
        │   ├── aaba/                  # SubscriptionModal, BrandLockup, WorkspaceShell
        │   └── ui/                    # Radix / Shadcn components (select, button, dialog, etc.)
        ├── hooks/                     # Custom React hooks (useMobile, etc.)
        ├── lib/
        │   ├── aaba.ts                # Trade domain constants, Incoterms, currency formatters
        │   ├── api.ts                 # Central API instance
        │   ├── auth.ts                # Authentication hooks (useProfile, useCurrentUser)
        │   ├── capacitor.ts           # Native mobile hardware plugins bridge
        │   ├── django-client.ts       # Typed REST client with query builder
        │   ├── django-types.ts        # TypeScript interfaces for backend models
        │   └── utils.ts               # Classnames helper (cn)
        └── routes/
            ├── __root.tsx             # Root layout with meta tags and providers
            ├── index.tsx              # Landing page (hero, trade corridors, tenders)
            ├── auth.tsx               # Auth & onboarding with eye-toggle password
            └── _authenticated/        # Protected workspace routes
                ├── workspace.tsx      # Unified user overview dashboard
                ├── post-rfq.tsx       # Masked RFQ creator with UI selects
                ├── my-needs/          # Importer RFQs & side-by-side quote comparison
                ├── live-rfqs/         # Exporter open market RFQs & mutual handshake
                ├── orders/            # 5-stage shipment tracker & document vault
                ├── suppliers/         # Verified exporter directory & product catalogs
                ├── knowledge.tsx      # Compliance knowledge hub with Pro upgrade gate
                ├── opportunities.tsx  # GCC tender feed with gated tender specs
                └── settings.tsx       # Company profile & product catalog management
```

---

## 9. Future Roadmap

1. **Document Storage Engine:** Integrate cloud storage (AWS S3 or Cloudflare R2) for actual document vault uploads (PDF bills of lading, SGS inspection reports, certificates of origin).
2. **Push Notifications:** Configure Firebase Cloud Messaging (FCM) through Capacitor for mobile push alerts upon quote receipt and milestone updates.
3. **Automated Landed Cost Calculator:** Real-time freight rate estimates comparing FOB vs. CIF landed costs.
4. **Direct Secure Chat:** In-app encrypted messaging between buyer and exporter once a mutual handshake is established.
