# Project Brief: AABA Cross-Border B2B Trade Platform

> **Platform:** Afro Arab Business Association (AABA) Trade Gateway  
> **Status:** Production-Ready & Feature Complete (Web SSR + Cross-Platform Android / iOS Hybrid)  
> **Local Endpoints:** Frontend: `http://localhost:8080/` | Backend API: `http://localhost:8000/api/`  
> **Current Version:** Android `v1.1.11` (Build `13`) | iOS `v1.1.11` (`com.afroarab.app`, TestFlight CI/CD)  
> **Last Updated:** December 2026 (v1.1.11 — iOS App Store & Google Play Compliance, In-App Account Deletion, Export Docs Rebranding, Codemagic iOS CI/CD, Buyer-Only Quote Acceptance Guard & RFQ Cache Invalidation)

---

## 1. Executive Summary & Mission

The **AABA Trade Gateway** is a modern, full-stack, cross-border B2B trade and export-import platform designed specifically to catalyze high-volume commerce between **Indian manufacturers/exporters** and **importers across Africa and the Arab world (GCC: UAE, Saudi Arabia, Qatar, Kuwait, Oman, Kenya, Nigeria, Egypt, etc.)**.

Traditional cross-border trade between India and the Middle East/Africa suffers from unvetted broker spam, opaque commission markups, leakage of proprietary buyer contact details, non-transparent quotation comparisons, and fragmented compliance information.

AABA solves these bottlenecks with an end-to-end digital corridor featuring:

- **Trade Privacy Protection & Masked Demand:** Importers post verified RFQs with exact specifications, target prices, and destination ports without exposing their direct contact information to brokers.
- **Trade Desk & Comprehensive Multi-Parameter Mutual Acceptance:**
  - **Automated First Responder Bot:** Welcomes parties, posts initial requirements/quote baseline chips, and maintains qualified thread context.
  - **AABA Trade Shield (Anti-Circumvention):** Strict regex contact shielding automatically masks phone numbers, emails, and external links before formal deal finalization.
  - **Mutual Acceptance for Every Counter Parameter:** Negotiation is not restricted to pricing. Every counter parameter—Target Price & Incoterm, Delivery Timeline Days, Sample Offers, Payment Terms, and Trade Compliance Standards—triggers a pending counter banner.
  - **Dual-Party Governance:** The recipient can accept or decline with 1-click; the proposer can withdraw. Deal closure is blocked until all proposed parameters are mutually accepted or confirmed.
  - **Automatic Quote Term Synchronization & Mathematical Accuracy:** Upon counter acceptance or deal finalization, all agreed parameters synchronize into the quotation record, recalculating $\text{Total Value} = \text{Unit Price} \times \text{RFQ Quantity}$ dynamically to ensure 100% mathematical precision.
- **Deep-Linked Notification Engine & Immediate Page Routing:**
  - Real-time in-app alerts carry direct route URLs and search parameters (e.g. `/trade-desk?deskId={id}`, `/my-needs/{id}`, `/live-rfqs/{id}`).
  - Dedicated notification types and badges (`Counter-Offer`, `Trade Desk`, `New RFQ`, `Quote Accepted`).
  - Clicking a notification card or action button automatically marks it as read and auto-opens the targeted negotiation modal or requirement view.
- **Automatic Silent 48-Hour RFQ & Trade Desk Lifecycle Cleanup:**
  - Deleting an RFQ requirement automatically cascades and cleans up associated trade desks immediately.
  - When a requirement deal is closed or fulfilled, it remains visible for reference and is silently deleted by the automated backend worker after 48 hours. All countdown clutter and deletion warnings are kept strictly silent ("don't mention that") to preserve clean presentation.
- **Streamlined Client-Ready Admin Center (`/admin`):**
  - Uncluttered, executive presentation dashboard tailored to demonstrate platform value to prospective clients, investors, and partners.
  - Focuses strictly on the three core pillars: **Running RFQs**, **Product Catalog**, and **Active Bids**.
  - All extraneous tabs (Trade Desk, Settings, Knowledge, Trade Opps) are stripped from the Admin role for a spotless 3-tab navigation experience.
- **Backend Admin Parity for Tenders & Knowledge Section:**
  - Built-in Django Admin interfaces (`ArabOpportunity` and `KnowledgeArticle`) allow administrators to publish procurement tenders and compliance handbooks directly, reflecting instantaneously on public feeds with sector pills, PDF downloads, and Pro preview gating.
- **Strict Security Synchronization for Single Lead Purchases & Quotations:**
  - Full backend and frontend parity: Indian suppliers **cannot** unlock single leads (₹999 + GST) or submit quotations unless their business profile is 100% complete with valid 15-digit GST and 10-digit PAN numbers.
  - Prevents suppliers from paying for single leads or submitting bids with incomplete verification details.
- **Compulsory Company Registration (CR) Number for International Buyers & Importers:**
  - For African, Arab, and overseas buyers, a valid government-issued **Company Registration (CR) Number** is strictly mandatory.
  - Profile completion and RFQ posting endpoints (`/api/rfq-requests/`) enforce that international buyers have an active, validated CR number before creating or editing requirements.
- **Trade Desk Mutual Acceptance Guard on Quotation Acceptance:**
  - Quotations cannot be prematurely accepted on default/stale terms while counter-negotiations are pending (`under_negotiation` or `counter_status == 'pending'`).
  - Active negotiation state banners in `CompareQuotesModal` and `my-needs/$rfqId.tsx` indicate live negotiation status.
  - Mutually agreed terms in the Trade Desk automatically propagate to the accepted quote (unit price, Incoterm, currency) and update total deal value with 100% precision.
