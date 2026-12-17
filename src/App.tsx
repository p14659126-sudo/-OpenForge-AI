import { useCallback, useEffect, useState } from 'react';
import { Menu, Moon, Sun, Wand2 } from 'lucide-react';
import { SidebarNav } from './components/SidebarNav.tsx';
import {
  clearAllProjects,
  DEFAULT_SETTINGS,
  deleteProjectById,
  getMetaValue,
  listProjects,
  loadSettings,
  saveProject,
  saveSettings,
  setMetaValue,
} from './lib/storage.ts';
import { createBlankProjectFiles, createStarterProjects, type GameTemplate } from './lib/templates.ts';
import { exportProjectAsZip, triggerBlobDownload } from './lib/zipUtils.ts';
import { AiGeneratorPage } from './pages/AiGeneratorPage.tsx';
import { CodeEditorPage } from './pages/CodeEditorPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { DocumentationPage } from './pages/DocumentationPage.tsx';
import { GameStudioPage } from './pages/GameStudioPage.tsx';
import { GitHubPage } from './pages/GitHubPage.tsx';
import { ProjectLibraryPage } from './pages/ProjectLibraryPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import type {
  GitHubAuthStatus,
  HealthStatus,
  NavPage,
  ProjectFramework,
  WorkspaceProject,
  WorkspaceSettings,
} from './types/workspace.ts';

const PAGE_TITLES: Record<NavPage, string> = {
  dashboard: 'Dashboard',
  generator: 'AI Generator',
  editor: 'Code Editor',
  games: 'Game Studio',
  library: 'Project Library',
  github: 'GitHub Integration',
  docs: 'Documentation',
  settings: 'Settings',
};

