import { GoogleGenAI } from '@google/genai';

export type ProjectFramework = 'html' | 'react' | 'game';
export type ThinkingLevelOption = 'low' | 'medium' | 'high';

export interface GeneratedProjectPayload {
  name: string;
  description: string;
  framework: ProjectFramework;
  entryFile: string;
  files: Array<{
    path: string;
    content: string;
  }>;
  summary: string;
}

function createAiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiServiceError(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      400,
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export class AiServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'AiServiceError';
    this.statusCode = statusCode;
  }
}

const PROJECT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Short descriptive project title (2-5 words).' },
    description: { type: 'string', description: 'Concise 1-sentence description of the project.' },
    entryFile: {
      type: 'string',
      description: 'Main entry file path (e.g., index.html for HTML/Game, or src/App.tsx for React).',
    },
    summary: { type: 'string', description: 'Brief architectural summary of generated files.' },
    files: {
      type: 'array',
      description: 'Complete source files for the project. No placeholders or TODOs.',
      items: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative file path such as index.html, styles.css, app.js, or src/App.tsx' },
          content: { type: 'string', description: 'Complete file source code.' },
        },
        required: ['path', 'content'],
      },
    },
  },
  required: ['name', 'description', 'entryFile', 'summary', 'files'],
} as const;

function buildSystemInstruction(framework: ProjectFramework): string {
  const commonRules = [
    'You are an expert senior frontend and game developer generating complete, immediately runnable browser projects.',
    'Write clean, readable, modular code with zero external CDN script tags unless strictly CSS-free or self-contained.',
    'Every button, form, keyboard handler, and state update must be 100% functional. Never leave TODO comments or placeholder stubs.',
    'Ensure responsive layouts, crisp visual design, WCAG AA contrast, and clean typography.',
  ];

  if (framework === 'react') {
    return [
      ...commonRules,
      'Generate a React + TypeScript project runnable in an in-browser ESM sandbox.',
      'Include: index.html (with <div id="root"></div>), src/index.css, src/main.tsx (mounting <App /> with createRoot from "react-dom/client"), and src/App.tsx plus any modular helper components under src/components/.',
      'Only import from "react", "react-dom/client", "lucide-react", or relative project files (e.g. "./components/Header.tsx" or "./index.css"). Do NOT import external packages that are not installed.',
      'Set entryFile to "src/App.tsx".',
    ].join(' ');
  }

  if (framework === 'game') {
    return [
      ...commonRules,
      'Generate a complete, playable 2D HTML5 Canvas browser game.',
      'Include index.html, styles.css, and game.js (loaded via <link rel="stylesheet" href="styles.css"> and <script src="game.js" defer></script>).',
      'Implement a smooth requestAnimationFrame loop with delta-time clamping, responsive canvas scaling, crisp keyboard controls (Arrow keys and WASD, plus Space/R for action/restart), a clear HUD for score/lives/high score (stored safely in memory or try/catch localStorage), and an immediate Restart / Play Again button.',
      'Set entryFile to "index.html".',
    ].join(' ');
  }

  return [
    ...commonRules,
    'Generate a clean vanilla HTML, CSS, and JavaScript web application.',
    'Include index.html, styles.css, and app.js (linked via <link rel="stylesheet" href="styles.css"> and <script src="app.js" defer></script>).',
    'Set entryFile to "index.html".',
  ].join(' ');
}

function normalizeProjectPath(rawPath: string): string | null {
  const cleaned = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!cleaned || cleaned.includes('..') || cleaned.includes('\0')) {
    return null;
  }
  return cleaned;
}

function mapAiSdkError(err: unknown): AiServiceError {
  if (err instanceof AiServiceError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
    return new AiServiceError(
      'Gemini API authentication failed. Verify GEMINI_API_KEY in Settings > Secrets.',
      403,
    );
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(msg)) {
    return new AiServiceError(
      'Gemini API quota exceeded (429). Please retry shortly or check your API quota in Settings > Secrets.',
      429,
    );
  }
  return new AiServiceError(`AI generation failed: ${msg}`, 502);
}