- **Strict RFQ Form Validation & Compulsory Parameters:**
  - Standardized required fields across `PostRfq`, `AddRequirementModal`, and `EditRequirementModal` (Product Title, Description, HS Code, Industry Category, Quantity & Unit, Target Price, Incoterm, Delivery Timeline, Destination Port & Country, Quality Specifications) prevent low-intent or incomplete RFQ spam.
- **Store-Compliant Hybrid B2B Payment Architecture (Web Checkout + Native Payment Links):**
  - **Web Browser (`!Capacitor.isNativePlatform()`):** Direct Razorpay Checkout modal (`/api/payments/create-order/` + `/api/payments/verify-payment/`).
  - **Android & iOS Native Apps (`Capacitor.isNativePlatform()`):** Play Store & App Store compliant IndiaMART-style B2B flow—instead of an in-app payment gateway, suppliers tap **Request Payment Link** (`/api/payments/create-payment-link/`), and Razorpay automatically sends the hosted payment link via **Email & SMS**.
  - **Automatic Webhook Activation:** `RazorpayWebhookView` (`/api/payments/webhook/`) verifies `X-Razorpay-Signature` and handles `payment_link.paid`, `order.paid`, and `payment.captured` to automatically activate Pro Annual + Gold Shield or Single Buy Lead unlocks.
- **Multi-Select & Custom Industry Categories in Settings:**
  - Interactive chip selector in Settings supporting standard sector toggling alongside custom industry tag creation and deletion.
- **High-Priority Heads-Up Push Notifications Channel (v2) & Alert Center:**
  - Android notification channel `aaba_trade_alerts_v2` with `IMPORTANCE_HIGH` heads-up alerts and native OS default ringtone routing.
  - In-app notification diagnostic dashboard in Settings allowing users to verify notification status and re-register device FCM tokens.
- **Branded In-App Splash Screen (`AppSplashScreen`):**
  - Custom high-resolution splash screen animation with AABA emblem, dark navy gold-accented styling, and seamless fade-out transition into the workspace.
- **Production Android App Bundle (.aab) Build Pipeline (v1.1.8, Build 11):**
  - Production signed release bundle (`app-release.aab`) built via `gradlew bundleRelease` with PKCS12 upload keystore (`aaba-upload-key.jks`) for Google Play Store Internal Testing.
- **Firebase Cloud Messaging (FCM) Native Push Notification Engine:**
  - Automated push notifications powered by `@capacitor/push-notifications` on Android/iOS and backend `firebase-admin` / Google FCM v1 HTTP API.
  - Device `fcm_token` registration and automatic dispatch for new RFQ matches, quote submissions, trade desk messages, counter-offers, deal acceptances, and reviews.
  - Strict push de-duplication: centralized through Django's `Notification` `post_save` signal to prevent repeated/duplicate alerts on user devices.
- **Simplified Trust Badge Hierarchy (Gold Shield & Trusted):**
  - Completely eliminated the cluttered `PRO Subscribed` button/badge across the entire application.
  - Replaced with clean, prestigious trust indicators positioned directly adjacent to company names:
    - **Gold Shield** (Amber shield): Awarded to annual/pro subscribers and high-volume buyers with 3+ closed requirements.
    - **Trusted** (Vibrant emerald green shield): Awarded to verified, profile-completed suppliers and active importers.
  - Standardized the verified badge to vivid emerald green everywhere, including the navbar profile header (replacing previous monochrome white styling).
- **Direct Calls-App Dialer Integration on Catalog Cards:**
  - The `Contact Supplier` CTA on product catalog cards (`/suppliers`) directly launches the native phone/calls app via `tel:<phone>` intent with formatted numbers, falling back to WhatsApp when phone numbers are unavailable.
  - Eliminates redundant dialog redirects and enables immediate 1-tap buyer-supplier direct communication.
- **Fair Monetization & Anti-Privilege Escalation:**
  - **Single Buy Lead Pass (₹999 + 18% GST = ₹1,178.82):** Allows occasional suppliers to unlock and submit a quotation for **one specific requirement**. If accepted, direct contact details for that specific buyer are unmasked. Crucially, single lead purchases do *not* grant Gold Shield status, Pro tier privileges, or access to other buyer requirements, tender opportunities, or trade knowledge.
  - **Pro Subscription (₹9,999/year introductory + GST for first 100 members, ₹15,000/yr regular):** Comprehensive membership granting the verified Gold Shield badge, unlimited quotations across all open market RFQs, priority directory ranking, and full access to GCC & African Tender Opportunities and the Trade Compliance Knowledge Hub. All legacy mockup references to ₹4,999/month have been eliminated.
- **Fluid Micro-Interactions & Seamless Page Transitions:**
  - Intelligent route preloading (`preload="intent"`) pre-fetches page bundles on pointer hover/touch.
  - Smooth 0.22s cubic-bezier ease-out page entrance animations (`page-enter-smooth`) eliminate jarring layout flashes.
  - Top navigation glowing progress bar gives instant visual feedback during route changes.
  - Comprehensive button sizing and flex-wrap audit ensures zero UI overflow across mobile viewports.
- **Structured FOB / CIF Quoting & Comparative Analytics:** Side-by-side comparative quotes specifying unit prices, Incoterms, lead times, sample commitments, and ports of loading.
- **Dynamic Trust Tier Engine:** Automated verification progression (Basic → Verified → Gold Shield) based on profile completeness (including GST & PAN numbers for Indian exporters), compulsory catalog items, and subscription status.
- **GCC & African Tender Opportunities:** Live feed of government and private enterprise procurement tenders across the Gulf and Africa, with Pro-gated tender dossiers and specifications.
- **Trade Compliance Knowledge Hub:** Practical guides and downloadable playbooks on SASO Saber, India-UAE CEPA, Kenya PVoC, and ICEGATE export compliance.
- **Hybrid Mobile Experience:** Native Android and iOS wrapper support via Capacitor 7 with status bar, keyboard, and haptic engine integration.

---

