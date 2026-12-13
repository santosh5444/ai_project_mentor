import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Circle,
  AlertCircle,
  Pencil,
  Check,
  Copy,
  ShieldCheck,
  Users,
  Trash2,
  Layers,
  TrendingUp,
  UserCheck,
  PlusCircle,
} from 'lucide-react';
import { apiRequest, formatFacultyOption, getChecklistItems, isSameCollege, sortFacultyByCollege } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function StudentOverviewPage({
  project,
  projectNumber = 1,
  logs,
  user,
  onProjectUpdated,
  onProjectDeleted,
  onGoNew,
}) {
  const [editingTeam, setEditingTeam] = useState(false);
  const [teamDraft, setTeamDraft] = useState(project?.team_members || user.full_name);
  const [savingTeam, setSavingTeam] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [editingFaculty, setEditingFaculty] = useState(false);
  const [facultyList, setFacultyList] = useState([]);
  const [selectedFacultyId, setSelectedFacultyId] = useState('');
  const [savingFaculty, setSavingFaculty] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    setEditingTeam(false);
    setEditingFaculty(false);
    setTeamDraft(project?.team_members || user.full_name);
  }, [project?.id, project?.team_members, user.full_name]);

  if (!project) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">No active capstone project</h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Propose a new capstone project to generate your architectural blueprint, 8-phase roadmap, and mentor workspace.
        </p>
        <button
          type="button"
          onClick={onGoNew}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" /> Create New Proposal
        </button>
      </div>
    );
  }

  const createdDate = project.created_at ? String(project.created_at).slice(0, 10) : '';

  const checklist = getChecklistItems(project);
  const totalChecklist = checklist.length;
  const logByPhase = {};
  (logs || []).forEach((l) => {
    logByPhase[Number(l.week_number)] = l;
  });
  const tickedCount = checklist.filter((item) => Boolean(logByPhase[item.id])).length;
  const pct = totalChecklist > 0 ? Math.round((tickedCount / totalChecklist) * 100) : 0;
  const verifiedCount = checklist.filter(
    (item) => (logByPhase[item.id]?.faculty_status || '').toLowerCase() === 'verified'
  ).length;
  const pendingVerifyCount = checklist.filter((item) => {
    const st = (logByPhase[item.id]?.faculty_status || '').toLowerCase();
    return Boolean(logByPhase[item.id]) && st !== 'verified' && !st.includes('revision');
  }).length;
  const revisionCount = checklist.filter((item) =>
    (logByPhase[item.id]?.faculty_status || '').toLowerCase().includes('revision')
  ).length;

  const copyInviteCode = async () => {
    if (!project.invite_code) return;
    try {
      await navigator.clipboard.writeText(project.invite_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveTeam = async (e) => {
    e.preventDefault();
    if (!teamDraft.trim()) return;
    setSavingTeam(true);
    try {
      await apiRequest(`/api/projects/${project.id}/team`, {
        method: 'PATCH',
        body: { team_members: teamDraft.trim() },
      });
      setEditingTeam(false);
      await onProjectUpdated();
    } finally {
      setSavingTeam(false);
    }
  };

  const openFacultyEditor = async () => {
    if (!editingFaculty && facultyList.length === 0) {
      const data = await apiRequest('/api/faculty').catch(() => ({ faculty: [] }));
      const sorted = sortFacultyByCollege(data.faculty || [], user.college);
      setFacultyList(sorted);
      setSelectedFacultyId(project.faculty_id ? String(project.faculty_id) : sorted[0]?.id ? String(sorted[0].id) : '');
    } else if (!editingFaculty) {
      setSelectedFacultyId(project.faculty_id ? String(project.faculty_id) : facultyList[0]?.id ? String(facultyList[0].id) : '');
    }
    setEditingFaculty((v) => !v);
  };

  const handleSaveFaculty = async (e) => {
    e.preventDefault();
    if (!selectedFacultyId) return;
    setSavingFaculty(true);
    try {
      await apiRequest(`/api/projects/${project.id}/faculty`, {
        method: 'PATCH',
        body: { faculty_id: Number(selectedFacultyId) },
      });
      setEditingFaculty(false);
      await onProjectUpdated();
    } finally {
      setSavingFaculty(false);
    }
  };

  const handleDeleteProject = async () => {
    setDeleting(true);
    try {
      await apiRequest(`/api/projects/${project.id}`, { method: 'DELETE' });
      onProjectDeleted(project.id);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Project Header */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 sm:p-7 shadow-sm border border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                Project #{projectNumber} • Registered {createdDate}
              </span>
              {project.invite_code && (
                <button
                  type="button"
                  onClick={copyInviteCode}
                  className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1 rounded-full text-[11px] font-mono font-semibold text-blue-200 transition cursor-pointer"
                  title="Share invite code with your Project Mentor"
                >
                  Invite Code: {project.invite_code}
                  {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                </button>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{project.title}</h1>
            <p className="text-sm text-slate-300 leading-relaxed">{project.project_idea}</p>
          </div>

          <div className="flex flex-col items-end gap-3 shrink-0">
            <div className="bg-white/10 border border-white/15 rounded-xl px-5 py-3 text-center min-w-[130px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Completion</div>
              <div className="text-3xl font-extrabold tabular-nums mt-0.5">{pct}%</div>
            </div>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-red-300 transition cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Delete Project
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteProject}
                  className="rounded-lg bg-red-600 hover:bg-red-700 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 h-2 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
          />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Current Phase</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">Phase {project.current_phase}/8</div>
          <div className="text-xs text-slate-500 mt-0.5">Academic Roadmap</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Milestone Velocity</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">{pct}%</div>
          <div className="text-xs text-emerald-600 font-semibold mt-0.5">
            {verifiedCount}/{totalChecklist} verified • {tickedCount}/{totalChecklist} ticked
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Project Mentor</span>
            <button
              type="button"
              onClick={openFacultyEditor}
              className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
            >
              {editingFaculty ? 'Close' : project.faculty_name ? 'Change' : 'Assign'}
            </button>
          </div>
          <div className="text-base font-bold text-slate-900 truncate">
            {project.faculty_name || 'Self-Guided'}
          </div>
          <div className="text-xs text-slate-500 mt-0.5 truncate">
            {project.faculty_dept || (project.faculty_name ? 'Project Mentor' : 'No mentor linked yet — assign anytime')}
            {project.faculty_college ? ` • ${project.faculty_college}` : ''}
          </div>
          {project.faculty_college &&
            project.student_college &&
            !isSameCollege(project.faculty_college, project.student_college) && (
              <span className="inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                External / Industry Mentor
              </span>
            )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Review Status</span>
            <UserCheck className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-1">
            <StatusBadge status={project.status} signOffDate={project.sign_off_date} />
          </div>
          <div className="text-xs text-slate-500 mt-2">Department Standing</div>
        </div>
      </div>

      {/* Inline Faculty Reassignment Drawer */}
      {editingFaculty && (
        <form
          onSubmit={handleSaveFaculty}
          className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shadow-xs"
        >
          <div className="text-xs font-bold text-slate-700 shrink-0">Assign Project Mentor:</div>
          <select
            value={selectedFacultyId}
            onChange={(e) => setSelectedFacultyId(e.target.value)}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
          >
            {facultyList.map((f) => (
              <option key={f.id} value={f.id}>
                {formatFacultyOption(f, user.college)}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={savingFaculty || !selectedFacultyId}
            className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 cursor-pointer disabled:opacity-60"
          >
            {savingFaculty ? 'Updating...' : 'Update Mentor'}
          </button>
        </form>
      )}

      {/* Mentor Verification & Directives */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3.5">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Mentor Verification &amp; Directives
          </h2>

          {project.sign_off_date ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-900 font-medium">
              Official Viva Voce Clearance granted on <strong>{project.sign_off_date}</strong> by{' '}
              {project.faculty_name || 'Project Mentor'}.
            </div>
          ) : project.status === 'Needs Revision' ? (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-900 font-medium">
              Revision requested by your mentor. Please resolve the action items listed below before your next review.
            </div>
          ) : !project.faculty_name ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs sm:text-sm text-slate-700">
              <strong>Self-Guided Mode:</strong> Tracking your own milestones and progress. Click{' '}
              <strong>Assign</strong> on the Project Mentor card above or share invite code{' '}
              <strong className="font-mono">{project.invite_code}</strong> anytime to connect a guide later.
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs sm:text-sm text-slate-700">
              Assigned Mentor: <strong className="text-slate-900">{project.faculty_name}</strong>
              {project.faculty_dept ? ` • ${project.faculty_dept}` : ''}
            </div>
          )}

          {project.faculty_feedback && (
            <div className="border-l-4 border-blue-600 bg-slate-50 rounded-r-xl p-3.5 text-sm text-slate-700">
              <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">Mentor Remarks</div>
              {project.faculty_feedback}
            </div>
          )}

          <div>
            <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">Required Action Items</div>
            {project.supervisor_action_items ? (
              <p className="text-sm text-slate-700 whitespace-pre-line">{project.supervisor_action_items}</p>
            ) : (
              <p className="text-xs text-slate-500">No action items assigned yet.</p>
            )}
          </div>
        </div>

        <div
          className={`rounded-2xl p-5 flex flex-col justify-between shadow-[0_1px_2px_rgba(15,23,42,0.03)] border ${
            project.sign_off_date || (totalChecklist > 0 && verifiedCount === totalChecklist)
              ? 'bg-emerald-50/60 border-emerald-200'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-center">
            <ShieldCheck
              className={`w-7 h-7 mx-auto mb-1.5 ${
                project.sign_off_date || verifiedCount > 0 ? 'text-emerald-600' : 'text-slate-400'
              }`}
            />
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Mentor Verification
            </div>
            <div className="text-3xl font-extrabold text-slate-900 tabular-nums mt-1">
              {verifiedCount} <span className="text-base font-semibold text-slate-500">/ {totalChecklist} Verified</span>
            </div>
          </div>

          <div className="space-y-2 mt-4 pt-3 border-t border-slate-200/80 text-xs">
            <div className="flex justify-between font-semibold text-slate-700">
              <span>Ticked by Student</span>
              <span className="tabular-nums">{tickedCount} / {totalChecklist}</span>
            </div>
            <div className="flex justify-between font-semibold text-amber-700">
              <span>Pending Verification</span>
              <span className="tabular-nums">{pendingVerifyCount}</span>
            </div>
            {revisionCount > 0 && (
              <div className="flex justify-between font-semibold text-red-700">
                <span>Needs Revision</span>
                <span className="tabular-nums">{revisionCount}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Capstone Team Members */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-600" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Capstone Team Roster</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setTeamDraft(project.team_members || user.full_name);
              setEditingTeam((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" /> {editingTeam ? 'Cancel' : 'Edit Team'}
          </button>
        </div>

        <div className="mt-2.5 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
          {project.team_members || user.full_name}
        </div>

        {editingTeam && (
          <form onSubmit={handleSaveTeam} className="mt-3 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={teamDraft}
              onChange={(e) => setTeamDraft(e.target.value)}
              placeholder="e.g. Aarav Sharma (21CS045), Sneha Reddy (21CS052)"
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={savingTeam}
              className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 cursor-pointer disabled:opacity-60"
            >
              {savingTeam ? 'Saving...' : 'Save Roster'}
            </button>
          </form>
        )}
      </div>

      {/* Execution Roadmap */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
          Checklist Execution &amp; Verification Status
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {checklist.map((item, idx) => {
            const log = logByPhase[item.id];
            const st = (log?.faculty_status || '').toLowerCase();
            const isVerified = Boolean(log) && st === 'verified';
            const isRevision = Boolean(log) && st.includes('revision');
            const isPending = Boolean(log) && !isVerified && !isRevision;

            return (
              <div
                key={item.id}
                className={`rounded-xl p-3.5 border transition ${
                  isVerified
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : isRevision
                    ? 'bg-red-50/60 border-red-200'
                    : isPending
                    ? 'bg-amber-50/60 border-amber-200'
                    : 'bg-slate-50 border-slate-200 opacity-85'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                      isVerified
                        ? 'bg-emerald-100 text-emerald-800'
                        : isRevision
                        ? 'bg-red-100 text-red-800'
                        : isPending
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {item.parent_id ? 'SUB-TASK' : `STEP ${idx + 1}`}
                  </span>
                  {isVerified ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                    </span>
                  ) : isRevision ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700">
                      <AlertCircle className="w-3.5 h-3.5" /> Revision
                    </span>
                  ) : isPending ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800">
                      <Clock className="w-3.5 h-3.5" /> Pending
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Circle className="w-3 h-3" /> Upcoming
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-slate-800 leading-snug">{item.title}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
