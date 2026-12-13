import { useState } from 'react';
import {
  Download,
  ChevronDown,
  ChevronRight,
  FileText,
  Presentation,
  FileCode2,
  ChevronsUpDown,
  Bot,
  Copy,
  Check,
} from 'lucide-react';
import { downloadProjectExport, fetchProjectExportText } from '../api';
import MarkdownView from '../components/MarkdownView';
import MermaidDiagram from '../components/MermaidDiagram';

const SECTIONS = [
  { key: 'mentor_report', title: '1. Executive Mentor Report & Viva Guide', defaultOpen: true },
  { key: 'idea', title: '2. Feasibility & Suitability Evaluation', defaultOpen: false },
  { key: 'scope', title: '3. Project Scope, Objectives & Features', defaultOpen: false },
  { key: 'technology', title: '4. Technology Stack & Architectural Choices', defaultOpen: false },
  { key: 'planning', title: '5. 8-Phase Execution Timeline', defaultOpen: false },
  { key: 'risks', title: '6. Risk Assessment & Mitigation Plan', defaultOpen: false },
  { key: 'documentation', title: '7. Abstract, Synopsis & Academic Documentation', defaultOpen: false },
];

export default function StudentBlueprintPage({ project, user }) {
  const [openMap, setOpenMap] = useState(() => {
    const init = { diagram: true };
    SECTIONS.forEach((s) => {
      init[s.key] = s.defaultOpen;
    });
    return init;
  });
  const [downloading, setDownloading] = useState('');
  const [copyingAi, setCopyingAi] = useState(false);
  const [copiedAi, setCopiedAi] = useState(false);
  const [exportError, setExportError] = useState('');

  if (!project) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Please select or create a project first.
      </div>
    );
  }

  const bp = project.blueprint || {};
  const safeSlug = project.title.replace(/\s+/g, '_');

  const allKeys = [...SECTIONS.map((s) => s.key), 'diagram'];
  const allExpanded = allKeys.every((k) => openMap[k]);

  const toggleAll = () => {
    const next = !allExpanded;
    const map = {};
    allKeys.forEach((k) => {
      map[k] = next;
    });
    setOpenMap(map);
  };

  const toggleSection = (key) => {
    setOpenMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExport = async (fmt, filename) => {
    setExportError('');
    setDownloading(fmt);
    try {
      await downloadProjectExport(project.id, fmt, filename);
    } catch (err) {
      setExportError(err.message || 'Failed to download export.');
    } finally {
      setDownloading('');
    }
  };

  const handleCopyAiContext = async () => {
    setExportError('');
    setCopyingAi(true);
    try {
      const text = await fetchProjectExportText(project.id, 'ai');
      await navigator.clipboard.writeText(text);
      setCopiedAi(true);
      setTimeout(() => setCopiedAi(false), 2200);
    } catch (err) {
      setExportError(err.message || 'Could not copy AI context.');
    } finally {
      setCopyingAi(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Document Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
              Academic Specification &amp; Architecture Blueprint
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">{project.title}</h1>
            <div className="text-xs text-slate-500 mt-1">
              Team: <strong className="text-slate-700">{project.team_members || user.full_name}</strong> &nbsp;•&nbsp;
              Mentor: <strong className="text-slate-700">{project.faculty_name || 'Unassigned'}</strong>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
            {allExpanded ? 'Collapse All' : 'Expand All'}
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={downloading === 'docx'}
            onClick={() => handleExport('docx', `${safeSlug}_Report.docx`)}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-300 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 transition cursor-pointer disabled:opacity-60"
          >
            <FileText className="w-4 h-4 text-blue-700" />
            {downloading === 'docx' ? 'Preparing DOCX...' : 'Export Word (.docx)'}
          </button>

          <button
            type="button"
            disabled={downloading === 'pptx'}
            onClick={() => handleExport('pptx', `${safeSlug}_Presentation.pptx`)}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-300 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 transition cursor-pointer disabled:opacity-60"
          >
            <Presentation className="w-4 h-4 text-amber-600" />
            {downloading === 'pptx' ? 'Preparing Slides...' : 'Export Slides (.pptx)'}
          </button>

          <button
            type="button"
            disabled={downloading === 'md'}
            onClick={() => handleExport('md', `${safeSlug}_Blueprint.md`)}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-300 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 transition cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            {downloading === 'md' ? 'Preparing Markdown...' : 'Export Markdown (.md)'}
          </button>
        </div>

        {/* AI Builder Context Export Banner */}
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs sm:text-sm font-bold text-slate-900">
                AI Project Context Pack (For Building with Any AI)
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                One complete file with your idea, tech stack, architecture, live checklist progress, and mentor feedback — drop or paste into ChatGPT, Claude, Cursor, Gemini, or Antigravity.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={downloading === 'ai'}
              onClick={() => handleExport('ai', `${safeSlug}_AI_Context.md`)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading === 'ai' ? 'Preparing...' : 'Download AI Context (.md)'}
            </button>
            <button
              type="button"
              disabled={copyingAi}
              onClick={handleCopyAiContext}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white hover:bg-indigo-50 text-slate-800 px-3.5 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-60"
            >
              {copiedAi ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedAi ? 'Copied!' : copyingAi ? 'Copying...' : 'Copy for Any AI'}
            </button>
          </div>
        </div>

        {exportError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs text-red-700 font-medium">
            {exportError}
          </div>
        )}
      </div>

      {/* Document Sections */}
      <div className="space-y-3">
        {SECTIONS.map(({ key, title }) => {
          const isOpen = !!openMap[key];
          return (
            <div
              key={key}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <button
                type="button"
                onClick={() => toggleSection(key)}
                className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-slate-50/80 transition cursor-pointer"
              >
                <span className="text-sm font-bold text-slate-900">{title}</span>
                {isOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                )}
              </button>
              {isOpen && (
                <div className="px-5 pb-5 pt-2 border-t border-slate-100">
                  <MarkdownView content={bp[key] || 'No content available for this section.'} />
                </div>
              )}
            </div>
          );
        })}

        {/* System Architecture Diagram */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <button
            type="button"
            onClick={() => toggleSection('diagram')}
            className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-slate-50/80 transition cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileCode2 className="w-4 h-4 text-blue-700" />
              8. System Architecture Diagram
            </span>
            {openMap.diagram ? (
              <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
            )}
          </button>
          {openMap.diagram && (
            <div className="px-5 pb-5 pt-2 border-t border-slate-100">
              <MermaidDiagram documentationText={bp.documentation || ''} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
