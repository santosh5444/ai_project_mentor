import { useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from './api';
import AuthPage from './components/AuthPage';
import Sidebar from './components/Sidebar';
import StudentOverviewPage from './pages/StudentOverviewPage';
import StudentBlueprintPage from './pages/StudentBlueprintPage';
import StudentCodeAuditPage from './pages/StudentCodeAuditPage';
import StudentMentorVivaPage from './pages/StudentMentorVivaPage';
import StudentNewProjectPage from './pages/StudentNewProjectPage';
import { FacultyTeamsPage, FacultyRegistryPage } from './pages/FacultyPages';

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  const [projects, setProjects] = useState([]);
  const [currentProjectId, setCurrentProjectId] = useState(null);
  const [projectCache, setProjectCache] = useState({});
  const [nav, setNav] = useState('overview');
  const [loadingProject, setLoadingProject] = useState(false);

  // Restore session from token (or pre-warm sleeping backend while on Auth screen)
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
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm font-semibold text-slate-500">
        Loading workspace...
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthSuccess={handleAuthSuccess} />;
  }

  const activeEntry = currentProjectId ? projectCache[currentProjectId] : null;
  const activeProject = activeEntry?.project || null;
  const activeLogs = activeEntry?.logs || [];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <Sidebar
        user={user}
        projects={projects}
        currentProjectId={currentProjectId}
        activeProject={activeProject}
        nav={nav}
        onSelectProject={(pid) => setCurrentProjectId(pid)}
        onSelectNav={(nextNav) => setNav(nextNav)}
        onLogout={handleLogout}
      />

      <main className="flex-1 min-w-0 p-5 sm:p-8 max-w-6xl mx-auto w-full">
        {user.role === 'student' ? (
          loadingProject && !activeProject && nav !== 'new' ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Loading project workspace...
            </div>
          ) : nav === 'overview' ? (
            <StudentOverviewPage
              project={activeProject}
              logs={activeLogs}
              user={user}
              onProjectUpdated={refreshActiveProject}
            />
          ) : nav === 'blueprint' ? (
            <StudentBlueprintPage project={activeProject} user={user} />
          ) : nav === 'audit' ? (
            <StudentCodeAuditPage
              project={activeProject}
              logs={activeLogs}
              onAuditSaved={(newLogs, newPhase, newPercent) => {
                setProjectCache((prev) => ({
                  ...prev,
                  [currentProjectId]: {
                    project: {
                      ...activeProject,
                      current_phase: newPhase,
                      progress_percent: newPercent,
                    },
                    logs: newLogs,
                  },
                }));
              }}
            />
          ) : nav === 'chat' ? (
            <StudentMentorVivaPage project={activeProject} />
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
        ) : nav === 'teams' ? (
          <FacultyTeamsPage user={user} />
        ) : (
          <FacultyRegistryPage />
        )}
      </main>
    </div>
  );
}
