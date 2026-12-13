import sqlite3
import hashlib
import hmac
import json
import os
import secrets
from datetime import datetime
from typing import Optional, Dict, Any, List

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

try:
    import psycopg2
    import psycopg2.extras
    PSYCOPG2_AVAILABLE = True
except ImportError:
    PSYCOPG2_AVAILABLE = False

DB_PATH = os.path.join(os.path.dirname(__file__), "mentor.db")
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()

MENTOR_ROLE_ALIASES = frozenset(
    {"faculty", "mentor", "faculty advisor", "faculty_advisor", "industry mentor", "industry_mentor", "advisor", "guide", "instructor"}
)

def normalize_role(role: Optional[str]) -> str:
    """Canonicalizes role strings so all mentor variants map cleanly to 'faculty'."""
    r = (role or "").strip().lower()
    if r in MENTOR_ROLE_ALIASES:
        return "faculty"
    if r == "student":
        return "student"
    return r

def is_postgres() -> bool:
    return bool(DATABASE_URL and (DATABASE_URL.startswith("postgresql://") or DATABASE_URL.startswith("postgres://")))

class PgRow(dict):
    def __init__(self, d):
        super().__init__(d)
        self._values = list(d.values())

    def __getitem__(self, item):
        if isinstance(item, int):
            return self._values[item]
        return super().__getitem__(item)

class PgCursorWrapper:
    def __init__(self, real_cursor, conn_wrapper=None):
        self.cursor = real_cursor
        self.conn_wrapper = conn_wrapper
        self.lastrowid = None

    def execute(self, sql: str, params=None):
        pg_sql = sql.replace("?", "%s")
        upper_sql = pg_sql.strip().upper()
        is_insert = upper_sql.startswith("INSERT INTO") and "RETURNING" not in upper_sql
        if is_insert:
            pg_sql = pg_sql.rstrip(";") + " RETURNING id;"

        def _do_execute(cur):
            if params:
                cur.execute(pg_sql, params)
            else:
                cur.execute(pg_sql)
            if is_insert:
                try:
                    row = cur.fetchone()
                    if row:
                        self.lastrowid = row[0] if isinstance(row, tuple) else row.get("id")
                except Exception:
                    pass

        try:
            _do_execute(self.cursor)
            return self
        except (psycopg2.OperationalError, psycopg2.InterfaceError) as err:
            # Stale / idle connection recovery:
            try:
                if self.conn_wrapper and self.conn_wrapper.conn:
                    self.conn_wrapper.conn.rollback()
            except Exception:
                pass
            
            try:
                fresh_conn_wrapper = get_connection(force_fresh=True)
                if isinstance(fresh_conn_wrapper, PgConnectionWrapper):
                    if self.conn_wrapper:
                        self.conn_wrapper.conn = fresh_conn_wrapper.conn
                        self.conn_wrapper.pool = fresh_conn_wrapper.pool
                    self.cursor = fresh_conn_wrapper.conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
                    _do_execute(self.cursor)
                    return self
            except Exception:
                pass
            raise err

    def fetchone(self):
        row = self.cursor.fetchone()
        if row is None:
            return None
        return PgRow(row)

    def fetchall(self):
        rows = self.cursor.fetchall()
        if not rows:
            return []
        return [PgRow(r) for r in rows]

    @property
    def rowcount(self):
        return self.cursor.rowcount

    def __iter__(self):
        return iter(self.fetchall())

_PG_POOL = None
_DB_INITIALIZED = False

class PgConnectionWrapper:
    def __init__(self, real_conn, pool=None):
        self.conn = real_conn
        self.pool = pool

    def cursor(self):
        return PgCursorWrapper(self.conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor), conn_wrapper=self)

    def commit(self):
        self.conn.commit()

    def rollback(self):
        self.conn.rollback()

    def close(self):
        if self.pool:
            try:
                self.pool.putconn(self.conn)
            except Exception:
                try:
                    self.conn.close()
                except Exception:
                    pass
        else:
            try:
                self.conn.close()
            except Exception:
                pass

def get_connection(force_fresh: bool = False):
    if is_postgres() and PSYCOPG2_AVAILABLE:
        global _PG_POOL
        url = DATABASE_URL
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql://", 1)

        if "?" not in url and any(provider in url for provider in ["supabase", "neon", "render", "railway", "pooler"]):
            url += "?sslmode=require"

        if force_fresh and _PG_POOL:
            try:
                _PG_POOL.closeall()
            except Exception:
                pass
            _PG_POOL = None

        for attempt in range(2):
            try:
                if _PG_POOL is None or _PG_POOL.closed:
                    from psycopg2 import pool
                    _PG_POOL = pool.ThreadedConnectionPool(
                        1, 15, url,
                        connect_timeout=15,
                        keepalives=1,
                        keepalives_idle=30,
                        keepalives_interval=10,
                        keepalives_count=5
                    )
                
                real_conn = _PG_POOL.getconn()
                if real_conn.closed != 0:
                    try:
                        _PG_POOL.putconn(real_conn, close=True)
                    except Exception:
                        pass
                    real_conn = _PG_POOL.getconn()

                return PgConnectionWrapper(real_conn, pool=_PG_POOL)
            except Exception as e:
                if _PG_POOL and not _PG_POOL.closed:
                    try:
                        _PG_POOL.closeall()
                    except Exception:
                        pass
                    _PG_POOL = None
                if attempt == 1:
                    print(f"PostgreSQL connection failed ({e}), falling back to SQLite.")
                    break

        conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn
    else:
        conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("ascii"), 120000).hex()
    return f"pbkdf2_sha256$120000${salt}${dk}"


