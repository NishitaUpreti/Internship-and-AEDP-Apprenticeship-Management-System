# WorkLedger — Institutional Internship & AEDP Apprenticeship Management System

> **Verified Work. Earned Credit.**  
> A unified multi-role operating system connecting students, accredited employers, industry supervisors, and faculty mentors with verified workplace learning, automated work-hour tracking, and National Education Policy (NEP 2020) academic credit mapping.

---

## 1. System Overview

**WorkLedger** is an enterprise-grade Institutional Internship and Apprenticeship Embedded Degree Program (AEDP) management platform designed to automate and govern the complete experiential learning lifecycle. Built on **Track J (Next.js, Node.js, Express, MongoDB Atlas, Mongoose)**, the platform enforces strict institutional non-repudiation, tamper-evident audit logging, and automated academic credit conversions.

### Core Lifecycle

```text
Employer Opportunity Publishing (OPEN)
  │
  ▼
Student Application Submission (APPLIED)
  │
  ▼
Employer Candidate Review & Shortlisting (OFFERED)
  │
  ▼
Student Placement Offer Acceptance (ACCEPTED)
  │
  ▼
Tripartite Agreement Initialization (PENDING_SIGNATURE)
  │
  ▼
Digital Counter-Signing by Student, Employer & Faculty (EXECUTED)
  │
  ▼
Daily Work-Hour Submission (Strict Execution Gate Enforced)
  │
  ▼
Supervisor Verification Queue (VERIFIED / REJECTED with Feedback)
  │
  ▼
NEP 2020 Academic Credit Calculation (60h=2Cr, 120h=4Cr, 240h=8Cr, 360h=12Cr)
  │
  ▼
Faculty & Dean Credit Endorsement
  │
  ▼
Tamper-Evident Certificate Issuance (SHA-256 Hash + Public QR Registry)
```

---

## 2. Platform Portals & User Roles

WorkLedger provides 6 dedicated, role-tailored workspaces with strict server-side and client-side access control:

| Portal | URL Route | Target Users | Key Capabilities |
|---|---|---|---|
| **Student Portal** | `/student` | Undergraduate & postgraduate students | Browse opportunities, submit applications with resume, accept/decline offers, submit daily work logs, review supervisor feedback, claim NEP credits, download verified certificates. |
| **Employer Portal** | `/employer` | Accredited company admins & recruiters | Publish and manage job postings, review applicant profiles, download resumes, shortlist candidates, extend formal offers, sign tripartite agreements. |
| **Industry Supervisor** | `/supervisor` | On-site workplace mentors | Review assigned student rosters, inspect pending daily hour submissions, approve or reject hours with required constructive remarks, complete intern evaluations. |
| **Faculty Supervisor** | `/faculty` | University department mentors | Monitor student internship progress, review and counter-sign tripartite agreements, approve academic credit endorsements, complete final academic evaluations. |
| **Coordinator Portal** | `/coordinator` | Institutional placement coordinators | Department-wide placement analytics, assign faculty supervisors, review tripartite agreements, evaluate certificate eligibility, issue verifiable certificates. |
| **Executive / Admin** | `/admin` | System Administrators, HODs, Deans | User directory management, approve/reject employer & staff access requests, view immutable audit logs, inspect NEP compliance metrics, configure system settings. |

---

## 3. Technology Stack

- **Frontend:** Next.js (App Router), React, Tailwind CSS (Tailwind v4)
- **Backend API:** Node.js, Express.js
- **Database & ODM:** MongoDB Atlas, Mongoose ODM
- **Authentication:** JSON Web Tokens (JWT), bcryptjs password hashing, fine-grained RBAC
- **PDF Generation & Cryptography:** PDFKit, QRCode, Node.js `crypto` (SHA-256 digital certificate fingerprints)
- **Deployment & Containers:** Docker, Docker Compose, Render (`render.yaml`), Vercel (`vercel.json`)

---

## 4. Prerequisites

- **Node.js:** v18.0.0 or higher (v20+ recommended)
- **Package Manager:** `npm` (v9+)
- **MongoDB:** Active MongoDB Atlas cluster or local MongoDB instance (v6.0+)
- **Git**

---

## 5. Quick Start & Local Setup

### Step 1: Clone the Repository
```bash
git clone https://github.com/NishitaUpreti/Internship-and-AEDP-Apprenticeship-Management-System.git
cd Internship-and-AEDP-Apprenticeship-Management-System
```