export async function generateProjectWithAI(params: {
  prompt: string;
  framework: ProjectFramework;
  thinkingLevel?: ThinkingLevelOption;
}): Promise<GeneratedProjectPayload> {
  const ai = createAiClient();

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: buildSystemInstruction(params.framework),
      input: `Build a complete ${params.framework === 'game' ? '2D HTML5 Canvas browser game' : params.framework === 'react' ? 'React + TypeScript application' : 'HTML/CSS/JavaScript web application'} based on this specification:\n\n${params.prompt}`,
      generation_config: {
        thinking_level: params.thinkingLevel || 'medium',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PROJECT_JSON_SCHEMA as unknown as Record<string, unknown>,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new AiServiceError('Model returned an empty response. Please try again.', 502);
    }

    const parsed = JSON.parse(rawText) as {
      name?: string;
      description?: string;
      entryFile?: string;
      summary?: string;
      files?: Array<{ path?: string; content?: string }>;
    };

    const normalizedFiles: Array<{ path: string; content: string }> = [];
    for (const file of parsed.files || []) {
      if (typeof file.path !== 'string' || typeof file.content !== 'string') continue;
      const safePath = normalizeProjectPath(file.path);
      if (!safePath) continue;
      normalizedFiles.push({ path: safePath, content: file.content });
    }

    if (normalizedFiles.length === 0) {
      throw new AiServiceError('AI response did not include any valid source files.', 502);
    }

    const entryFile =
      (parsed.entryFile && normalizeProjectPath(parsed.entryFile)) ||
      (params.framework === 'react' ? 'src/App.tsx' : 'index.html');

    return {
      name: (parsed.name || 'Generated Project').slice(0, 80),
      description: (parsed.description || params.prompt).slice(0, 240),
      framework: params.framework,
      entryFile,
      summary: parsed.summary || 'Generated project files ready for editing and live preview.',
      files: normalizedFiles,
    };
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new AiServiceError('AI returned malformed JSON output. Please retry.', 502);
    }
    throw mapAiSdkError(err);
  }
}

export async function refineProjectWithAI(params: {
  instruction: string;
  framework: ProjectFramework;
  files: Record<string, string>;
}): Promise<GeneratedProjectPayload> {
  const ai = createAiClient();

  const fileSnapshot = Object.entries(params.files)
    .map(([filePath, content]) => `--- FILE: ${filePath} ---\n${content}`)
    .join('\n\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: buildSystemInstruction(params.framework),
      input: `Update the existing project files according to this change request:\n${params.instruction}\n\nReturn the full updated set of project files.\n\nCurrent project files:\n${fileSnapshot}`,
      generation_config: {
        thinking_level: 'medium',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PROJECT_JSON_SCHEMA as unknown as Record<string, unknown>,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new AiServiceError('Model returned an empty response. Please try again.', 502);
    }

    const parsed = JSON.parse(rawText) as {
      name?: string;
      description?: string;
      entryFile?: string;
      summary?: string;
      files?: Array<{ path?: string; content?: string }>;
    };

    const normalizedFiles: Array<{ path: string; content: string }> = [];
    for (const file of parsed.files || []) {
      if (typeof file.path !== 'string' || typeof file.content !== 'string') continue;
      const safePath = normalizeProjectPath(file.path);
      if (!safePath) continue;
      normalizedFiles.push({ path: safePath, content: file.content });
    }

    if (normalizedFiles.length === 0) {
      throw new AiServiceError('AI refinement returned no valid files.', 502);
    }

    return {
      name: (parsed.name || 'Updated Project').slice(0, 80),
      description: (parsed.description || params.instruction).slice(0, 240),
      framework: params.framework,
      entryFile:
        (parsed.entryFile && normalizeProjectPath(parsed.entryFile)) ||
        (params.framework === 'react' ? 'src/App.tsx' : 'index.html'),
      summary: parsed.summary || 'Updated project files.',
      files: normalizedFiles,
    };
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new AiServiceError('AI returned malformed JSON output. Please retry.', 502);
    }
    throw mapAiSdkError(err);
  }
}
