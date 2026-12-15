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
}

export interface FlowExecutionMeta {
  success: boolean;
  stderr?: string | null;
  compileOutput?: string | null;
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
  const errorLineNum = errorText ? extractErrorLine(errorText) : undefined;
  let matchedErrorNode = false;

  const nodes: CodeFlowNode[] = [
    {
      id: 'start',
      kind: 'start',
      label: 'Start',
      badge: language.toUpperCase(),
      description: `Program execution begins in ${language.toUpperCase()} runtime.`,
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

    if (/^(if|elif|else if)\b/.test(lower)) {
      nodes.push({
        id: `n-${i}`,
        kind: 'condition',
        label: cleanText(text.replace(/[:{]\s*$/, '')),
        badge: 'Decision',
        description: `Evaluates conditional branch at line ${lineNum}. Executes the block if the condition evaluates to true.`,
        fullCode: text,
        lineNum,
      });
    } else if (/^else\b/.test(lower)) {
      nodes.push({
        id: `n-${i}`,
        kind: 'condition',
        label: 'Else Branch',
        badge: 'Branch',
        description: `Fallback execution path at line ${lineNum} when preceding conditions are false.`,
        fullCode: text,
        lineNum,
      });
    } else if (/^(for|while|do)\b/.test(lower)) {
      nodes.push({
        id: `n-${i}`,
        kind: 'loop',
        label: cleanText(text.replace(/[:{]\s*$/, '')),
        badge: 'Loop',
        description: `Iterative loop started at line ${lineNum}. Repeats body statements until loop condition terminates.`,
        fullCode: text,
        lineNum,
      });
    } else if (/^(def |function |class |public |private |fn |func |void |int main)/.test(lower)) {
      nodes.push({
        id: `n-${i}`,
        kind: 'function',
        label: cleanText(text.replace(/[:{]\s*$/, '')),
        badge: 'Function',
        description: `Defines reusable function, method, or class block at line ${lineNum}.`,
        fullCode: text,
        lineNum,
      });
    } else if (/(print\(|console\.log|system\.out\.print|printf|cout\s*<<|puts\(|cat\(|println)/.test(lower)) {
      nodes.push({
        id: `n-${i}`,
        kind: 'io',
        label: cleanText(text),
        badge: 'Output',
        description: `Writes formatted output to standard output (stdout) at line ${lineNum}.`,
        fullCode: text,
        lineNum,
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
      nodes.push({
        id: `n-${i}`,
        kind: 'return',
        label: cleanText(text),
        badge: 'Return',
        description: `Returns a value or exits the current function scope at line ${lineNum}.`,
        fullCode: text,
        lineNum,
      });
    } else {
      nodes.push({
        id: `n-${i}`,
        kind: 'process',
        label: cleanText(text),
        badge: 'Step',
        description: `Executes statement / variable operation at line ${lineNum}.`,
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
    label: errorText ? 'Failed' : 'End',
    badge: errorText ? 'Halted' : 'Complete',
    description: errorText
      ? `Execution stopped due to an error in ${language.toUpperCase()}. Click the Error node for details.`
      : `Program execution finishes and releases ${language.toUpperCase()} resources.`,
  });
  return nodes;
}
