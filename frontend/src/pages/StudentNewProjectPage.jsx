import { useEffect, useState } from 'react';
import { Rocket, Layers } from 'lucide-react';
import { apiRequest, formatFacultyOption, sortFacultyByCollege } from '../api';

const SAMPLES = [
  {
    label: 'AI Customer Support Assistant',
    title: 'AI-Powered Customer Support Chatbot',
    idea: 'Build a retrieval-augmented customer support chatbot using vector search and LLM orchestration to answer queries with source citations.',
  },
  {
    label: 'Smart Attendance System',
    title: 'Smart Face Attendance Management System',
    idea: 'An automated student attendance management system using Computer Vision, face recognition, and anti-spoofing with real-time reporting.',
  },
  {
    label: 'Network Intrusion Detector',
    title: 'Cyber Threat & Intrusion Detection System',
    idea: 'A machine learning pipeline for real-time network intrusion and anomalous traffic classification with alert reporting.',
  },
];

export default function StudentNewProjectPage({ user, onProjectCreated }) {
  const [facultyList, setFacultyList] = useState([]);
  const [title, setTitle] = useState('');
  const [teamMembers, setTeamMembers] = useState(`${user.full_name} (Lead)`);
  const [facultyId, setFacultyId] = useState('');
  const [idea, setIdea] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/faculty')
      .then((data) => {
        const sorted = sortFacultyByCollege(data.faculty || [], user.college);
        setFacultyList(sorted);
        const sameCollegeFac = sorted.find(
          (f) =>
            user.college &&
            f.college &&
            f.college.trim().toLowerCase() === user.college.trim().toLowerCase()
        );
        if (sameCollegeFac) {
          setFacultyId(String(sameCollegeFac.id));
        } else {
          setFacultyId('');
        }
      })
      .catch(() => setFacultyList([]));
  }, [user.college]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !idea.trim()) {
      setError('Please enter both a project title and an idea statement.');
      return;
    }
    setError('');
    setGenerating(true);
    try {
      const data = await apiRequest('/api/projects', {
        method: 'POST',
        body: {
          title: title.trim(),
          project_idea: idea.trim(),
          faculty_id: facultyId ? Number(facultyId) : null,
          team_members: teamMembers.trim(),
        },
      });
      onProjectCreated(data.project, data.logs || []);
    } catch (err) {
      setError(err.message || 'Blueprint generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-slate-900 text-white p-6 shadow-sm border border-slate-800">
        <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider mb-3 text-slate-200">
          <Layers className="w-3.5 h-3.5 text-blue-400" /> Capstone Proposal Builder
        </div>
        <h1 className="text-2xl font-extrabold">Propose New Capstone Project</h1>
        <p className="text-sm text-slate-300 mt-1.5 max-w-3xl leading-relaxed">
          Describe your project concept in 2–3 lines and choose your faculty advisor. Specialized agents will generate your feasibility evaluation, scope, tech stack, risk matrix, architecture diagram, and 8-phase execution timeline.
        </p>
      </div>

      {/* Starter Ideas */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Quick Idea Templates
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          {SAMPLES.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                setTitle(s.title);
                setIdea(s.idea);
              }}
              className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 px-4 py-3 text-left text-xs font-bold text-slate-800 transition cursor-pointer shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4"
      >
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Project Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. AI Customer Support Chatbot"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Assign Faculty Advisor <span className="text-slate-400 font-normal">(Same or Cross-College)</span>
            </label>
            <select
              value={facultyId}
              onChange={(e) => setFacultyId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-blue-600"
            >
              <option value="">Unassigned — Connect later via Invite Code (PRJ-XXXX)</option>
              {facultyList.map((f) => (
                <option key={f.id} value={f.id}>
                  {formatFacultyOption(f, user.college)}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">
              Same-college advisors appear first. If your advisor is from another college or hasn&apos;t registered yet, select an external advisor or leave unassigned and share your project invite code.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Team Members &amp; Roll Numbers</label>
          <input
            type="text"
            value={teamMembers}
            onChange={(e) => setTeamMembers(e.target.value)}
            placeholder="e.g. Aarav Sharma (21CS045), Sneha Reddy (21CS052)"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Project Concept (2–3 lines)</label>
          <textarea
            rows={4}
            required
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder="Describe what the system does, target users, and core technology..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
          />
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={generating}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-3 shadow-xs transition disabled:opacity-60 cursor-pointer"
        >
          <Rocket className="w-4 h-4" />
          {generating
            ? 'Generating Academic Blueprint (usually 8–15s)...'
            : 'Generate Complete Project Blueprint'}
        </button>
      </form>
    </div>
  );
}
