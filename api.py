import base64
import hashlib
import hmac
import json
import os
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Header, Query, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

load_dotenv()

import database
from agents import (
    conversational_mentor_agent,
    generate_pytest_suite,
    progress_tracking_agent,
    run_project_mentor_pipeline,
    viva_defense_simulator,
)
from export_utils import (
    generate_ai_context_pack,
    generate_docx_report,
    generate_markdown_report,
    generate_pptx_deck,
)

# =====================================================================
# App & CORS Configuration
# =====================================================================
app = FastAPI(
    title="AI Academic Project Mentor (AAPM) API",
    version="2.0.0",
    description="High-performance FastAPI backend for the AI Academic Project Mentor platform.",
)

cors_origins_env = os.getenv("CORS_ORIGINS", "*").strip()
allow_origins = [o.strip() for o in cors_origins_env.split(",") if o.strip()] or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=allow_origins != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

AUTH_SECRET = os.getenv("AUTH_SECRET", "aapm-capstone-secret-key-change-in-prod").encode("utf-8")
TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days

PHASES = [
    {"number": 1, "name": "Phase 1: Problem Identification & Literature Survey"},
    {"number": 2, "name": "Phase 2: Requirement Gathering & SRS Specification"},
    {"number": 3, "name": "Phase 3: System Architecture & UML Design"},
    {"number": 4, "name": "Phase 4: Core Backend & AI/ML Pipeline Setup"},
    {"number": 5, "name": "Phase 5: Frontend Integration & UI Development"},
    {"number": 6, "name": "Phase 6: System Testing & Performance Validation"},
    {"number": 7, "name": "Phase 7: Deployment & Containerization"},
    {"number": 8, "name": "Phase 8: Project Documentation, PPT & Viva Voce Prep"},
]


