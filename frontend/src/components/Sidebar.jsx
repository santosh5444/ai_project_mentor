import {
  LayoutDashboard,
  FileText,
  CheckSquare,
  MessageSquare,
  PlusCircle,
  Users,
  LogOut,
  GraduationCap,
  X,
} from 'lucide-react';
import { buildProjectNumberMap } from '../api';

export const STUDENT_NAV = [
  { id: 'overview', label: 'Project Overview', icon: LayoutDashboard },
  { id: 'blueprint', label: 'Blueprint & Specs', icon: FileText },
  { id: 'audit', label: 'Progress Checklist', icon: CheckSquare },
  { id: 'chat', label: 'AI Chat & Viva', icon: MessageSquare },
  { id: 'new', label: 'New Proposal', icon: PlusCircle },
];

export const FACULTY_NAV = [
  { id: 'teams', label: 'Assigned Teams', icon: Users },
];

function getInitials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'U';
}

export default function Sidebar({
  user,
  projects,
  currentProjectId,
  activeProject,
  nav,
  mobileOpen,
  onCloseMobile,
  onSelectProject,
  onSelectNav,
  onLogout,
}) {
  const isStudent = user.role === 'student';
  const navItems = isStudent ? STUDENT_NAV : FACULTY_NAV;
  const projectNumbers = buildProjectNumberMap(projects);

  const content = (
    <div className="h-full flex flex-col justify-between p-4 bg-white">
      <div className="space-y-5">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-xs">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900 leading-none">Project Mentor</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Academic Workspace</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Project Switcher */}
        {isStudent && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Project
              </label>
              <button
                type="button"
                onClick={() => {
                  onSelectNav('new');
                  onCloseMobile();
                }}
                className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
              >
                + New
              </button>
            </div>
            {projects.length > 0 ? (
              <div className="space-y-1.5">
                <select
                  value={currentProjectId || ''}
                  onChange={(e) => {
                    onSelectProject(Number(e.target.value));
                    onCloseMobile();
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-600 focus:bg-white"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{projectNumbers[p.id] || 1} — {p.title}
                    </option>
                  ))}
                </select>
                {activeProject?.faculty_name && (
                  <div className="px-1 text-[11px] text-slate-500 truncate">
                    Mentor: <span className="font-semibold text-slate-700">{activeProject.faculty_name}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                No projects yet. Create a proposal to begin.
              </div>
            )}
          </div>
        )}

        {/* Navigation Links */}
        <nav className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1.5">
            {isStudent ? 'Workspace' : 'Mentor Portal'}
          </div>
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = nav === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectNav(id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* User Footer Card */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        <div className="flex items-center gap-2.5 px-1">
          <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
            {getInitials(user.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-slate-900 truncate">{user.full_name}</div>
            <div className="text-[11px] text-slate-500 truncate">
              {isStudent ? 'Student' : 'Mentor'} • {user.department || 'Engineering'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 border-r border-slate-200 bg-white sticky top-0 h-screen">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white shadow-xl z-10">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
