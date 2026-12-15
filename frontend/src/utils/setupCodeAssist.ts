import type { Monaco } from '@monaco-editor/react';
import { firebaseAuth } from '../lib/firebase';

export type CodeAssistMode = 'beginner' | 'pro';

export interface CodeAssistOptions {
  apiBaseUrl?: string;
  mode: CodeAssistMode;
  isAssessment?: boolean;
  getAuthToken?: () => Promise<string | null>;
}

interface JediCompletionItem {
  name: string;
  type: string;
  detail: string;
}

interface LocalSnippetDef {
  label: string;
  insertText: string;
  documentation: string;
}

const PYTHON_SNIPPETS: LocalSnippetDef[] = [
  {
    label: 'for',
    insertText: 'for ${1:item} in ${2:items}:\n    ${3:pass}',
    documentation: 'Iterate over items in a sequence',
  },
  {
    label: 'forr',
    insertText: 'for ${1:i} in range(${2:n}):\n    ${3:pass}',
    documentation: 'Range-based for loop (0 to n-1)',
  },
  {
    label: 'if',
    insertText: 'if ${1:condition}:\n    ${2:pass}',
    documentation: 'Conditional if block',
  },
  {
    label: 'ifelse',
    insertText: 'if ${1:condition}:\n    ${2:pass}\nelse:\n    ${3:pass}',
    documentation: 'Conditional if / else block',
  },
  {
    label: 'while',
    insertText: 'while ${1:condition}:\n    ${2:pass}',
    documentation: 'Conditional while loop',
  },
  {
    label: 'def',
    insertText: 'def ${1:function_name}(${2:params}):\n    ${3:pass}',
    documentation: 'Define a Python function',
  },
  {
    label: 'class',
    insertText: 'class ${1:ClassName}:\n    def __init__(self${2:, arg}):\n        ${3:pass}',
    documentation: 'Define a Python class with __init__',
  },
  {
    label: 'try',
    insertText: 'try:\n    ${1:pass}\nexcept ${2:Exception} as ${3:e}:\n    ${4:print(e)}',
    documentation: 'try / except error handling block',
  },
  {
    label: 'main',
    insertText: 'def main():\n    ${1:pass}\n\nif __name__ == "__main__":\n    main()',
    documentation: 'Standard Python entry-point guard',
  },
];

const DEFAULT_API_BASE =
  ((import.meta.env as Record<string, string | undefined>).VITE_CODE_ASSIST_URL || '').trim().replace(/\/+$/, '');

async function defaultGetAuthToken(): Promise<string | null> {
  try {
    if (firebaseAuth?.currentUser) {
      return await firebaseAuth.currentUser.getIdToken();
    }
    return localStorage.getItem('shaivika_auth_token') || null;
  } catch {
    return null;
  }
}

function mapJediKind(monaco: Monaco, jediType: string): number {
  const Kind = monaco.languages.CompletionItemKind;
  switch (jediType.toLowerCase()) {
    case 'function':
      return Kind.Function;
    case 'class':
      return Kind.Class;
    case 'module':
      return Kind.Module;
    case 'keyword':
      return Kind.Keyword;
    case 'param':
    case 'instance':
    case 'variable':
      return Kind.Variable;
    case 'property':
      return Kind.Property;
    default:
      return Kind.Text;
  }
}

