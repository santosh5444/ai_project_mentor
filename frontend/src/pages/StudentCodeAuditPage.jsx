import { useState } from 'react';
import { Check, CheckCircle2, Clock, AlertCircle, Link2, MessageSquare, ChevronDown, ChevronRight } from 'lucide-react';
import { PHASES, apiRequest } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function StudentCodeAuditPage({ project, logs, onAuditSaved }) {
  const [busyPhase, setBusyPhase] = useState(null);
  const [openNotePhase, setOpenNotePhase] = useState(null);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [linkDrafts, setLinkDrafts] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (!project) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Please select or create a project first.
      </div>
    );
  }

  const logByPhase = {};
  (logs || []).forEach((l) => {
    logByPhase[Number(l.week_number)] = l;
  });

  const tickedCount = PHASES.filter((p) => Boolean(logByPhase[p.number])).length;
  const verifiedCount = PHASES.filter(
    (p) => (logByPhase[p.number]?.faculty_status || '').toLowerCase() === 'verified'
  ).length;
  const pct = Math.round(Number(project.progress_percent ?? (tickedCount / 8) * 100));

  const saveMilestone = async (phase, completed, customNote, customLink) => {
    setError('');
    setNotice('');
    setBusyPhase(phase.number);
    try {
      const existing = logByPhase[phase.number];
      const data = await apiRequest(`/api/projects/${project.id}/milestones`, {
        method: 'POST',
        body: {
          phase_number: phase.number,
          phase_name: phase.name,
          completed,
          note: customNote !== undefined ? customNote : noteDrafts[phase.number] ?? existing?.tasks_completed ?? '',
          github_link:
            customLink !== undefined ? customLink : linkDrafts[phase.number] ?? existing?.github_link ?? '',
        },
      });
      onAuditSaved(data.logs, data.current_phase, data.progress_percent);
      setNotice(
        completed
          ? `Phase ${phase.number} marked completed (${Math.round(data.progress_percent)}% overall).`
          : `Phase ${phase.number} unchecked (${Math.round(data.progress_percent)}% overall).`
      );
    } catch (err) {
      setError(err.message || 'Failed to update milestone.');
    } finally {
      setBusyPhase(null);
    }
  };

  const toggleNotesDrawer = (phase) => {
    const existing = logByPhase[phase.number];
    if (openNotePhase === phase.number) {
      setOpenNotePhase(null);
      return;
    }
    setNoteDrafts((prev) => ({
      ...prev,
      [phase.number]: prev[phase.number] ?? existing?.tasks_completed ?? '',
    }));
    setLinkDrafts((prev) => ({
      ...prev,
      [phase.number]: prev[phase.number] ?? existing?.github_link ?? '',
    }));
    setOpenNotePhase(phase.number);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Project Progress Checklist</h1>
          <p className="text-sm text-slate-500 mt-1">
            Tick off each phase as you finish it. Your mentor will verify your progress and leave remarks.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-right">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Progress</div>
            <div className="text-lg font-extrabold text-slate-900 tabular-nums">
              {tickedCount}/8 Ticked ({pct}%)
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200" />
          <div className="text-right">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Verified</div>
            <div className="text-lg font-extrabold text-emerald-600 tabular-nums">{verifiedCount}/8</div>
          </div>
        </div>
      </div>

      {/* Clean Progress Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-2">
          <span>Overall Completion</span>
          <span className="tabular-nums font-bold text-slate-900">{pct}%</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700 font-medium">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-800 font-semibold">
          {notice}
        </div>
      )}

      {/* 8-Phase Interactive Checklist */}
      <div className="space-y-3">
        {PHASES.map((phase) => {
          const log = logByPhase[phase.number];
          const isChecked = Boolean(log);
          const status = log?.faculty_status || 'Pending Verification';
          const isVerified = isChecked && status.toLowerCase() === 'verified';
          const isRevision = isChecked && status.toLowerCase().includes('revision');
          const cleanTitle = phase.name.split(': ').slice(1).join(': ');
          const isBusy = busyPhase === phase.number;
          const isNoteOpen = openNotePhase === phase.number;

          return (
            <div
              key={phase.number}
              className={`rounded-2xl border bg-white p-4 sm:p-5 transition shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                isVerified
                  ? 'border-emerald-200 bg-emerald-50/20'
                  : isRevision
                  ? 'border-red-200 bg-red-50/20'
                  : isChecked
                  ? 'border-amber-200'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => saveMilestone(phase, !isChecked)}
                    aria-label={isChecked ? `Uncheck Phase ${phase.number}` : `Mark Phase ${phase.number} completed`}
                    className={`mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition cursor-pointer disabled:opacity-50 ${
                      isVerified
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : isChecked
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-300 hover:border-slate-500 text-transparent'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                        Phase {phase.number}
                      </span>
                      <h3
                        className={`text-sm sm:text-base font-bold ${
                          isChecked ? 'text-slate-900' : 'text-slate-700'
                        }`}
                      >
                        {cleanTitle}
                      </h3>
                    </div>

                    {isChecked && log.tasks_completed && log.tasks_completed !== `Completed ${phase.name}` && (
                      <p className="text-xs text-slate-600 mt-1">{log.tasks_completed}</p>
                    )}

                    {isChecked && log.github_link && (
                      <a
                        href={log.github_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline mt-1"
                      >
                        <Link2 className="w-3.5 h-3.5" /> {log.github_link}
                      </a>
                    )}

                    {isChecked && log.faculty_comment && (
                      <div
                        className={`mt-2 rounded-xl px-3 py-2 text-xs flex items-start gap-2 border ${
                          isRevision
                            ? 'bg-red-50 border-red-200 text-red-900'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        <span>
                          <strong>Mentor Note:</strong> {log.faculty_comment}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isChecked ? (
                    <span className="inline-flex items-center gap-1.5">
                      {isVerified ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : isRevision ? (
                        <AlertCircle className="w-4 h-4 text-red-600" />
                      ) : (
                        <Clock className="w-4 h-4 text-amber-600" />
                      )}
                      <StatusBadge status={status} />
                    </span>
                  ) : (
                    <StatusBadge status="Not Started" />
                  )}

                  <button
                    type="button"
                    onClick={() => toggleNotesDrawer(phase)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {isNoteOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    Note / Link
                  </button>
                </div>
              </div>

              {isNoteOpen && (
                <div className="mt-3 pt-3 border-t border-slate-200 grid sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      What did you complete? (Optional)
                    </label>
                    <input
                      type="text"
                      value={noteDrafts[phase.number] ?? ''}
                      onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [phase.number]: e.target.value }))}
                      placeholder="Short note for your mentor..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      GitHub / Demo Link (Optional)
                    </label>
                    <input
                      type="url"
                      value={linkDrafts[phase.number] ?? ''}
                      onChange={(e) => setLinkDrafts((prev) => ({ ...prev, [phase.number]: e.target.value }))}
                      placeholder="https://github.com/..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        await saveMilestone(
                          phase,
                          true,
                          noteDrafts[phase.number] ?? '',
                          linkDrafts[phase.number] ?? ''
                        );
                        setOpenNotePhase(null);
                      }}
                      className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-2 px-3 cursor-pointer disabled:opacity-60"
                    >
                      {isChecked ? 'Save Note' : 'Save & Tick'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