def _legacy_sha256(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash:
        return False
    if stored_hash.startswith("pbkdf2_sha256$"):
        try:
            _, iter_str, salt, expected_dk = stored_hash.split("$", 3)
            dk = hashlib.pbkdf2_hmac(
                "sha256", password.encode("utf-8"), salt.encode("ascii"), int(iter_str)
            ).hex()
            return hmac.compare_digest(dk, expected_dk)
        except Exception:
            return False
    return hmac.compare_digest(_legacy_sha256(password), stored_hash)

DB_INTEGRITY_ERRORS = (sqlite3.IntegrityError,)
if PSYCOPG2_AVAILABLE:
    DB_INTEGRITY_ERRORS = (sqlite3.IntegrityError, psycopg2.IntegrityError)

def init_db():
    global _DB_INITIALIZED
    if _DB_INITIALIZED:
        return
    _DB_INITIALIZED = True

    conn = get_connection()
    cursor = conn.cursor()

    if is_postgres():
        # PostgreSQL Schema
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            username VARCHAR(100) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            role VARCHAR(20) NOT NULL CHECK(role IN ('student', 'faculty')),
            full_name VARCHAR(150) NOT NULL,
            email VARCHAR(150) DEFAULT '',
            department VARCHAR(150) DEFAULT '',
            college VARCHAR(150) DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS projects (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL,
            faculty_id INTEGER,
            title VARCHAR(255) NOT NULL,
            project_idea TEXT NOT NULL,
            blueprint_json TEXT NOT NULL,
            current_phase INTEGER DEFAULT 1,
            progress_percent REAL DEFAULT 10.0,
            status VARCHAR(50) DEFAULT 'Awaiting Mentor',
            faculty_feedback TEXT DEFAULT '',
            team_members TEXT DEFAULT '',
            supervisor_action_items TEXT DEFAULT '',
            faculty_score INTEGER DEFAULT NULL,
            faculty_score_breakdown TEXT DEFAULT '',
            sign_off_date VARCHAR(50) DEFAULT NULL,
            invite_code VARCHAR(20),
            checklist_json TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)
        cursor.execute("ALTER TABLE projects ADD COLUMN IF NOT EXISTS checklist_json TEXT DEFAULT ''")

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS progress_logs (
            id SERIAL PRIMARY KEY,
            project_id INTEGER NOT NULL,
            week_number INTEGER NOT NULL,
            phase_name VARCHAR(255) NOT NULL,
            tasks_completed TEXT NOT NULL,
            submitted_code TEXT DEFAULT '',
            code_language VARCHAR(50) DEFAULT 'python',
            blockers TEXT DEFAULT '',
            github_link TEXT DEFAULT '',
            ai_feedback TEXT NOT NULL,
            code_audit TEXT DEFAULT '',
            ai_score INTEGER DEFAULT 80,
            faculty_status VARCHAR(50) DEFAULT 'Pending Faculty Review',
            faculty_comment TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS chat_messages (
            id SERIAL PRIMARY KEY,
            project_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            role VARCHAR(20) NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)
        conn.commit()

    else:
        # SQLite Schema
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('student', 'faculty')),
            full_name TEXT NOT NULL,
            email TEXT DEFAULT '',
            department TEXT DEFAULT 'Computer Science & Engineering',
            college TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            faculty_id INTEGER,
            title TEXT NOT NULL,
            project_idea TEXT NOT NULL,
            blueprint_json TEXT NOT NULL,
            current_phase INTEGER DEFAULT 1,
            progress_percent REAL DEFAULT 10.0,
            status TEXT DEFAULT 'Awaiting Mentor',
            faculty_feedback TEXT DEFAULT '',
            team_members TEXT DEFAULT '',
            supervisor_action_items TEXT DEFAULT '',
            faculty_score INTEGER DEFAULT NULL,
            faculty_score_breakdown TEXT DEFAULT '',
            sign_off_date TEXT DEFAULT NULL,
            invite_code TEXT,
            checklist_json TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(faculty_id) REFERENCES users(id)
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS progress_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            week_number INTEGER NOT NULL,
            phase_name TEXT NOT NULL,
            tasks_completed TEXT NOT NULL,
            submitted_code TEXT DEFAULT '',
            code_language TEXT DEFAULT 'python',
            blockers TEXT DEFAULT '',
            github_link TEXT DEFAULT '',
            ai_feedback TEXT NOT NULL,
            code_audit TEXT DEFAULT '',
            ai_score INTEGER DEFAULT 80,
            faculty_status TEXT DEFAULT 'Pending Faculty Review',
            faculty_comment TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(project_id) REFERENCES projects(id)
        );
        """)

        cursor.execute("""
        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(project_id) REFERENCES projects(id),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
        """)

        conn.commit()

        # Safe Schema Migrations (in case SQLite table already existed without new columns)
        cursor.execute("PRAGMA table_info(projects)")
        proj_cols = [r[1] for r in cursor.fetchall()]
        if "faculty_id" not in proj_cols:
            cursor.execute("ALTER TABLE projects ADD COLUMN faculty_id INTEGER DEFAULT NULL")
        if "team_members" not in proj_cols:
            cursor.execute("ALTER TABLE projects ADD COLUMN team_members TEXT DEFAULT ''")
        if "supervisor_action_items" not in proj_cols:
            cursor.execute("ALTER TABLE projects ADD COLUMN supervisor_action_items TEXT DEFAULT ''")
        if "faculty_score" not in proj_cols:
            cursor.execute("ALTER TABLE projects ADD COLUMN faculty_score INTEGER DEFAULT NULL")
        if "faculty_score_breakdown" not in proj_cols:
            cursor.execute("ALTER TABLE projects ADD COLUMN faculty_score_breakdown TEXT DEFAULT ''")
        if "sign_off_date" not in proj_cols:
            cursor.execute("ALTER TABLE projects ADD COLUMN sign_off_date TEXT DEFAULT NULL")
        if "invite_code" not in proj_cols:
            cursor.execute("ALTER TABLE projects ADD COLUMN invite_code TEXT")
        if "checklist_json" not in proj_cols:
            cursor.execute("ALTER TABLE projects ADD COLUMN checklist_json TEXT DEFAULT ''")

        cursor.execute("PRAGMA table_info(progress_logs)")
        log_cols = [r[1] for r in cursor.fetchall()]
        if "submitted_code" not in log_cols:
            cursor.execute("ALTER TABLE progress_logs ADD COLUMN submitted_code TEXT DEFAULT ''")
        if "code_language" not in log_cols:
            cursor.execute("ALTER TABLE progress_logs ADD COLUMN code_language TEXT DEFAULT 'python'")
        if "code_audit" not in log_cols:
            cursor.execute("ALTER TABLE progress_logs ADD COLUMN code_audit TEXT DEFAULT ''")
        if "faculty_status" not in log_cols:
            cursor.execute("ALTER TABLE progress_logs ADD COLUMN faculty_status TEXT DEFAULT 'Pending Faculty Review'")
        if "faculty_comment" not in log_cols:
            cursor.execute("ALTER TABLE progress_logs ADD COLUMN faculty_comment TEXT DEFAULT ''")

        cursor.execute("PRAGMA table_info(users)")
        user_cols = [r[1] for r in cursor.fetchall()]
        if "department" not in user_cols:
            cursor.execute("ALTER TABLE users ADD COLUMN department TEXT DEFAULT 'Computer Science & Engineering'")
        if "college" not in user_cols:
            cursor.execute("ALTER TABLE users ADD COLUMN college TEXT DEFAULT ''")

        conn.commit()

    # Remove any legacy seeded demo accounts and their sample data (never touch real user accounts)
    legacy_demo_pairs = [
        ("student1", _legacy_sha256("student123")),
        ("student2", _legacy_sha256("student123")),
        ("faculty1", _legacy_sha256("faculty123")),
        ("faculty2", _legacy_sha256("faculty123")),
    ]
    for demo_uname, demo_hash in legacy_demo_pairs:
        cursor.execute("SELECT id FROM users WHERE username = ? AND password_hash = ?", (demo_uname, demo_hash))
        row = cursor.fetchone()
        if row:
            demo_uid = row[0]
            cursor.execute("SELECT id FROM projects WHERE user_id = ?", (demo_uid,))
            for prow in cursor.fetchall():
                pid = prow[0]
                cursor.execute("DELETE FROM progress_logs WHERE project_id = ?", (pid,))
                cursor.execute("DELETE FROM chat_messages WHERE project_id = ?", (pid,))
            cursor.execute("DELETE FROM projects WHERE user_id = ?", (demo_uid,))
            cursor.execute("DELETE FROM chat_messages WHERE user_id = ?", (demo_uid,))
            cursor.execute("UPDATE projects SET faculty_id = NULL WHERE faculty_id = ?", (demo_uid,))
            cursor.execute("DELETE FROM users WHERE id = ?", (demo_uid,))
    conn.commit()

    # Backfill invite codes for existing projects
    cursor.execute("SELECT id, invite_code FROM projects")
    for r in cursor.fetchall():
        pid, code = r[0], r[1]
        if not code:
            import random
            new_code = f"PRJ-{random.randint(1000, 9999)}"
            cursor.execute("UPDATE projects SET invite_code = ? WHERE id = ?", (new_code, pid))
    conn.commit()
    conn.close()

def generate_unique_invite_code(conn=None) -> str:
    import random
    should_close = False
    if conn is None:
        conn = get_connection()
        should_close = True
    cursor = conn.cursor()
    while True:
        num = random.randint(1000, 9999)
        code = f"PRJ-{num}"
        cursor.execute("SELECT COUNT(*) FROM projects WHERE invite_code = ?", (code,))
        if cursor.fetchone()[0] == 0:
            if should_close:
                conn.close()
            return code

def register_user(username: str, password: str, role: str, full_name: str, email: str = "", department: str = "", college: str = "") -> tuple:
    conn = get_connection()
    cursor = conn.cursor()
    try:
        clean_uname = username.strip().lower()
        clean_email = email.strip().lower()
        clean_role = normalize_role(role)
        if clean_role not in ("student", "faculty"):
            return False, "Please select a valid account role (Student or Mentor)."

        cursor.execute("SELECT id FROM users WHERE LOWER(username) = ?", (clean_uname,))
        if cursor.fetchone():
            return False, "That username is not available. Please choose a different username."

        if clean_email:
            cursor.execute("SELECT id FROM users WHERE LOWER(email) = ?", (clean_email,))
            if cursor.fetchone():
                return False, "An account with this email already exists. Please sign in or use a different email address."

        cursor.execute(
            "INSERT INTO users (username, password_hash, role, full_name, email, department, college) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (clean_uname, hash_password(password.strip()), clean_role, full_name.strip(), clean_email, department.strip(), college.strip())
        )
        conn.commit()
        return True, "Account created successfully! Switch to the 'Sign In' tab to log in."
    except DB_INTEGRITY_ERRORS:
        return False, "This username or email is already registered."
    finally:
        conn.close()

def authenticate_user(identifier: str, password: str) -> Optional[Dict[str, Any]]:
    """Authenticates user by username or email using salted PBKDF2-HMAC-SHA256 (with legacy SHA-256 auto-upgrade)."""
    if not identifier or not password:
        return None
    clean_id = identifier.strip().lower()
    raw_pwd = password.strip()

    for attempt in range(2):
        try:
            conn = get_connection(force_fresh=(attempt > 0))
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT id, username, role, full_name, email, department, college, password_hash
                FROM users
                WHERE LOWER(username) = ? OR LOWER(email) = ?
                """,
                (clean_id, clean_id)
            )
            row = cursor.fetchone()
            if not row:
                conn.close()
                return None

            user_dict = dict(row)
            user_dict["role"] = normalize_role(user_dict.get("role"))
            stored_hash = user_dict.pop("password_hash", "")
            if not verify_password(raw_pwd, stored_hash):
                conn.close()
                return None

            # Transparently upgrade legacy SHA-256 hashes to salted PBKDF2
            if not stored_hash.startswith("pbkdf2_sha256$"):
                try:
                    cursor.execute(
                        "UPDATE users SET password_hash = ? WHERE id = ?",
                        (hash_password(raw_pwd), user_dict["id"])
                    )
                    conn.commit()
                except Exception:
                    pass

            conn.close()
            return user_dict
        except Exception:
            if attempt == 0:
                continue
            try:
                fb_conn = sqlite3.connect(DB_PATH, check_same_thread=False)
                fb_conn.row_factory = sqlite3.Row
                fb_cur = fb_conn.cursor()
                fb_cur.execute(
                    """
                    SELECT id, username, role, full_name, email, department, college, password_hash
                    FROM users
                    WHERE LOWER(username) = ? OR LOWER(email) = ?
                    """,
                    (clean_id, clean_id)
                )
                fb_row = fb_cur.fetchone()
                fb_conn.close()
                if fb_row:
                    fb_dict = dict(fb_row)
                    fb_dict["role"] = normalize_role(fb_dict.get("role"))
                    stored_hash = fb_dict.pop("password_hash", "")
                    if verify_password(raw_pwd, stored_hash):
                        return fb_dict
            except Exception:
                pass
            return None
    return None

