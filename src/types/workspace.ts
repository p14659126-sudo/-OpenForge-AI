export type ProjectFramework = 'html' | 'react' | 'game';

export type NavPage =
  | 'dashboard'
  | 'generator'
  | 'editor'
  | 'games'
  | 'library'
  | 'github'
  | 'docs'
  | 'settings';

export interface WorkspaceProject {
  id: string;
  name: string;
  description: string;
  framework: ProjectFramework;
  entryFile: string;
  files: Record<string, string>;
  createdAt: string;
  updatedAt: string;
  source?: 'starter' | 'ai' | 'game-template' | 'imported' | 'blank';
}

export interface WorkspaceSettings {
  theme: 'dark' | 'light';
  editorFontSize: number;
  tabSize: number;
  wordWrap: 'on' | 'off';
  autoRunPreview: boolean;
  defaultFramework: ProjectFramework;
}

export interface PreviewConsoleEntry {
  id: string;
  level: 'error' | 'warn' | 'info';
  message: string;
  line?: number;
  column?: number;
  timestamp: string;
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
}

export interface GitHubAuthStatus {
  connected: boolean;
  user: GitHubUser | null;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  description: string | null;
  default_branch: string;
  updated_at: string;
  owner: {
    login: string;
  };
}

export interface GitHubCommitSummary {
  sha: string;
  html_url: string;
  message: string;
  authorName: string;
  date: string;
}

export interface HealthStatus {
  ok: boolean;
  aiConfigured: boolean;
  githubOAuthConfigured: boolean;
}