export function setupCodeAssist(
  monaco: Monaco,
  _editor: unknown,
  initialOptions: CodeAssistOptions
) {
  let state: CodeAssistOptions = { ...initialOptions };
  let jediTimer: ReturnType<typeof setTimeout> | null = null;
  let jediAbort: AbortController | null = null;
  let aiTimer: ReturnType<typeof setTimeout> | null = null;
  let aiAbort: AbortController | null = null;

  const baseUrl = () => (state.apiBaseUrl ?? DEFAULT_API_BASE).replace(/\/+$/, '');
  const getToken = () => (state.getAuthToken ? state.getAuthToken() : defaultGetAuthToken());

  // Layer 1 + Layer 2: Instant Local Snippets + Context-Aware Jedi Completions
  const completionDisposable = monaco.languages.registerCompletionItemProvider('python', {
    triggerCharacters: ['.'],
    provideCompletionItems: async (
      model: Parameters<Parameters<Monaco['languages']['registerCompletionItemProvider']>[1]['provideCompletionItems']>[0],
      position: Parameters<Parameters<Monaco['languages']['registerCompletionItemProvider']>[1]['provideCompletionItems']>[1],
      _context: Parameters<Parameters<Monaco['languages']['registerCompletionItemProvider']>[1]['provideCompletionItems']>[2],
      token: Parameters<Parameters<Monaco['languages']['registerCompletionItemProvider']>[1]['provideCompletionItems']>[3]
    ) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const linePrefix = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
      const isAfterDot = linePrefix.trimEnd().endsWith('.') || /\.\w*$/.test(linePrefix);

      // Local snippets (never shown after ".")
      const snippetSuggestions = !isAfterDot
        ? PYTHON_SNIPPETS.map((s) => ({
            label: { label: s.label, description: 'snippet' },
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: s.insertText,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: s.documentation,
            detail: 'snippet',
            sortText: `0_${s.label}`,
            range,
          }))
        : [];

      // Assessment mode disables Jedi & AI completely
      if (state.isAssessment || !baseUrl()) {
        return { suggestions: snippetSuggestions };
      }

      const code = model.getValue();
      if (code.length > 50 * 1024) {
        return { suggestions: snippetSuggestions };
      }

      // Cancel any prior in-flight Jedi request
      if (jediTimer) clearTimeout(jediTimer);
      if (jediAbort) jediAbort.abort();

      const jediItems = await new Promise<JediCompletionItem[]>((resolve) => {
        jediTimer = setTimeout(async () => {
          if (token.isCancellationRequested) {
            resolve([]);
            return;
          }
          const controller = new AbortController();
          jediAbort = controller;
          token.onCancellationRequested(() => controller.abort());

          try {
            const jwt = await getToken();
            if (!jwt) {
              resolve([]);
              return;
            }
            const resp = await fetch(`${baseUrl()}/complete`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${jwt}`,
              },
              body: JSON.stringify({
                code,
                line: position.lineNumber,
                column: position.column - 1,
              }),
              signal: controller.signal,
            });
            if (!resp.ok) {
              resolve([]);
              return;
            }
            const data = (await resp.json()) as { items?: JediCompletionItem[] };
            resolve(Array.isArray(data.items) ? data.items : []);
          } catch {
            // Graceful silent fallback to local snippets
            resolve([]);
          }
        }, 120);
      });

      const jediSuggestions = jediItems.map((item, idx) => ({
        label: { label: item.name, description: item.detail || item.type },
        kind: mapJediKind(monaco, item.type),
        insertText: item.name,
        detail: item.detail || item.type,
        sortText: `1_${String(idx).padStart(3, '0')}_${item.name}`,
        range,
      }));

      return {
        suggestions: [...snippetSuggestions, ...jediSuggestions],
      };
    },
  });

  // Layer 3: AI Ghost Text (Pro mode only, disabled in Beginner & Assessment modes)
  const inlineDisposable = monaco.languages.registerInlineCompletionsProvider('python', {
    provideInlineCompletions: async (
      model: Parameters<Parameters<Monaco['languages']['registerInlineCompletionsProvider']>[1]['provideInlineCompletions']>[0],
      position: Parameters<Parameters<Monaco['languages']['registerInlineCompletionsProvider']>[1]['provideInlineCompletions']>[1],
      _context: Parameters<Parameters<Monaco['languages']['registerInlineCompletionsProvider']>[1]['provideInlineCompletions']>[2],
      token: Parameters<Parameters<Monaco['languages']['registerInlineCompletionsProvider']>[1]['provideInlineCompletions']>[3]
    ) => {
      if (state.isAssessment || state.mode !== 'pro' || !baseUrl()) {
        return { items: [] };
      }

      const startLine = Math.max(1, position.lineNumber - 60);
      const endLine = Math.min(model.getLineCount(), position.lineNumber + 10);
      const prefix = model.getValueInRange({
        startLineNumber: startLine,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });
      const suffix = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: position.column,
        endLineNumber: endLine,
        endColumn: model.getLineMaxColumn(endLine),
      });

      if (!prefix.trim() || prefix.length > 6 * 1024 || suffix.length > 2 * 1024) {
        return { items: [] };
      }

      if (aiTimer) clearTimeout(aiTimer);
      if (aiAbort) aiAbort.abort();

      const ghostText = await new Promise<string>((resolve) => {
        aiTimer = setTimeout(async () => {
          if (token.isCancellationRequested) {
            resolve('');
            return;
          }
          const controller = new AbortController();
          aiAbort = controller;
          token.onCancellationRequested(() => controller.abort());

          try {
            const jwt = await getToken();
            if (!jwt) {
              resolve('');
              return;
            }
            const resp = await fetch(`${baseUrl()}/ai-complete`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${jwt}`,
              },
              body: JSON.stringify({ prefix, suffix }),
              signal: controller.signal,
            });
            if (!resp.ok) {
              resolve('');
              return;
            }
            const data = (await resp.json()) as { text?: string };
            resolve(typeof data.text === 'string' ? data.text : '');
          } catch {
            resolve('');
          }
        }, 600);
      });

      if (!ghostText || token.isCancellationRequested) {
        return { items: [] };
      }

      return {
        items: [
          {
            insertText: ghostText,
            range: new monaco.Range(
              position.lineNumber,
              position.column,
              position.lineNumber,
              position.column
            ),
          },
        ],
      };
    },
    freeInlineCompletions: () => {},
  });

  return {
    updateOptions(next: Partial<CodeAssistOptions>) {
      state = { ...state, ...next };
    },
    dispose() {
      if (jediTimer) clearTimeout(jediTimer);
      if (aiTimer) clearTimeout(aiTimer);
      if (jediAbort) jediAbort.abort();
      if (aiAbort) aiAbort.abort();
      completionDisposable.dispose();
      inlineDisposable.dispose();
    },
  };
}
