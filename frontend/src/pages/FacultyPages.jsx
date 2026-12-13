import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, KeyRound, Save, Search } from 'lucide-react';
import { apiRequest, isSameCollege } from '../api';
import StatusBadge from '../components/StatusBadge';
import MarkdownView from '../components/MarkdownView';

function EvaluationStudio({ project, logs, onSaved }) {
  const breakdown = (() => {
    try {
      return JSON.parse(project.faculty_score_breakdown || '{}');
    } catch {
      return {};
    }
  })();

  const [mCode, setMCode] = useState(breakdown.implementation ?? 30);
  const [mSrs, setMSrs] = useState(breakdown.srs ?? 22);
  const [mTest, setMTest] = useState(breakdown.testing ?? 18);
  const [mViva, setMViva] = useState(breakdown.viva ?? 18);
  const [feedback, setFeedback] = useState(project.faculty_feedback || '');
  const [actionItems, setActionItems] = useState(project.supervisor_action_items || '');
  const [status, setStatus] = useState(project.status || 'In Progress');
  const [grantSignOff, setGrantSignOff] = useState(Boolean(project.sign_off_date));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const totalScore = mCode + mSrs + mTest + mViva;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      await apiRequest(`/api/faculty/projects/${project.id}/evaluate`, {
        method: 'POST',
        body: {
          feedback,
          status,
          action_items: actionItems,
          faculty_score: totalScore,
          score_breakdown: { implementation: mCode, srs: mSrs, testing: mTest, viva: mViva },
          grant_sign_off: grantSignOff,
        },
      });
      setNotice(`Saved evaluation — ${totalScore}/100`);
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pt-4 border-t border-slate-200 mt-4 space-y-4">
      {project.project_idea && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
            Project Concept Statement
          </div>
          {project.project_idea}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Submitted Code &amp; Technical Audits
          </h4>
          {logs && logs.length > 0 ? (
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {[...logs].reverse().map((l) => (
                <div key={l.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>
                      Week {l.week_number}: {l.phase_name}
                    </span>
                    <span className="bg-slate-200 text-slate-800 px-2 py-0.5 rounded-md tabular-nums">
                      Score: {l.ai_score}/100
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{l.tasks_completed}</p>
                  {l.submitted_code && (
                    <pre className="rounded-lg bg-slate-900 text-slate-100 p-2.5 text-[11px] overflow-x-auto font-mono">
                      {l.submitted_code}
                    </pre>
                  )}
                  {l.code_audit && <MarkdownView content={l.code_audit.slice(0, 500)} />}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
              No weekly code submissions recorded yet.
            </div>
          )}
        </div>

        <form onSubmit={handleSave} className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">University Evaluation Rubric</h4>
            <span className="text-xs font-extrabold text-slate-900 bg-white border border-slate-200 px-2.5 py-1 rounded-lg tabular-nums">
              {totalScore} / 100 Marks
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Code Implementation & Modularity', max: 35, val: mCode, set: setMCode },
              { label: 'SRS, Scope & Architecture', max: 25, val: mSrs, set: setMSrs },
              { label: 'Testing & Validation', max: 20, val: mTest, set: setMTest },
              { label: 'Viva Readiness & Documentation', max: 20, val: mViva, set: setMViva },
            ].map((r) => (
              <div key={r.label}>
                <div className="flex justify-between font-semibold text-slate-700">
                  <span>{r.label}</span>
                  <span className="tabular-nums">
                    {r.val} / {r.max}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={r.max}
                  value={r.val}
                  onChange={(e) => r.set(Number(e.target.value))}
                  className="w-full accent-slate-900 cursor-pointer"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Advisor Remarks</label>
            <textarea
              rows={2}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Assessment feedback for the student team..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mandatory Action Items</label>
            <textarea
              rows={2}
              value={actionItems}
              onChange={(e) => setActionItems(e.target.value)}
              placeholder="1. Add unit test suite&#10;2. Sanitize database inputs"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              {['Approved', 'In Progress', 'Under Review', 'Needs Revision'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={grantSignOff}
                onChange={(e) => setGrantSignOff(e.target.checked)}
                className="rounded accent-emerald-600"
              />
              Grant Viva Clearance
            </label>
          </div>

          {notice && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving Evaluation...' : 'Save Review & Notify Student'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function FacultyTeamsPage({ user }) {
  const [projects, setProjects] = useState([]);
  const [logsByProject, setLogsByProject] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  const [inviteCode, setInviteCode] = useState('');
  const [joinMsg, setJoinMsg] = useState('');
  const [joinErr, setJoinErr] = useState('');

  const loadTeams = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/projects?scope=mine');
      const list = data.projects || [];
      setProjects(list);
      if (list.length > 0) {
        const ids = list.map((p) => p.id).join(',');
        const batch = await apiRequest(`/api/faculty/logs-batch?project_ids=${ids}`);
        setLogsByProject(batch.logs_by_project || {});
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeams();
  }, []);

  const handleJoinCode = async (e) => {
    e.preventDefault();
    setJoinErr('');
    setJoinMsg('');
    if (!inviteCode.trim()) return;
    try {
      const data = await apiRequest('/api/faculty/join-code', {
        method: 'POST',
        body: { invite_code: inviteCode.trim() },
      });
      setJoinMsg(data.message);
      setInviteCode('');
      loadTeams();
    } catch (err) {
      setJoinErr(err.message || 'Invalid code');
    }
  };

  const totalCount = projects.length;
  const avgProg = totalCount
    ? Math.round(projects.reduce((s, p) => s + Number(p.progress_percent || 0), 0) / totalCount)
    : 0;
  const revCount = projects.filter((p) => p.status === 'Needs Revision').length;
  const clearedCount = projects.filter((p) => p.sign_off_date).length;

  const filtered = projects.filter((p) => {
    if (filter === 'revision' && p.status !== 'Needs Revision') return false;
    if (filter === 'cleared' && !p.sign_off_date) return false;
    if (filter === 'progress' && (p.sign_off_date || p.status === 'Needs Revision')) return false;

    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      (p.student_name || '').toLowerCase().includes(q) ||
      (p.team_members || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Assigned Student Teams</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Mentor: <strong>{user.full_name}</strong> ({user.department || 'Engineering'}
            {user.college ? ` • ${user.college}` : ''})
          </p>
        </div>

        <form onSubmit={handleJoinCode} className="flex items-center gap-2">
          <div className="relative">
            <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Join code PRJ-XXXX"
              className="rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs font-mono uppercase focus:outline-none focus:border-blue-600"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3.5 py-2 cursor-pointer"
          >
            Connect
          </button>
        </form>
      </div>

      {joinMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs text-emerald-800">
          {joinMsg}
        </div>
      )}
      {joinErr && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2 text-xs text-red-700">{joinErr}</div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-[11px] font-bold uppercase text-slate-500">Assigned Teams</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">{totalCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-[11px] font-bold uppercase text-slate-500">Avg Completion</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">{avgProg}%</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-[11px] font-bold uppercase text-slate-500">Action Required</div>
          <div
            className={`text-2xl font-extrabold tabular-nums mt-1 ${
              revCount > 0 ? 'text-red-600' : 'text-emerald-600'
            }`}
          >
            {revCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-[11px] font-bold uppercase text-slate-500">Viva Cleared</div>
          <div className="text-2xl font-extrabold text-emerald-600 tabular-nums mt-1">{clearedCount}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Teams' },
            { id: 'revision', label: 'Needs Revision' },
            { id: 'cleared', label: 'Viva Cleared' },
            { id: 'progress', label: 'In Progress' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                filter === f.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title or student..."
            className="rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs w-56 focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading assigned teams...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No teams match the current filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((p) => {
            const isOpen = openId === p.id;
            return (
              <div
                key={p.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
                      <span>#{p.id} — {p.title}</span>
                      {p.student_college && user.college && !isSameCollege(p.student_college, user.college) && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          External ({p.student_college})
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Team: <strong>{p.team_members || p.student_name}</strong>
                      {p.student_college ? ` (${p.student_college})` : ''} &nbsp;•&nbsp; Phase{' '}
                      {p.current_phase}/8 &nbsp;•&nbsp; Progress:{' '}
                      <span className="tabular-nums">{Math.round(Number(p.progress_percent || 0))}%</span> &nbsp;•&nbsp;
                      Score: <strong className="tabular-nums">{p.faculty_score ?? 'Pending'}/100</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={p.status} signOffDate={p.sign_off_date} />
                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? null : p.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                      Evaluate
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <EvaluationStudio
                    project={p}
                    logs={logsByProject[String(p.id)] || []}
                    onSaved={loadTeams}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function FacultyRegistryPage({ user }) {
  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [collegeFilter, setCollegeFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/projects?scope=all')
      .then((data) => setProjects(data.projects || []))
      .finally(() => setLoading(false));
  }, []);

  const visible = projects.filter((p) => {
    if (collegeFilter === 'mine' && user?.college && !isSameCollege(p.student_college, user.college)) {
      return false;
    }
    if (
      collegeFilter === 'cross' &&
      (!p.student_college || !p.faculty_college || isSameCollege(p.student_college, p.faculty_college))
    ) {
      return false;
    }

    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      (p.student_name || '').toLowerCase().includes(q) ||
      (p.faculty_name || '').toLowerCase().includes(q) ||
      (p.student_college || '').toLowerCase().includes(q) ||
      (p.faculty_college || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Department Capstone Registry</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Registered student projects across your institution and cross-college mentorships.
          </p>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects, students, colleges..."
            className="rounded-xl border border-slate-300 bg-white pl-8 pr-3.5 py-2 text-xs w-64 focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'All Projects' },
          ...(user?.college ? [{ id: 'mine', label: `My Organization (${user.college})` }] : []),
          { id: 'cross', label: 'External / Cross-Org Mentorships' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setCollegeFilter(f.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
              collegeFilter === f.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading registry...</div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No matching projects registered.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((ap) => {
            const cross =
              ap.student_college &&
              ap.faculty_college &&
              !isSameCollege(ap.student_college, ap.faculty_college);
            return (
              <div
                key={ap.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      #{ap.id} — {ap.title}
                    </h3>
                    {cross && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Cross-College
                      </span>
                    )}
                  </div>
                  <StatusBadge status={ap.status} signOffDate={ap.sign_off_date} />
                </div>
                <div className="text-xs text-slate-600 mt-1.5">
                  Student: <strong>{ap.student_name}</strong>
                  {ap.student_college ? ` (${ap.student_college})` : ''} &nbsp;•&nbsp; Advisor:{' '}
                  <strong>{ap.faculty_name || 'Unassigned'}</strong>
                  {ap.faculty_college ? ` (${ap.faculty_college})` : ''} &nbsp;•&nbsp; Progress:{' '}
                  <span className="tabular-nums">{Math.round(Number(ap.progress_percent || 0))}%</span> (Phase{' '}
                  {ap.current_phase}/8)
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