def get_faculty_users() -> List[Dict[str, Any]]:
    """Returns list of all registered faculty/industry mentors without exposing email addresses."""
    conn = get_connection()
    cursor = conn.cursor()
    placeholders = ", ".join(["?"] * len(MENTOR_ROLE_ALIASES))
    cursor.execute(
        f"SELECT id, full_name, department, college FROM users WHERE LOWER(TRIM(role)) IN ({placeholders}) ORDER BY full_name ASC",
        tuple(sorted(MENTOR_ROLE_ALIASES)),
    )
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def save_project(user_id: int, title: str, project_idea: str, faculty_id: Optional[int], blueprint: Dict[str, Any], team_members: str = "") -> int:
    conn = get_connection()
    cursor = conn.cursor()
    invite_code = generate_unique_invite_code(conn)
    initial_status = "Under Review" if faculty_id else "Awaiting Mentor"
    cursor.execute(
        """
        INSERT INTO projects (user_id, faculty_id, title, project_idea, blueprint_json, current_phase, progress_percent, status, team_members, invite_code)
        VALUES (?, ?, ?, ?, ?, 1, 0.0, ?, ?, ?)
        """,
        (user_id, faculty_id, title, project_idea, json.dumps(blueprint), initial_status, team_members.strip() if team_members.strip() else "Student Team", invite_code)
    )
    project_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return project_id

