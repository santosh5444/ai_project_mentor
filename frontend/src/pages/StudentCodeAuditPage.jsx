import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  AlertCircle,
  Link2,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  CornerDownRight,
} from 'lucide-react';
import { apiRequest, getChecklistItems } from '../api';
import StatusBadge from '../components/StatusBadge';

export default function StudentCodeAuditPage({ project, logs, onAuditSaved }) {
  const [openNoteId, setOpenNoteId] = useState(null);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [linkDrafts, setLinkDrafts] = useState({});

  // Custom / editable checklist state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [addingSubTo, setAddingSubTo] = useState(null);
  const [subTaskDraft, setSubTaskDraft] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitleDraft, setEditTitleDraft] = useState('');
  const [error, setError] = useState('');

  // Sequential mutation queue + latest refs so rapid clicks/edits never race
  const latestLogsRef = useRef(logs || []);
  const latestItemsRef = useRef(getChecklistItems(project));
  const pendingCountRef = useRef(0);
  const queueRef = useRef(Promise.resolve());

  useEffect(() => {
    if (pendingCountRef.current === 0) {
      latestLogsRef.current = logs || [];
      latestItemsRef.current = getChecklistItems(project);
    }
  }, [logs, project]);

  useEffect(() => {
    setOpenNoteId(null);
    setNoteDrafts({});
    setLinkDrafts({});
    setAddingSubTo(null);
    setSubTaskDraft('');
    setEditingId(null);
    setNewTaskTitle('');
    setError('');
  }, [project?.id]);

  if (!project) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Please select or create a project first.
      </div>
    );
  }

  const items = latestItemsRef.current;
  const currentLogs = latestLogsRef.current;

  const logById = {};
  currentLogs.forEach((l) => {
    logById[Number(l.week_number)] = l;
  });

  const tickedCount = items.filter((item) => Boolean(logById[item.id])).length;
  const verifiedCount = items.filter(
    (item) => (logById[item.id]?.faculty_status || '').toLowerCase() === 'verified'
  ).length;
  const totalCount = items.length;
  const pct = totalCount > 0 ? Math.round((tickedCount / totalCount) * 100) : 0;

  const computeStats = (nextLogs, nextItems) => {
    const validIds = new Set(nextItems.map((i) => i.id));
    const doneIds = new Set(
      nextLogs.map((l) => Number(l.week_number)).filter((id) => validIds.has(id))
    );
    const nextPercent = nextItems.length > 0 ? Math.round((doneIds.size / nextItems.length) * 1000) / 10 : 0;
    const nextItem = nextItems.find((i) => !doneIds.has(i.id)) || nextItems[nextItems.length - 1];
    const nextPhase = Math.max(1, Math.min(8, Number(nextItem?.id || 1)));
    return { nextPhase, nextPercent };
  };

  const enqueueMutation = (fn, onRollback) => {
    pendingCountRef.current += 1;
    const run = queueRef.current.then(async () => {
      try {
        await fn();
      } catch (err) {
        onRollback();
        setError(err.message || 'Could not save checklist change. Please try again.');
      } finally {
        pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);
      }
    });
    queueRef.current = run;
    return run;
  };

  const saveChecklistStructure = (nextItems, nextLogsOverride = null) => {
    setError('');
    const prevItems = [...latestItemsRef.current];
    const prevLogs = [...latestLogsRef.current];
    const validIds = new Set(nextItems.map((i) => i.id));
    const titleById = Object.fromEntries(nextItems.map((i) => [i.id, i.title]));

    const optimisticLogs = (nextLogsOverride || prevLogs)
      .filter((l) => validIds.has(Number(l.week_number)))
      .map((l) => ({
        ...l,
        phase_name: titleById[Number(l.week_number)] || l.phase_name,
      }));

    latestItemsRef.current = nextItems;
    latestLogsRef.current = optimisticLogs;
    const { nextPhase, nextPercent } = computeStats(optimisticLogs, nextItems);
    onAuditSaved(optimisticLogs, nextPhase, nextPercent, nextItems);

    enqueueMutation(
      async () => {
        const data = await apiRequest(`/api/projects/${project.id}/checklist`, {
          method: 'PUT',
          body: { items: nextItems },
        });
        if (pendingCountRef.current <= 1) {
          latestItemsRef.current = data.checklist;
          latestLogsRef.current = data.logs;
          onAuditSaved(data.logs, data.current_phase, data.progress_percent, data.checklist);
        }
      },
      () => {
        latestItemsRef.current = prevItems;
        latestLogsRef.current = prevLogs;
        const rb = computeStats(prevLogs, prevItems);
        onAuditSaved(prevLogs, rb.nextPhase, rb.nextPercent, prevItems);
      }
    );
  };

  const saveMilestone = (item, completed, customNote, customLink) => {
    setError('');
    const prevLogs = [...latestLogsRef.current];
    const existing = prevLogs.find((l) => Number(l.week_number) === item.id);
    const note =
      customNote !== undefined
        ? customNote
        : noteDrafts[item.id] ?? existing?.tasks_completed ?? `Completed ${item.title}`;
    const link = customLink !== undefined ? customLink : linkDrafts[item.id] ?? existing?.github_link ?? '';

    let nextLogs;
    if (completed) {
      const updated = existing
        ? {
            ...existing,
            phase_name: item.title,
            tasks_completed: note,
            github_link: link,
            faculty_status: (existing.faculty_status || '').toLowerCase().includes('revision')
              ? 'Pending Verification'
              : existing.faculty_status || 'Pending Verification',
          }
        : {
            id: `temp-${item.id}`,
            project_id: project.id,
            week_number: item.id,
            phase_name: item.title,
            tasks_completed: note,
            github_link: link,
            faculty_status: 'Pending Verification',
            faculty_comment: '',
          };
      nextLogs = existing
        ? prevLogs.map((l) => (Number(l.week_number) === item.id ? updated : l))
        : [...prevLogs, updated];
    } else {
      nextLogs = prevLogs.filter((l) => Number(l.week_number) !== item.id);
    }

    latestLogsRef.current = nextLogs;
    const { nextPhase, nextPercent } = computeStats(nextLogs, latestItemsRef.current);
    onAuditSaved(nextLogs, nextPhase, nextPercent, latestItemsRef.current);

    return enqueueMutation(
      async () => {
        const data = await apiRequest(`/api/projects/${project.id}/milestones`, {
          method: 'POST',
          body: {
            phase_number: item.id,
            phase_name: item.title,
            completed,
            note,
            github_link: link,
          },
        });
        if (pendingCountRef.current <= 1) {
          latestLogsRef.current = data.logs;
          onAuditSaved(data.logs, data.current_phase, data.progress_percent, latestItemsRef.current);
        }
      },
      () => {
        latestLogsRef.current = prevLogs;
        const rb = computeStats(prevLogs, latestItemsRef.current);
        onAuditSaved(prevLogs, rb.nextPhase, rb.nextPercent, latestItemsRef.current);
      }
    );
  };

  const handleAddTopItem = (e) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;
    const nextId = Math.max(0, ...latestItemsRef.current.map((i) => i.id)) + 1;
    const nextItems = [...latestItemsRef.current, { id: nextId, title, parent_id: null }];
    setNewTaskTitle('');
    saveChecklistStructure(nextItems);
  };

  const handleAddSubTask = (parentId) => {
    const title = subTaskDraft.trim();
    if (!title) return;
    const cur = latestItemsRef.current;
    const nextId = Math.max(0, ...cur.map((i) => i.id)) + 1;
    // Insert right after parent's last sub-task so order stays grouped cleanly
    let insertIdx = cur.findIndex((i) => i.id === parentId) + 1;
    while (insertIdx < cur.length && cur[insertIdx].parent_id === parentId) {
      insertIdx += 1;
    }
    const nextItems = [
      ...cur.slice(0, insertIdx),
      { id: nextId, title, parent_id: parentId },
      ...cur.slice(insertIdx),
    ];
    setSubTaskDraft('');
    setAddingSubTo(null);
    saveChecklistStructure(nextItems);
  };

  const handleSaveTitle = (itemId) => {
    const clean = editTitleDraft.trim();
    setEditingId(null);
    if (!clean) return;
    const nextItems = latestItemsRef.current.map((i) => (i.id === itemId ? { ...i, title: clean } : i));
    saveChecklistStructure(nextItems);
  };

  const handleDeleteItem = (itemId) => {
    const cur = latestItemsRef.current;
    const nextItems = cur.filter((i) => i.id !== itemId && i.parent_id !== itemId);
    if (nextItems.length === 0) {
      setError('Keep at least one checklist item.');
      return;
    }
    if (openNoteId === itemId) setOpenNoteId(null);
    if (editingId === itemId) setEditingId(null);
    if (addingSubTo === itemId) setAddingSubTo(null);
    saveChecklistStructure(nextItems);
  };

  const toggleNotesDrawer = (item) => {
    const existing = logById[item.id];
    if (openNoteId === item.id) {
      setOpenNoteId(null);
      return;
    }
    const defaultNote =
      existing?.tasks_completed && existing.tasks_completed !== `Completed ${item.title}`
        ? existing.tasks_completed
        : '';
    setNoteDrafts((prev) => ({
      ...prev,
      [item.id]: prev[item.id] ?? defaultNote,
    }));
    setLinkDrafts((prev) => ({
      ...prev,
      [item.id]: prev[item.id] ?? existing?.github_link ?? '',
    }));
    setOpenNoteId(item.id);
  };

  const topItems = items.filter((i) => !i.parent_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Project Progress Checklist</h1>
          <p className="text-sm text-slate-500 mt-1">
            Tick off tasks, edit items, or add custom sub-tasks. Your mentor will verify each completed item.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-right">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Progress</div>
            <div className="text-lg font-extrabold text-slate-900 tabular-nums">
              {tickedCount}/{totalCount} Ticked ({pct}%)
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200" />
          <div className="text-right">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Verified</div>
            <div className="text-lg font-extrabold text-emerald-600 tabular-nums">
              {verifiedCount}/{totalCount}
            </div>
          </div>
        </div>
      </div>

      {/* Progress Bar + Add Task Input */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3.5">
        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-2">
            <span>Overall Completion</span>
            <span className="tabular-nums font-bold text-slate-900">{pct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
            />
          </div>
        </div>

        <form onSubmit={handleAddTopItem} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
          <input
            type="text"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder="Add a custom task or milestone to your checklist..."
            className="flex-1 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white px-3.5 py-2 text-xs sm:text-sm focus:outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={!newTaskTitle.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> Add Checklist Item
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700 font-medium">
          {error}
        </div>
      )}

      {/* Interactive Checklist (Top-Level Items + Indented Sub-Tasks) */}
      <div className="space-y-3">
        {items.map((item) => {
          const isSub = Boolean(item.parent_id);
          const log = logById[item.id];
          const isChecked = Boolean(log);
          const status = log?.faculty_status || 'Pending Verification';
          const isVerified = isChecked && status.toLowerCase() === 'verified';
          const isRevision = isChecked && status.toLowerCase().includes('revision');
          const isNoteOpen = openNoteId === item.id;
          const isEditing = editingId === item.id;
          const topIdx = !isSub ? topItems.findIndex((t) => t.id === item.id) + 1 : null;

          return (
            <div
              key={item.id}
              className={`rounded-2xl border bg-white p-4 transition shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                isSub ? 'ml-5 sm:ml-9 border-l-4 border-l-slate-300' : 'sm:p-5'
              } ${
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
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => saveMilestone(item, !isChecked)}
                    aria-label={isChecked ? `Uncheck ${item.title}` : `Mark ${item.title} completed`}
                    className={`mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition active:scale-95 cursor-pointer ${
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
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSaveTitle(item.id);
                        }}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={editTitleDraft}
                          onChange={(e) => setEditTitleDraft(e.target.value)}
                          className="flex-1 min-w-[200px] rounded-lg border border-blue-500 bg-white px-2.5 py-1 text-xs sm:text-sm font-semibold focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-slate-900 text-white text-xs font-bold px-3 py-1 cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-200 text-xs font-semibold px-2.5 py-1 text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {isSub ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            <CornerDownRight className="w-3 h-3" /> Sub-task
                          </span>
                        ) : (
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Step {topIdx}
                          </span>
                        )}
                        <h3
                          className={`font-bold ${isSub ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'} ${
                            isChecked ? 'text-slate-900' : 'text-slate-700'
                          }`}
                        >
                          {item.title}
                        </h3>
                      </div>
                    )}

                    {isChecked && log.tasks_completed && log.tasks_completed !== `Completed ${item.title}` && (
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

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {isChecked ? (
                    <span className="inline-flex items-center gap-1.5 mr-1">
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
                    <span className="mr-1">
                      <StatusBadge status="Not Started" />
                    </span>
                  )}

                  {!isSub && (
                    <button
                      type="button"
                      onClick={() => {
                        setAddingSubTo(addingSubTo === item.id ? null : item.id);
                        setSubTaskDraft('');
                      }}
                      title="Add sub-task under this step"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Sub-task
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleNotesDrawer(item)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {isNoteOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    Note
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id);
                      setEditTitleDraft(item.title);
                    }}
                    title="Edit item title"
                    className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                    aria-label="Edit checklist item"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteItem(item.id)}
                    title="Delete item"
                    className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:text-red-600 text-slate-500 cursor-pointer"
                    aria-label="Delete checklist item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {addingSubTo === item.id && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddSubTask(item.id);
                  }}
                  className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap gap-2"
                >
                  <input
                    type="text"
                    autoFocus
                    value={subTaskDraft}
                    onChange={(e) => setSubTaskDraft(e.target.value)}
                    placeholder={`Add a sub-task under "${item.title}"...`}
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    disabled={!subTaskDraft.trim()}
                    className="rounded-xl bg-slate-900 text-white text-xs font-bold px-3.5 py-1.5 cursor-pointer disabled:opacity-50"
                  >
                    Add Sub-task
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddingSubTo(null)}
                    className="rounded-xl border border-slate-200 text-xs font-semibold px-3 py-1.5 text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                </form>
              )}

              {isNoteOpen && (
                <div className="mt-3 pt-3 border-t border-slate-200 grid sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      What did you complete? (Optional)
                    </label>
                    <input
                      type="text"
                      value={noteDrafts[item.id] ?? ''}
                      onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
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
                      value={linkDrafts[item.id] ?? ''}
                      onChange={(e) => setLinkDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      placeholder="https://github.com/..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setOpenNoteId(null);
                        await saveMilestone(
                          item,
                          true,
                          noteDrafts[item.id] ?? '',
                          linkDrafts[item.id] ?? ''
                        );
                      }}
                      className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-2 px-3 cursor-pointer"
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
