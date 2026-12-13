import {
  LayoutDashboard,
  FileText,
  Code2,
  MessageSquare,
  PlusCircle,
  Users,
  Building2,
  LogOut,
  GraduationCap,
} from 'lucide-react';

const STUDENT_NAV = [
  { id: 'overview', label: 'Project Overview', icon: LayoutDashboard },
  { id: 'blueprint', label: 'Blueprint & Specs', icon: FileText },
  { id: 'audit', label: 'Code & AI Audit', icon: Code2 },
  { id: 'chat', label: 'AI Mentor & Viva', icon: MessageSquare },
  { id: 'new', label: 'New Project Proposal', icon: PlusCircle },
];

const FACULTY_NAV = [
  { id: 'teams', label: 'My Assigned Teams', icon: Users },
  { id: 'registry', label: 'Department Registry', icon: Building2 },
];

export default function Sidebar({
  user,
  projects,
  currentProjectId,
  activeProject,
  nav,
  onSelectProject,
  onSelectNav,
  onLogout,
}) {
  const isStudent = user.role === 'student';
  const navItems = isStudent ? STUDENT_NAV : FACULTY_NAV;

  return (
    <aside className="w-full lg:w-72 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col justify-between">
      <div className="space-y-4">
        {/* User Profile Card */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-900 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-slate-900 truncate">{user.full_name}</div>
              <span
                className={`inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full border tracking-wider uppercase ${
                  isStudent
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {isStudent ? 'Student Lead' : 'Faculty Supervisor'}
              </span>
            </div>
          </div>
          <div className="mt-2.5 pt-2 border-t border-slate-200/80 text-xs text-slate-500 truncate">
            {user.department || 'Engineering'}
          </div>
        </div>

        {/* Student Project Switcher */}
        {isStudent && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active Project
            </label>
            {projects.length > 0 ? (
              <>
                <select
                  value={currentProjectId || ''}
                  onChange={(e) => onSelectProject(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-600"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.id} - {p.title}
                    </option>
                  ))}
                </select>
                {activeProject?.faculty_name && (
                  <div className="text-xs text-slate-500 pt-0.5">
                    Guide: <span className="font-semibold text-slate-700">{activeProject.faculty_name}</span>
                  </div>
                )}
              </>
            ) : (
              <div className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-xl p-2.5">
                No projects yet. Propose one below!
              </div>
            )}
          </div>
        )}

        {/* Navigation Links */}
        <div className="space-y-1 pt-2 border-t border-slate-200">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1.5">
            Workspace Navigation
          </div>
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = nav === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectNav(id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-blue-800 to-blue-600 text-white shadow-sm shadow-blue-600/20'
                    : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-4 mt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    </aside>
  );
}