def get_project_by_invite_code(invite_code: str) -> Optional[Dict[str, Any]]:
    code = invite_code.strip().upper()
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT p.*, u.full_name as student_name, u.department as student_dept, u.college as student_college,
               f.full_name as faculty_name, f.college as faculty_college
        FROM projects p
        JOIN users u ON p.user_id = u.id
        LEFT JOIN users f ON p.faculty_id = f.id
        WHERE UPPER(p.invite_code) = ?
    """, (code,))
    row = cursor.fetchone()
    conn.close()
    if row:
        p = dict(row)
        try:
            p["blueprint"] = json.loads(p["blueprint_json"])
        except Exception:
            p["blueprint"] = {}
        p["checklist"] = parse_checklist(p.pop("checklist_json", ""))
        return p
    return None

def link_faculty_to_project_by_code(faculty_id: int, invite_code: str) -> tuple:
    code = invite_code.strip().upper()
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, title, faculty_id FROM projects WHERE UPPER(invite_code) = ?", (code,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return False, "Invalid invite code. No project found with this code."

    pid, title, current_fac = row["id"], row["title"], row["faculty_id"]
    if current_fac == faculty_id:
        conn.close()
        return False, f"You are already connected as the mentor for '{title}'."

    cursor.execute("""
        UPDATE projects 
        SET faculty_id = ?, status = 'In Progress', updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
    """, (faculty_id, pid))
    conn.commit()
    conn.close()
    return True, f"Successfully linked as mentor for '{title}'!"

def delete_project(project_id: int, user_id: int) -> bool:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM progress_logs WHERE project_id = ?", (project_id,))
    cursor.execute("DELETE FROM chat_messages WHERE project_id = ?", (project_id,))
    cursor.execute("DELETE FROM projects WHERE id = ? AND user_id = ?", (project_id, user_id))
    affected = cursor.rowcount
    conn.commit()
    conn.close()
    return affected > 0

def update_project_faculty(project_id: int, faculty_id: int):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE projects SET faculty_id = ?, status = 'In Progress', updated_at = CURRENT_TIMESTAMP WHERE id = ?", (faculty_id, project_id))
    conn.commit()
    conn.close()

def get_student_projects(user_id: int) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT p.*, f.full_name as faculty_name, f.department as faculty_dept, f.college as faculty_college
        FROM projects p 
        LEFT JOIN users f ON p.faculty_id = f.id
        WHERE p.user_id = ? 
        ORDER BY p.updated_at DESC
    """, (user_id,))
    rows = cursor.fetchall()
    conn.close()
    projects = []
    for r in rows:
        p = dict(r)
        try:
            p["blueprint"] = json.loads(p["blueprint_json"])
        except Exception:
            p["blueprint"] = {}
        projects.append(p)
    return projects