### Step 2: Configure Environment Variables
Copy the backend environment template:
```bash
cp backend/.env.example backend/.env
```
Edit `backend/.env` with your MongoDB connection string and credentials:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/workledger?retryWrites=true&w=majority
JWT_SECRET=your_super_secret_jwt_key_min_64_characters
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:3000
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

### Step 3: Install Dependencies
```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
cd ..
```

### Step 4: Run the Development Servers
In separate terminals:

**Terminal 1 — Backend API Server:**
```bash
cd backend
npm start
# Server starts on http://localhost:5000
# Health check available at http://localhost:5000/api/health
```

**Terminal 2 — Frontend Application:**
```bash
cd frontend
npm run dev
# Frontend available at http://localhost:3000
```

Visit **`http://localhost:3000`** in your browser.

---

## 6. Demonstration & Review Accounts

The system is pre-configured with active demonstration accounts across all 6 institutional roles:

| Role | Name | Email | Account UID / Reg No | Notes |
|---|---|---|---|---|
| **Student** | Aditya Sharma | `yadavyuvraj720@gmail.com` | `STU-12410164` | Primary QA student with active executed agreement, verified logs, and QA isolation. |
| **Faculty Supervisor** | Prof. Shreya Rawat | `shreyarawat72@gmail.com` | `FAC-000001` | Assigned supervisor for Aditya Sharma; signs agreements and approves credit conversions. |
| **Industry Supervisor** | Sarah Connor | `sarah.supervisor@apextech.com` | `INS-000004` | Workplace mentor at Apex Cloud Technologies; reviews pending hours and writes evaluations. |
| **Employer Admin** | Karan Raj | `karan32raj@gmail.com` | `EMP-000001` | Employer Admin at Karan Technologies; publishes openings and signs agreements. |
| **Internship Coordinator** | Amit Sharma | `amit.sharma@university.edu` | `COORD-000001` | Coordinator managing department placements, supervisor allocation, and certificate issuance. |
| **System Admin** | Tanu Singh | `tanu.singh@university.edu` | `ADM-000001` | Superuser with platform oversight, audit inspection, and user approval permissions. |
| **Head of Department (HOD)** | Dr. Priya Verma | `priya.verma@university.edu` | `HOD-000001` | HOD for Computer Science & Engineering department compliance. |
| **Dean** | Dr. Rahul Mehta | `rahul.mehta@university.edu` | `DEA-000002` | Dean of Academic Affairs managing institutional accreditation reports. |

---

## 7. Automated Testing & Verification

WorkLedger features a comprehensive suite of unit, regression, and data-isolation tests:

```bash
# Run safe regression test suites
node backend/tests/phase6_6_stage2_remediation.test.js
node backend/tests/phase6_5_stage2_credit_remediation.test.js
node backend/tests/qa-data-isolation-credit-safety.test.js
node backend/tests/institutional-analytics-isolation.test.js
node backend/tests/supervisor-pending-queue-enhancement.test.js
node backend/tests/student-hours-verification-feedback.test.js
node backend/tests/email-validation.test.js
node backend/tests/smtp-service.test.js
node backend/tests/phase7_stage2_remediation.test.js
```

### Safety Note
To protect the integrity of active demonstration and production databases, integration tests that perform database inserts/mutations (`db-integration.test.js`, `final-e2e-system-audit.test.js`) should be run exclusively against a dedicated test database by specifying `MONGODB_TEST_URI`.

---

## 8. Deployment Architecture

WorkLedger is container-ready and supports rapid cloud deployment:

### Docker Compose
```bash
docker-compose up --build
```
This builds and starts:
- `workledger-backend` on port `5000` with automated healthchecks (`/api/health`).
- `workledger-frontend` on port `3000`.

### Cloud Deployments
- **Backend on Render:** Connect the repository to Render. It automatically detects [render.yaml](render.yaml) for a zero-configuration web service build with automatic health-check probes.
- **Frontend on Vercel:** Deploy `frontend/` as a Next.js application. Configured with security headers via [frontend/vercel.json](frontend/vercel.json).

---

## 9. Documentation Index

- [docs/API.md](docs/API.md) — Comprehensive REST API endpoint reference and authentication contracts.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System architecture, security model, and tripartite signing workflow.
- [docs/DATABASE.md](docs/DATABASE.md) — MongoDB schema design, collection relationships, and index strategy.
- [docs/SECURITY.md](docs/SECURITY.md) — Security threat model, tenant isolation, and anti-tampering controls.
- [PRD.md](PRD.md) — Full institutional product requirements document.

---

## 10. License & Institutional Copyright

WorkLedger © 2026. Institutional Internship and AEDP Apprenticeship Management Platform. All rights reserved.
