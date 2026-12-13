const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

const TOKEN_KEY = 'aapm_auth_token';

// Per-tab sessionStorage keeps separate tabs (e.g. Mentor in tab 1, Student in tab 2)
// isolated across refreshes without overwriting each other's login.
export function getStoredToken() {
  return sessionStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  localStorage.removeItem(TOKEN_KEY);
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, { method = 'GET', body = null, token = null } = {}) {
  const authToken = token ?? getStoredToken();
  const headers = {};
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = data.detail;
    } catch {
      // ignore non-JSON error
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

async function extractErrorDetail(res) {
  let msg = `Export failed (${res.status})`;
  try {
    const data = await res.json();
    if (data?.detail) msg = data.detail;
  } catch {
    // ignore non-JSON body
  }
  return msg;
}

export async function downloadProjectExport(projectId, fmt, filename) {
  const authToken = getStoredToken();
  const res = await fetch(`${API_BASE}/api/projects/${projectId}/export/${fmt}`, {
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
  });
  if (!res.ok) {
    throw new Error(await extractErrorDetail(res));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function fetchProjectExportText(projectId, fmt) {
  const authToken = getStoredToken();
  const res = await fetch(`${API_BASE}/api/projects/${projectId}/export/${fmt}`, {
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
  });
  if (!res.ok) {
    throw new Error(await extractErrorDetail(res));
  }
  return res.text();
}

export function isSameCollege(a, b) {
  const ca = (a || '').trim().toLowerCase();
  const cb = (b || '').trim().toLowerCase();
  return Boolean(ca && cb && ca === cb);
}

export function sortFacultyByCollege(list = [], studentCollege = '') {
  return [...list].sort((a, b) => {
    const aSame = isSameCollege(a.college, studentCollege) ? 0 : 1;
    const bSame = isSameCollege(b.college, studentCollege) ? 0 : 1;
    if (aSame !== bSame) return aSame - bSame;
    return (a.full_name || '').localeCompare(b.full_name || '');
  });
}

export function formatFacultyOption(f, studentCollege = '') {
  const col = (f.college || '').trim();
  const tag = col
    ? isSameCollege(col, studentCollege)
      ? `${col} • Same Institution`
      : `${col} • External / Industry`
    : 'External / Industry';
  return `${f.full_name} — ${f.department || 'Engineering'} (${tag})`;
}

export function buildProjectNumberMap(projects = []) {
  const sorted = [...projects].sort((a, b) => Number(a.id) - Number(b.id));
  const map = {};
  sorted.forEach((p, idx) => {
    map[p.id] = idx + 1;
  });
  return map;
}

export const PHASES = [
  { number: 1, name: 'Phase 1: Problem Identification & Literature Survey' },
  { number: 2, name: 'Phase 2: Requirement Gathering & SRS Specification' },
  { number: 3, name: 'Phase 3: System Architecture & UML Design' },
  { number: 4, name: 'Phase 4: Core Backend & AI/ML Pipeline Setup' },
  { number: 5, name: 'Phase 5: Frontend Integration & UI Development' },
  { number: 6, name: 'Phase 6: System Testing & Performance Validation' },
  { number: 7, name: 'Phase 7: Deployment & Containerization' },
  { number: 8, name: 'Phase 8: Project Documentation, PPT & Viva Voce Prep' },
];

export function getChecklistItems(project) {
  if (Array.isArray(project?.checklist) && project.checklist.length > 0) {
    return project.checklist;
  }
  return PHASES.map((p) => ({
    id: p.number,
    title: p.name.split(': ').slice(1).join(': '),
    parent_id: null,
  }));
}