## 2. Target Personas & Value Proposition

### 1. African & Arab Importers / Buyers
- **Corridor:** UAE, Saudi Arabia, Qatar, Oman, Kuwait, Kenya, Nigeria, South Africa, Egypt.
- **Pain Point:** Unvetted suppliers, broker spam, lack of standardized quality guarantees, opaque pricing.
- **Value:** Verified supplier discovery, masked RFQ posting with zero unsolicited broker spam, side-by-side quote evaluation, automated contact unmasking upon quote acceptance, and real-time alerts whenever qualified suppliers submit quotations.

### 2. Indian Manufacturers & Exporters
- **Corridor:** Gujarat (Morbi ceramics, Surat textiles, Rajkot engineering, Ahmedabad chemicals), Maharashtra, Tamil Nadu, Punjab.
- **Pain Point:** Costly trade delegations, middlemen slicing margins, unreliable payment collection, complex GCC compliance (SASO Saber, MoIAT).
- **Value:** Direct access to genuine, funded GCC & African buyers, verified tender opportunities, compliance guides, prioritized buyer matchmaking via Pro membership, and low-barrier single-lead quoting options (₹999 + GST).

### 3. Platform Administrators
- **Role:** Governance, trust verification, and business matchmaking.
- **Value:** Real-time visibility into active running RFQs, verified export catalog inventory, and live competitive supplier bidding without complex overhead.

---

## 3. End-to-End Trade Lifecycle Architecture

```
[1. User Registration & Onboarding]
  Importer or Exporter signs up with business credentials & primary trade category
  Verification tier initialized to "Basic"
            │
            ▼
[2. Compulsory Profile & Compliance Verification]
  • Indian Suppliers: Compulsory 15-digit GST & 10-digit PAN, company details, contact person & WhatsApp
  • Overseas Importers: Compulsory government Company Registration (CR) Number & destination ports
  Tier upgraded to "Verified" (required to post RFQs, unlock leads, or submit quotations)
            │
            ▼
[3. Compulsory Supplier Catalog Setup]
  Suppliers must list at least 3 export products with photos, HS codes, and MOQs
  Catalog items enable automated category-matching and anonymous buyer discovery
            │
            ▼
[4. Masked Demand Generation (RFQ Creation)]
  Importer posts verified RFQ (HS Code, Target Price, Specs, Delivery Timeline, Port, Incoterm)
  All RFQ fields strictly validated; buyer company & contact details remain privacy-masked on open market
            │
            ▼
[5. Real-Time Category-Matched Notification]
  System identifies all Verified & Gold Shield suppliers matching the RFQ category
  Instant in-app notification & FCM push notification dispatched to eligible suppliers
            │
            ▼
[6. Exporter Discovery, Lead Unlock & Quoting]
  Verified exporters browse Live RFQs
  • Pro Exporters: Unlimited quotations across all open RFQs
  • Free/Basic Exporters: Unlock single target lead for ₹999 + GST (requires complete profile)
  Exporter submits structured quotation (Price, FOB/CIF Incoterm, Sample Offer, Lead Time)
            │
            ▼
[7. Trade Desk Negotiation & Multi-Parameter Mutual Acceptance]
  Buyer and Exporter open the Trade Desk (`/trade-desk?deskId={id}`)
  • Direct deep-links from in-app notifications auto-open the exact negotiation modal
  • First-responder bot welcomes parties and establishes context
  • Contact numbers & emails remain shielded by AABA Trade Shield to prevent leakage
  • Counter-proposals exchanged across: Target Price & Incoterm, Lead Time, Samples, Compliance
  • Dual-party pending banner: recipient must explicitly Accept or Decline each counter
            │
            ▼
[8. Mutual Handshake, Term Synchronization & Deal Finalization]
  Quotation cannot be accepted while counter-proposals are pending in Trade Desk
  Buyer or Exporter accepts all pending counters and finalizes terms ──> Mutual Deal Closed!
  • All agreed terms (unit price, incoterm, delivery days, sample offer) synchronize to the quote
  • Total Value is automatically computed as Unit Price × Quantity for 100% mathematical accuracy
  • RFQ marked as "fulfilled" (Closed Deal) with winning quote linked
  • Other pending quotes on that RFQ marked "rejected"
  • Direct WhatsApp, phone & email unmasked in a clean single contact card
  • Admin tracks conversion metrics and buyer awards 1–5 star trust rating
  • Silent background cleanup: closed RFQs and completed trade desks are quietly purged after 48 hours
```

---

## 4. Platform Security & Data Integrity Rules

### 1. Profile Completeness Enforced Everywhere
- Indian suppliers **cannot**:
  - Purchase or unlock single leads (`/api/rfq-requests/<id>/unlock_lead/`)
  - Submit or update quotations (`/api/rfq-quotes/`)
- Both backend and frontend validate:
  - 15-digit GST Number
  - 10-digit PAN Card Number
  - Company Name & Contact Person
  - Phone & WhatsApp Number
  - Country, City, Overview (min 10 chars), and Industry Categories

### 2. Contact Number & Email Shielding in Chat
- Any phone number (`+91...`, `10-digit mobile`), email address (`@gmail.com`, `@domain.com`), or external link typed in negotiation notes is automatically masked with `[SHIELDED CONTACT]` until formal terms are agreed upon.

### 3. Dedicated Clean Admin Navigation
- For users with staff/admin status (`admin@aaba.com`):
  - Top and bottom navigation are locked to 3 clean tabs:
    1. 🛡️ **Admin Overview** (`/admin`)
    2. 📥 **Running RFQs** (`/live-rfqs`)
    3. 📦 **Product Catalog** (`/suppliers`)
  - Clutter (Trade Desk, Settings, Knowledge, Trade Opps, and Incomplete Profile banners) is eliminated for client presentation clarity.

