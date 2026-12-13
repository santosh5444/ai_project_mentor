# AI Academic Project Mentor (AAPM)

A full-stack **FastAPI + React (Vite + Tailwind CSS)** academic capstone and project mentorship platform for university student teams and faculty advisors.

---

## Architecture

```text
React SPA (Vite + Tailwind)  ──►  FastAPI REST API (api.py)
                                        │
        ┌───────────────────────────────┼───────────────────────────────┐
        ▼                               ▼                               ▼
AI Agent Orchestrator           PostgreSQL / SQLite             Document Export Engine
    (agents.py)                    (database.py)                   (export_utils.py)
        │                               │                               │
• Idea, Scope, Tech,           • Users & HMAC Auth             • Word Report (.docx)
  Timeline, Risk & Docs        • Projects & Invite Codes       • Presentation (.pptx)
• Code Audit & Pytest          • Progress Logs & Audits        • Markdown (.md)
• Mentor Q&A & Mock Viva       • Mentor Chat History
```

---

## Key Capabilities

### Student Workspace
- **Account Registration & Role-Based Sign-In:** Register directly as a Student or Faculty Advisor with department and institution metadata.
- **Multi-Agent Blueprint Generation:** Enter a project title and 2–3 line concept; 6 specialized agents run in parallel via Groq (`ThreadPoolExecutor`) followed by a Master Mentor synthesis to produce Feasibility, Scope, Tech Stack, 8-Phase Roadmap, Risk Matrix, Synopsis, and interactive **Mermaid.js** System Architecture Diagrams.
- **Project Overview & Lifecycle Management:** Live KPI metrics, Milestone Performance Velocity chart, 8-Phase Execution Roadmap, Team Roster editor, Faculty Advisor selector, copyable invite codes (`PRJ-XXXX`), and project deletion.
- **1-Click Academic Exports:** Download formatted **Word Reports (`.docx`)** (including faculty grading & endorsement certificate when reviewed), **PowerPoint Decks (`.pptx`)**, and **Markdown (`.md`)**.
- **Code Submission, Technical Audit & Pytest Generator:** Upload code files or paste snippets to receive a milestone audit score (0–100), refactoring guidance, and a downloadable/copyable `test_suite.py` Pytest suite.
- **AI Mentor Chat & Mock Viva Simulator:** Persistent project-aware Q&A chat plus a 5-question External Examiner Viva Voce rehearsal with per-answer scoring (1–10) and Readiness Certificate.

### Faculty Portal
- **Assigned Teams & Invite-Code Linking:** View assigned student teams or link to any student project using its `PRJ-XXXX` invite code.
- **Triage & Search:** Filter by status (*Needs Revision*, *Viva Cleared*, *In Progress*) and search by project title or student name.
- **University Evaluation Studio:** Grade teams across a 100-point rubric (*Implementation 35*, *SRS & Architecture 25*, *Testing 20*, *Viva & Docs 20*), assign mandatory action items, update status, and grant official Viva Clearance.
- **Department Capstone Registry:** Searchable overview of all registered projects across the department.

---

## Local Development

### 1. Backend Setup (FastAPI)
```bash
pip install -r requirements-api.txt
```
Create a `.env` file in the project root:
```ini
GROQ_API_KEY=gsk_your_groq_api_key_here
AUTH_SECRET=replace-with-a-random-secret
# Optional: omit to use local SQLite (mentor.db)
DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require
```
Start the API server:
```bash
uvicorn api:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend Setup (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
The Vite dev server runs at `http://localhost:5173` and proxies `/api/*` requests to `http://127.0.0.1:8000`.

For a single-server production build locally:
```bash
cd frontend && npm run build && cd ..
uvicorn api:app --host 0.0.0.0 --port 8000
```

---

## Cloud Deployment (Render + Vercel + PostgreSQL)

1. **Backend on Render:**
   - Create a **Python 3** Web Service from this repository (or deploy using `render.yaml`).
   - Build Command: `pip install -r requirements-api.txt`
   - Start Command: `uvicorn api:app --host 0.0.0.0 --port $PORT`
   - Environment Variables: `GROQ_API_KEY`, `DATABASE_URL`, `AUTH_SECRET`, `CORS_ORIGINS`, `PYTHON_VERSION=3.11.11`.
2. **Frontend on Vercel:**
   - Import this repository with **Root Directory** set to `frontend` (`frontend/vercel.json` is configured for Vite SPA routing).
   - Add Environment Variable `VITE_API_BASE` pointing to your Render backend URL.
3. **Database:**
   - Connect any managed PostgreSQL instance (Neon, Supabase, or Docker Compose Postgres) via `DATABASE_URL`; schema initialization runs automatically on startup.
