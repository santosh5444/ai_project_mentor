import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { apiRequest, buildProjectNumberMap, getStoredToken, setStoredToken } from './api';
import AuthPage from './components/AuthPage';
import Sidebar, { FACULTY_NAV, STUDENT_NAV } from './components/Sidebar';
import StudentOverviewPage from './pages/StudentOverviewPage';
import StudentBlueprintPage from './pages/StudentBlueprintPage';
import StudentCodeAuditPage from './pages/StudentCodeAuditPage';
import StudentMentorVivaPage from './pages/StudentMentorVivaPage';
import StudentNewProjectPage from './pages/StudentNewProjectPage';
import { FacultyTeamsPage } from './pages/FacultyPages';

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  const [projects, setProjects] = useState([]);
  const [currentProjectId, setCurrentProjectId] = useState(null);
  const [projectCache, setProjectCache] = useState({});
  const [nav, setNav] = useState('overview');
  const [loadingProject, setLoadingProject] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Silent backend pre-warm & session restore
  useEffect(() => {
    const tok = getStoredToken();
    if (!tok) {
      apiRequest('/api/health').catch(() => {});
      setBooting(false);
      return;
    }

    apiRequest('/api/auth/me')
      .then((data) => {
        setUser(data.user);
        setNav(data.user.role === 'student' ? 'overview' : 'teams');
      })
      .catch(() => setStoredToken(''))
      .finally(() => setBooting(false));
  }, []);

  // Load student project list once signed in
  useEffect(() => {
    if (!user || user.role !== 'student') return;
    apiRequest('/api/projects')
      .then((data) => {
        const list = data.projects || [];
        setProjects(list);
        if (list.length > 0) {
          setCurrentProjectId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0].id));
        } else {
          setCurrentProjectId(null);
        }
      })
      .catch(() => setProjects([]));
  }, [user]);

  // Fetch active project detail once and cache in memory
  useEffect(() => {
    if (!user || user.role !== 'student' || !currentProjectId) return;
    if (projectCache[currentProjectId]) return;

    let active = true;
    setLoadingProject(true);
    apiRequest(`/api/projects/${currentProjectId}`)
      .then((data) => {
        if (active) {
          setProjectCache((prev) => ({
            ...prev,
            [currentProjectId]: { project: data.project, logs: data.logs || [] },
          }));
        }
      })
      .finally(() => {
        if (active) setLoadingProject(false);
      });

    return () => {
      active = false;
    };
  }, [user, currentProjectId, projectCache]);

  const refreshActiveProject = async () => {
    if (!currentProjectId) return;
    const data = await apiRequest(`/api/projects/${currentProjectId}`);
    setProjectCache((prev) => ({
      ...prev,
      [currentProjectId]: { project: data.project, logs: data.logs || [] },
    }));
  };

  const handleProjectDeleted = (deletedId) => {
    const remaining = projects.filter((p) => p.id !== deletedId);
    setProjects(remaining);
    setProjectCache((prev) => {
      const next = { ...prev };
      delete next[deletedId];
      return next;
    });
    if (remaining.length > 0) {
      setCurrentProjectId(remaining[0].id);
    } else {
      setCurrentProjectId(null);
      setNav('new');
    }
  };

  const handleAuthSuccess = (token, authedUser) => {
    setStoredToken(token);
    setProjectCache({});
    setProjects([]);
    setCurrentProjectId(null);
    setUser(authedUser);
    setNav(authedUser.role === 'student' ? 'overview' : 'teams');
  };

  const handleLogout = () => {
    setStoredToken('');
    setUser(null);
    setProjects([]);
    setProjectCache({});
    setCurrentProjectId(null);
    setMobileMenuOpen(false);
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-sm font-semibold text-slate-600">
        <div className="w-7 h-7 rounded-full border-2 border-slate-300 border-t-slate-900 animate-spin" />
        <span>Loading workspace...</span>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthSuccess={handleAuthSuccess} />;
  }

  const activeEntry = currentProjectId ? projectCache[currentProjectId] : null;
  const activeProject = activeEntry?.project || null;
  const activeLogs = activeEntry?.logs || [];

  const navItems = user.role === 'student' ? STUDENT_NAV : FACULTY_NAV;
  const currentNavLabel = navItems.find((item) => item.id === nav)?.label || 'Workspace';
  const projectNumbers = buildProjectNumberMap(projects);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        user={user}
        projects={projects}
        currentProjectId={currentProjectId}
        activeProject={activeProject}
        nav={nav}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectProject={(pid) => setCurrentProjectId(pid)}
        onSelectNav={(nextNav) => setNav(nextNav)}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Workspace Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="font-bold text-slate-900 truncate">{currentNavLabel}</span>
              {user.role === 'student' && activeProject && nav !== 'new' && (
                <>
                  <span className="text-slate-300">/</span>
                  <span className="text-slate-500 truncate max-w-[220px] sm:max-w-sm">
                    {activeProject.title}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {user.role === 'student' ? 'Student Workspace' : 'Mentor Portal'}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl mx-auto w-full">
          {user.role === 'student' ? (
            loadingProject && !activeProject && nav !== 'new' ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-36 rounded-2xl bg-slate-200/80" />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="h-24 rounded-xl bg-slate-200/70" />
                  <div className="h-24 rounded-xl bg-slate-200/70" />
                  <div className="h-24 rounded-xl bg-slate-200/70" />
                  <div className="h-24 rounded-xl bg-slate-200/70" />
                </div>
              </div>
            ) : nav === 'overview' ? (
              <StudentOverviewPage
                key={activeProject?.id || 'none'}
                project={activeProject}
                projectNumber={projectNumbers[activeProject?.id] || 1}
                logs={activeLogs}
                user={user}
                onProjectUpdated={refreshActiveProject}
                onProjectDeleted={handleProjectDeleted}
                onGoNew={() => setNav('new')}
              />
            ) : nav === 'blueprint' ? (
              <StudentBlueprintPage key={activeProject?.id || 'none'} project={activeProject} logs={activeLogs} user={user} />
            ) : nav === 'audit' ? (
              <StudentCodeAuditPage
                key={activeProject?.id || 'none'}
                project={activeProject}
                logs={activeLogs}
                onAuditSaved={(newLogs, newPhase, newPercent, newChecklist = null) => {
                  setProjectCache((prev) => {
                    const entry = prev[currentProjectId];
                    if (!entry) return prev;
                    return {
                      ...prev,
                      [currentProjectId]: {
                        project: {
                          ...entry.project,
                          current_phase: newPhase,
                          progress_percent: newPercent,
                          ...(newChecklist ? { checklist: newChecklist } : {}),
                        },
                        logs: newLogs,
                      },
                    };
                  });
                }}
              />
            ) : nav === 'chat' ? (
              <StudentMentorVivaPage key={activeProject?.id || 'none'} project={activeProject} />
            ) : (
              <StudentNewProjectPage
                user={user}
                onProjectCreated={(newProj, newLogs) => {
                  setProjects((prev) => [{ id: newProj.id, title: newProj.title }, ...prev]);
                  setProjectCache((prev) => ({
                    ...prev,
                    [newProj.id]: { project: newProj, logs: newLogs },
                  }));
                  setCurrentProjectId(newProj.id);
                  setNav('overview');
                }}
              />
            )
          ) : (
            <FacultyTeamsPage user={user} />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white/80 px-4 sm:px-8 py-4 mt-auto">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="font-bold text-slate-800">AI Academic Project Mentor</span>
              <span className="text-slate-300">•</span>
              <span>
                {user.role === 'faculty'
                  ? 'Mentor Evaluation & Governance Portal'
                  : 'Student Project Workspace'}
              </span>
              {user.college && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="text-slate-600 font-medium">{user.college}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-4">
              {user.role === 'faculty' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setNav('teams')}
                    className="hover:text-slate-900 font-medium transition cursor-pointer"
                  >
                    Assigned Teams
                  </button>
                  <button
                    type="button"
                    onClick={() => setNav('registry')}
                    className="hover:text-slate-900 font-medium transition cursor-pointer"
                  >
                    Department Registry
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setNav('overview')}
                    className="hover:text-slate-900 font-medium transition cursor-pointer"
                  >
                    Overview
                  </button>
                  <button
                    type="button"
                    onClick={() => setNav('blueprint')}
                    className="hover:text-slate-900 font-medium transition cursor-pointer"
                  >
                    Blueprint
                  </button>
                </>
              )}
              <span className="text-slate-400">© {new Date().getFullYear()} AAPM</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