def get_student_project_list(user_id: int) -> List[Dict[str, Any]]:
    """Ultra-fast lightweight fetch of project IDs and titles for dropdown menus without parsing heavy JSON."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, title FROM projects WHERE user_id = ? ORDER BY updated_at DESC", (user_id,))
    rows = cursor.fetchall()
    conn.close()
    return [{"id": r["id"], "title": r["title"]} for r in rows]

DEFAULT_CHECKLIST_ITEMS = [
    {"id": 1, "title": "Problem Identification & Literature Survey", "parent_id": None},
    {"id": 2, "title": "Requirement Gathering & SRS Specification", "parent_id": None},
    {"id": 3, "title": "System Architecture & UML Design", "parent_id": None},
    {"id": 4, "title": "Core Backend & AI/ML Pipeline Setup", "parent_id": None},
    {"id": 5, "title": "Frontend Integration & UI Development", "parent_id": None},
    {"id": 6, "title": "System Testing & Performance Validation", "parent_id": None},
    {"id": 7, "title": "Deployment & Containerization", "parent_id": None},
    {"id": 8, "title": "Project Documentation, PPT & Viva Voce Prep", "parent_id": None},
]

def parse_checklist(raw_json: Optional[str]) -> List[Dict[str, Any]]:
    """Parses project checklist JSON or falls back to the default 8 phases."""
    if raw_json:
        try:
            parsed = json.loads(raw_json)
            if isinstance(parsed, list) and len(parsed) > 0:
                clean: List[Dict[str, Any]] = []
                seen = set()
                for item in parsed:
                    if not isinstance(item, dict):
                        continue
                    try:
                        item_id = int(item.get("id"))
                    except (TypeError, ValueError):
                        continue
                    title = str(item.get("title") or "").strip()
                    if item_id < 1 or not title or item_id in seen:
                        continue
                    seen.add(item_id)
                    parent_raw = item.get("parent_id")
                    parent_id = int(parent_raw) if isinstance(parent_raw, (int, float, str)) and str(parent_raw).isdigit() else None
                    clean.append({"id": item_id, "title": title, "parent_id": parent_id})
                if clean:
                    return clean
        except Exception:
            pass
    return [dict(item) for item in DEFAULT_CHECKLIST_ITEMS]

def get_faculty_project_summaries(faculty_id: Optional[int] = None) -> List[Dict[str, Any]]:
    """Lightweight faculty project list that omits heavy blueprint_json blobs."""
    conn = get_connection()
    cursor = conn.cursor()
    base_cols = """
        p.id, p.user_id, p.faculty_id, p.title, p.project_idea, p.current_phase,
        p.progress_percent, p.status, p.faculty_feedback, p.supervisor_action_items,
        p.team_members, p.faculty_score, p.faculty_score_breakdown, p.sign_off_date,
        p.invite_code, p.checklist_json, p.created_at, p.updated_at,
        u.full_name as student_name, u.department as student_dept, u.college as student_college,
        f.full_name as faculty_name, f.college as faculty_college
    """
    if faculty_id:
        cursor.execute(f"""
            SELECT {base_cols}
            FROM projects p 
            JOIN users u ON p.user_id = u.id 
            LEFT JOIN users f ON p.faculty_id = f.id
            WHERE p.faculty_id = ?
            ORDER BY p.updated_at DESC
        """, (faculty_id,))
    else:
        cursor.execute(f"""
            SELECT {base_cols}
            FROM projects p 
            JOIN users u ON p.user_id = u.id 
            LEFT JOIN users f ON p.faculty_id = f.id
            ORDER BY p.updated_at DESC
        """)
    rows = cursor.fetchall()
    conn.close()
    out = []
    for r in rows:
        p = dict(r)
        p["checklist"] = parse_checklist(p.pop("checklist_json", ""))
        out.append(p)
    return out

def get_progress_logs_batch(project_ids: List[int]) -> Dict[int, List[Dict[str, Any]]]:
    """Fetches progress logs for multiple projects in a single query to avoid N+1 round-trips."""
    if not project_ids:
        return {}
    conn = get_connection()
    cursor = conn.cursor()
    placeholders = ", ".join(["?"] * len(project_ids))
    cursor.execute(
        f"SELECT * FROM progress_logs WHERE project_id IN ({placeholders}) ORDER BY week_number ASC, created_at ASC",
        tuple(project_ids)
    )
    rows = cursor.fetchall()
    conn.close()
    grouped: Dict[int, List[Dict[str, Any]]] = {pid: [] for pid in project_ids}
    for r in rows:
        item = dict(r)
        grouped.setdefault(item["project_id"], []).append(item)
    return grouped

def get_all_projects_for_faculty(faculty_id: Optional[int] = None) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    if faculty_id:
        cursor.execute("""
            SELECT p.*, u.full_name as student_name, u.department as student_dept, u.college as student_college,
                   f.full_name as faculty_name, f.college as faculty_college
            FROM projects p 
            JOIN users u ON p.user_id = u.id 
            LEFT JOIN users f ON p.faculty_id = f.id
            WHERE p.faculty_id = ?
            ORDER BY p.updated_at DESC
        """, (faculty_id,))
    else:
        cursor.execute("""
            SELECT p.*, u.full_name as student_name, u.department as student_dept, u.college as student_college,
                   f.full_name as faculty_name, f.college as faculty_college
            FROM projects p 
            JOIN users u ON p.user_id = u.id 
            LEFT JOIN users f ON p.faculty_id = f.id
            ORDER BY p.updated_at DESC
        """)
    rows = cursor.fetchall()
    conn.close()
    projects = []
    for r in rows:
        p = dict(r)
        try:
            p["blueprint"] = json.loads(p["blueprint_json"])
        except Exception:
            p["blueprint"] = {}
        projects.append(p)
    return projects

def get_project_by_id(project_id: int) -> Optional[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT p.*, u.full_name as student_name, u.department as student_dept, u.college as student_college,
               f.full_name as faculty_name, f.department as faculty_dept, f.college as faculty_college
        FROM projects p 
        JOIN users u ON p.user_id = u.id 
        LEFT JOIN users f ON p.faculty_id = f.id
        WHERE p.id = ?
    """, (project_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        p = dict(row)
        try:
            p["blueprint"] = json.loads(p["blueprint_json"])
        except Exception:
            p["blueprint"] = {}
        p["checklist"] = parse_checklist(p.pop("checklist_json", ""))
        return p
    return None

def update_project_progress(project_id: int, progress_percent: float, current_phase: int):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        UPDATE projects 
        SET progress_percent = ?, current_phase = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    """, (progress_percent, current_phase, project_id))
    conn.commit()
    conn.close()

def update_faculty_feedback(project_id: int, feedback: str, status: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        UPDATE projects 
        SET faculty_feedback = ?, status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    """, (feedback, status, project_id))
    conn.commit()
    conn.close()