# =====================================================================
# Token Auth Helpers (Stateless HMAC-SHA256)
# =====================================================================
def create_access_token(user: Dict[str, Any]) -> str:
    payload = {
        "id": user["id"],
        "username": user["username"],
        "role": database.normalize_role(user.get("role")),
        "full_name": user["full_name"],
        "email": user.get("email", ""),
        "department": user.get("department", ""),
        "college": user.get("college", ""),
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    raw = base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8")).decode("ascii")
    sig = hmac.new(AUTH_SECRET, raw.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{raw}.{sig}"


def verify_access_token(token: str) -> Dict[str, Any]:
    try:
        raw, sig = token.split(".", 1)
        expected = hmac.new(AUTH_SECRET, raw.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            raise ValueError("Invalid token signature")
        payload = json.loads(base64.urlsafe_b64decode(raw.encode("ascii")).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            raise ValueError("Token expired")
        payload["role"] = database.normalize_role(payload.get("role"))
        return payload
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired session token") from exc


def get_current_user(authorization: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required")
    token = authorization.split(" ", 1)[1].strip()
    return verify_access_token(token)


def serialize_dates(record: Dict[str, Any]) -> Dict[str, Any]:
    """Converts any datetime objects to ISO strings for clean JSON serialization."""
    out = dict(record)
    for key in ("created_at", "updated_at"):
        val = out.get(key)
        if val is not None and hasattr(val, "isoformat"):
            out[key] = val.isoformat()
        elif val is not None:
            out[key] = str(val)
    return out


def require_mentor(user: Dict[str, Any]) -> None:
    if database.normalize_role(user.get("role")) != "faculty":
        raise HTTPException(status_code=403, detail="Mentor access only")


def authorize_project_access(project_id: int, user: Dict[str, Any], require_owner: bool = False) -> Dict[str, Any]:
    proj = database.get_project_by_id(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    role = database.normalize_role(user.get("role"))
    if role == "student" and proj["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    if role == "faculty" and proj.get("faculty_id") != user["id"]:
        raise HTTPException(status_code=403, detail="Only the assigned mentor can access this project")
    if require_owner and proj["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Only the project owner can perform this action")
    return proj


# =====================================================================
# Request Schemas
# =====================================================================
class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=2)
    password: str = Field(..., min_length=4)
    role: str = Field(..., pattern="^(?i)(student|faculty|mentor|advisor)$")
    full_name: str = Field(..., min_length=2)
    email: str = ""
    department: str = "Computer Science & Engineering"
    college: str = ""


class CreateProjectRequest(BaseModel):
    title: str = Field(..., min_length=3)
    project_idea: str = Field(..., min_length=10)
    faculty_id: Optional[int] = None
    team_members: str = ""


class UpdateTeamRequest(BaseModel):
    team_members: str = Field(..., min_length=1)


class UpdateFacultyRequest(BaseModel):
    faculty_id: int


class AuditSubmissionRequest(BaseModel):
    week_number: int = Field(..., ge=1, le=8)
    phase_name: str
    tasks_completed: str = Field(..., min_length=3)
    submitted_code: str = ""
    code_language: str = "python"
    blockers: str = ""
    github_link: str = ""


class PytestRequest(BaseModel):
    code_snippet: str = Field(..., min_length=5)


class ChatMessageRequest(BaseModel):
    message: str = Field(..., min_length=1)


class VivaStepRequest(BaseModel):
    current_q_index: int = Field(..., ge=0, le=4)
    user_answer: str = ""


class ChecklistItemSchema(BaseModel):
    id: int = Field(..., ge=1)
    title: str = Field(..., min_length=1, max_length=200)
    parent_id: Optional[int] = Field(default=None, ge=1)


class ChecklistUpdateRequest(BaseModel):
    items: List[ChecklistItemSchema] = Field(..., min_length=1)


class MilestoneToggleRequest(BaseModel):
    phase_number: int = Field(..., ge=1)
    phase_name: str = ""
    completed: bool = True
    note: str = ""
    github_link: str = ""


class MilestoneVerifyRequest(BaseModel):
    phase_number: int = Field(..., ge=1)
    status: str = Field(..., pattern="^(Verified|Needs Revision|Pending Verification)$")
    comment: str = ""


class FacultyEvaluateRequest(BaseModel):
    feedback: str = ""
    status: str = "In Progress"
    action_items: str = ""
    faculty_score: Optional[int] = Field(default=None, ge=0, le=100)
    score_breakdown: Dict[str, int] = Field(default_factory=dict)
    grant_sign_off: bool = False


class JoinCodeRequest(BaseModel):
    invite_code: str = Field(..., min_length=3)


# =====================================================================
# API Endpoints
# =====================================================================
@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "engine": "FastAPI",
        "storage": "postgresql" if database.is_postgres() else "sqlite",
    }


@app.get("/api/phases")
def list_phases():
    return {"phases": PHASES}


@app.post("/api/auth/login")
def login(req: LoginRequest):
    user = database.authenticate_user(req.identifier, req.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username/email or password")
    token = create_access_token(user)
    return {"token": token, "user": user}


@app.post("/api/auth/register")
def register(req: RegisterRequest):
    ok, msg = database.register_user(
        username=req.username,
        password=req.password,
        role=req.role,
        full_name=req.full_name,
        email=req.email,
        department=req.department,
        college=req.college,
    )
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    return {"ok": True, "message": msg}


@app.get("/api/auth/me")
def me(user: Dict[str, Any] = Depends(get_current_user)):
    return {"user": user}


@app.get("/api/faculty")
def list_faculty(user: Dict[str, Any] = Depends(get_current_user)):
    return {"faculty": database.get_faculty_users()}


@app.get("/api/projects")
def list_projects(
    scope: str = Query(default="mine", pattern="^(mine|all)$"),
    user: Dict[str, Any] = Depends(get_current_user),
):
    if database.normalize_role(user.get("role")) == "student":
        projects = database.get_student_project_list(user["id"])
        return {"projects": projects}
    # Mentors can only view projects specifically allotted to them
    projects = [serialize_dates(p) for p in database.get_faculty_project_summaries(user["id"])]
    return {"projects": projects}


@app.get("/api/projects/{project_id}")
def get_project(project_id: int, user: Dict[str, Any] = Depends(get_current_user)):
    proj = authorize_project_access(project_id, user)
    logs = [serialize_dates(l) for l in database.get_progress_logs(project_id)]
    return {"project": serialize_dates(proj), "logs": logs}


@app.post("/api/projects")
async def create_project(req: CreateProjectRequest, user: Dict[str, Any] = Depends(get_current_user)):
    if database.normalize_role(user.get("role")) != "student":
        raise HTTPException(status_code=403, detail="Only students can propose new projects")
    if req.faculty_id is not None:
        valid_fac_ids = {f["id"] for f in database.get_faculty_users()}
        if req.faculty_id not in valid_fac_ids:
            raise HTTPException(status_code=400, detail="Selected faculty advisor does not exist")
    try:
        blueprint = await run_in_threadpool(run_project_mentor_pipeline, req.project_idea.strip())
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI Blueprint generation failed: {exc}") from exc

    team_str = req.team_members.strip() or f"{user['full_name']} (Lead)"
    new_id = database.save_project(
        user_id=user["id"],
        title=req.title.strip(),
        project_idea=req.project_idea.strip(),
        faculty_id=req.faculty_id,
        blueprint=blueprint,
        team_members=team_str,
    )
    proj = database.get_project_by_id(new_id)
    return {"project": serialize_dates(proj), "logs": []}


@app.delete("/api/projects/{project_id}")
def delete_project(project_id: int, user: Dict[str, Any] = Depends(get_current_user)):
    authorize_project_access(project_id, user, require_owner=True)
    ok = database.delete_project(project_id, user["id"])
    if not ok:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"ok": True}


@app.patch("/api/projects/{project_id}/team")
def update_team(project_id: int, req: UpdateTeamRequest, user: Dict[str, Any] = Depends(get_current_user)):
    authorize_project_access(project_id, user, require_owner=True)
    database.update_project_team(project_id, req.team_members)
    return {"ok": True, "team_members": req.team_members.strip()}


@app.patch("/api/projects/{project_id}/faculty")
def update_faculty(project_id: int, req: UpdateFacultyRequest, user: Dict[str, Any] = Depends(get_current_user)):
    authorize_project_access(project_id, user, require_owner=True)
    valid_fac_ids = {f["id"] for f in database.get_faculty_users()}
    if req.faculty_id not in valid_fac_ids:
        raise HTTPException(status_code=400, detail="Selected faculty advisor does not exist")
    database.update_project_faculty(project_id, req.faculty_id)
    return {"ok": True, "faculty_id": req.faculty_id}


@app.get("/api/projects/{project_id}/export/{fmt}")
def export_project(project_id: int, fmt: str, user: Dict[str, Any] = Depends(get_current_user)):
    proj = authorize_project_access(project_id, user)
    bp = proj.get("blueprint", {})
    safe_name = proj["title"].replace(" ", "_").replace("/", "_")
    team = proj.get("team_members", proj.get("student_name", user["full_name"]))
    faculty = proj.get("faculty_name") or "Department Guide"

    if fmt == "docx":
        buf = generate_docx_report(
            project_title=proj["title"],
            student_name=proj.get("student_name", user["full_name"]),
            blueprint=bp,
            team_members=team,
            faculty_name=faculty,
            faculty_feedback=proj.get("faculty_feedback", ""),
            faculty_score=proj.get("faculty_score"),
            sign_off_date=proj.get("sign_off_date"),
            student_college=proj.get("student_college", ""),
            faculty_college=proj.get("faculty_college", ""),
        )
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}_Report.docx"'},
        )
    if fmt == "pptx":
        buf = generate_pptx_deck(
            project_title=proj["title"],
            student_name=proj.get("student_name", user["full_name"]),
            blueprint=bp,
            team_members=team,
            faculty_name=faculty,
        )
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}_Presentation.pptx"'},
        )
    if fmt == "md":
        md = generate_markdown_report(
            project_title=proj["title"],
            student_name=proj.get("student_name", user["full_name"]),
            blueprint=bp,
            team_members=team,
            faculty_name=faculty,
            student_college=proj.get("student_college", ""),
            faculty_college=proj.get("faculty_college", ""),
        )
        return PlainTextResponse(
            md,
            media_type="text/markdown",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}_Blueprint.md"'},
        )
    if fmt == "ai":
        logs = [serialize_dates(l) for l in database.get_progress_logs(project_id)]
        ai_pack = generate_ai_context_pack(proj, logs)
        return PlainTextResponse(
            ai_pack,
            media_type="text/markdown",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}_AI_Context.md"'},
        )
    raise HTTPException(status_code=400, detail="Unsupported export format. Use docx, pptx, md, or ai.")


