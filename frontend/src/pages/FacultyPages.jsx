import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, KeyRound, Save } from 'lucide-react';
import { apiRequest } from '../api';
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
      setNotice(`Saved! Score: ${totalScore}/100`);
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-5 pt-4 border-t border-slate-200 mt-4">
      <div className="lg:col-span-6 space-y-3">
        <h4 className="text-sm font-bold text-slate-900">Submitted Code & AI Technical Audits</h4>
        {logs && logs.length > 0 ? (
          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {[...logs].reverse().map((l) => (
              <div key={l.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                  <span>
                    Week {l.week_number}: {l.phase_name}
                  </span>
                  <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-md">AI: {l.ai_score}/100</span>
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
          <div className="text-xs text-slate-500">No weekly code submissions yet.</div>
        )}
      </div>

      <form onSubmit={handleSave} className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900">Official University Evaluation Studio</h4>
          <span className="text-xs font-extrabold text-blue-800 bg-blue-100 px-2.5 py-1 rounded-lg">
            Total: {totalScore} / 100
          </span>
        </div>

        <div className="space-y-2 text-xs">
          {[
            { label: 'Code Implementation & Modularity', max: 35, val: mCode, set: setMCode },
            { label: 'SRS, Scope & Architecture', max: 25, val: mSrs, set: setMSrs },
            { label: 'Testing & Validation', max: 20, val: mTest, set: setMTest },
            { label: 'Viva Readiness & Documentation', max: 20, val: mViva, set: setMViva },
          ].map((r) => (
            <div key={r.label}>
              <div className="flex justify-between font-semibold text-slate-700">
                <span>{r.label}</span>
                <span>
                  {r.val} / {r.max}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={r.max}
                value={r.val}
                onChange={(e) => r.set(Number(e.target.value))}
                className="w-full accent-blue-700 cursor-pointer"
              />
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Supervisor Assessment</label>
          <textarea
            rows={2}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Assessment remarks for the team..."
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
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs py-2.5 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Saving...' : 'Save Official Review & Notify Student'}
        </button>
      </form>
    </div>
  );
}

export function FacultyTeamsPage({ user }) {
  const [projects, setProjects] = useState([]);
  const [logsByProject, setLogsByProject] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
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
  const avgProg = totalCount ? Math.round(projects.reduce((s, p) => s + Number(p.progress_percent || 0), 0) / totalCount) : 0;
  const revCount = projects.filter((p) => p.status === 'Needs Revision').length;
  const clearedCount = projects.filter((p) => p.sign_off_date).length;

  const filtered = projects.filter((p) => {
    if (filter === 'revision') return p.status === 'Needs Revision';
    if (filter === 'cleared') return Boolean(p.sign_off_date);
    if (filter === 'progress') return !p.sign_off_date && p.status !== 'Needs Revision';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Assigned Student Teams</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Supervisor: <strong>{user.full_name}</strong> ({user.department || 'Engineering'})
          </p>
        </div>

        <form onSubmit={handleJoinCode} className="flex items-center gap-2">
          <div className="relative">
            <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Link via PRJ-XXXX"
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

      {joinMsg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs text-emerald-800">{joinMsg}</div>}
      {joinErr && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2 text-xs text-red-700">{joinErr}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500">Assigned Teams</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{totalCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500">Avg Velocity</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{avgProg}%</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500">Action Required</div>
          <div className={`text-2xl font-extrabold mt-1 ${revCount > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
            {revCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500">Viva Cleared</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">{clearedCount}</div>
        </div>
      </div>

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
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading assigned teams...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No teams match the selected filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((p) => {
            const isOpen = openId === p.id;
            return (
              <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-blue-950">
                      #{p.id} - {p.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Team: <strong>{p.team_members || p.student_name}</strong> &nbsp;|&nbsp; Phase{' '}
                      {p.current_phase}/8 &nbsp;|&nbsp; Progress: {Math.round(Number(p.progress_percent || 0))}%
                      &nbsp;|&nbsp; Score: <strong>{p.faculty_score ?? 'Not graded'}/100</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={p.status} signOffDate={p.sign_off_date} />
                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? null : p.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                      Audit & Evaluate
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

export function FacultyRegistryPage() {
  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/projects?scope=all')
      .then((data) => setProjects(data.projects || []))
      .finally(() => setLoading(false));
  }, []);

  const visible = projects.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      (p.student_name || '').toLowerCase().includes(q) ||
      (p.faculty_name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-slate-900">Department Capstone Registry</h1>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects, students, mentors..."
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs w-64 focus:outline-none focus:border-blue-600"
        />
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading registry...</div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No matching projects registered.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((ap) => (
            <div key={ap.id} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-blue-950">
                  #{ap.id} - {ap.title}
                </h3>
                <StatusBadge status={ap.status} signOffDate={ap.sign_off_date} />
              </div>
              <div className="text-xs text-slate-600 mt-1.5">
                Student: <strong>{ap.student_name}</strong> &nbsp;|&nbsp; Assigned Mentor:{' '}
                <strong>{ap.faculty_name || 'None'}</strong> &nbsp;|&nbsp; Progress:{' '}
                {Math.round(Number(ap.progress_percent || 0))}% (Phase {ap.current_phase}/8)
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
