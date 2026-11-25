# WorkLedger — REST API Reference Documentation

**Base URL:** `http://localhost:5000/api` (Local) / `https://api.workledger.edu/api` (Production)  
**Protocol:** HTTP/1.1 & HTTP/2  
**Data Format:** JSON (`application/json`)  
**Authentication Scheme:** Bearer Token via HTTP Header (`Authorization: Bearer <JWT_TOKEN>`)

---

## 1. Authentication & Security Conventions

### 1.1 Request Headers
Every authenticated endpoint requires:
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
Accept: application/json
```

### 1.2 Standard Response Structure
**Success Response:**
```json
{
  "success": true,
  "message": "Human-readable confirmation message",
  "data": { ... }
}
```

**Error Response:**
```json
{
  "success": false,
  "message": "Descriptive explanation of the error",
  "error": "Optional technical error description"
}
```

### 1.3 Common HTTP Status Codes
| Status Code | Description | Meaning |
|---|---|---|
| `200 OK` | Standard Success | Resource retrieved or updated successfully. |
| `201 Created` | Created | Resource (user, hour log, agreement, application) created. |
| `400 Bad Request` | Client Validation Error | Malformed input, future date, invalid state transition. |
| `401 Unauthorized` | Authentication Failure | Missing or invalid Bearer JWT token. |
| `403 Forbidden` | Authorization / Ownership Failure | Authenticated user lacks role permissions or tenant ownership. |
| `404 Not Found` | Resource Missing | Targeted entity identifier does not exist. |
| `409 Conflict` | Constraint Violation | Duplicate application or unique key collision. |
| `429 Too Many Requests` | Rate Limit Exceeded | OTP spam or verification threshold triggered. |
| `500 Internal Error` | Server Exception | Uncaught runtime error handled by global error handler. |

---

## 2. Authentication & Account Lifecycle (`/api/auth`)

### `POST /api/auth/login`
Authenticates existing platform user and returns JWT token and profile.
- **Access:** Public
- **Request Body:**
  ```json
  {
    "email": "yadavyuvraj720@gmail.com",
    "password": "SecurePassword123!"
  }
  ```
- **Response (200):**
  ```json
  {
    "success": true,
    "token": "eyJhbGciOi...",
    "user": {
      "_id": "6b0518e2e4e1e4f33d326cd7",
      "name": "Aditya Sharma",
      "email": "yadavyuvraj720@gmail.com",
      "role": "STUDENT",
      "userType": "INTERNAL",
      "department": "Computer Science & Engineering"
    }
  }
  ```

### `POST /api/auth/student/initiate-verification`
Validates student registration number against the simulated demo database and dispatches a 6-digit OTP code to the registered email.
- **Access:** Public (Rate-limited: 5 requests / 10 min)
- **Request Body:** `{ "registrationNumber": "12410164" }`
- **Response (200):** `{ "success": true, "maskedEmail": "y***0@gmail.com", "cooldownSeconds": 60 }`

### `POST /api/auth/student/verify-otp`
Verifies the 6-digit code and returns a short-lived student verification token.
- **Access:** Public
- **Request Body:** `{ "registrationNumber": "12410164", "otp": "123456" }`
- **Response (200):** `{ "success": true, "verificationToken": "vt_...", "student": { ... } }`

### `POST /api/auth/signup`
Creates a verified student account using the verification token.
- **Access:** Public
- **Request Body:**
  ```json
  {
    "role": "student",
    "registrationNumber": "12410164",
    "verificationToken": "vt_...",
    "password": "NewSecurePassword123!",
    "confirmPassword": "NewSecurePassword123!"
  }
  ```

### `GET /api/auth/me`
Retrieves currently authenticated user session profile.
- **Access:** Authenticated (Any role)

---

## 3. Public Access Requests & Admin Approvals (`/api/access-requests`, `/api/admin`)

### `POST /api/access-requests/employer`
External employer submits corporate access request for institutional accreditation.
- **Access:** Public (Rate-limited: 10 requests / 15 min)
- **Body:** `{ "companyName": "Apex Tech", "corporateEmail": "hr@apextech.com", "contactPerson": "Alice", "phone": "9876543210" }`

### `POST /api/access-requests/staff`
University staff member requests internal faculty, supervisor, or coordinator account.
- **Access:** Public (Rate-limited: 10 requests / 15 min)
- **Body:** `{ "name": "Dr. Roy", "email": "roy@university.edu", "requestedRole": "FACULTY_SUPERVISOR", "department": "CSE" }`

### `GET /api/admin/access-requests`
Lists pending access requests awaiting executive review.
- **Access:** Admin only (`ADMIN`)

### `PATCH /api/admin/access-requests/:id/approve`
Approves an access request, automatically dispatching an account invitation activation token.
- **Access:** Admin only (`ADMIN`)

### `PATCH /api/admin/access-requests/:id/reject`
Rejects access request with review remarks.
- **Access:** Admin only (`ADMIN`)

---

## 4. Opportunity Postings (`/api/opportunities`)

### `GET /api/opportunities`
Browses and searches all active internship postings.
- **Access:** Authenticated (Students, Coordinators, Admins)
- **Query Parameters:** `?type=INTERNSHIP&location=Remote&search=Design&sort=newest`

### `POST /api/opportunities`
Publishes a new internship or apprenticeship posting.
- **Access:** Employer Admin (`EMPLOYER_ADMIN`, `ADMIN`)
- **Body:**
  ```json
  {
    "title": "Frontend Engineering Intern",
    "type": "INTERNSHIP",
    "location": { "city": "Bangalore", "workplaceType": "HYBRID" },
    "openPositions": 3,
    "duration": { "weeks": 12 },
    "stipend": { "amount": 25000, "currency": "INR", "period": "MONTHLY" },
    "requirements": { "minCgpa": 7.5, "skills": ["React", "JavaScript"] }
  }
  ```

### `GET /api/opportunities/employer/my`
Retrieves opportunities posted by the authenticated employer organization.
- **Access:** Employer Admin (`EMPLOYER_ADMIN`)

---

## 5. Applications & Offer Lifecycle (`/api/applications`)

### `POST /api/applications`
Student applies for an open opportunity. Checks eligibility thresholds and prevents duplicate applications.
- **Access:** Student (`STUDENT`)
- **Body:** `{ "opportunityId": "6aec8e8dbe8eab42dbfb70c3", "coverNote": "...", "resumeUrl": "..." }`
- **Audit Event Generated:** `APPLICATION_SUBMITTED`

### `GET /api/applications/my`
Student views their complete application history with current offer statuses.
- **Access:** Student (`STUDENT`)

### `PATCH /api/applications/:id/status`
Employer updates application status (`SHORTLISTED`, `OFFERED`, `REJECTED`). When status is updated to `OFFERED`, an `Offer` document is automatically generated.
- **Access:** Employer Admin (`EMPLOYER_ADMIN`, `ADMIN`)
- **Body:** `{ "status": "OFFERED", "reviewNotes": "Candidate shortlisted for offer." }`
- **Audit Event Generated:** `APPLICATION_STATUS_UPDATED`

### `POST /api/applications/:id/accept-offer`
Student accepts a formal placement offer. Automatically initiates the Tripartite Agreement in `PENDING_SIGNATURE` status and provisions signature slots.
- **Access:** Student (`STUDENT`)
- **Audit Event Generated:** `OFFER_ACCEPTED`

### `POST /api/applications/:id/decline-offer`
Student declines an offer. Transitions application to `REJECTED` and offer to `DECLINED`.
- **Access:** Student (`STUDENT`)
- **Audit Event Generated:** `OFFER_DECLINED`

---

## 6. Tripartite Agreements & Digital Signatures (`/api/agreements`)

### `GET /api/agreements/my`
Retrieves agreements linked to the authenticated user (Student, Employer, or Faculty Supervisor).
- **Access:** Authenticated

### `GET /api/agreements/:id`
Retrieves detailed tripartite agreement terms, participant identities, and digital signature statuses.
- **Access:** Agreement Participants (`STUDENT`, `EMPLOYER_ADMIN`, `FACULTY_SUPERVISOR`, `ADMIN`)

### `POST /api/agreements/:id/sign`
Applies digital signature to agreement. When all 3 parties (Student, Employer, Faculty) have signed, agreement transitions to `EXECUTED`.
- **Access:** Authorized signatory for the agreement
- **Audit Event Generated:** `AGREEMENT_EXECUTED` (on 3rd signature)

---

## 7. Work Hours & Supervisor Verification (`/api/hours`)

### `POST /api/hours`
Student logs daily work hours against an active agreement.
- **Access:** Student (`STUDENT`)
- **Strict Agreement Execution Gate:** Requires `agreement.status === "EXECUTED"`. Submissions against `DRAFT`, `PENDING_SIGNATURE`, or non-executed agreements are rejected with `HTTP 400 Bad Request`.
- **Body:**
  ```json
  {
    "agreementId": "6b053082e4e1e4f33d326ceb",
    "date": "2026-11-24",
    "hours": 8,
    "description": "Implemented responsive sidebar navigation component."
  }
  ```
- **Audit Event Generated:** `HOUR_LOG_SUBMITTED`

### `GET /api/hours/my`
Retrieves complete work-hours history for the authenticated student, enriched with supervisor verification remarks, timestamps, and aggregate statistics.
- **Access:** Student (`STUDENT`)

### `GET /api/hours/pending`
Supervisors retrieve the queue of pending student hour submissions awaiting review. Automatically scopes to assigned students for faculty supervisors.
- **Access:** Supervisory roles (`FACULTY_SUPERVISOR`, `INDUSTRY_SUPERVISOR`, `INTERNSHIP_COORDINATOR`, `ADMIN`)

### `POST /api/hours/:id/verify`
Supervisor verifies or rejects a work-hour submission.
- **Access:** Assigned Supervisor or Administrator
- **Body for Verification:** `{ "decision": "VERIFIED", "remarks": "Excellent progress on UI tasks." }`
- **Body for Rejection:** `{ "decision": "REJECTED", "remarks": "Insufficient detail in daily log. Please specify tasks." }`
- **Audit Event Generated:** `HOUR_LOG_VERIFIED`

---

## 8. Academic Credits & NEP 2020 Mapping (`/api/credits`)

### `GET /api/credits/mappings`
Returns the 4 active standard NEP 2020 credit tiers:
- Tier 1: 60 hours → 2 Credits
- Tier 2: 120 hours → 4 Credits
- Tier 3: 240 hours → 8 Credits
- Tier 4: 360 hours → 12 Credits

### `GET /api/credits/calculate/:agreementId`
Calculates total verified academic hours and eligible credits for an agreement (excluding QA test records `isTest: true`). Enforces ownership check against authenticated student.
- **Access:** Agreement student or assigned supervisors

### `POST /api/credits/request`
Student formally submits a claim for earned academic credits.
- **Access:** Student (`STUDENT`)

### `PATCH /api/credits/:id/decision`
Faculty Supervisor, HOD, or Dean approves or rejects a credit claim.
- **Access:** `FACULTY_SUPERVISOR`, `HOD`, `DEAN`, `ADMIN`

---

## 9. Evaluations & Performance Rubrics (`/api/evaluations`)

### `GET /api/evaluations/rubrics`
Retrieves standard institutional evaluation rubrics and scoring dimensions.

### `POST /api/evaluations`
Supervisor submits formal intern performance evaluation across competencies.
- **Access:** `INDUSTRY_SUPERVISOR`, `FACULTY_SUPERVISOR`, `ADMIN`

---

## 10. Resumes & Document Storage (`/api/resumes`)

### `POST /api/resumes/upload`
Uploads candidate resume (PDF/DOCX, max 5MB).
- **Access:** Student (`STUDENT`)
- **Multipart Form Field:** `resume`

### `GET /api/resumes/:resumeId`
Streams resume binary document for in-browser review.
- **Access:** Student owner, reviewing employer, or administrator

---

## 11. Certificates & Public Verification (`/api/certificates`)

### `GET /api/certificates/verify/:certificateNumber`
Public verification endpoint. Checks certificate identifier against the institutional ledger and returns tamper-evident verification metadata and cryptographic hash.
- **Access:** **Public** (No authentication required)

### `GET /api/certificates/:certificateNumber/download`
Streams cryptographically generated PDF certificate with embedded QR code.
- **Access:** Public QR scanner or certificate owner

### `GET /api/certificates/eligibility`
Evaluates all students against certificate completion requirements (Executed agreement, verified academic hours, evaluations completed, no pending hours).
- **Access:** Coordinator & Admin (`INTERNSHIP_COORDINATOR`, `ADMIN`, `HOD`, `DEAN`)

### `POST /api/certificates/issue`
Formally issues an official tamper-evident credential for an eligible student.
- **Access:** Coordinator & Admin (`INTERNSHIP_COORDINATOR`, `ADMIN`)

---

## 12. Health & System Monitoring (`/api/health`)

### `GET /api/health`
Liveness and readiness probe for cloud orchestrators (Docker, Render, Kubernetes).
- **Access:** Public
- **Response (200):**
  ```json
  {
    "status": "healthy",
    "platform": "WorkLedger Enterprise API",
    "uptime": 3600,
    "timestamp": "2026-11-25T09:30:00.000Z",
    "database": {
      "status": "connected",
      "connected": true
    },
    "environment": "production"
  }
  ```
