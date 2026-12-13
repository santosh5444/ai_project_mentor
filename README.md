# AI Academic Project Mentor (AAPM)

A full-stack **FastAPI + React (Vite + Tailwind CSS)** project planning, progress tracking, and mentorship platform for students, college faculty, and industry mentors.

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
• Idea, Scope, Tech,           • Users & PBKDF2/HMAC Auth      • AI Context Pack (.md)
  Timeline, Risk & Docs        • Editable Checklists & Links   • Word Report (.docx)
• AI Chat & Mock Viva          • Per-Tab Sessions & Scoped DB  • Presentation (.pptx)
```

---

## Key Capabilities

### Student Workspace
- **Account Registration & Per-Tab Sessions:** Register as a Student or Mentor (Faculty / Industry) with organization metadata. Per-tab `sessionStorage` keeps Student and Mentor sessions isolated across browser tabs.
- **Multi-Agent Blueprint Generation:** Enter a project title and 2–3 line concept; specialized agents run in parallel via Groq to generate Feasibility, Scope, Tech Stack, Execution Roadmap, Risk Matrix, Synopsis, and interactive **Mermaid.js** Architecture Diagrams.
- **Project Overview & Self-Guided Mode:** Projects start at `#1` per user, showing live completion %, Mentor Verification status, Team Roster editor, and copyable invite codes (`PRJ-XXXX`). Works completely in **Self-Guided** mode without a mentor — students can track everything solo and assign a same-institution or external/company mentor anytime later.
- **1-Click Exports & AI Context Pack:** Download **AI Context Pack (`.md`)** (or copy to clipboard in 1 click) to give any AI assistant complete project context, alongside **Word Reports (`.docx`)**, **PowerPoint Decks (`.pptx`)**, and **Markdown (`.md`)**.
- **Editable Progress Checklist & Sub-Tasks:** Tick phases, add custom checklist items or indented sub-tasks, rename/delete items, attach notes or GitHub/demo links with instant 0ms optimistic updates, and track mentor verification (`Verified`, `Pending Verification`, `Needs Revision`).
- **AI Chat & Mock Viva Simulator:** General-purpose AI Chat for everyday coding/study doubts and project help, plus a 5-question External Examiner Viva rehearsal with Readiness Certificate.

### Mentor Portal
- **Strictly Scoped Allotted Teams:** Mentors only view teams specifically allotted to them (or linked via `PRJ-XXXX`), supporting both college faculty and external/company mentors.
- **Milestone Verification & Viva Clearance:** Inspect student-ticked tasks, custom sub-tasks, notes, and links; click **Verify** or **Revision** per item with inline notes; download the team's **Blueprint Report (`.docx`)**; update mentor remarks/action items; and grant official **Viva Clearance**.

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
