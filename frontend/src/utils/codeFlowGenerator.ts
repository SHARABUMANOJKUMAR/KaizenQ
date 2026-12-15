export type CodeFlowKind =
  | 'start'
  | 'function'
  | 'condition'
  | 'loop'
  | 'io'
  | 'process'
  | 'return'
  | 'error'
  | 'end';

export interface CodeFlowNode {
  id: string;
  kind: CodeFlowKind;
  label: string;
  badge: string;
  description: string;
  fullCode?: string;
  lineNum?: number;
  outputPreview?: string;
}

export interface FlowExecutionMeta {
  success: boolean;
  stdout?: string | null;
  stderr?: string | null;
  compileOutput?: string | null;
  executionTimeMs?: number;
}

const cleanText = (raw: string, maxLen = 36): string => {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Step';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1)}…` : cleaned;
};

const extractErrorLine = (errorText: string): number | undefined => {
  const match =
    errorText.match(/line\s+(\d+)/i) ||
    errorText.match(/:(\d+):\d+/) ||
    errorText.match(/\.java:(\d+):/i) ||
    errorText.match(/\.py", line (\d+)/i);
  if (match && match[1]) {
    const n = parseInt(match[1], 10);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  }
  return undefined;
};

export function generateCodeFlowSteps(
  code: string,
  language: string,
  executionResult?: FlowExecutionMeta | null
): CodeFlowNode[] {
  const rawLines = code.split('\n');
  const parsed: { text: string; lineNum: number }[] = [];

  rawLines.forEach((raw, idx) => {
    const trimmed = raw.trim();
    if (
      !trimmed ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('#!') ||
      (trimmed.startsWith('#') && !trimmed.startsWith('#include')) ||
      trimmed.startsWith('/*') ||
      trimmed.startsWith('*') ||
      trimmed === '{' ||
      trimmed === '}' ||
      trimmed === '};'
    ) {
      return;
    }
    parsed.push({ text: trimmed, lineNum: idx + 1 });
  });

  if (parsed.length === 0) return [];

  const errorText =
    executionResult && !executionResult.success
      ? [executionResult.compileOutput, executionResult.stderr].filter(Boolean).join('\n').trim()
      : '';
  const liveStdout =
    executionResult && executionResult.success && executionResult.stdout
      ? executionResult.stdout.trim()
      : '';
  const errorLineNum = errorText ? extractErrorLine(errorText) : undefined;
  let matchedErrorNode = false;

  const nodes: CodeFlowNode[] = [
    {
      id: 'start',
      kind: 'start',
      label: 'Start',
      badge: language.toUpperCase(),
      description: `Program execution begins in ${language.toUpperCase()} runtime (${parsed.length} active ${parsed.length === 1 ? 'line' : 'lines'}).`,
    },
  ];

  const limit = Math.min(parsed.length, 18);
  for (let i = 0; i < limit; i++) {
    const { text, lineNum } = parsed[i];
    const lower = text.toLowerCase();

    if (errorText && errorLineNum === lineNum) {
      matchedErrorNode = true;
      nodes.push({
        id: `n-${i}`,
        kind: 'error',
        label: cleanText(text),
        badge: 'Error',
        description: errorText,
        fullCode: text,
        lineNum,
      });
      continue;
    }

    if (/^(import |from |#include |using |require\(|package )/.test(lower)) {
      nodes.push({
        id: `n-${i}`,
        kind: 'process',
        label: cleanText(text),
        badge: 'Import',
        description: `Loads external module or dependency (${cleanText(text, 48)}) at line ${lineNum}.`,
        fullCode: text,
        lineNum,
      });
    } else if (/^(if|elif|else if)\b/.test(lower)) {
      const cond = text.replace(/^(if|elif|else if)\s*/i, '').replace(/[:{]\s*$/, '').trim();
      nodes.push({
        id: `n-${i}`,
        kind: 'condition',
        label: cleanText(text.replace(/[:{]\s*$/, '')),
        badge: 'Decision',
        description: `Evaluates condition "${cond || 'expression'}" at line ${lineNum}. Branches into this block when true.`,
        fullCode: text,
        lineNum,
      });
    } else if (/^else\b/.test(lower)) {
      nodes.push({
        id: `n-${i}`,
        kind: 'condition',
        label: 'Else Branch',
        badge: 'Branch',
        description: `Fallback execution path at line ${lineNum} when preceding conditions evaluate to false.`,
        fullCode: text,
        lineNum,
      });
    } else if (/^(for|while|do)\b/.test(lower)) {
      const loopExpr = text.replace(/^(for|while|do)\s*/i, '').replace(/[:{]\s*$/, '').trim();
      nodes.push({
        id: `n-${i}`,
        kind: 'loop',
        label: cleanText(text.replace(/[:{]\s*$/, '')),
        badge: 'Loop',
        description: `Repeats loop "${loopExpr || 'block'}" starting at line ${lineNum} until termination.`,
        fullCode: text,
        lineNum,
      });
    } else if (/^(def |function |async function |class |public |private |fn |func |void |int main)/.test(lower)) {
      const sig = text.replace(/[:{]\s*$/, '').trim();
      nodes.push({
        id: `n-${i}`,
        kind: 'function',
        label: cleanText(sig),
        badge: lower.startsWith('class ') ? 'Class' : 'Function',
        description: `Declares "${sig}" at line ${lineNum}.`,
        fullCode: text,
        lineNum,
      });
    } else if (/(print\(|console\.log|system\.out\.print|printf|cout\s*<<|puts\(|cat\(|println)/.test(lower)) {
      nodes.push({
        id: `n-${i}`,
        kind: 'io',
        label: cleanText(text),
        badge: 'Output',
        description: liveStdout
          ? `Writes to stdout at line ${lineNum}. Live output: ${cleanText(liveStdout, 80)}`
          : `Writes formatted output to standard output (stdout) at line ${lineNum}.`,
        fullCode: text,
        lineNum,
        outputPreview: liveStdout ? cleanText(liveStdout, 32) : undefined,
      });
    } else if (/(input\(|scanf|cin\s*>>|readline|scanner)/.test(lower)) {
      nodes.push({
        id: `n-${i}`,
        kind: 'io',
        label: cleanText(text),
        badge: 'Input',
        description: `Reads user/stream data from standard input (stdin) at line ${lineNum}.`,
        fullCode: text,
        lineNum,
      });
    } else if (/^return\b/.test(lower)) {
      const retVal = text.replace(/^return\s*/i, '').replace(/;$/, '').trim();
      nodes.push({
        id: `n-${i}`,
        kind: 'return',
        label: cleanText(text),
        badge: 'Return',
        description: `Returns ${retVal ? `"${retVal}"` : 'control'} from the current function at line ${lineNum}.`,
        fullCode: text,
        lineNum,
      });
    } else {
      const assignMatch = text.match(/^(?:let|const|var|int|float|double|string|String|bool|boolean|auto)?\s*([A-Za-z_]\w*)\s*=[^=]/);
      nodes.push({
        id: `n-${i}`,
        kind: 'process',
        label: cleanText(text),
        badge: assignMatch ? 'Var' : 'Step',
        description: assignMatch
          ? `Sets variable "${assignMatch[1]}" at line ${lineNum}: ${text}`
          : `Executes statement at line ${lineNum}: ${text}`,
        fullCode: text,
        lineNum,
      });
    }
  }

  if (errorText && !matchedErrorNode) {
    nodes.push({
      id: 'err-node',
      kind: 'error',
      label: cleanText(errorText.split('\n')[0] || 'Execution Error'),
      badge: 'Error',
      description: errorText,
      lineNum: errorLineNum,
    });
  }

  nodes.push({
    id: 'end',
    kind: errorText ? 'error' : 'end',
    label: errorText ? 'Failed' : liveStdout ? cleanText(liveStdout, 24) : 'End',
    badge: errorText
      ? 'Halted'
      : executionResult?.executionTimeMs !== undefined
      ? `${Math.round(executionResult.executionTimeMs)}ms`
      : 'Complete',
    description: errorText
      ? `Execution stopped due to an error in ${language.toUpperCase()}. Click the Error node for details.`
      : liveStdout
      ? `Program finished cleanly in ${Math.round(executionResult?.executionTimeMs ?? 0)}ms. Output: ${liveStdout}`
      : `Program execution finishes cleanly in ${language.toUpperCase()} runtime.`,
    outputPreview: liveStdout ? cleanText(liveStdout, 36) : undefined,
  });
  return nodes;
}
