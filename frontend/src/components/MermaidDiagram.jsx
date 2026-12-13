import { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import { Code2, Copy, Check } from 'lucide-react';

const FALLBACK_MERMAID = `graph TD
    User[Student / User] --> Frontend[React Web App]
    Frontend --> Controller[FastAPI Orchestrator]
    Controller --> Agents[AI Specialist Agents]
    Agents --> DB[(PostgreSQL / SQLite)]
    Agents --> Result[Academic Deliverables & Code Audit]`;

export function extractMermaidCode(docText = '') {
  const match = docText.match(/```(?:mermaid)?\s*([\s\S]*?)```/);
  if (match && match[1]) {
    const code = match[1].trim();
    if (['graph', 'sequenceDiagram', 'flowchart', 'classDiagram'].some((kw) => code.includes(kw))) {
      return code;
    }
  }
  return FALLBACK_MERMAID;
}

let mermaidInitialized = false;

export default function MermaidDiagram({ documentationText = '' }) {
  const code = extractMermaidCode(documentationText);
  const rawId = useId().replace(/:/g, '_');
  const [svg, setSvg] = useState('');
  const [renderError, setRenderError] = useState(false);
  const [showSource, setShowSource] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    if (!mermaidInitialized) {
      mermaid.initialize({
        startOnLoad: false,
        theme: 'neutral',
        securityLevel: 'strict',
        flowchart: { useMaxWidth: true, htmlLabels: true, curve: 'basis' },
      });
      mermaidInitialized = true;
    }

    (async () => {
      try {
        const { svg: rendered } = await mermaid.render(`mermaid_${rawId}`, code);
        if (active) {
          setSvg(rendered);
          setRenderError(false);
        }
      } catch {
        try {
          const { svg: fallbackSvg } = await mermaid.render(`mermaid_fb_${rawId}`, FALLBACK_MERMAID);
          if (active) {
            setSvg(fallbackSvg);
            setRenderError(false);
          }
        } catch {
          if (active) setRenderError(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [code, rawId]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 overflow-x-auto flex justify-center min-h-[260px] items-center">
        {renderError ? (
          <pre className="text-xs text-slate-700 font-mono whitespace-pre-wrap">{code}</pre>
        ) : svg ? (
          <div className="w-full flex justify-center" dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <div className="text-xs text-slate-500">Rendering architecture diagram...</div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowSource((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-700 transition cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5" />
          {showSource ? 'Hide Mermaid Source' : 'View / Copy Mermaid.js Code'}
        </button>
        {showSource && (
          <button
            type="button"
            onClick={copyCode}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        )}
      </div>

      {showSource && (
        <pre className="rounded-xl bg-slate-900 text-slate-100 p-3.5 text-xs overflow-x-auto font-mono">
          {code}
        </pre>
      )}
    </div>
  );
}