function generateProjectId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [projects, setProjects] = useState<WorkspaceProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [health, setHealth] = useState<HealthStatus>({
    ok: true,
    aiConfigured: false,
    githubOAuthConfigured: false,
  });
  const [authStatus, setAuthStatus] = useState<GitHubAuthStatus>({
    connected: false,
    user: null,
  });

  const refreshAuthStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/auth/status', { credentials: 'include' });
      if (resp.ok) {
        const data = (await resp.json()) as GitHubAuthStatus;
        setAuthStatus(data);
      }
    } catch {
      // Ignore network hiccup during status refresh
    }
  }, []);

  useEffect(() => {
    const htmlEl = document.documentElement;
    if (settings.theme === 'dark') {
      htmlEl.classList.add('dark');
    } else {
      htmlEl.classList.remove('dark');
    }
  }, [settings.theme]);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const loadedSettings = await loadSettings();
        let storedProjects = await listProjects();
        const seededFlag = await getMetaValue<boolean>('starters_seeded');

        if (!seededFlag && storedProjects.length === 0) {
          const starters = createStarterProjects();
          for (const starter of starters) {
            await saveProject(starter);
          }
          await setMetaValue('starters_seeded', true);
          storedProjects = await listProjects();
        }

        const savedActiveId = await getMetaValue<string>('active_project_id');
        if (!active) return;

        setSettings(loadedSettings);
        setProjects(storedProjects);
        const validActiveId =
          savedActiveId && storedProjects.some((p) => p.id === savedActiveId)
            ? savedActiveId
            : storedProjects[0]?.id || null;
        setActiveProjectId(validActiveId);
      } catch (err) {
        console.error('Failed to initialize workspace IndexedDB:', err);
      } finally {
        if (active) setLoadingWorkspace(false);
      }
    }

    async function loadServerStatus() {
      try {
        const healthResp = await fetch('/api/health');
        if (healthResp.ok && active) {
          setHealth((await healthResp.json()) as HealthStatus);
        }
      } catch {
        // Ignore offline health check error
      }
      await refreshAuthStatus();
    }

    void bootstrap();
    void loadServerStatus();

    return () => {
      active = false;
    };
  }, [refreshAuthStatus]);

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;

  const handleSelectProject = useCallback(
    (id: string, openEditor = false) => {
      setActiveProjectId(id);
      void setMetaValue('active_project_id', id);
      if (openEditor) {
        setActivePage('editor');
      }
    },
    [],
  );

  const handleCreateProject = useCallback(
    async (params: {
      name: string;
      description: string;
      framework: ProjectFramework;
      entryFile?: string;
      files?: Record<string, string>;
      source?: WorkspaceProject['source'];
    }): Promise<WorkspaceProject> => {
      const now = new Date().toISOString();
      const blank = createBlankProjectFiles(params.framework, params.name);
      const newProject: WorkspaceProject = {
        id: generateProjectId(),
        name: params.name,
        description: params.description,
        framework: params.framework,
        entryFile: params.entryFile || blank.entryFile,
        files: params.files || blank.files,
        createdAt: now,
        updatedAt: now,
        source: params.source || 'blank',
      };
      const saved = await saveProject(newProject);
      const refreshed = await listProjects();
      setProjects(refreshed);
      setActiveProjectId(saved.id);
      await setMetaValue('active_project_id', saved.id);
      return saved;
    },
    [],
  );

  const handleSaveProject = useCallback(async (updated: WorkspaceProject) => {
    await saveProject(updated);
    const refreshed = await listProjects();
    setProjects(refreshed);
  }, []);

  const handleRenameProject = useCallback(
    async (id: string, newName: string) => {
      const target = projects.find((p) => p.id === id);
      if (!target) return;
      await saveProject({ ...target, name: newName });
      setProjects(await listProjects());
    },
    [projects],
  );

  const handleDuplicateProject = useCallback(
    async (project: WorkspaceProject) => {
      const now = new Date().toISOString();
      const copy: WorkspaceProject = {
        ...project,
        id: generateProjectId(),
        name: `${project.name} (Copy)`,
        createdAt: now,
        updatedAt: now,
        files: { ...project.files },
      };
      const saved = await saveProject(copy);
      setProjects(await listProjects());
      setActiveProjectId(saved.id);
      await setMetaValue('active_project_id', saved.id);
    },
    [],
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      await deleteProjectById(id);
      const refreshed = await listProjects();
      setProjects(refreshed);
      if (activeProjectId === id) {
        const nextId = refreshed[0]?.id || null;
        setActiveProjectId(nextId);
        if (nextId) {
          await setMetaValue('active_project_id', nextId);
        }
      }
    },
    [activeProjectId],
  );

  const handleExportProject = useCallback(async (project: WorkspaceProject) => {
    const blob = await exportProjectAsZip(project);
    const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
    triggerBlobDownload(blob, `${slug}.zip`);
  }, []);

  const handleCloneGameTemplate = useCallback(
    async (template: GameTemplate): Promise<WorkspaceProject> => {
      return handleCreateProject({
        name: template.name,
        description: template.description,
        framework: 'game',
        entryFile: 'index.html',
        files: { ...template.files },
        source: 'game-template',
      });
    },
    [handleCreateProject],
  );

  const handleUpdateSettings = useCallback(async (next: WorkspaceSettings) => {
    setSettings(next);
    await saveSettings(next);
  }, []);

  const handleResetStarters = useCallback(async () => {
    const starters = createStarterProjects();
    for (const s of starters) {
      await saveProject({
        ...s,
        id: generateProjectId(),
        updatedAt: new Date().toISOString(),
      });
    }
    const refreshed = await listProjects();
    setProjects(refreshed);
    if (!activeProjectId && refreshed[0]) {
      setActiveProjectId(refreshed[0].id);
    }
  }, [activeProjectId]);

  const handleClearAllProjects = useCallback(async () => {
    await clearAllProjects();
    setProjects([]);
    setActiveProjectId(null);
  }, []);

  const handleCreateQuickBlank = useCallback(async () => {
    const created = await handleCreateProject({
      name: `Project ${projects.length + 1}`,
      description: 'New workspace project.',
      framework: settings.defaultFramework,
      source: 'blank',
    });
    setActivePage('editor');
    setActiveProjectId(created.id);
  }, [handleCreateProject, projects.length, settings.defaultFramework]);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      <SidebarNav
        activePage={activePage}
        onNavigate={setActivePage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        projectCount={projects.length}
        activeProjectName={activeProject?.name}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6 dark:border-slate-800 dark:bg-[#0E1420]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                OpenForge AI
              </span>
              <span className="text-slate-400" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {PAGE_TITLES[activePage]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                void handleUpdateSettings({
                  ...settings,
                  theme: settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              title={settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label={
                settings.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
              }
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActivePage('generator')}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>New AI App</span>
            </button>
          </div>
        </header>

        {/* Main Page Content */}
        <main className="flex-1 overflow-y-auto">
          {loadingWorkspace ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Loading workspace...
            </div>
          ) : (
            <>
              {activePage === 'dashboard' && (
                <DashboardPage
                  projects={projects}
                  activeProjectId={activeProjectId}
                  aiConfigured={health.aiConfigured}
                  githubConnected={authStatus.connected}
                  onNavigate={setActivePage}
                  onSelectProject={handleSelectProject}
                  onCreateBlankProject={() => void handleCreateQuickBlank()}
                  onExportProject={(p) => void handleExportProject(p)}
                />
              )}

              {activePage === 'generator' && (
                <AiGeneratorPage
                  defaultFramework={settings.defaultFramework}
                  aiConfigured={health.aiConfigured}
                  onSaveGeneratedProject={(proj) =>
                    handleCreateProject({
                      ...proj,
                      source: 'ai',
                    })
                  }
                  onOpenProjectInEditor={(id) => handleSelectProject(id, true)}
                />
              )}

              {activePage === 'editor' && (
                <CodeEditorPage
                  project={activeProject}
                  settings={settings}
                  onSaveProject={handleSaveProject}
                  onExportProject={(p) => void handleExportProject(p)}
                  onNavigate={setActivePage}
                />
              )}

              {activePage === 'games' && (
                <GameStudioPage
                  onCloneGameTemplate={handleCloneGameTemplate}
                  onSaveGeneratedGame={(proj) =>
                    handleCreateProject({
                      ...proj,
                      source: 'ai',
                    })
                  }
                  onOpenInEditor={(id) => handleSelectProject(id, true)}
                />
              )}

              {activePage === 'library' && (
                <ProjectLibraryPage
                  projects={projects}
                  activeProjectId={activeProjectId}
                  onSelectProject={handleSelectProject}
                  onCreateProject={handleCreateProject}
                  onRenameProject={handleRenameProject}
                  onDuplicateProject={handleDuplicateProject}
                  onDeleteProject={handleDeleteProject}
                  onExportProject={(p) => void handleExportProject(p)}
                />
              )}

              {activePage === 'github' && (
                <GitHubPage
                  activeProject={activeProject}
                  githubOAuthConfigured={health.githubOAuthConfigured}
                  authStatus={authStatus}
                  onRefreshAuthStatus={refreshAuthStatus}
                />
              )}

              {activePage === 'docs' && <DocumentationPage />}

              {activePage === 'settings' && (
                <SettingsPage
                  settings={settings}
                  health={health}
                  projectCount={projects.length}
                  onUpdateSettings={handleUpdateSettings}
                  onResetStarters={handleResetStarters}
                  onClearAllProjects={handleClearAllProjects}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
