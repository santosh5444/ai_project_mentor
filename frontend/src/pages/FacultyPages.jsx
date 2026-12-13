import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  CornerDownRight,
  Download,
  KeyRound,
  Link2,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
} from 'lucide-react';
import { apiRequest, buildProjectNumberMap, downloadProjectExport, getChecklistItems, isSameCollege } from '../api';
import StatusBadge from '../components/StatusBadge';

function EvaluationStudio({ project, logs, onLogsUpdated, onProjectUpdated }) {
  const [feedback, setFeedback] = useState(project.faculty_feedback || '');
  const [actionItems, setActionItems] = useState(project.supervisor_action_items || '');
  const [status, setStatus] = useState(project.status || 'In Progress');
  const [grantSignOff, setGrantSignOff] = useState(Boolean(project.sign_off_date));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const [phaseComments, setPhaseComments] = useState({});
  const [verifyErr, setVerifyErr] = useState('');

  useEffect(() => {
    setFeedback(project.faculty_feedback || '');
    setActionItems(project.supervisor_action_items || '');
    setStatus(project.status || 'In Progress');
    setGrantSignOff(Boolean(project.sign_off_date));
  }, [project.id, project.faculty_feedback, project.supervisor_action_items, project.status, project.sign_off_date]);

  const logByPhase = {};
  (logs || []).forEach((l) => {
    logByPhase[Number(l.week_number)] = l;
  });

  const handleVerifyPhase = async (phaseNumber, nextStatus) => {
    setVerifyErr('');
    const prevLogs = logs || [];
    const comment = phaseComments[phaseNumber] ?? logByPhase[phaseNumber]?.faculty_comment ?? '';

    // Optimistic instant update (0ms lag, zero card collapse or page spinner)
    const optimisticLogs = prevLogs.map((l) =>
      Number(l.week_number) === phaseNumber
        ? { ...l, faculty_status: nextStatus, faculty_comment: comment }
        : l
    );
    onLogsUpdated(project.id, optimisticLogs);

    try {
      const data = await apiRequest(`/api/faculty/projects/${project.id}/verify-milestone`, {
        method: 'POST',
        body: {
          phase_number: phaseNumber,
          status: nextStatus,
          comment,
        },
      });
      if (data?.logs) {
        onLogsUpdated(project.id, data.logs);
      }
    } catch (err) {
      onLogsUpdated(project.id, prevLogs);
      setVerifyErr(err.message || 'Failed to update milestone verification.');
    }
  };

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
          faculty_score: null,
          score_breakdown: {},
          grant_sign_off: grantSignOff,
        },
      });
      const signStamp = grantSignOff
        ? project.sign_off_date ||
          new Date().toLocaleDateString('en-US', { month: 'long', day: '2-digit', year: 'numeric' })
        : null;
      onProjectUpdated(project.id, {
        faculty_feedback: feedback,
        supervisor_action_items: actionItems,
        status: grantSignOff ? 'Approved' : status,
        sign_off_date: signStamp,
      });
      setNotice('Saved mentor review and notified student.');
    } catch (err) {
      setVerifyErr(err.message || 'Failed to save review.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pt-4 border-t border-slate-200 mt-4 space-y-4">
      {project.project_idea && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Project Concept Statement
            </div>
            <button
              type="button"
              onClick={() =>
                downloadProjectExport(
                  project.id,
                  'docx',
                  `${project.title.replace(/\s+/g, '_')}_Report.docx`
                ).catch((err) => setVerifyErr(err.message || 'Export failed'))
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 cursor-pointer"
            >
              <Download className="w-3 h-3" /> Blueprint Report (.docx)
            </button>
          </div>
          <p>{project.project_idea}</p>
        </div>
      )}

      {verifyErr && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">{verifyErr}</div>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Student Ticked Milestones for Verification */}
        <div className="lg:col-span-7 space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Student Progress Checklist &amp; Verification
          </h4>

          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
            {(() => {
              const checklist = getChecklistItems(project);
              const topItems = checklist.filter((i) => !i.parent_id);
              return checklist.map((item) => {
                const isSub = Boolean(item.parent_id);
                const log = logByPhase[item.id];
                const isTicked = Boolean(log);
                const fStatus = log?.faculty_status || 'Pending Verification';
                const isVerified = isTicked && fStatus.toLowerCase() === 'verified';
                const isRevision = isTicked && fStatus.toLowerCase().includes('revision');
                const topIdx = !isSub ? topItems.findIndex((t) => t.id === item.id) + 1 : null;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 space-y-2 transition ${
                      isSub ? 'ml-4 sm:ml-6 border-l-4 border-l-slate-300' : ''
                    } ${
                      isVerified
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : isRevision
                        ? 'bg-red-50/50 border-red-200'
                        : isTicked
                        ? 'bg-amber-50/40 border-amber-200'
                        : 'bg-slate-50 border-slate-200 opacity-70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {isVerified ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : isTicked ? (
                          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="text-xs font-bold text-slate-900 leading-snug">
                          {isSub ? (
                            <span className="text-[10px] font-bold uppercase text-slate-400 inline-flex items-center gap-0.5 mr-1.5">
                              <CornerDownRight className="w-3 h-3" /> Sub-task:
                            </span>
                          ) : (
                            <span className="text-slate-500 mr-1.5">Step {topIdx}:</span>
                          )}
                          {item.title}
                        </span>
                      </div>
                      <StatusBadge status={isTicked ? fStatus : 'Not Started'} />
                    </div>

                    {isTicked && (
                      <div className="space-y-2 pl-6">
                        {log.tasks_completed && log.tasks_completed !== `Completed ${item.title}` && (
                          <p className="text-xs text-slate-700">{log.tasks_completed}</p>
                        )}
                        {log.github_link && (
                          <a
                            href={log.github_link}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                          >
                            <Link2 className="w-3.5 h-3.5" /> {log.github_link}
                          </a>
                        )}

                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            type="text"
                            value={phaseComments[item.id] ?? log.faculty_comment ?? ''}
                            onChange={(e) =>
                              setPhaseComments((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            placeholder="Optional verification note..."
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-600"
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleVerifyPhase(item.id, 'Verified')}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold active:scale-95 transition cursor-pointer ${
                                isVerified
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isVerified ? 'Verified' : 'Verify'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVerifyPhase(item.id, 'Needs Revision')}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold active:scale-95 transition cursor-pointer ${
                                isRevision
                                  ? 'bg-red-600 text-white'
                                  : 'bg-white text-red-700 border border-red-200 hover:bg-red-50'
                              }`}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Revision
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>
        </div>

        {/* Overall Mentor Verification & Sign-Off */}
        <form onSubmit={handleSave} className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 h-fit">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Mentor Review &amp; Viva Clearance
          </h4>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mentor Remarks</label>
            <textarea
              rows={3}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Verification notes or feedback for the student team..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Action Items (Optional)</label>
            <textarea
              rows={2}
              value={actionItems}
              onChange={(e) => setActionItems(e.target.value)}
              placeholder="Any follow-up items before final clearance..."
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
            {saving ? 'Saving Review...' : 'Save Review & Notify Student'}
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

  const loadTeams = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest('/api/projects?scope=mine');
      const list = data.projects || [];
      setProjects(list);
      if (list.length > 0) {
        const ids = list.map((p) => p.id).join(',');
        const batch = await apiRequest(`/api/faculty/logs-batch?project_ids=${ids}`);
        setLogsByProject(batch.logs_by_project || {});
      } else {
        setLogsByProject({});
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadTeams(false);
  }, []);

  const handleLogsUpdated = (projectId, nextLogs) => {
    setLogsByProject((prev) => ({
      ...prev,
      [String(projectId)]: nextLogs,
    }));
  };

  const handleProjectUpdated = (projectId, patch) => {
    setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, ...patch } : p)));
  };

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
      await loadTeams(true);
    } catch (err) {
      setJoinErr(err.message || 'Invalid code');
    }
  };

  const totalCount = projects.length;
  const projectNumbers = buildProjectNumberMap(projects);
  const getProjectPct = (p) => {
    const cl = getChecklistItems(p);
    const validIds = new Set(cl.map((i) => i.id));
    const pLogs = logsByProject[String(p.id)] || [];
    const ticked = pLogs.filter((l) => validIds.has(Number(l.week_number))).length;
    return cl.length > 0 ? Math.round((ticked / cl.length) * 100) : 0;
  };
  const avgProg = totalCount
    ? Math.round(projects.reduce((s, p) => s + getProjectPct(p), 0) / totalCount)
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

        <div className="flex flex-wrap items-center gap-2">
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
          <button
            type="button"
            onClick={() => loadTeams(true)}
            title="Sync latest student checklist updates"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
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
          {projects.length === 0
            ? 'No projects are allotted to you yet. Ask your student to select you as their Project Mentor, or enter their join code (PRJ-XXXX) above to link a team.'
            : 'No allotted teams match the current filter.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((p) => {
            const isOpen = openId === p.id;
            const pChecklist = getChecklistItems(p);
            const pLogs = logsByProject[String(p.id)] || [];
            const validIds = new Set(pChecklist.map((i) => i.id));
            const verifiedCount = pLogs.filter(
              (l) => validIds.has(Number(l.week_number)) && (l.faculty_status || '').toLowerCase() === 'verified'
            ).length;

            return (
              <div
                key={p.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
                      <span>
                        #{projectNumbers[p.id] || 1} — {p.title}
                      </span>
                      {p.student_college && user.college && !isSameCollege(p.student_college, user.college) && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          External ({p.student_college})
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Team: <strong>{p.team_members || p.student_name}</strong>
                      {p.student_college ? ` (${p.student_college})` : ''} &nbsp;•&nbsp; Progress:{' '}
                      <span className="tabular-nums font-semibold">{getProjectPct(p)}%</span>{' '}
                      &nbsp;•&nbsp; Verified:{' '}
                      <strong className="tabular-nums text-emerald-700">
                        {verifiedCount}/{pChecklist.length}
                      </strong>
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
                      Verify Progress
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <EvaluationStudio
                    project={p}
                    logs={pLogs}
                    onLogsUpdated={handleLogsUpdated}
                    onProjectUpdated={handleProjectUpdated}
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