### 4. Responsive UI & Mobile Hardening
- Action buttons in quote cards and modals include `min-w`, `w-full sm:w-auto`, and responsive `flex-wrap` containers to ensure buttons never clip or overflow small screens (320px–390px).

### 5. Production Authentication Security & Strict Email Uniqueness
- **Zero Duplicate Registrations:** Strict email uniqueness validation across Django `User.email`, `User.username`, and `Profile.email` (case-insensitive and trimmed). Prevents multiple accounts from registering with identical emails on both backend and frontend, and provides an immediate toast notification prompting existing users to sign in.
- **Removed Demo Fill Elements:** Removed demo credentials box and quick-fill buttons (`Admin`, `Exporter`, `Importer`) from the `/auth` sign-in page to ensure production data privacy and a professional login portal.

### 6. Interactive Industry Category Selection Across Platform
- Replaced legacy comma-separated text inputs in Settings with the standardized interactive industry chips component matching registration and the onboarding modal.
- Users can toggle standard industry chips (`Agro`, `Textiles`, `Spices`, `Engineering`, etc.), add custom industry categories with Enter/button click, and view/remove active custom industry badges.

### 7. Deep-Linked Notifications & Immediate Page Routing
- In-app notification records store canonical deep-links (e.g. `/trade-desk?deskId={id}`, `/my-needs/{id}`, `/live-rfqs/{id}`).
- Clicking any notification card or action button marks it read, parses search parameters, and automatically opens the targeted modal or page view without navigational friction.

### 8. Dynamic Math & Quotation Value Parity
- Backend `RFQQuote.save()` and `RFQQuoteSerializer` automatically enforce:
  $$\text{Total Value} = \text{Unit Price} \times \text{RFQ Quantity}$$
- Frontend quotation cards in `post-rfq.tsx`, `CompareQuotesModal.tsx`, `my-needs/$rfqId.tsx`, and `live-rfqs` calculate total values dynamically, preventing stale cached math and keeping quotes perfectly aligned with agreed Trade Desk terms.

### 9. Silent 48-Hour RFQ & Trade Desk Lifecycle Cleanup
- When an RFQ requirement is deleted, all linked trade desks and quotes are instantly deleted via Django CASCADE.
- When an RFQ is closed/fulfilled, the requirement and its associated trade desk remain visible for reference and are automatically deleted after 48 hours.
- To maintain an executive, client-ready interface, all countdown timers and deletion warnings ("will be removed in 2 days") are kept strictly silent.

### 10. Native Push Notifications & Single-Dispatch FCM Architecture
- Device push notification registration via `@capacitor/push-notifications` registers device tokens to `Profile.fcm_token`.
- Django backend dispatches FCM push notifications through Google Cloud Firebase Service Account (`firebase-service-account.json`) and Firebase v1 HTTP API.
- All push alerts are centrally orchestrated in `apps.trade.models.Notification.post_save` signal, eliminating duplicate notifications and guaranteeing exactly one native alert per event.

### 11. Unified Gold Shield & Trusted Badges Across All Views
- Eliminated redundant `PRO Subscribed` buttons and labels everywhere.
- Badges are placed directly next to the company name heading in the product catalog, product view modal, and supplier profile.
- Verified badge styled in emerald green across both light surfaces and dark navigation bars (replacing monochrome white beside the profile avatar).

### 12. Direct Calls-App Intent & Public Android APK Distribution
- Product catalog `Contact Supplier` triggers native `tel:<phone>` URI intent to launch the device's default dialer immediately.
- Vite and Nitro development and production servers automatically serve `/app-debug.apk` with `application/vnd.android.package-archive` and attachment headers for seamless 1-click mobile download and installation.
- Backend endpoint `/api/download-apk/` dynamically serves either `release` or `debug` APK variants based on query parameters (`?variant=release`).

### 13. International Buyer Company Registration (CR) Number Validation
- Dual verification framework: while Indian suppliers are validated via 15-digit GST and 10-digit PAN, international buyers (African, Arab, and overseas importers) are required to provide a valid government-issued **Company Registration (CR) Number**.
- Implemented in Django `Profile.company_registration_number` (migration `0008_profile_company_registration_number.py`), exposed in `ProfileSerializer`, and enforced in `CompleteProfileModal` and `Settings`.
- `RFQRequestViewSet` strictly blocks creating or updating RFQ requirements if an international buyer lacks a valid CR number, guaranteeing that posted demand originates exclusively from authenticated corporate entities.

### 14. Trade Desk Mutual Acceptance Guard on Quotation Acceptance
- Prevents premature closing of deals on initial/stale quotation terms while negotiations or counter-offers are active (`under_negotiation` or `counter_status == 'pending'`).
- `RFQQuoteViewSet.update` and `CompareQuotesModal` / `my-needs/$rfqId.tsx` enforce that all counter parameters proposed in the Trade Desk must be mutually accepted before the quote can be accepted.
- If terms are mutually agreed in the Trade Desk, finalizing the deal automatically locks in the agreed unit price, currency, and Incoterm from the Trade Desk and recalculates the total deal value dynamically ($\text{Total} = \text{Agreed Unit Price} \times \text{RFQ Quantity}$).
- Dynamic real-time banners in `CompareQuotesModal` and `my-needs/$rfqId.tsx` display the exact negotiation state (Pending Counter Target Price, Counter Proposal Received, or Mutually Agreed).

### 15. Store-Compliant Hybrid B2B Payment & Webhook Engine
- **Platform-Aware Checkout (`Capacitor.isNativePlatform()`):**
  - On **Web**, `launchRazorpayPayment` opens the standard Razorpay Checkout modal (`create-order` → `verify-payment`) with `webview_intent: true`.
  - On **Android & iOS Native Apps**, `SubscriptionModal.tsx` and `live-rfqs/$rfqId.tsx` switch to **Request Payment Link** (`POST /api/payments/create-payment-link/`), eliminating in-app third-party checkout UI to comply with Google Play Billing and Apple App Store 3.1.1 policies.
