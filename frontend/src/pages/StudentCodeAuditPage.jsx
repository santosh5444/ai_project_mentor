import { useState } from 'react';
import { Upload, Sparkles, FlaskConical, Download, ChevronDown, ChevronRight, Code2, Copy, Check } from 'lucide-react';
import { PHASES, apiRequest } from '../api';
import MarkdownView from '../components/MarkdownView';
import StatusBadge from '../components/StatusBadge';

export default function StudentCodeAuditPage({ project, logs, onAuditSaved }) {
  const defaultPhaseIdx = Math.min(7, Math.max(0, (project?.current_phase || 1) - 1));
  const [weekNumber, setWeekNumber] = useState(project?.current_phase || 1);
  const [phaseName, setPhaseName] = useState(PHASES[defaultPhaseIdx].name);
  const [tasksCompleted, setTasksCompleted] = useState('');
  const [codeLanguage, setCodeLanguage] = useState('python');
  const [submittedCode, setSubmittedCode] = useState('');
  const [loadedFileName, setLoadedFileName] = useState('');
  const [blockers, setBlockers] = useState('');
  const [githubLink, setGithubLink] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [auditError, setAuditError] = useState('');
  const [latestAudit, setLatestAudit] = useState(null);
  const [auditNotice, setAuditNotice] = useState('');

  const [generatingPytest, setGeneratingPytest] = useState(false);
  const [pytestSuite, setPytestSuite] = useState('');
  const [pytestError, setPytestError] = useState('');
  const [copiedPytest, setCopiedPytest] = useState(false);
  const [openLogId, setOpenLogId] = useState(null);

  if (!project) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Please select or create a project first.
      </div>
    );
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setSubmittedCode(text);
    setLoadedFileName(file.name);
  };

  const handleSubmitAudit = async (e) => {
    e.preventDefault();
    if (!tasksCompleted.trim()) {
      setAuditError('Please summarize the tasks accomplished this week.');
      return;
    }
    setAuditError('');
    setAuditNotice('');
    setSubmitting(true);
    try {
      const data = await apiRequest(`/api/projects/${project.id}/audit`, {
        method: 'POST',
        body: {
          week_number: Number(weekNumber),
          phase_name: phaseName,
          tasks_completed: tasksCompleted.trim(),
          submitted_code: submittedCode,
          code_language: codeLanguage,
          blockers: blockers.trim(),
          github_link: githubLink.trim(),
        },
      });
      setLatestAudit(data.audit);
      setAuditNotice(
        `Audit complete — Score: ${data.audit.score}/100. Project completion updated to ${Math.round(data.progress_percent)}%.`
      );
      onAuditSaved(data.logs, data.current_phase, data.progress_percent);
    } catch (err) {
      setAuditError(err.message || 'Audit failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const candidateCode = submittedCode.trim() || logs?.[logs.length - 1]?.submitted_code?.trim() || '';

  const handleGeneratePytest = async () => {
    if (!candidateCode) {
      setPytestError('Paste or submit a code snippet above first.');
      return;
    }
    setPytestError('');
    setGeneratingPytest(true);
    try {
      const data = await apiRequest(`/api/projects/${project.id}/pytest`, {
        method: 'POST',
        body: { code_snippet: candidateCode },
      });
      setPytestSuite(data.pytest_suite);
    } catch (err) {
      setPytestError(err.message || 'Pytest generation failed.');
    } finally {
      setGeneratingPytest(false);
    }
  };

  const copyPytest = async () => {
    if (!pytestSuite) return;
    try {
      await navigator.clipboard.writeText(pytestSuite);
      setCopiedPytest(true);
      setTimeout(() => setCopiedPytest(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const downloadPytest = () => {
    const blob = new Blob([pytestSuite], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'test_suite.py';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const lastLog = logs?.[logs.length - 1];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Code Submission &amp; Technical Audit</h1>
        <p className="text-sm text-slate-500 mt-1">
          {project.title} • Phase {project.current_phase}:{' '}
          {PHASES[Math.min(7, (project.current_phase || 1) - 1)].name.split(': ').slice(1).join(': ')}
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Submission Form */}
        <form
          onSubmit={handleSubmitAudit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3.5"
        >
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Submit Phase Deliverable</h2>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Week</label>
              <input
                type="number"
                min={1}
                max={8}
                value={weekNumber}
                onChange={(e) => setWeekNumber(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Milestone Phase</label>
              <select
                value={phaseName}
                onChange={(e) => setPhaseName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {PHASES.map((p) => (
                  <option key={p.number} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tasks Accomplished</label>
            <textarea
              rows={3}
              required
              value={tasksCompleted}
              onChange={(e) => setTasksCompleted(e.target.value)}
              placeholder="Summarize endpoints, models, UI views, or tests implemented this week."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Language</label>
              <select
                value={codeLanguage}
                onChange={(e) => setCodeLanguage(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {['python', 'javascript', 'sql', 'html', 'other'].map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer truncate">
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{loadedFileName || 'Upload Code File'}</span>
                <input type="file" accept=".py,.js,.sql,.html,.txt,.ipynb" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Code Snippet</label>
            <textarea
              rows={7}
              value={submittedCode}
              onChange={(e) => setSubmittedCode(e.target.value)}
              placeholder="# Paste your module or endpoint implementation here..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
            />
          </div>

          <input
            type="text"
            value={blockers}
            onChange={(e) => setBlockers(e.target.value)}
            placeholder="Challenges / Blockers (Optional)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="url"
            value={githubLink}
            onChange={(e) => setGithubLink(e.target.value)}
            placeholder="GitHub Repository or PR URL (Optional)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          {auditError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {auditError}
            </div>
          )}
          {auditNotice && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 font-semibold">
              {auditNotice}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-2.5 shadow-xs transition disabled:opacity-60 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {submitting ? 'Running Technical Audit...' : 'Run Code Audit & Save Progress'}
          </button>
        </form>

        {/* Audit Output */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Audit Report &amp; Scorecard</h2>

          {latestAudit ? (
            <div className="space-y-4">
              <MarkdownView content={latestAudit.feedback} />
              {latestAudit.code_audit && (
                <div className="pt-4 border-t border-slate-200">
                  <MarkdownView content={latestAudit.code_audit} />
                </div>
              )}
            </div>
          ) : lastLog ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 border-l-4 border-l-slate-900 bg-slate-50 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Week {lastLog.week_number}: {lastLog.phase_name}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                    Audit Score: <strong>{lastLog.ai_score}/100</strong>
                  </div>
                </div>
                <StatusBadge status={lastLog.faculty_status || 'Pending'} />
              </div>
              <MarkdownView content={lastLog.ai_feedback} />
              {lastLog.code_audit && (
                <div className="pt-4 border-t border-slate-200">
                  <MarkdownView content={lastLog.code_audit} />
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-600">
              Submit your weekly tasks and code on the left to generate a technical audit and score.
            </div>
          )}
        </div>
      </div>

      {/* Pytest Suite Generator */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-blue-700" />
              Automated Unit Test Generator (Pytest)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {candidateCode
                ? `Ready to generate test cases for current module (${candidateCode.split('\n').length} lines).`
                : 'Paste or submit code above to generate automated unit tests.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={generatingPytest}
              onClick={handleGeneratePytest}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-60"
            >
              {generatingPytest ? 'Generating Tests...' : 'Generate Pytest Suite'}
            </button>
            {pytestSuite && (
              <>
                <button
                  type="button"
                  onClick={copyPytest}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 px-3.5 py-2 text-xs font-bold cursor-pointer"
                >
                  {copiedPytest ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedPytest ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={downloadPytest}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download test_suite.py
                </button>
              </>
            )}
          </div>
        </div>

        {pytestError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">{pytestError}</div>
        )}
        {pytestSuite && <MarkdownView content={pytestSuite} />}
      </div>

      {/* Submission History */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <Code2 className="w-4 h-4 text-slate-500" /> Submission History
        </h2>
        {logs && logs.length > 0 ? (
          <div className="space-y-2.5">
            {[...logs].reverse().map((log) => {
              const isOpen = openLogId === log.id;
              return (
                <div key={log.id} className="border border-slate-200 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenLogId(isOpen ? null : log.id)}
                    className="w-full flex items-center justify-between px-4 py-3 text-left bg-slate-50 hover:bg-slate-100/80 cursor-pointer"
                  >
                    <span className="text-xs font-bold text-slate-800">
                      Week {log.week_number}: {log.phase_name} — Score: {log.ai_score}/100 (
                      {String(log.created_at || '').slice(0, 10)})
                    </span>
                    {isOpen ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                  </button>
                  {isOpen && (
                    <div className="p-4 space-y-3 border-t border-slate-200 bg-white">
                      <p className="text-xs text-slate-700">
                        <strong>Tasks Completed:</strong> {log.tasks_completed}
                      </p>
                      {log.submitted_code && (
                        <pre className="rounded-xl bg-slate-900 text-slate-100 p-3 text-xs overflow-x-auto font-mono">
                          {log.submitted_code}
                        </pre>
                      )}
                      <MarkdownView content={log.ai_feedback} />
                      {log.faculty_comment && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                          <strong>Faculty Remark:</strong> {log.faculty_comment}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500">No submissions recorded yet.</p>
        )}
      </div>
    </div>
  );
}
