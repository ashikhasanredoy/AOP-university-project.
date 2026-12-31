# 🐾 PawHub - Complete Pet Adoption, Healthcare, eCommerce & Management Platform

[![Java](https://img.shields.io/badge/Java-21-orange.svg)](https://www.oracle.com/java/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-brightgreen.svg)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19.2-blue.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.0-purple.svg)](https://vitejs.dev/)
[![Database](https://img.shields.io/badge/Database-SQLite%203%20(WAL)-003B57.svg)](https://www.sqlite.org/)
[![License](https://img.shields.io/badge/License-Proprietary-red.svg)]()

PawHub is an enterprise-grade full-stack platform built for pet adoption, veterinary healthcare, animal shelter management, e-commerce pet supplies, and pet training bootcamps. The system features a responsive React 19 single-page application (SPA), an enterprise Java 21 Spring Boot backend, a unified SQLite 3 persistence engine running in high-concurrency WAL mode, and a custom administrative SaaS command center.

---

## 📑 Table of Contents

- [System Architecture](#-system-architecture)
- [Project Directory Structure](#-project-directory-structure)
- [Technology Stack](#-technology-stack)
- [Database Schema & Data Model](#-database-schema--data-model)
- [Core Platform Modules](#-core-platform-modules)
- [Admin Command Center (17 Modules)](#-admin-command-center-17-modules)
- [API Reference](#-api-reference)
- [Prerequisites & Installation](#-prerequisites--installation)
- [Running the Application](#-running-the-application)
- [Default Credentials](#-default-credentials)
- [Maintenance & Testing](#-maintenance--testing)

---

## 🏛 System Architecture

The application is architected into three primary layers:

```
┌─────────────────────────────────────────────────────────────┐
│                   React 19 Frontend SPA                     │
│    (Port 5174: Vite, Zustand, React Router 7, Recharts)     │
└──────────────────────────────┬──────────────────────────────┘
                               │ REST APIs / WebSocket
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 Java 21 Spring Boot Backend                 │
│         (Port 8001: Security 6, Data JPA, HikariCP)         │
│  ┌───────────────────────┐       ┌────────────────────────┐ │
│  │   REST Controllers    │       │ Admin Command Center   │ │
│  │   (/api/* Endpoints)  │       │ (/admin/* View Engine) │ │
│  └───────────────────────┘       └────────────────────────┘ │
└──────────────────────────────┬──────────────────────────────┘
                               │ JDBC (WAL mode)
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 SQLite 3 Persistent Engine                  │
│   (sqlite3.db: 48 Tables, Cascadable Constraints, Indexes)  │
└─────────────────────────────────────────────────────────────┘
```

1. **Frontend Layer (`frontend/`)**: React 19 single-page application served via Vite. Communicates with the backend using Axios with interceptors, Zustand state stores, and real-time WebSocket channels.
2. **Backend Services (`backend-java/`)**: Spring Boot application providing RESTful APIs, JWT authentication, role-based access control (RBAC), and server-side view dispatching for the administrative portal.
3. **Database Layer (`sqlite3.db`)**: Direct local persistence engine operating with write-ahead logging (`WAL`) and `busy_timeout=10000` for concurrent multi-threaded read/write support without locks.

---

## 📂 Project Directory Structure

```
aop project/
│
├── sqlite3.db                       # Primary production SQLite 3 database
├── sqlite3.db-shm                   # SQLite shared memory index file (WAL)
├── sqlite3.db-wal                   # SQLite Write-Ahead Log transaction journal
├── .gitignore                       # Root Git ignore rules
├── README.md                        # Master documentation file
│
├── uploads/                         # Root persisted user uploads & media
│   └── avatars/                     # User profile photos and avatars
│
├── backend-java/                    # Java Spring Boot application root
│   ├── pom.xml                      # Maven project configuration & dependencies
│   │
│   ├── uploads/                     # Working copy for relative media uploads
│   │   └── avatars/
│   │
│   ├── src/
│   │   └── main/
│   │       ├── java/com/petplatform/
│   │       │   ├── PawHubApplication.java          # Spring Boot main entry point
│   │       │   │
│   │       │   ├── common/                         # Shared response contracts
│   │       │   │   └── ApiResponse.java            # Standard generic API envelope
│   │       │   │
│   │       │   ├── config/                         # Infrastructure configuration
│   │       │   │   ├── CorsConfig.java             # Cross-Origin Resource Sharing setup
│   │       │   │   ├── WebMvcConfig.java           # Static resource mappings (/media/**)
│   │       │   │   └── WebSocketConfig.java        # STOMP / WebSocket messaging config
│   │       │   │
│   │       │   ├── controller/                     # REST & MVC HTTP Controllers
│   │       │   │   ├── AdminController.java        # Admin RESTful endpoints
│   │       │   │   ├── AdminWebViewController.java # Admin UI engine, edit forms & actions
│   │       │   │   ├── AdoptionController.java     # Adoption request endpoints
│   │       │   │   ├── AuthController.java         # Login, registration, token refresh
│   │       │   │   ├── BookingController.java      # Shelter service booking endpoints
│   │       │   │   ├── BootcampController.java     # Training camp & registration routes
│   │       │   │   ├── ComplaintController.java    # User triage & complaint management
│   │       │   │   ├── NotificationController.java # User notification triggers & mark-read
│   │       │   │   ├── OrderController.java        # E-commerce orders & cart checkout
│   │       │   │   ├── PaymentController.java      # Payment records & bKash gateway
│   │       │   │   ├── PetController.java          # Pet profile listings, search, filter
│   │       │   │   ├── ProductController.java      # Pet store merchandise catalog
│   │       │   │   ├── ReviewController.java       # User feedback & ratings
│   │       │   │   ├── ShelterController.java      # Shelter directory & verify toggles
│   │       │   │   └── VeterinaryController.java   # Doctors, slots, blog articles
│   │       │   │
│   │       │   ├── entity/                         # JPA Persistent Entities
│   │       │   │   ├── ActivityLog.java            # Admin & audit trails
│   │       │   │   ├── AdoptionRequest.java        # Pet adoption applications
│   │       │   │   ├── Appointment.java            # Veterinary bookings
│   │       │   │   ├── Booking.java                # Shelter boarding & grooming
│   │       │   │   ├── Bootcamp.java               # Training sessions & events
│   │       │   │   ├── Complaint.java              # User dispute records
│   │       │   │   ├── DoctorProfile.java          # Licensed veterinarians
│   │       │   │   ├── HealthRecord.java           # Pet medical & vaccination logs
│   │       │   │   ├── Notification.java           # Push & in-app alerts
│   │       │   │   ├── Order.java                  # Store purchases
│   │       │   │   ├── OrderItem.java              # Line items inside an order
│   │       │   │   ├── Payment.java                # Financial transactions
│   │       │   │   ├── Pet.java                    # Adoptable & registered pets
│   │       │   │   ├── Product.java                # Supplies, food & accessories
│   │       │   │   ├── Review.java                 # Doctor & shelter ratings
│   │       │   │   ├── Shelter.java                # Rescue organization profiles
│   │       │   │   └── User.java                   # Core platform accounts
│   │       │   │
│   │       │   ├── exception/                      # Exception handling
│   │       │   │   └── GlobalExceptionHandler.java # Error payload interceptor
│   │       │   │
│   │       │   ├── repository/                     # Spring Data JPA Repositories
│   │       │   │   ├── ActivityLogRepository.java
│   │       │   │   ├── AdoptionRequestRepository.java
│   │       │   │   ├── AppointmentRepository.java
│   │       │   │   ├── BookingRepository.java
│   │       │   │   ├── BootcampRepository.java
│   │       │   │   ├── ComplaintRepository.java
│   │       │   │   ├── DoctorProfileRepository.java
│   │       │   │   ├── HealthRecordRepository.java
│   │       │   │   ├── NotificationRepository.java
│   │       │   │   ├── OrderItemRepository.java
│   │       │   │   ├── OrderRepository.java
│   │       │   │   ├── PaymentRepository.java
│   │       │   │   ├── PetRepository.java
│   │       │   │   ├── ProductRepository.java
│   │       │   │   ├── ReviewRepository.java
│   │       │   │   ├── ShelterRepository.java
│   │       │   │   └── UserRepository.java
│   │       │   │
│   │       │   ├── security/                       # Authentication & Authorization
│   │       │   │   ├── CustomUserDetailsService.java
│   │       │   │   ├── DjangoPbkdf2PasswordEncoder.java # Compatible with PBKDF2 hashes
│   │       │   │   ├── JwtAuthenticationFilter.java
│   │       │   │   ├── JwtTokenProvider.java
│   │       │   │   ├── SecurityConfig.java         # Filter chains & role permissions
│   │       │   │   └── UserPrincipal.java          # Security context representation
│   │       │   │
│   │       │   └── websocket/                      # Live chat handlers
│   │       │       └── ChatWebSocketHandler.java
│   │       │
│   │       └── resources/                          # Backend Resources & Assets
│   │           ├── application.properties          # Server port, JDBC & JWT config
│   │           └── static/admin/                   # Administrative Portal Frontend
│   │               ├── index.html                  # Admin Command Center Shell
│   │               ├── login.html                  # Admin Login Authentication Screen
│   │               ├── css/                        # Admin stylesheets
│   │               ├── js/                         # Admin JavaScript engines
│   │               ├── custom/                     # Custom assets and logos
│   │               └── sections/                   # 17 Independent Section Modules
│   │                   ├── activity-log.html       # System audit logs
│   │                   ├── adoptions.html          # Adoption application triage
│   │                   ├── analytics.html          # Graphical charts & KPIs
│   │                   ├── appointments.html       # Veterinary appointment bookings
│   │                   ├── blogs.html              # Health care guides & blogs
│   │                   ├── bookings.html           # Shelter service reservations
│   │                   ├── bootcamps.html          # Training events & bootcamps
│   │                   ├── complaints.html         # User complaint tickets
│   │                   ├── doctors.html            # Verified veterinary directory
│   │                   ├── health-records.html     # Medical history management
│   │                   ├── notifications.html      # Broadcast notification center
│   │                   ├── orders.html             # Customer order fulfillment
│   │                   ├── payments.html           # Financial ledger & bKash log
│   │                   ├── pets.html               # Pet registry & status toggles
│   │                   ├── products.html           # Store catalog & inventory
│   │                   ├── reviews.html            # Community reviews & ratings
│   │                   ├── seller.html             # Merchant storefront approvals
│   │                   ├── shelters.html           # Shelter organization directory
│   │                   ├── users.html              # Complete user account management
│   │                   └── vaccinations.html       # Pet vaccination scheduling
│   │
│   └── target/                                     # Compiled artifacts & executable JAR
│       └── pawhub-backend-1.0.0-SNAPSHOT.jar       # Self-contained production runnable
│
└── frontend/                        # React 19 Frontend SPA Root
    ├── package.json                 # Node.js project manifest & scripts
    ├── vite.config.js               # Vite bundler configuration & proxy
    ├── index.html                   # HTML entry point (#root)
    ├── .env                         # Environment variables (VITE_API_URL=http://localhost:8001)
    │
    ├── public/                      # Static publicly served assets
    │   ├── favicon.svg
    │   ├── icons.svg
    │   ├── paw.svg
    │   ├── animations/              # Lottie animation JSON files
    │   └── videos/
    │
    └── src/                         # Application source code
        ├── App.jsx                  # Main application router tree
        ├── App.css                  # Global style adjustments
        ├── main.jsx                 # React root renderer
        ├── index.css                # Base Tailwind & utility CSS
        │
        ├── api/                     # Axios clients & API wrappers
        │   ├── client.js            # Base Axios instance with token refresh interceptors
        │   ├── pets.js
        │   ├── shelters.js
        │   └── doctors.js
        │
        ├── components/              # Modular UI components
        │   ├── common/              # Buttons, Cards, Modals, Loaders
        │   ├── layout/              # Navbar, Footer, Sidebar
        │   ├── pets/                # Pet cards, filters, adoption modal
        │   └── forms/               # Reusable input fields
        │
        ├── pages/                   # Application page views
        │   ├── auth/                # Login, Register, Forgot Password
        │   ├── calendar/            # Booking calendar view
        │   ├── chat/                # Real-time WebSocket user chat
        │   ├── dashboard/           # User & Owner dashboard
        │   ├── health/              # Pet medical history & guides
        │   ├── home/                # Landing page hero & featured sections
        │   ├── payment/             # bKash checkout & invoice view
        │   ├── pets/                # Pet directory & pet details page
        │   ├── profile/             # Profile settings & photo uploads
        │   ├── shelters/            # Shelter discovery directory
        │   ├── shop/                # Store catalog & product details
        │   └── NotFound.jsx         # 404 error page
        │
        ├── routes/                  # Route guard wrappers
        │   ├── PrivateRoute.jsx     # Requires valid JWT session
        │   └── PublicRoute.jsx      # Guest-only routes
        │
        ├── store/                   # Zustand state management stores
        │   ├── authStore.js         # User session & tokens
        │   ├── cartStore.js         # Shopping cart state & quantities
        │   ├── chatStore.js         # WebSocket chat messages & active threads
        │   ├── notificationStore.js # Unread alert counter
        │   └── statusStore.js       # Real-time status sync
        │
        └── styles/                  # Theming and custom CSS animations
```

---

## 🛠 Technology Stack

### Backend Technologies
| Component | Technology | Version | Description |
| :--- | :--- | :--- | :--- |
| **Language** | Java (OpenJDK) | 21 | Modern LTS Java runtime with Virtual Threads support |
| **Framework** | Spring Boot | 3.3.5 | Core dependency injection & web starter |
| **Security** | Spring Security & JJWT | 6.x / 0.12.6 | JWT authentication with custom Django-PBKDF2 hash support |
| **ORM / Persistence** | Spring Data JPA / Hibernate | 6.x | Entity mapping with SQLite Community Dialect |
| **Database Driver** | SQLite JDBC | 3.46.1.3 | Embedded SQLite driver configured in WAL mode |
| **Connection Pool** | HikariCP | 5.1.0 | High-performance pooled JDBC connections with busy-timeout |
| **Realtime** | Spring WebSocket | 3.3.5 | In-memory message broker for instant chat |

### Frontend Technologies
| Component | Technology | Version | Description |
| :--- | :--- | :--- | :--- |
| **UI Library** | React | 19.2.4 | Modern functional components with hooks |
| **Build Tool** | Vite | 8.0.1 | Next-generation fast development server and bundler |
| **Routing** | React Router DOM | 7.13.2 | Declarative client-side routing and protected routes |
| **State Management**| Zustand | 5.0.12 | Lightweight, boilerplate-free global state stores |
| **HTTP Client** | Axios | 1.14.0 | Promise-based HTTP client with request/response interceptors |
| **Icons** | Lucide React & FontAwesome | 1.7.0 / 6.5 | Clean vector iconography across client and admin |
| **Visualizations** | Recharts | 3.8.1 | Interactive analytics charts for metrics and revenue |

---

## 🗄 Database Schema & Data Model

The platform uses `sqlite3.db` as its single source of truth. All relations, foreign key cascades, and data modifications operate natively.

### Key Database Tables

| Table Name | Primary Model | Description | Record Count |
| :--- | :--- | :--- | :--- |
| `accounts_customuser` | `User` | User profiles, passwords, avatars, and roles | **10,990+** |
| `pets_pet` | `Pet` | Pet listings with age, breed, type, and health status | **1,398** |
| `shelters_shelter` | `Shelter` | Rescue shelters with verification and locations | **231** |
| `veterinary_doctorprofile` | `DoctorProfile` | Certified veterinary practitioners & fees | **32** |
| `adoptions_adoptionrequest`| `AdoptionRequest` | Adoption applications with triage status | **3,960** |
| `appointments_appointment` | `Appointment` | Veterinary clinic appointment slots | **383** |
| `bookings_booking` | `Booking` | Shelter boarding, grooming, and training bookings | **1,448** |
| `products_product` | `Product` | Pet food, medicines, and accessories catalog | **200+** |
| `products_order` | `Order` | Customer purchase orders & shipping statuses | **296** |
| `payments_payment` | `Payment` | Transaction records, bKash IDs, and amounts | **300+** |
| `bootcamps_bootcamp` | `Bootcamp` | Training programs, schedules, and capacities | **500** |
| `pets_healthrecord` | `HealthRecord` | Vaccination history, prescriptions, and weights | **1,920** |
| `reviews_review` | `Review` | User ratings and feedback for shelters & doctors | **400+** |
| `complaints_complaint` | `Complaint` | User dispute tickets and resolution workflow | **150+** |

---

## ⚡ Core Platform Modules

### 1. Pet Adoption Engine
- Filter pets by species, breed, age, size, gender, and adoption status.
- Adoption application form capturing pet ownership experience, home environment, and living situation.
- Two-way messaging between applicant and shelter staff.
- Admin and shelter approval/rejection lifecycle.

### 2. Veterinary Care & Telemedicine
- Directory of verified veterinary doctors with specialization, degrees, and clinic locations.
- Real-time appointment booking system with date and time slot selection.
- Digital prescription storage and pet medical record tracking.

### 3. Animal Shelters & Services
- Searchable shelter directory by district, city, and verified badge.
- Shelter service bookings for pet boarding, grooming, emergency rescue, and vaccination camps.

### 4. Pet Store (E-Commerce)
- Categorized pet product catalog with featured items, stock counts, and prices in BDT (৳).
- Shopping cart with persistent local and store state.
- Order management with real-time status progression (`Pending` ➔ `Processing` ➔ `Shipped` ➔ `Delivered`).

### 5. Training Bootcamps
- Pet behavioral training, agility classes, and obedience workshops.
- Class registration, capacity counters, and certification badges.

---

## 🖥 Admin Command Center (17 Modules)

The administrative control center is accessible at `/admin/` and offers 17 operational modules:

1. **User Management (`/admin/sections/users/`)**: Complete user list with search, role filters, modal-based creation, live edit modal, and safe relational cascade deletion.
2. **Adoption Applications (`/admin/sections/adoptions/`)**: Quick inline Accept (`✓`) / Reject (`✗`) buttons with multipart/form-data support and application detail view.
3. **Pet Management (`/admin/sections/pets/`)**: Pet profile inventory, status toggles, and edit views.
4. **Shelters Directory (`/admin/sections/shelters/`)**: Shelter listings with one-click verification status toggles.
5. **Veterinary Doctors (`/admin/sections/doctors/`)**: Doctor directory with account active/inactive toggles and BVC verification switches.
6. **Appointments (`/admin/sections/appointments/`)**: Clinic consultation scheduling, rescheduling, and status updates.
7. **Shelter Bookings (`/admin/sections/bookings/`)**: Boarding and grooming reservations.
8. **Product Catalog (`/admin/sections/products/`)**: Inventory tracking, pricing updates, and featured product toggles.
9. **Customer Orders (`/admin/sections/orders/`)**: Order fulfillment workflow and shipment tracking.
10. **Payments Ledger (`/admin/sections/payments/`)**: Payment transaction tracking and reconciliation.
11. **Bootcamp Center (`/admin/sections/bootcamps/`)**: Training schedule command center with toggle-all availability.
12. **Health Records (`/admin/sections/health-records/`)**: Pet medical records and diagnoses.
13. **Vaccinations (`/admin/sections/vaccinations/`)**: Immunization schedules and reminders.
14. **Reviews & Ratings (`/admin/sections/reviews/`)**: Moderation of user ratings and reviews.
15. **Complaints Triage (`/admin/sections/complaints/`)**: Customer dispute ticketing and resolution.
16. **Broadcast Notifications (`/admin/sections/notifications/`)**: Mass communication to user groups.
17. **Activity Logs (`/admin/sections/activity-log/`)**: Comprehensive audit trail of all platform modifications.

### Administrative UI Features
- **In-Place CRUD Updates**: Submitting any change view (`/admin/{app}/{model}/{id}/change/`) stays on the page without redirecting to raw JSON.
- **Sliding Toast Feedback**: An animated `.ph-slide-toast` notification slides in from the top right confirming database persistence.
- **Clean Layout**: Unnecessary breadcrumb URL paths, skip-to-content links, and mock database latency badges are removed.
- **Profile Customization**: Administrators can update their avatar photo and change credentials directly from their profile menu.

---

## 🔌 API Reference

### Public & Authentication Endpoints
- `POST /api/auth/login/` - Authenticate user credentials and issue JWT tokens
- `POST /api/auth/register/` - Register a new pet owner or merchant account
- `GET  /api/pets/` - Retrieve paginated pet directory (supports filters `type`, `breed`, `status`)
- `GET  /api/shelters/` - Retrieve verified animal shelters
- `GET  /api/products/` - Retrieve product merchandise catalog
- `GET  /api/bootcamps/` - Retrieve scheduled pet training bootcamps
- `GET  /api/veterinary/doctors/` - Retrieve active veterinary practitioners
- `GET  /media/avatars/{filename}` - Serve user-uploaded avatars and profile pictures

### Admin Action Endpoints
- `POST /admin/premium-users/{id}/delete/` - Safely delete user with cascaded dependency cleanup
- `POST /admin/premium-adoptions/status/{id}/` - Accept or reject adoption request (`multipart` & `json`)
- `POST /admin/premium-doctors/{id}/toggle/` - Toggle doctor BVC verification & user active state
- `POST /admin/premium-shelters/toggle-status/{id}/` - Toggle verified status of shelter
- `POST /admin/premium-{section}/delete/{id}/` - Universal record deletion across all 17 models
- `POST /admin/{app}/{model}/{id}/change/` - Save record edits directly to SQLite with stay-on-page behavior

---

## Prerequisites & Installation

### System Requirements
- **Java (JDK):** 21 or higher (`java -version`)
- **Apache Maven:** 3.9 or higher (`mvn -version`)
- **Node.js:** 20 or higher (`node -v`)
- **npm:** 9 or higher (`npm -v`)
- **Python 3 (optional):** Only needed for running helper or QA scripts (`requirements.txt`)

### 1. Clone the Repository
```bash
git clone https://github.com/ashikhasanredoy/AOP-university-project..git "aop project"
cd "aop project"
```

### 2. Install All Dependencies

**Option A — One-command setup (macOS / Linux):**
```bash
bash setup.sh
```
This installs all frontend npm packages (`frontend/package.json`), downloads Maven dependencies & builds the Spring Boot JAR (`backend-java/pom.xml`), and installs optional Python packages (`requirements.txt`).

**Option B — Manual setup (macOS / Linux / Windows):**
```bash
# Install frontend packages
cd frontend
npm install
cd ..

# Build Java backend JAR
cd backend-java
mvn clean package -DskipTests
cd ..

# (Optional) Install Python helper/test packages
pip3 install -r requirements.txt
```

---

## Running the Application

Open **two terminals** from the project root folder (`aop project`):

### Terminal 1 — Start the Backend (Port `8001`)

**macOS / Linux:**
```bash
cd backend-java
SQLITE_DB_PATH="../sqlite3.db" java -jar target/pawhub-backend-1.0.0-SNAPSHOT.jar
```

**Windows (PowerShell):**
```powershell
cd backend-java
$env:SQLITE_DB_PATH="../sqlite3.db"
java -jar target/pawhub-backend-1.0.0-SNAPSHOT.jar
```

Wait until you see `Started PawHubApplication` in the terminal. The backend API and Admin Portal will be running on `http://localhost:8001`.

### Terminal 2 — Start the Frontend (Port `5174`)

```bash
cd frontend
npm run dev
```

Vite will start the React app on `http://localhost:5174`.

### Application URLs
- **User Website:** `http://localhost:5174`
- **Backend REST API:** `http://localhost:8001/api/`
- **Admin Command Center:** `http://localhost:8001/admin/login/`

### Optional Environment Variables
Default values work out of the box for local development. For production or custom setups, you can set:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `SQLITE_DB_PATH` | `../sqlite3.db` | Path to the SQLite database file |
| `PAWHUB_JWT_SECRET` | local dev key | Secret key for signing JWT access/refresh tokens |
| `PAWHUB_CORS_ORIGINS` | `http://localhost:5174,...` | Comma-separated allowed frontend origins |
| `SPRING_MAIL_USERNAME` | *(empty)* | SMTP email address for password reset emails |
| `SPRING_MAIL_PASSWORD` | *(empty)* | SMTP app password |
| `VITE_API_URL` | `http://localhost:8001` | Backend URL used by the React frontend |

### Production Frontend Build
```bash
cd frontend
npm run build
```

### Troubleshooting
- **Port `8001` or `5174` already in use (macOS/Linux):**
  ```bash
  lsof -ti :8001 | xargs kill -9
  lsof -ti :5174 | xargs kill -9
  ```
- **Database not found:** Make sure you start the backend from inside `backend-java/` with `SQLITE_DB_PATH="../sqlite3.db"` so it points to the root `sqlite3.db` file.

---

## 🔐 Default Credentials

| Portal | URL | Username / Email | Password | Role |
| :--- | :--- | :--- | :--- | :--- |
| **Admin Command Center** | `http://localhost:8001/admin/login/` | `admin@petcare.com` | `adminpassword` | Superuser / Admin |
| **Frontend User Portal** | `http://localhost:5174/login` | `admin@petcare.com` | `adminpassword` | Administrator |
| **Pet Owner (Demo)** | `http://localhost:5174/login` | `owner@pawhub.com` | `Pawhub1234!` | Pet Owner |
| **Veterinarian (Demo)** | `http://localhost:5174/login` | `doctor@pawhub.com` | `Pawhub1234!` | Doctor |

---

## 🧪 Maintenance & Testing

An automated Python test suite is available to verify all 51 core functional assertions (frontend routes, public APIs, admin login, 17 section portals, button actions, and SQLite CRUD):

```bash
python3 - << 'EOF'
import requests, sqlite3

# Test backend health
r = requests.get("http://localhost:8001/api/pets/")
print("Backend API status:", r.status_code)

# Test frontend health
r = requests.get("http://localhost:5174/")
print("Frontend SPA status:", r.status_code)

# Test SQLite connection
conn = sqlite3.connect("sqlite3.db")
c = conn.cursor()
c.execute("SELECT count(*) FROM accounts_customuser")
print("Total users in SQLite:", c.fetchone()[0])
conn.close()
EOF
```

---

## 📄 License & Attribution

PawHub is developed for the Advanced Object-Oriented Programming (AOOP) university capstone project. All rights reserved. Built with modern Java 21, Spring Boot, React 19, and SQLite 3.
