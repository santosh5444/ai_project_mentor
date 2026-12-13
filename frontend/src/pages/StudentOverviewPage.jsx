import { useState } from 'react';
import { CheckCircle2, Clock, Circle, Pencil, Check, Copy, Award, Users } from 'lucide-react';
import { PHASES, apiRequest } from '../api';
import StatusBadge from '../components/StatusBadge';
import VelocityChart from '../components/VelocityChart';

export default function StudentOverviewPage({ project, logs, user, onProjectUpdated }) {
  const [editingTeam, setEditingTeam] = useState(false);
  const [teamDraft, setTeamDraft] = useState(project?.team_members || user.full_name);
  const [savingTeam, setSavingTeam] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  if (!project) {
    return (
      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6 text-sm text-blue-800 font-medium">
        No project active. Click <strong>New Project Proposal</strong> in the sidebar to launch your first capstone!
      </div>
    );
  }

  const createdDate = project.created_at ? String(project.created_at).slice(0, 10) : '';
  const pct = Math.round(Number(project.progress_percent || 0));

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
      onProjectUpdated();
    } finally {
      setSavingTeam(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-blue-600 text-white p-6 sm:p-7 shadow-lg border border-white/15">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 bg-white/15 border border-white/25 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider">
                Capstone Project #{project.id} • Registered {createdDate}
              </span>
              {project.invite_code && (
                <button
                  type="button"
                  onClick={copyInviteCode}
                  className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-1 rounded-full text-[11px] font-mono font-bold transition cursor-pointer"
                  title="Copy Faculty Invite Code"
                >
                  Code: {project.invite_code}
                  {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                </button>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{project.title}</h1>
            <p className="text-sm text-blue-100/90 leading-relaxed">{project.project_idea}</p>
          </div>

          <div className="bg-white/12 border border-white/20 rounded-xl px-5 py-3 text-center shrink-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-blue-100">Milestone Progress</div>
            <div className="text-3xl font-extrabold mt-0.5">{pct}%</div>
          </div>
        </div>

        <div className="mt-5 h-2.5 w-full rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
          />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Current Milestone</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">Phase {project.current_phase}/8</div>
          <div className="text-xs text-slate-500 mt-0.5">Academic Roadmap</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Completion</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{pct}%</div>
          <div className="text-xs text-emerald-600 font-semibold mt-0.5">On Track</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Assigned Faculty</div>
          <div className="text-base font-bold text-blue-900 mt-2 truncate">
            {project.faculty_name || 'Unassigned'}
          </div>
          <div className="text-xs text-slate-500 mt-0.5 truncate">
            {project.faculty_dept || 'Department Guide'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center shadow-xs flex flex-col items-center justify-center">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">Review Status</div>
          <StatusBadge status={project.status} signOffDate={project.sign_off_date} />
          <div className="text-xs text-slate-500 mt-1.5">University Standing</div>
        </div>
      </div>

      {/* Faculty Guidance & Official Score */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-base font-bold text-slate-900">Faculty Guide Guidance & Evaluation</h2>

          {project.sign_off_date ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium">
              Official Viva Voce Clearance granted on <strong>{project.sign_off_date}</strong> by{' '}
              {project.faculty_name || 'Faculty Supervisor'}.
            </div>
          ) : project.status === 'Needs Revision' ? (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 font-medium">
              Code revision requested by supervisor. Please address the required action items below.
            </div>
          ) : (
            <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-900">
              Project Guide: <strong>{project.faculty_name || 'Awaiting Mentor'}</strong>{' '}
              {project.faculty_dept ? `(${project.faculty_dept})` : ''}
            </div>
          )}

          {project.faculty_feedback && (
            <div className="border-l-4 border-blue-600 bg-slate-50 rounded-r-xl p-3 text-sm text-slate-700">
              <div className="text-xs font-bold uppercase text-slate-500 mb-1">Supervisor Remarks</div>
              {project.faculty_feedback}
            </div>
          )}

          <div>
            <div className="text-xs font-bold uppercase text-slate-500 mb-1">Required Action Items</div>
            {project.supervisor_action_items ? (
              <p className="text-sm text-slate-700 whitespace-pre-line">{project.supervisor_action_items}</p>
            ) : (
              <p className="text-xs text-slate-500">No specific action items assigned by your guide yet.</p>
            )}
          </div>
        </div>

        <div
          className={`rounded-2xl p-5 flex flex-col items-center justify-center text-center shadow-xs border ${
            project.faculty_score
              ? 'bg-emerald-50 border-emerald-300'
              : 'bg-white border-slate-200'
          }`}
        >
          <Award className={`w-8 h-8 mb-2 ${project.faculty_score ? 'text-emerald-600' : 'text-slate-400'}`} />
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Official University Internal Score
          </div>
          {project.faculty_score ? (
            <>
              <div className="text-4xl font-extrabold text-emerald-700 mt-2">{project.faculty_score} / 100</div>
              <div className="text-xs text-emerald-700 mt-1">
                Graded by {project.faculty_name || 'Guide'}
              </div>
            </>
          ) : (
            <div className="text-sm font-semibold text-slate-500 mt-2">Pending Supervisor Grading</div>
          )}
        </div>
      </div>

      {/* Capstone Team Members */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-bold text-slate-900">Capstone Project Team</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setTeamDraft(project.team_members || user.full_name);
              setEditingTeam((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" /> {editingTeam ? 'Cancel' : 'Edit Team Roster'}
          </button>
        </div>

        <div className="mt-2 text-sm text-slate-700 font-mono bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2">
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
              className="rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold px-4 py-2 cursor-pointer disabled:opacity-60"
            >
              {savingTeam ? 'Saving...' : 'Save Team'}
            </button>
          </form>
        )}
      </div>

      {/* Velocity Chart */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 mb-3">Milestone Performance Velocity</h2>
        <VelocityChart logs={logs} currentPhase={project.current_phase} />
      </div>

      {/* 8-Phase Visual Roadmap */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 mb-3">8-Phase Academic Execution Roadmap</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PHASES.map(({ number, name }) => {
            const cleanName = name.split(': ').slice(1).join(': ');
            const isDone = number < project.current_phase;
            const isActive = number === project.current_phase;

            return (
              <div
                key={number}
                className={`rounded-xl p-3.5 border transition ${
                  isDone
                    ? 'bg-emerald-50/80 border-emerald-200'
                    : isActive
                    ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-500/15'
                    : 'bg-slate-50 border-slate-200 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md ${
                      isDone
                        ? 'bg-emerald-100 text-emerald-800'
                        : isActive
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    PHASE {number}
                  </span>
                  {isDone ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                    </span>
                  ) : isActive ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-700">
                      <Clock className="w-3.5 h-3.5" /> Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <Circle className="w-3 h-3" /> Upcoming
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-slate-800 leading-snug">{cleanName}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
