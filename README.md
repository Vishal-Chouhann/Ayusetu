# AyuSetu — One Patient. One Connected Medical History.

**AyuSetu** is a full-stack medical records application designed to help patients maintain a connected health history and enable authorized healthcare providers to access records across participating hospitals — including during genuine life-threatening emergencies.

---

## 🌟 Key Architecture & Capabilities

### 1. Separate Medical Records & Strict Source Separation
- **Hospital-Uploaded Records**: Uploaded by verified clinicians during treatment. Immutable records with attributable amendments (hospitals cannot alter or delete each other's historical records).
- **Patient-Uploaded Personal Records**: Private by default. Kept strictly isolated from hospital search queries unless explicitly shared or authorized under patient emergency policy.
- **Enforced at Backend**: Database and API permissions strictly enforce record-level authorization.

### 2. Emergency Break-Glass Access (Option B)
- **Life-Threatening Emergency Workflow**: For unconscious or incapacitated patients in ER/trauma settings where consent cannot be obtained.
- **Immediate Hospital History**: Grants immediate, read-only access to all hospital-uploaded records across participating hospitals (Apollo, Yashoda, etc.).
- **Strictly Read-Only**: Does not allow modification or uploading during emergency sessions.
- **30-Minute Time-Limited Session**: Active countdown timer. Session extensions require clinician re-authentication password and clinical justification.
- **Mandatory Justification & Retrospective Audit**: Mandatory justification prompt logged in tamper-resistant audit logs. Flagged for 24-hour retrospective review by platform administrators.
- **Suspicious Velocity Detection**: Detects repeated emergency overrides by clinicians within 24 hours and flags alerts.

### 3. Patient Data Sovereignty & Digital Health Card
- **Permanent Patient Health ID**: Formatted as `MV-PAT-YYYY-XXXXXX` (e.g. `MV-PAT-2026-104928`).
- **Secure QR Code**: Identifies patient account to clinical portals without exposing sensitive medical records directly.
- **Consent Management**: Patients can grant and revoke time-bound consultation access to specific hospitals/doctors with 1 click.
- **Transparent Audit History**: Patients can see every clinician and hospital that initiated emergency break-glass access.
- **No Aadhaar Reliance**: No Aadhaar numbers are used as passwords, identifiers, or sole credentials.

### 4. AI Clinical Decision Support & Bilingual Explanations
- **AI-Assisted Report Extraction**: OCR and text extraction parse diagnoses, medications, allergies, and lab results.
- **Provenance Tracking**: Distinguishes `VERIFIED` (clinician-confirmed), `PATIENT_ENTERED`, and `UNVERIFIED_AI_EXTRACTED`.
- **Medication Safety Engine**: Flags documented allergies (e.g., Penicillin allergy vs Amoxicillin), duplicate drug therapies, and known dangerous drug interactions (e.g. Warfarin + NSAID).
- **Patient-Friendly Explanations**: Complex clinical terms explained in Simple English and Telugu (తెలుగు) with disclaimers.

### 5. Hospital Facility Onboarding & Verification
- **National Identification Number (NIN)**: Verified hospitals require official NIN (e.g. `NIN-HYD-500096`).
- **Administrative Verification**: New hospitals remain pending until approved by a platform administrator.
- **Individual Clinician Accounts**: Hospital admins manage and onboard doctor staff with license numbers.

---

## 🛠️ Technology Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS, Lucide Icons, QRCode.react, Vite.
- **Backend**: Python 3.14+, FastAPI, Pydantic v2, Uvicorn.
- **Database**: PostgreSQL (compatible with SQLAlchemy 2.0 and Alembic migrations) with SQLite out-of-the-box local development support.
- **Authentication**: Bcrypt password hashing, JWT Bearer tokens with expiration.
- **Storage**: Private isolated storage provider with SHA-256 tamper-resistant checksums.

---

## 🚀 Quick Start Guide

### Prerequisites
- Python 3.10+
- Node.js 18+ (Standalone Node v20 binary is bundled in `tools/`)

### 1. One-Click Launch (Recommended)
Run the startup script:
```bash
./run_app.sh
```
This automatically initializes the database, executes migrations, seeds synthetic data, builds the frontend, and launches the application at:
- **Application URL**: [http://localhost:8000](http://localhost:8000)
- **Interactive OpenAPI Docs**: [http://localhost:8000/api/v1/docs](http://localhost:8000/api/v1/docs)

---

### 2. Manual Development Setup

#### Backend Setup
```bash
# Activate virtual environment
source venv/bin/activate

# Install dependencies (already present in venv)
pip install -r requirements.txt # or pip install fastapi uvicorn sqlalchemy alembic bcrypt python-jose

# Run Database Migrations
cd backend
alembic upgrade head
cd ..

# Seed Synthetic Demo Data
PYTHONPATH=. python3 backend/seed_data.py

# Run FastAPI Server
PYTHONPATH=. uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

#### Frontend Setup (Optional for Hot-Reload)
```bash
cd frontend
export PATH="../tools/node-v20.18.0-linux-x64/bin:$PATH" # If using bundled node
npm install
npm run dev
```
Vite will run at `http://localhost:5173` and automatically proxy `/api` requests to `http://localhost:8000`.

---

## ☁️ Deploy the frontend on Vercel with Supabase and a FastAPI host

The React frontend can stay on Vercel. Supabase supplies PostgreSQL and private file storage; the Python FastAPI application needs a separate Python web-service host such as Render. Supabase Edge Functions run TypeScript on Deno, so they are not a host for this existing FastAPI application.

### 1. Create Supabase resources

1. Create a Supabase project and save its database password somewhere secure.
2. In **Connect**, copy the PostgreSQL connection string. For an IPv4-only API host, use the **Session pooler** connection string. Replace its password with the project database password, URL-encoding special characters if needed. This string is a server secret.
3. In **Storage**, create a bucket named `medical-records`. Keep it **private**. Set a 15 MiB upload limit and restrict file types to the formats this app accepts (PDF, PNG, JPEG, plain text, and DICOM).
4. Do not create public read policies for the bucket. The FastAPI service retrieves objects only after its own patient/clinician authorization checks.

### 2. Deploy the API

1. In Render, create a **Web Service** from this repository, using the repository root as the service root. The checked-in `render.yaml` provides the build/start commands and health check.
2. Enter these service environment variables in Render:
   - `DATABASE_URL`: the Supabase Session Pooler URI from step 1.
   - `SUPABASE_URL`: `https://<project-ref>.supabase.co`.
   - `SUPABASE_SERVICE_ROLE_KEY`: the server-side service-role key from Supabase API settings. Never put it in Vercel or the frontend.
   - `BACKEND_CORS_ORIGINS`: a JSON array containing your Vercel origin, for example `["https://ayusetu-theta.vercel.app"]`. Add your custom domain here too if you use one.
   - Render generates `SECRET_KEY`; keep it stable between deploys. `ENVIRONMENT=production` is set by the Blueprint.
3. Deploy and wait until Render reports the service is live. Check `https://<render-service>.onrender.com/health`; it should return `status: healthy` after verifying the database connection.
4. The first deploy applies the checked-in Alembic schema migration. Then, in Supabase **SQL Editor**, run `supabase/migrations/202610240001_enable_app_table_rls.sql`. This turns on RLS for the application tables so the Supabase Data API cannot bypass the FastAPI authorization layer. FastAPI connects as the database owner and continues to apply its own authorization checks.
5. Production starts without demo accounts. The Render free plan does not include a service shell, so the API start command runs `python -m backend.bootstrap_admin --if-configured` after migrations. To create the first platform administrator, temporarily set `BOOTSTRAP_ADMIN_EMAIL` and a unique `BOOTSTRAP_ADMIN_PASSWORD` in the Render service environment; the next deploy creates the account. Use an email that is not already used by the pending hospital account. After the service is live, remove both temporary variables and let Render redeploy. The script skips bootstrap when both variables are absent and refuses to create a second platform administrator.

### 3. Point Vercel at the API

In the Vercel project that serves `ayusetu-theta.vercel.app`, open **Settings → Environment Variables** and add:

| Variable | Value |
| --- | --- |
| `VITE_API_BASE_URL` | `https://<render-service>.onrender.com` (no `/api/v1` suffix) |
| `VITE_ENABLE_DEMO_LOGIN` | `false` |

Apply these to **Production** (and Preview if desired), then redeploy. Vite embeds `VITE_` values into the built browser code, so only the public API URL belongs there; database URLs and Supabase server keys must stay on Render. For local demos, set `VITE_ENABLE_DEMO_LOGIN=true` in `frontend/.env.local`.

### 4. Verify the deployment

- Open `https://<render-service>.onrender.com/api/v1/docs` and confirm the API docs load.
- Open the Vercel site, register a test patient, sign in, and check browser Network requests go to the Render API.
- Upload a synthetic document and confirm it appears in the private `medical-records` Supabase bucket. Confirm the record viewer can retrieve it while signed in and an unauthenticated request is denied.
- Do not run `backend/seed_data.py` against production. It creates public demonstration accounts and synthetic records. The existing SQLite database and local `data/storage` files are not automatically copied into Supabase; migrate data only through a separately reviewed migration process.

The backend uses server-side authorization and the Supabase service key for private Storage operations. That service key bypasses Storage RLS, so it must remain secret and the API's record authorization checks must remain in place. This setup is for deployment wiring; it does not by itself establish production or clinical readiness.

---

## 👥 Development Demo Personas & Credentials

The seeded credentials below are for local development demonstrations only. They are public synthetic accounts and must never be used in production. The application provides one-click demo login buttons on the landing page, or you can use these local accounts:

| Role | Name | Email | Password | Details |
|------|------|-------|----------|---------|
| **Patient** | Ramesh Kumar | `ramesh.kumar@example.com` | `Patient@123456` | ID: `MV-PAT-2026-104928`, Penicillin Allergy |
| **Doctor** | Dr. Rajesh Sharma | `dr.sharma@apollohyderabad.org` | `Doctor@123456` | Emergency Medicine, Apollo Health City |
| **Doctor** | Dr. Vikram Joshi | `dr.joshi@yashoda.com` | `Doctor@123456` | General Surgery, Yashoda Hospitals |
| **Hospital Admin** | Apollo Admin | `admin@apollohyderabad.org` | `Apollo@123456` | NIN: `NIN-HYD-500096` |
| **Platform Admin** | Platform Admin | `admin@medivault.gov` | `Admin@123456` | System-wide Audit & Hospital Verification |

---

## 🧪 Automated Testing

Run the automated backend test suite with pytest:
```bash
PYTHONPATH=. ./venv/bin/pytest backend/tests/test_medivault_core.py -v
```

All 9 test suites verify:
1. Health check & status.
2. Admin authentication and permission guards.
3. Hospital admin & clinician authentication.
4. Pending hospitals blocked from login until verified.
5. Strict source separation (Hospital vs Patient records).
6. Unauthorized hospital access denied without consent.
7. Break-glass emergency access workflow & hospital-wide record access.
8. Drug safety engine allergy and interaction conflict detection.
9. Bilingual medical terminology explainer (Simple English & Telugu).

---

## 🔒 Security & Privacy Notice
- Platform Administrators are strictly restricted from viewing or downloading medical records.
- Passwords are salted and hashed using `bcrypt` (12 rounds).
- File storage paths use randomized UUIDs in patient-isolated subdirectories with SHA-256 verification.
- Tamper-resistant audit logs record every record view, upload, download, and emergency override.