- **Automated Email & SMS Delivery:** `CreatePaymentLinkView` creates a Razorpay Payment Link (`client.payment_link.create`) with `notify: { sms, email }` so suppliers receive and pay the link outside the app.
- **Webhook Auto-Activation (`RazorpayWebhookView`):** Verifies `X-Razorpay-Signature` using `RAZORPAY_WEBHOOK_SECRET` and processes `payment_link.paid`, `order.paid`, and `payment.captured` events via `_activate_payment_plan` to automatically grant Pro Annual + Gold Shield or unlock Single Buy Leads.
- **Android Deep-Link UPI Support:** `MainActivity.java` retains `BridgeWebViewClient.shouldOverrideUrlLoading` intent interception (`upi://`, `tez://`, `phonepe://`, `paytmmp://`, `bhim://`) and `AndroidManifest.xml` `<queries>` declarations.

### 16. Multi-Select Industry Taxonomy & Custom Tagging Engine
- Completely modernized the Industry section in `Settings`: users can select multiple industries from standard options (`Agro`, `Textiles`, `Spices`, `Engineering`, etc.), type and add custom industry categories dynamically, and remove custom badges.
- Full parity across registration onboarding, profile modal, and settings management.

### 17. Heads-Up Android Notification Channel (v2) & Web AudioContext Autoplay
- Notification channel updated to `aaba_trade_alerts_v2` with `IMPORTANCE_HIGH` (heads-up pop-up banner over active apps) and vibration/lights. Leaving sound parameter omitted enables the native Android OS default notification ringtone without missing resource errors.
- In-app push notifications dashboard under Settings (`tabs: notifications`) allowing users to check push status and re-register FCM device tokens.
- Web `AudioContext` autoplay resume handling to prevent silenced in-browser notification chimes.

### 18. Branded In-App Splash Screen (`AppSplashScreen`)
- High-fidelity splash screen component featuring the AABA emblem, glowing pulsing background, brand gold accents, and animated fade-out transition.
- Integrated into `WorkspaceShell` and app initialization, hiding native splash automatically via `@capacitor/splash-screen`.

### 19. Google Play Internal Testing Release Bundle (.AAB) & Versioning
- Release bundle (`app-release.aab`) generated via `gradlew bundleRelease` for Google Play Store Internal Testing.
- Signed with PKCS12 upload keystore (`aaba-upload-key.jks`, alias `aaba`).
- Version bumped to `versionCode 11` and `versionName "1.1.8"`.
- Verified signature via `jarsigner -verify`.

---

## 5. API Endpoints Reference

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register/` | AllowAny | Register new buyer or supplier account; returns Token & Profile |
| `POST` | `/api/auth/login/` | AllowAny | Authenticate user; returns Token, User, and Profile |
| `POST` | `/api/auth/logout/` | IsAuthenticated | Invalidate user auth token |
| `DELETE/POST` | `/api/auth/delete_account/` | IsAuthenticated | Permanently delete user account, auth tokens, and profile |
| `GET` | `/api/auth/user/` | IsAuthenticated | Fetch current user object and associated Profile |
| `GET` | `/api/profiles/` | AllowAny | List profiles (filterable by `?role=supplier` or `?role=buyer`) |
| `GET/PATCH` | `/api/profiles/{id}/` | IsAuthenticated | Retrieve or update profile details (validates GST/PAN) |
| `GET` | `/api/rfq-requests/` | AllowAny | List open buying requirements (filterable by `?status=...`) |
| `POST` | `/api/rfq-requests/` | IsAuthenticated | Create new buying requirement |
| `POST` | `/api/rfq-requests/{id}/unlock_lead/` | IsAuthenticated | Purchase single lead (validates profile completeness) |
| `GET` | `/api/rfq-quotes/` | AllowAny | List quotes (enriched with RFQ and supplier details) |
| `POST` | `/api/rfq-quotes/` | IsAuthenticated | Submit quotation (validates profile completeness & single unlock) |
| `GET` | `/api/lead-desks/` | IsAuthenticated | Fetch active lead qualification desks |
| `POST` | `/api/lead-desks/{id}/send_message/` | IsAuthenticated | Send qualification message (with contact shielding & counter tracking) |
| `POST` | `/api/lead-desks/{id}/accept_counter/` | IsAuthenticated | Mutually accept pending counter (price, timeline, sample, payment, compliance) |
| `POST` | `/api/lead-desks/{id}/decline_counter/` | IsAuthenticated | Decline or withdraw pending counter proposal |
| `POST` | `/api/lead-desks/{id}/finalize_deal/` | IsAuthenticated | Agree terms, sync winning quote & close deal |
| `POST` | `/api/lead-desks/{id}/submit_review/` | IsAuthenticated | Submit verified 1–5 star supplier rating |
| `POST` | `/api/supplier-reviews/` | IsAuthenticated | Alternative review endpoint |
| `GET` | `/api/admin/metrics/` | IsStaff | Real-time deal conversion and platform metrics |
| `POST` | `/api/admin/record-deal/` | IsStaff | Record offline/phone deal & grant stars |
| `GET` | `/api/supplier-catalog/` | AllowAny | Browse supplier product catalog |
| `POST` | `/api/supplier-catalog/` | IsAuthenticated | Add product to catalog (compulsory 3 items) |
| `GET` | `/api/notifications/` | IsAuthenticated | Fetch in-app notifications |
| `GET` | `/api/arab-opportunities/` | AllowAny | Browse GCC & African procurement tenders |
| `GET` | `/api/knowledge-articles/` | AllowAny | Browse trade compliance guides |
| `POST` | `/api/payments/create-order/` | IsAuthenticated | Create Razorpay order for Web checkout |
| `POST` | `/api/payments/create-payment-link/` | IsAuthenticated | Create Razorpay Payment Link & send via Email/SMS (Native B2B flow) |
| `POST` | `/api/payments/verify-payment/` | IsAuthenticated | Verify Razorpay Web checkout signature & activate plan |
| `POST` | `/api/payments/webhook/` | AllowAny | Razorpay webhook (`payment_link.paid`, `order.paid`, `payment.captured`) |
| `GET` | `/api/download-apk/` | AllowAny | Download APK package (`?variant=release` or `?variant=debug`) |

---

## 6. Frontend Route Tree

```
src/routes/
├── __root.tsx                               # Master application shell, providers & top glow progress bar
├── index.tsx                                # Public landing page & trade corridor overview (smooth transition)
├── auth.tsx                                 # Unified sign-in & onboarding with role selector
└── _authenticated/                          # Protected workspace layout (auth guard)
    ├── route.tsx                            # beforeLoad auth verification & WorkspaceShell
    ├── workspace.tsx                        # Role-aware dashboard (live quotes, stats, quick actions)
    ├── post-rfq.tsx                         # My Requirements manager (post, edit, delete, compare, trade desk)
    ├── trade-desk.tsx                       # Standalone Trade Desk & Lead Qualification center (deep-link auto-open via ?deskId=)
    ├── admin.tsx                            # Client-ready Platform Showcase (RFQs, Catalog, Active Bids)
    ├── live-rfqs/
    │   ├── index.tsx                        # Exporter open market RFQ feed with "My Submitted Quotes" filter
    │   └── $rfqId.tsx                       # Exporter RFQ detail, single contact card, quoting & lead unlock
    ├── suppliers/
    │   ├── index.tsx                        # Verified exporter directory & catalog search
    │   └── $supplierId.tsx                  # Exporter profile showcase & products catalog
    ├── opportunities/
    │   ├── index.tsx                        # GCC tender feed with sector filters
    │   └── $opportunityId.tsx               # Tender dossier brief & Pro gated specs download
    ├── knowledge/
    │   ├── index.tsx                        # Trade compliance knowledge hub
    │   └── $articleId.tsx                   # In-depth compliance playbook & official links
    ├── notifications.tsx                    # In-app notifications center with filter & bulk read actions
    └── settings.tsx                         # Profile credentials (GST/PAN/CR), industry tags, push diagnostic & catalog