def update_faculty_evaluation(
    project_id: int,
    feedback: str,
    status: str,
    action_items: str = "",
    faculty_score: Optional[int] = None,
    score_breakdown: str = "",
    grant_sign_off: bool = False
):
    conn = get_connection()
    cursor = conn.cursor()
    sign_off_stamp = datetime.now().strftime("%B %d, %Y") if grant_sign_off else None
    
    if grant_sign_off:
        cursor.execute("""
            UPDATE projects 
            SET faculty_feedback = ?, status = 'Approved', supervisor_action_items = ?,
                faculty_score = ?, faculty_score_breakdown = ?, sign_off_date = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """, (feedback, action_items, faculty_score, score_breakdown, sign_off_stamp, project_id))
    else:
        cursor.execute("""
            UPDATE projects 
            SET faculty_feedback = ?, status = ?, supervisor_action_items = ?,
                faculty_score = ?, faculty_score_breakdown = ?, sign_off_date = NULL, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        """, (feedback, status, action_items, faculty_score, score_breakdown, project_id))

    conn.commit()
    conn.close()

def update_project_team(project_id: int, team_members: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE projects SET team_members = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", (team_members.strip(), project_id))
    conn.commit()
    conn.close()

def add_progress_log(
    project_id: int,
    week_number: int,
    phase_name: str,
    tasks_completed: str,
    submitted_code: str,
    code_language: str,
    blockers: str,
    github_link: str,
    ai_feedback: str,
    code_audit: str,
    ai_score: int
):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO progress_logs (
            project_id, week_number, phase_name, tasks_completed,
            submitted_code, code_language, blockers, github_link,
            ai_feedback, code_audit, ai_score, faculty_status
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Faculty Review')
    """, (
        project_id, week_number, phase_name, tasks_completed,
        submitted_code, code_language, blockers, github_link,
        ai_feedback, code_audit, ai_score
    ))
    conn.commit()
    conn.close()

def update_progress_log_faculty_review(log_id: int, faculty_status: str, faculty_comment: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        UPDATE progress_logs 
        SET faculty_status = ?, faculty_comment = ?
        WHERE id = ?
    """, (faculty_status, faculty_comment, log_id))
    conn.commit()
    conn.close()

def _recompute_project_progress(cursor, project_id: int, checklist: List[Dict[str, Any]]) -> tuple:
    valid_ids = {item["id"] for item in checklist}
    cursor.execute("SELECT DISTINCT week_number FROM progress_logs WHERE project_id = ?", (project_id,))
    done_nums = {int(r["week_number"]) for r in cursor.fetchall()} & valid_ids
    total = len(checklist)
    progress_percent = round((len(done_nums) / float(total)) * 100.0, 1) if total > 0 else 0.0
    next_item = next((item["id"] for item in checklist if item["id"] not in done_nums), checklist[-1]["id"] if checklist else 1)
    current_phase = max(1, min(8, int(next_item))) if next_item else 1
    cursor.execute(
        """
        UPDATE projects
        SET progress_percent = ?, current_phase = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
        """,
        (progress_percent, current_phase, project_id),
    )
    return progress_percent, current_phase

def save_project_checklist(project_id: int, items: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Saves an edited or customized checklist (top-level items + sub-tasks) and recalculates progress."""
    clean_items: List[Dict[str, Any]] = []
    seen = set()
    for raw in items:
        item_id = int(raw["id"])
        title = str(raw["title"]).strip()
        if item_id < 1 or not title or item_id in seen:
            continue
        seen.add(item_id)
        parent_id = raw.get("parent_id")
        clean_parent = int(parent_id) if parent_id is not None and int(parent_id) in seen else None
        clean_items.append({"id": item_id, "title": title, "parent_id": clean_parent})

    if not clean_items:
        clean_items = [dict(x) for x in DEFAULT_CHECKLIST_ITEMS]

    conn = get_connection()
    cursor = conn.cursor()
    valid_ids = {item["id"] for item in clean_items}

    # Remove ticks for deleted items and sync renamed titles on existing ticks
    cursor.execute("SELECT id, week_number FROM progress_logs WHERE project_id = ?", (project_id,))
    existing_logs = cursor.fetchall()
    title_by_id = {item["id"]: item["title"] for item in clean_items}
    for row in existing_logs:
        wn = int(row["week_number"])
        if wn not in valid_ids:
            cursor.execute("DELETE FROM progress_logs WHERE id = ?", (row["id"],))
        else:
            cursor.execute("UPDATE progress_logs SET phase_name = ? WHERE id = ?", (title_by_id[wn], row["id"]))

    cursor.execute(
        "UPDATE projects SET checklist_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (json.dumps(clean_items), project_id),
    )
    progress_percent, current_phase = _recompute_project_progress(cursor, project_id, clean_items)
    conn.commit()
    conn.close()
    return {
        "checklist": clean_items,
        "current_phase": current_phase,
        "progress_percent": progress_percent,
        "logs": get_progress_logs(project_id),
    }

def toggle_milestone_phase(
    project_id: int,
    phase_number: int,
    phase_name: str,
    completed: bool,
    note: str = "",
    github_link: str = "",
) -> Dict[str, Any]:
    """Toggles any checklist item or sub-task and updates project completion %."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT checklist_json FROM projects WHERE id = ?", (project_id,))
    proj_row = cursor.fetchone()
    checklist = parse_checklist(proj_row["checklist_json"] if proj_row else "")

    matched_title = next((item["title"] for item in checklist if item["id"] == phase_number), phase_name)
    final_name = phase_name.strip() or matched_title
    clean_note = note.strip() or f"Completed {final_name}"
    clean_link = github_link.strip()

    if completed:
        cursor.execute(
            "SELECT id, faculty_status FROM progress_logs WHERE project_id = ? AND week_number = ?",
            (project_id, phase_number),
        )
        existing = cursor.fetchone()
        if existing:
            cur_status = existing["faculty_status"] or "Pending Verification"
            next_status = "Pending Verification" if "revision" in cur_status.lower() or "pending" in cur_status.lower() else cur_status
            cursor.execute(
                """
                UPDATE progress_logs
                SET phase_name = ?, tasks_completed = ?, github_link = ?, faculty_status = ?
                WHERE project_id = ? AND week_number = ?
                """,
                (final_name, clean_note, clean_link, next_status, project_id, phase_number),
            )
        else:
            cursor.execute(
                """
                INSERT INTO progress_logs (
                    project_id, week_number, phase_name, tasks_completed,
                    submitted_code, code_language, blockers, github_link,
                    ai_feedback, code_audit, ai_score, faculty_status
                )
                VALUES (?, ?, ?, ?, '', 'checklist', '', ?, '', '', 100, 'Pending Verification')
                """,
                (project_id, phase_number, final_name, clean_note, clean_link),
            )
    else:
        cursor.execute(
            "DELETE FROM progress_logs WHERE project_id = ? AND week_number = ?",
            (project_id, phase_number),
        )

    progress_percent, current_phase = _recompute_project_progress(cursor, project_id, checklist)
    conn.commit()
    conn.close()

    return {
        "current_phase": current_phase,
        "progress_percent": progress_percent,
        "logs": get_progress_logs(project_id),
    }

def verify_milestone_log(
    project_id: int,
    phase_number: int,
    faculty_status: str,
    faculty_comment: str = "",
) -> bool:
    """Allows the assigned mentor to verify or flag revision on a student-ticked milestone."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id FROM progress_logs WHERE project_id = ? AND week_number = ?",
        (project_id, phase_number),
    )
    if not cursor.fetchone():
        conn.close()
        return False

    cursor.execute(
        """
        UPDATE progress_logs
        SET faculty_status = ?, faculty_comment = ?
        WHERE project_id = ? AND week_number = ?
        """,
        (faculty_status, faculty_comment.strip(), project_id, phase_number),
    )
    cursor.execute(
        "UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (project_id,),
    )
    conn.commit()
    conn.close()
    return True

def get_progress_logs(project_id: int) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT * FROM progress_logs WHERE project_id = ? ORDER BY week_number ASC, created_at ASC
    """, (project_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def add_chat_message(project_id: int, user_id: int, role: str, content: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO chat_messages (project_id, user_id, role, content)
        VALUES (?, ?, ?, ?)
    """, (project_id, user_id, role, content))
    conn.commit()
    conn.close()

def get_chat_messages(project_id: int) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT * FROM chat_messages WHERE project_id = ? ORDER BY created_at ASC
    """, (project_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

# Auto initialize database on module import
init_db()
