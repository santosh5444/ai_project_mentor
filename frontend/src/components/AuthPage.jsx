import { useState } from 'react';
import {
  Bot,
  CheckSquare,
  GraduationCap,
  ShieldCheck,
  Lock,
  UserPlus,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest } from '../api';

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Artificial Intelligence & Data Science',
  'Information Technology',
  'Electronics & Communication Engineering',
  'Software Systems',
  'Software Engineering (Industry)',
  'AI & ML Research / R&D',
  'Cloud, DevOps & Security',
  'Product & Full-Stack Engineering',
];

export default function AuthPage({ onAuthSuccess }) {
  const [tab, setTab] = useState('signin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Sign In fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [college, setCollege] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [regPassword, setRegPassword] = useState('');
  const [role, setRole] = useState('student');

  const handleSignIn = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { identifier: identifier.trim(), password },
      });
      onAuthSuccess(data.token, data.user);
    } catch (err) {
      setError(err.message || 'Invalid username or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: {
          username: username.trim(),
          password: regPassword,
          role,
          full_name: fullName.trim(),
          email: email.trim(),
          department,
          college: college.trim(),
        },
      });
      setSuccess(data.message || 'Account created. You can now sign in.');
      setTab('signin');
      setIdentifier(username.trim());
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Minimal Brand Bar */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-xs">
              <GraduationCap className="w-4 h-4" />
            </div>
            <span className="text-sm font-extrabold tracking-tight text-slate-900">
              AI Academic Project Mentor
            </span>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex items-center py-10 px-4 sm:px-6 bg-[radial-gradient(ellipse_at_top_left,_rgba(37,99,235,0.06),_transparent_55%)]">
        <div className="max-w-6xl w-full mx-auto grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Editorial Product Overview */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-800">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                Student &amp; Mentor Project Workspace
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Plan projects, track custom milestones, and collaborate with mentors in one workspace.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                Built for students, college faculty, and industry mentors to generate architecture blueprints, export AI builder context packs, verify checklists, practice AI Q&amp;A, and grant viva clearance.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5 pt-1">
              {[
                {
                  icon: Bot,
                  title: 'AI Blueprints & Context Pack',
                  desc: 'Scope, tech stack, UML diagrams, and 1-click AI Context Pack for any AI assistant.',
                },
                {
                  icon: CheckSquare,
                  title: 'Editable Progress Checklist',
                  desc: 'Tick phases, add custom sub-tasks, attach links, and track completion in real time.',
                },
                {
                  icon: GraduationCap,
                  title: 'AI Chat & Mock Viva',
                  desc: 'Everyday coding & study help plus 5-round external examiner viva rehearsal.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Mentor Verification Portal',
                  desc: 'Faculty & company mentors verify milestones, share remarks, and grant clearance.',
                },
              ].map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition"
                >
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <div className="p-1.5 rounded-lg bg-blue-50 text-blue-700">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-bold text-slate-900">{title}</div>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 pt-1">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Student &amp; Mentor (Faculty / Industry) Portals
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> AI Context Pack, DOCX, PPTX &amp; MD Exports
              </span>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6">
            <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">
              <div className="mb-5">
                <h2 className="text-lg font-extrabold text-slate-900">
                  {tab === 'signin' ? 'Sign in to your workspace' : 'Create your workspace account'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {tab === 'signin'
                    ? 'Access your projects, progress checklist, and mentor tools.'
                    : 'Register as a Student or Mentor (Faculty / Industry).'}
                </p>
              </div>

              <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setTab('signin');
                    setError('');
                  }}
                  className={`flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                    tab === 'signin'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" /> Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setError('');
                    setSuccess('');
                  }}
                  className={`flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                    tab === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" /> Register
                </button>
              </div>

              {error && (
                <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-medium">
                  {error}
                </div>
              )}
              {success && (
                <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-700 font-medium">
                  {success}
                </div>
              )}

              {tab === 'signin' ? (
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Username or Email
                    </label>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Enter username or email"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-2.5 shadow-xs transition disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? 'Signing In...' : 'Sign In'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Priya Patel"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="priyap"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@college.edu or @company.com"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">College / Company</label>
                      <input
                        type="text"
                        value={college}
                        onChange={(e) => setCollege(e.target.value)}
                        placeholder="e.g. NIT Warangal or Acme Tech"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Department / Team</label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-blue-600"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-blue-600"
                      >
                        <option value="student">Student</option>
                        <option value="faculty">Faculty / Industry Mentor</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimum 4 characters"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm py-2.5 shadow-xs transition disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? 'Creating Account...' : 'Create Account'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      <footer className="border-t border-slate-200 bg-white/80 px-6 py-4 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="font-bold text-slate-800">AI Academic Project Mentor</span>
            <span className="text-slate-300">•</span>
            <span>Student &amp; Mentor Project Platform</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setTab('signin')}
              className="hover:text-slate-900 font-medium transition cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setTab('register')}
              className="hover:text-slate-900 font-medium transition cursor-pointer"
            >
              Register
            </button>
            <span className="text-slate-400">© {new Date().getFullYear()} AAPM</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