```

---

## 7. Verified Codebase Quality & Hygiene

- **TypeScript Type Safety:** Passes `npx tsc --noEmit` with **0 errors**.
- **Django Health Check:** Passes `python manage.py check` with **0 issues**.
- **Database Migrations:** All migrations cleanly applied up to `0008_profile_company_registration_number.py` and `0017_alter_notification_notification_type_and_more.py`.
- **Production Web Build:** Passes `npm run build:spa` and `npm run build` with complete packaging.
- **Capacitor Mobile Sync:** Passes `npx cap sync android` with clean asset copying and 6 active plugins.
- **Android App Bundle (.AAB) Release Build:** Version bumped to `1.1.11` (`versionCode 13`) in `frontend/android/app/build.gradle` (following signed `v1.1.10` / Build `12` Internal Testing `.aab` verified with `aaba-upload-key.jks`).
- **iOS Release Pipeline (Codemagic):** Configured `codemagic.yaml` (`ios-release` on `mac_mini_m2`) for `com.afroarab.app` (`v1.1.11`) with automatic TestFlight build number increment and App Store distribution signing.
- **Mobile Responsive:** All modals, quote comparison cards, and action buttons audited for small-viewport integrity.

---

## 8. Admin Posting Reference (Django Admin ↔ Frontend Mapping)

### A. Posting Tenders (`ArabOpportunity`)
- **Location:** Django Admin (`/admin/trade/arabopportunity/add/`)
- **Field Reflection:**
  - `title`, `sector`, `country`: Header row, topic pill, country tag, and interactive filter trays on `/opportunities`.
  - `status`: Active badge (e.g., `Active Tender`, `Open Tender`).
  - `buyer_entity`: Procuring ministry / organization. Displayed on cards; locked to free suppliers, unlocked for Pro subscribers.
  - `value_usd`: Formatted budget currency display (e.g., `$1,250,000`).
  - `deadline`: Submission deadline date, driving chronological sorting.
  - `description`: 2-line snippet on list card; full reading text in *Project Overview & Scope of Supply* on `/opportunities/:id`.
  - `requirements`: Highlighted teal callout box for *Technical Specifications & Exporter Eligibility*.
  - `pdf_name` & `pdf_url`: Specification dossier card with 1-click *Download Document* action.
  - `source_url` & `submission_portal`: Links to official e-procurement portals.
  - `contact_email`: Clickable `mailto:` inquiry link under the Buyer Authority card.

### B. Posting Compliance Guides (`KnowledgeArticle`)
- **Location:** Django Admin (`/admin/trade/knowledgearticle/add/`)
- **Field Reflection:**
  - `title`, `category`, `region`: Main guide headline, topic pill, region tag, and category filter bar on `/knowledge`.
  - `summary`: Concise preview snippet rendered under the title.
  - `key_takeaways`: Prominent highlighted callout box for *Key Takeaways & Regulatory Checklist*.
  - `body`: Step-by-step documentation and operating procedures (unlocked for Pro).
  - `pdf_name` & `pdf_url`: Downloadable guidelines handbook PDF card.
  - `source_url`: External link button to government circulars / official trade authority portals.


---

## 9. Verified Supplier Rating, Review & Real-Time Alerts Architecture

### A. Post-Deal Agreement Trigger
- **Automatic Pop-up:** As soon as mutual terms are agreed and a deal is closed (either via `LeadQualificationDeskModal` or upon accepting a quotation on `my-needs/$rfqId`), the rating modal (`RateSupplierModal`) pops up immediately for the buyer.
- **Persistent Access:** Finalized deal desks and fulfilled quotes maintain an active "Rate Exporter & Award Trust Stars" button so buyers can re-open or adjust ratings at any time.

### B. Product Catalog Integration (`/suppliers` & `/suppliers/:supplierId`)
- **Product Card Rating Badge:** Every export product card renders the manufacturer's verified Trust Rating (`★ 4.9 (12)`).
- **Direct Catalog Rating Action:** A dedicated `Rate` button on each card and inside the detailed product preview modal allows buyers to rate suppliers directly.
- **Exporter Profile Reviews:** The dedicated supplier profile page (`/suppliers/:supplierId`) features a *Verified Exporter Reviews & Ratings* feed displaying partner ratings, feedback text, verified buyer company badges, and submission dates.

### C. Automated Supplier Notification & Metric Calculation
- **Backend Handlers:** Both `LeadQualificationDeskViewSet.submit_review` and `SupplierReviewViewSet.perform_create` automatically recalculate `rating_average` and `rating_count` on the exporter's `Profile`.
- **Real-Time Notification:** Generates an immediate notification of type `supplier_review`:
  - Recipient: Exporter Profile
  - Sender: Buyer Profile
  - Title: `⭐ New {rating}-Star Rating from {buyer_company}!`
  - Message: Informs the supplier of their new star rating, reviewer comments, and trust score update.
  - Deep-link: Points directly to their public exporter profile (`/suppliers/:id`).
- **Notification Inbox:** Dedicated amber star icon and `Trust Rating & Review` badge on `/notifications`.

---

## 10. Release v1.1.9 (Build 12) Highlights & Architectural Updates

### A. Contextual Post-Auth Push Notification Permission Workflow
- **Elimination of Cold-Boot Interruptions:** Intrusive OS push notification prompts (`requestPushPermissionAndRegister`) have been completely removed from application startup and cold boot in `__root.tsx`. Unauthenticated visitors and users on landing/login screens are never prompted for permissions.
- **Targeted Post-Auth Trigger:** When a user logs in (`signInWithPassword`) or creates a new account (`signUp`), an in-session indicator `aaba_just_logged_in` is marked.
- **Contextual In-App Modal (`NotificationPromptModal`):** Approximately 800ms after the authenticated user lands on their workspace, the modal explains the business value of real-time trade alerts (new matching RFQs, counter proposals, deal finalization). When the user clicks *Enable Push Alerts*, the native OS permission prompt appears; if accepted, the FCM device token is registered and synced immediately to their backend profile.

### B. Tenders & Knowledge Pricing Alignment (₹9,999/yr)
- **Unified Annual Plan Display:** Replaced outdated placeholder text (`Upgrade to Pro — ₹4,999/mo`) on `/opportunities` with the platform's standardized AABA Pro pricing: `Upgrade to Pro — ₹9,999/yr`.
- **Modal State Alignment:** Updated `defaultPlan="annual"` across all relevant view routes (`opportunities/index.tsx`, `opportunities/$opportunityId.tsx`, `knowledge/index.tsx`, `knowledge/$articleId.tsx`) so that clicking upgrade buttons opens directly to the Pro Annual Plan.

### C. Trade Opportunities & Compliance Knowledge Base Seeding Engine
- **Command:** `python manage.py seed_opps_and_articles`
- **Data Coverage:**
  1. **5 High-Value Arab & African Trade Opportunities:**
     - NEOM Coastal Communities (Saudi Arabia, $4.2M, Vitrified Tiles & Vitreous Sanitaryware)
     - DEWA EPC Consortium (UAE, $6.8M, Hot-Dip Galvanized Structural Steel Profiles for MBR Solar Park Phase VI)
     - Al Meera Consumer Goods (Qatar, $1.95M, Extra Bold Spices & Dehydrated Agro Commodities)
     - Arab Organization for Industrialization (Egypt, $3.4M, Heavy-Duty Brake Drums & Discs)
     - Athi River EPZ Consortium (Kenya, $2.3M, Combed Cotton Hosiery Knitting Yarn & Denim Fabrics)
     - *Each record includes comprehensive scope of supply, exporter eligibility criteria, official submission portal links, procurement contact emails, and attached BOQ/prequalification documents via `OpportunityDocument`.*
  2. **5 Strategic Trade Compliance Handbooks:**
     - SASO Saber Certification & PCoC Guide (Saudi Arabia / GCC)
     - India-UAE CEPA Preferential Duty Playbook (UAE / GCC)
     - Kenya PVoC Pre-Export Conformity Verification Guide (Kenya / East Africa)
     - ICEGATE e-BRC & RoDTEP Scheme Claim Walkthrough (India & Cross-Border)
     - Egypt ACI & CargoX 19-Digit ACID Mandatory System (Egypt & North Africa)
     - *Each guide includes structured markdown sections, key takeaways checklist, official regulatory links, and attached regulatory manuals via `KnowledgeDocument`.*
- **API & Live Backend Parity:** Endpoints `/api/arab-opportunities/` and `/api/knowledge-articles/` return 200 OK with full document serialization.

### D. Ultra-Smooth Hardware-Accelerated Tab Switching & In-Memory Preloading
- **In-Memory Query Caching:** Configured `QueryClient` defaults with `staleTime: 5 minutes` and `gcTime: 30 minutes`. Switching between Overview, Live RFQs, Trade Desk, Tenders, Knowledge, and Settings renders instantly with 0ms loading latency and zero skeleton flickering.
- **Eager Background Route Preloading (`preload="render"`):** TanStack Router preloads all navigation tab modules into memory upon shell render, guaranteeing zero JavaScript chunk download latency upon touch or click.
- **GPU Hardware-Accelerated Transitions:** Updated `.page-enter-smooth` to `0.18s cubic-bezier(0.16, 1, 0.3, 1)` with `transform: translateZ(0)` and `backface-visibility: hidden`. Removed GPU-expensive DOM scaling (`scale(0.998)`) to maintain steady 60/120 FPS frame rates across Android and iOS WebViews.
- **Zero Touch-Delay & Mobile Ergonomics:** Added `touch-action: manipulation` and `-webkit-tap-highlight-color: transparent` across the shell and bottom navigation bar, eliminating the default 300ms mobile touch delay and providing smooth tactile feedback (`active:scale-95`).
- **Dashboard Skeleton Parity:** Replaced the legacy full-screen splash loader in `workspace.tsx` with a lightweight, layout-matching dashboard skeleton.

---

## 11. Release v1.1.10 (Build 12) Highlights & Architectural Updates

### A. Strict Pro Gating & Preview UX for Tenders & Knowledge Hub
- **Backend API Protection (`serializers.py`):** Added `_has_pro_or_privileged_access` across `ArabOpportunitySerializer` and `KnowledgeArticleSerializer` to strip `pdf_url`, `pdf_file`, `documents[].file_url`, `contact_email`, `source_url`, and `submission_portal` for unsubscribed suppliers, while masking `buyer_entity`, `description`, and `requirements` on locked entries.
- **Knowledge-Style Tender Preview Flow (`/opportunities` & `/opportunities/:id`):**
  - Free suppliers can click into locked tenders to preview key metadata (title, sector, country, budget, deadline, short teaser, and attached document titles/sizes) while the full scope of supply, technical specifications, buyer identity, PDF downloads, and official bidding links remain gated behind `SubscriptionModal`.
  - Replaced direct `View PDF ↗` links on locked cards in both Tenders and Knowledge Hub with `PDF (Pro)` lock buttons.
- **Responsive Section Heading Wrapping:** Removed `truncate` and added `min-w-0` with `leading-snug break-words` on section headings in `opportunities/$opportunityId.tsx` and `knowledge/$articleId.tsx` so long titles wrap cleanly on mobile viewports without clipping.

### B. Post-Deal Trade Desk Guard on Buyer Quote Views
- **Finalized Deal Cleanup (`my-needs/$rfqId.tsx` & `CompareQuotesModal.tsx`):**
  - Hid the **Trade Desk & Negotiation** button and active negotiation status banners once a quote is awarded (`isWinner`) or the requirement is fulfilled (`isFulfilled` / `isRfqFulfilled`).
  - Non-winning quotes in `CompareQuotesModal` now display a disabled **`Deal Closed (Other Supplier)`** state once the deal is awarded.

---

## 12. Release v1.1.11 (Android Build 13 / iOS TestFlight) Highlights & Architectural Updates

### A. iOS App Store & Google Play Store Compliance
- **In-App Account Deletion (Guideline 5.1.1(v)):**
  - Added `DeleteAccountView` (`DELETE/POST /api/auth/delete_account/`) in `backend/apps/accounts/views.py` and `urls.py` to permanently delete DRF auth tokens, the linked `Profile`, any unlinked matching `Profile`, and the `User` record.
  - Exposed in-app under **Settings → Help and Support → Delete Account** (`frontend/src/routes/_authenticated/settings.tsx`).
- **B2B Exporter Membership & Paywall Copy Alignment:**
  - Updated `SubscriptionGate`, `SubscriptionBanner`, and `SubscriptionModal` (`SubscriptionModal.tsx`) to reflect commercial B2B physical-goods export facilitation (*AABA Verified Exporter Annual Plan* & *Single RFQ / Tender Quote Submission*, 18% GST tax invoice) and native **Request Payment Link** delivery without in-app checkout UI on Android/iOS.
- **Store Review Notes (`APP_STORE_REVIEW_NOTES.md`):**
  - Added standardized review notes for Apple App Store Connect (Guidelines 3.1.3(e)/3.1.3(b), 5.1.1(v), camera/photo & push permissions) and Google Play Console.

### B. Export Docs Rebranding (`Knowledge Hub` → `Export Docs`)
- Renamed "Knowledge Hub" to **Export Docs** across `WorkspaceShell.tsx`, `SubscriptionModal.tsx`, `knowledge/index.tsx`, and `knowledge/$articleId.tsx` to emphasize physical export paperwork, customs duty guidance, and country-specific compliance documentation.

### C. iOS App Configuration & Codemagic CI/CD (`codemagic.yaml`)
- **iOS Project & Assets:** Configured Bundle ID `com.afroarab.app` and marketing version `1.1.11` in `frontend/ios/App/App.xcodeproj/project.pbxproj`, along with updated iOS `AppIcon.appiconset`, `Splash.imageset`, `Info.plist`, and `AppDelegate.swift`.
- **Automated TestFlight Workflow:** Added `codemagic.yaml` (`ios-release` on `mac_mini_m2`) to run `npm install`, `npm run build:spa`, `npx cap sync ios`, auto-increment the TestFlight build number (`app-store-connect get-latest-testflight-build-number` + `agvtool`), apply `aaba_app_store` signing profile and distribution certificate, build the `.ipa`, and publish to TestFlight.

### D. Buyer-Only Quote Acceptance Guard & RFQ Cache Invalidation
- **Backend & Frontend Handshake Hardening:**
  - Removed the supplier-side acceptance bypass from `live-rfqs/$rfqId.tsx`.
  - Added `RFQQuoteViewSet.perform_update` in `backend/apps/trade/views.py` so only the buyer who owns the RFQ (or staff/admin) can transition a quote to `accepted`, raising `PermissionDenied` otherwise.
- **Immediate RFQ List Refresh:** Updated `post-rfq.tsx` to invalidate RFQ queries immediately after posting a requirement so buyer lists stay in sync without manual reloads.

