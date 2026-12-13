import { useEffect, useState } from 'react';
import { Rocket, Sparkles } from 'lucide-react';
import { apiRequest } from '../api';

const SAMPLES = [
  {
    label: 'AI Support Chatbot',
    title: 'AI-Powered Customer Support Chatbot',
    idea: 'I want to build an AI-powered customer support chatbot using Generative AI and vector search to answer customer queries automatically.',
  },
  {
    label: 'Smart Face Attendance',
    title: 'Smart Face Attendance Management System',
    idea: 'An automated student attendance management system using Computer Vision, Face Recognition, and real-time logging with anti-spoofing.',
  },
  {
    label: 'Cyber Threat Intrusion',
    title: 'Cyber Threat & Intrusion Detection System',
    idea: 'A machine learning system for real-time network intrusion and anomalous cyber threat detection using packet classification.',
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
        const list = data.faculty || [];
        setFacultyList(list);
        if (list.length > 0) setFacultyId(String(list[0].id));
      })
      .catch(() => setFacultyList([]));
  }, []);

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
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-blue-900 text-white p-6 shadow-md">
        <div className="inline-flex items-center gap-1.5 bg-white/15 border border-white/25 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider mb-3">
          <Sparkles className="w-3.5 h-3.5" /> Multi-Agent Project Generator
        </div>
        <h1 className="text-2xl font-extrabold">Propose New Capstone Project</h1>
        <p className="text-sm text-blue-100/90 mt-1.5 max-w-3xl leading-relaxed">
          Provide your 2–3 line project concept and assign your faculty guide. Six specialized AI agents run in parallel to build your academic blueprint, architecture diagram, risk mitigation matrix, and 8-phase roadmap.
        </p>
      </div>

      {/* Instant Client-Side Starter Ideas */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Example Idea Starters</div>
        <div className="grid sm:grid-cols-3 gap-3">
          {SAMPLES.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                setTitle(s.title);
                setIdea(s.idea);
              }}
              className="rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 px-4 py-3 text-left text-xs font-bold text-slate-800 transition cursor-pointer shadow-xs"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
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
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Assign Faculty Supervisor</label>
            <select
              value={facultyId}
              onChange={(e) => setFacultyId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-blue-600"
            >
              {facultyList.length === 0 && <option value="">No faculty available</option>}
              {facultyList.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.full_name} — {f.department || 'Engineering'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Team Members & Roll Numbers</label>
          <input
            type="text"
            value={teamMembers}
            onChange={(e) => setTeamMembers(e.target.value)}
            placeholder="e.g. Aarav Sharma (21CS045), Sneha Reddy (21CS052)"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Project Idea (2–3 lines)</label>
          <textarea
            rows={4}
            required
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder="Describe what the system does, target users, and key technology..."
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
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-800 to-blue-600 hover:from-blue-900 hover:to-blue-700 text-white font-bold text-sm py-3 shadow-md shadow-blue-600/20 transition disabled:opacity-60 cursor-pointer"
        >
          <Rocket className="w-4 h-4" />
          {generating
            ? '6 Parallel AI Agents Generating Blueprint (usually 8–15s)...'
            : 'Generate Blueprint via Parallel AI Agents'}
        </button>
      </form>
    </div>
  );
}