@app.put("/api/projects/{project_id}/checklist")
def update_project_checklist(
    project_id: int,
    req: ChecklistUpdateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    authorize_project_access(project_id, user, require_owner=True)
    result = database.save_project_checklist(
        project_id=project_id,
        items=[item.model_dump() for item in req.items],
    )
    result["logs"] = [serialize_dates(l) for l in result["logs"]]
    return result


@app.post("/api/projects/{project_id}/milestones")
def toggle_project_milestone(
    project_id: int,
    req: MilestoneToggleRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    authorize_project_access(project_id, user, require_owner=True)
    default_phase = next((p["name"] for p in PHASES if p["number"] == req.phase_number), f"Phase {req.phase_number}")
    result = database.toggle_milestone_phase(
        project_id=project_id,
        phase_number=req.phase_number,
        phase_name=req.phase_name.strip() or default_phase,
        completed=req.completed,
        note=req.note,
        github_link=req.github_link,
    )
    result["logs"] = [serialize_dates(l) for l in result["logs"]]
    return result


@app.post("/api/projects/{project_id}/audit")
async def submit_code_audit(
    project_id: int,
    req: AuditSubmissionRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    proj = authorize_project_access(project_id, user, require_owner=True)
    try:
        audit_res = await run_in_threadpool(
            progress_tracking_agent,
            project_title=proj["title"],
            project_idea=proj["project_idea"],
            week_number=req.week_number,
            phase_name=req.phase_name,
            tasks_completed=req.tasks_completed,
            submitted_code=req.submitted_code,
            code_language=req.code_language,
            blockers=req.blockers,
            github_link=req.github_link,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI Code Audit failed: {exc}") from exc

    database.add_progress_log(
        project_id=project_id,
        week_number=req.week_number,
        phase_name=req.phase_name,
        tasks_completed=req.tasks_completed,
        submitted_code=req.submitted_code,
        code_language=req.code_language,
        blockers=req.blockers,
        github_link=req.github_link,
        ai_feedback=audit_res["feedback"],
        code_audit=audit_res.get("code_audit", ""),
        ai_score=audit_res["score"],
    )

    new_phase = min(8, req.week_number + 1)
    new_percent = max(float(proj["progress_percent"]), float(audit_res["percent"]))
    database.update_project_progress(project_id, new_percent, new_phase)

    logs = [serialize_dates(l) for l in database.get_progress_logs(project_id)]
    return {
        "audit": audit_res,
        "current_phase": new_phase,
        "progress_percent": new_percent,
        "logs": logs,
    }


@app.post("/api/projects/{project_id}/pytest")
async def create_pytest_suite(
    project_id: int,
    req: PytestRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    proj = authorize_project_access(project_id, user)
    try:
        suite = await run_in_threadpool(generate_pytest_suite, req.code_snippet, proj["title"])
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Pytest generation failed: {exc}") from exc
    return {"pytest_suite": suite}


@app.get("/api/projects/{project_id}/chat")
def get_chat(project_id: int, user: Dict[str, Any] = Depends(get_current_user)):
    authorize_project_access(project_id, user)
    msgs = [serialize_dates(m) for m in database.get_chat_messages(project_id)]
    return {"messages": msgs}


@app.post("/api/projects/{project_id}/chat")
async def post_chat(
    project_id: int,
    req: ChatMessageRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    proj = authorize_project_access(project_id, user, require_owner=True)
    history = database.get_chat_messages(project_id)
    proj_context = (
        f"Project: {proj['title']}\n"
        f"Idea: {proj['project_idea']}\n"
        f"Phase: {proj['current_phase']}/8\n"
        f"Progress: {proj['progress_percent']}%\n"
        f"Blueprint: {str(proj.get('blueprint', {}))[:1000]}"
    )

    database.add_chat_message(project_id, user["id"], "user", req.message.strip())
    try:
        reply = await run_in_threadpool(
            conversational_mentor_agent, proj_context, history, req.message.strip()
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI Mentor error: {exc}") from exc

    database.add_chat_message(project_id, user["id"], "assistant", reply)
    msgs = [serialize_dates(m) for m in database.get_chat_messages(project_id)]
    return {"reply": reply, "messages": msgs}


@app.post("/api/projects/{project_id}/viva")
async def run_viva_step(
    project_id: int,
    req: VivaStepRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    proj = authorize_project_access(project_id, user)
    proj_context = (
        f"Project: {proj['title']}\n"
        f"Idea: {proj['project_idea']}\n"
        f"Phase: {proj['current_phase']}/8\n"
        f"Progress: {proj['progress_percent']}%\n"
        f"Blueprint: {str(proj.get('blueprint', {}))[:1000]}"
    )

    try:
        # Starting Viva (no answer yet) -> fetch Question 1
        if not req.user_answer.strip():
            res = await run_in_threadpool(
                viva_defense_simulator, proj["title"], proj_context, req.current_q_index, ""
            )
            return {
                "evaluation": "",
                "score": None,
                "next_question": res.get("next_question", ""),
                "is_final": False,
            }

        # Evaluating current answer
        eval_res = await run_in_threadpool(
            viva_defense_simulator,
            proj["title"],
            proj_context,
            req.current_q_index,
            req.user_answer.strip(),
        )
        next_question = ""
        if req.current_q_index < 4:
            next_res = await run_in_threadpool(
                viva_defense_simulator,
                proj["title"],
                proj_context,
                req.current_q_index + 1,
                "",
            )
            next_question = next_res.get("next_question", "")

        evaluation_text = eval_res.get("evaluation", "")
        if "### ❓ Question" in evaluation_text:
            evaluation_text = evaluation_text.split("### ❓ Question", 1)[0].strip()

        return {
            "evaluation": evaluation_text,
            "score": eval_res.get("score"),
            "next_question": next_question,
            "is_final": req.current_q_index >= 4,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Viva simulator error: {exc}") from exc


@app.get("/api/faculty/logs-batch")
def faculty_logs_batch(
    project_ids: str = Query(default=""),
    user: Dict[str, Any] = Depends(get_current_user),
):
    require_mentor(user)
    allowed_ids = {p["id"] for p in database.get_faculty_project_summaries(user["id"])}
    ids = [int(x) for x in project_ids.split(",") if x.strip().isdigit() and int(x) in allowed_ids]
    grouped = database.get_progress_logs_batch(ids)
    serialized = {
        str(pid): [serialize_dates(item) for item in items]
        for pid, items in grouped.items()
    }
    return {"logs_by_project": serialized}


@app.post("/api/faculty/projects/{project_id}/verify-milestone")
def faculty_verify_milestone(
    project_id: int,
    req: MilestoneVerifyRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    require_mentor(user)
    authorize_project_access(project_id, user)
    ok = database.verify_milestone_log(
        project_id=project_id,
        phase_number=req.phase_number,
        faculty_status=req.status,
        faculty_comment=req.comment,
    )
    if not ok:
        raise HTTPException(status_code=400, detail="Student has not marked this milestone completed yet")
    logs = [serialize_dates(l) for l in database.get_progress_logs(project_id)]
    return {"ok": True, "logs": logs}


@app.post("/api/faculty/projects/{project_id}/evaluate")
def faculty_evaluate(
    project_id: int,
    req: FacultyEvaluateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    require_mentor(user)
    proj = authorize_project_access(project_id, user)
    if proj.get("faculty_id") != user["id"]:
        raise HTTPException(status_code=403, detail="Only the assigned mentor can evaluate this project")
    database.update_faculty_evaluation(
        project_id=project_id,
        feedback=req.feedback,
        status=req.status,
        action_items=req.action_items,
        faculty_score=req.faculty_score,
        score_breakdown=json.dumps(req.score_breakdown) if req.score_breakdown else "",
        grant_sign_off=req.grant_sign_off,
    )
    return {"ok": True}


@app.post("/api/faculty/join-code")
def faculty_join_code(req: JoinCodeRequest, user: Dict[str, Any] = Depends(get_current_user)):
    require_mentor(user)
    ok, msg = database.link_faculty_to_project_by_code(user["id"], req.invite_code)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    return {"ok": True, "message": msg}


# =====================================================================
# Static Frontend Serving (Single-Server Mode when frontend/dist exists)
# =====================================================================
FRONTEND_DIST = Path(__file__).parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(request: Request, full_path: str):
        if full_path.startswith("api/"):
            return JSONResponse({"detail": "Not found"}, status_code=404)
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
