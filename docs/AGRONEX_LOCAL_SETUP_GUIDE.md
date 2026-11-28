# AGRONEX — Local Development & Environment Setup Guide

**Phase 6: Functional Stabilization & Developer Documentation**  
_Evaluated on: 2026-11-28 | Branch: `feature/private-marketplace-gemini-ai`_

---

## 1. System Prerequisites

Before running AGRONEX locally on Windows, ensure the following software is installed:

1. **Operating System:** Windows 10 / 11 (64-bit) or Windows Server
2. **Node.js:** v20.x or v22.x LTS (Recommended: v22.13.x)
3. **npm:** v10.x or later
4. **Database:** MySQL Server 8.0 or 8.4 (Listening on `127.0.0.1:3306`)
5. **Git:** v2.40+

---

## 2. Environment Configuration

### 2.1 Backend Environment Setup (`backend/.env`)

Copy the sample environment file to create your local backend configuration:

```powershell
# From project root
Copy-Item backend\.env.example backend\.env
```

Ensure `backend/.env` contains the following parameters:

```ini
# Server Configuration
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000

# Database Configuration (MySQL 8.0)
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_local_mysql_password
DB_NAME=fpms_db

# Cryptographic Token Security (HS256)
# Must be at least 32 characters in production
JWT_SECRET=agronex_super_secret_development_jwt_key_minimum_32_chars_2026

# Google Gemini AI Assistant (Optional)
# If omitted or offline, the platform automatically activates rule-based agricultural fallback
GEMINI_API_KEY=your_gemini_api_key_here
```

### 2.2 Frontend Environment Setup (`.env.local`)

Create `.env.local` in the project root if overriding default API URLs:

```ini
VITE_API_URL=http://localhost:5000
```

---

## 3. Database Initialization & Migration

Open MySQL shell or MySQL Workbench and run:

```sql
-- 1. Create database if it does not exist
CREATE DATABASE IF NOT EXISTS fpms_db CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE fpms_db;
```

Apply the migration script using PowerShell:

```powershell
# Run the migration script against local MySQL
Get-Content database\hybrid_marketplace_migration.sql | mysql -u root -p fpms_db
```

The migration automatically creates all required tables and indexes:

- `users`, `farmers`, `buyer_profiles`, `enterprise_profiles`
- `centres`, `slots`, `bookings`, `notifications`
- `crop_listings`, `purchase_requests`, `negotiation_history`, `orders`
- `enterprise_requirements`, `enterprise_quotations`
- `conversations`, `messages`

---

## 4. Application Startup Procedure

Running AGRONEX requires two parallel terminal sessions:

### Terminal 1: Backend Express REST API

```powershell
# Navigate to backend directory and start server
cd backend
npm install
npm start
```

_Expected Output:_

```
🌾 AGRONEX Hybrid Procurement Backend running on http://localhost:5000
Database connected successfully to fpms_db at 127.0.0.1:3306
```

### Terminal 2: Frontend TanStack Start / Vite Dev Server

```powershell
# From the project root
npm install
npm run dev
```

_Expected Output:_

```
  VITE v8.1.5  ready in 450 ms

  ➜  Local:   http://localhost:3000/
  ➜  Network: use --host to expose
```

Open your browser and navigate to **`http://localhost:3000`**.

---

## 5. Quality Gates & Automated Verification Commands

Run the full automated test suites to verify that your environment is operational:

```powershell
# 1. Run complete automated integration, security, and simulation test suites (46 tests)
npm test

# 2. Run code style and linting checks
npm run lint

# 3. Run strict TypeScript compiler verification (Zero errors expected)
npx tsc --noEmit

# 4. Verify production SSR and client builds
npm run build
```

---

## 6. Common Troubleshooting Scenarios

| Issue / Error Message                         | Root Cause                                           | Solution                                                                                                         |
| --------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `ER_ACCESS_DENIED_ERROR` for user 'root'      | Incorrect MySQL password in `backend/.env`.          | Verify your MySQL password in `backend/.env` under `DB_PASSWORD`.                                                |
| `EADDRINUSE: address already in use :::5000`  | Port 5000 is occupied by another process.            | In PowerShell run: `Get-Process -Id (Get-NetTCPConnection -LocalPort 5000).OwningProcess \| Stop-Process -Force` |
| `Table 'fpms_db.crop_listings' doesn't exist` | Migration was not applied.                           | Re-run the migration: `Get-Content database\hybrid_marketplace_migration.sql \| mysql -u root -p fpms_db`        |
| `Insecure JWT_SECRET detected in production`  | `JWT_SECRET` is unset or shorter than 32 characters. | Supply a random string of 32+ characters in `backend/.env`.                                                      |
| Gemini API responds with offline fallback     | `GEMINI_API_KEY` is not set or quota is exhausted.   | Normal behavior. The platform provides structured offline responses automatically without crashing.              |
