import React, { useEffect, useMemo, useRef, useState } from 'react';
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import 'highlight.js/styles/github-dark.css';
import DOMPurify from 'dompurify';
import {
  Check,
  Copy,
  Terminal,
  ZoomIn,
  X,
  Info,
  Lightbulb,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';

interface TextCourseMarkdownProps {
  markdown: string;
  isDark?: boolean;
  fontSize?: 'sm' | 'base' | 'lg';
  showLineNumbers?: boolean;
  codeWrap?: boolean;
  onTryInIdle?: (code: string, language: string) => void;
}

type Segment =
  | { type: 'html'; html: string }
  | { type: 'code'; code: string; language: string }
  | { type: 'mermaid'; code: string }
  | { type: 'callout'; variant: 'note' | 'tip' | 'warning'; title: string; bodyHtml: string };

const md = new MarkdownIt({
  html: false, // Strictly disable raw HTML in Markdown
  linkify: true,
  typographer: true,
  breaks: false,
});

// Add safe target/rel on external links
const defaultLinkOpen =
  md.renderer.rules.link_open ||
  ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  tokens[idx].attrSet('target', '_blank');
  tokens[idx].attrSet('rel', 'noopener noreferrer');
  return defaultLinkOpen(tokens, idx, options, env, self);
};

function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    USE_PROFILES: { html: true, svg: true },
    ADD_ATTR: ['target', 'rel'],
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input'],
  });
}

function splitMarkdownSegments(raw: string): Segment[] {
  const lines = (raw || '').replace(/\r\n/g, '\n').split('\n');
  const segments: Segment[] = [];
  let mdBuffer: string[] = [];

  const flushMd = () => {
    const chunk = mdBuffer.join('\n').trim();
    if (chunk) {
      const rendered = md.render(chunk);
      segments.push({ type: 'html', html: sanitizeHtml(rendered) });
    }
    mdBuffer = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block or mermaid block
    const fenceMatch = line.match(/^\s*```([a-zA-Z0-9_-]*)\s*$/);
    if (fenceMatch) {
      flushMd();
      const lang = (fenceMatch[1] || 'plaintext').toLowerCase();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      const code = codeLines.join('\n');
      if (lang === 'mermaid') {
        segments.push({ type: 'mermaid', code });
      } else {
        segments.push({ type: 'code', code, language: lang });
      }
      i++;
      continue;
    }

    // GitHub-style callouts: > [!NOTE], > [!TIP], > [!WARNING]
    const ghCalloutMatch = line.match(/^\s*>\s*\[!(NOTE|TIP|WARNING)\]\s*(.*)$/i);
    if (ghCalloutMatch) {
      flushMd();
      const variant = ghCalloutMatch[1].toLowerCase() as 'note' | 'tip' | 'warning';
      const bodyLines: string[] = [];
      if (ghCalloutMatch[2]?.trim()) bodyLines.push(ghCalloutMatch[2].trim());
      i++;
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        bodyLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      const bodyHtml = sanitizeHtml(md.render(bodyLines.join('\n').trim()));
      segments.push({
        type: 'callout',
        variant,
        title: variant.toUpperCase(),
        bodyHtml,
      });
      continue;
    }

    // Container-style callouts: :::note / :::tip / :::warning ... :::
    const dirMatch = line.match(/^\s*:::(note|tip|warning)\s*(.*)$/i);
    if (dirMatch) {
      flushMd();
      const variant = dirMatch[1].toLowerCase() as 'note' | 'tip' | 'warning';
      const customTitle = dirMatch[2]?.trim() || variant.toUpperCase();
      const bodyLines: string[] = [];
      i++;
      while (i < lines.length && !/^\s*:::\s*$/.test(lines[i])) {
        bodyLines.push(lines[i]);
        i++;
      }
      const bodyHtml = sanitizeHtml(md.render(bodyLines.join('\n').trim()));
      segments.push({
        type: 'callout',
        variant,
        title: customTitle,
        bodyHtml,
      });
      i++;
      continue;
    }

    mdBuffer.push(line);
    i++;
  }

  flushMd();
  return segments;
}

const CodeBlockView: React.FC<{
  code: string;
  language: string;
  isDark: boolean;
  showLineNumbers: boolean;
  codeWrap: boolean;
  fontSize: 'sm' | 'base' | 'lg';
  onTryInIdle?: (code: string, language: string) => void;
}> = ({ code, language, isDark, showLineNumbers, codeWrap, fontSize, onTryInIdle }) => {
  const [copied, setCopied] = useState(false);
  const codeLines = useMemo(() => code.split('\n'), [code]);

  const highlightedHtml = useMemo(() => {
    try {
      const validLang = language && hljs.getLanguage(language) ? language : null;
      const result = validLang
        ? hljs.highlight(code, { language: validLang, ignoreIllegals: true })
        : hljs.highlightAuto(code);
      return sanitizeHtml(result.value);
    } catch {
      return sanitizeHtml(code);
    }
  }, [code, language]);

  const highlightedLines = useMemo(() => highlightedHtml.split('\n'), [highlightedHtml]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success('Code copied');
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className={`my-4 rounded-xl border overflow-hidden ${
        isDark ? 'bg-[#0b1120] border-slate-800' : 'bg-slate-900 border-slate-700'
      }`}
    >
      <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-slate-950/70 border-b border-slate-800">
        <span className="px-2 py-0.5 rounded bg-sky-500/15 text-[#38bdf8] font-mono text-[11px] font-bold uppercase">
          {language || 'code'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          {onTryInIdle && (
            <button
              type="button"
              onClick={() => onTryInIdle(code, language)}
              className="px-2.5 py-1 rounded-md bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Try in IDLE</span>
            </button>
          )}
        </div>
      </div>

      <div
        className={`overflow-x-auto p-3 font-['JetBrains_Mono','Fira_Code',monospace] leading-relaxed ${
          fontSize === 'sm' ? 'text-[11px]' : fontSize === 'lg' ? 'text-sm' : 'text-xs'
        }`}
      >
        <table className="w-full border-collapse">
          <tbody>
            {codeLines.map((_, idx) => (
              <tr key={idx}>
                {showLineNumbers && (
                  <td className="select-none pr-4 text-right text-slate-500 w-8 align-top font-mono">
                    {idx + 1}
                  </td>
                )}
                <td
                  className={`text-slate-100 ${
                    codeWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
                  }`}
                  dangerouslySetInnerHTML={{
                    __html: highlightedLines[idx] ?? '',
                  }}
                />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const MermaidBlockView: React.FC<{
  code: string;
  isDark: boolean;
  onZoom: (svgHtml: string) => void;
}> = ({ code, isDark, onZoom }) => {
  const [svgHtml, setSvgHtml] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let active = true;
    setError('');
    import('mermaid')
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: isDark ? 'dark' : 'default',
        });
        const id = `kq_mermaid_${Math.random().toString(36).slice(2, 10)}`;
        const { svg } = await mermaid.render(id, code);
        if (active) {
          setSvgHtml(sanitizeHtml(svg));
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.message || 'Failed to render Mermaid diagram');
        }
      });
    return () => {
      active = false;
    };
  }, [code, isDark]);

  if (error) {
    return (
      <div className="my-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
        Mermaid diagram error: {error}
      </div>
    );
  }

  return (
    <div
      className={`my-4 rounded-xl border p-4 relative group ${
        isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'
      }`}
    >
      {svgHtml ? (
        <>
          <button
            type="button"
            onClick={() => onZoom(svgHtml)}
            className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-xs font-semibold inline-flex items-center gap-1 opacity-80 group-hover:opacity-100 cursor-pointer"
            title="Zoom diagram"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            <span>Zoom</span>
          </button>
          <div
            onClick={() => onZoom(svgHtml)}
            className="overflow-x-auto flex justify-center cursor-zoom-in [&>svg]:max-w-full [&>svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        </>
      ) : (
        <div className="py-6 text-center text-xs text-slate-400">Loading flowchart...</div>
      )}
    </div>
  );
};

export const TextCourseMarkdown: React.FC<TextCourseMarkdownProps> = ({
  markdown,
  isDark = false,
  fontSize = 'base',
  showLineNumbers = true,
  codeWrap = false,
  onTryInIdle,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoomMedia, setZoomMedia] = useState<{ kind: 'img'; src: string; alt: string } | { kind: 'svg'; html: string } | null>(null);

  const segments = useMemo(() => splitMarkdownSegments(markdown), [markdown]);

  // Attach click-to-zoom handler to rendered Markdown images
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === 'IMG') {
        const img = target as HTMLImageElement;
        setZoomMedia({ kind: 'img', src: img.src, alt: img.alt || 'Course diagram' });
      }
    };
    el.addEventListener('click', handleClick);
    return () => el.removeEventListener('click', handleClick);
  }, [segments]);

  const calloutStyles = {
    note: {
      wrap: isDark ? 'bg-sky-500/10 border-sky-500/35 text-sky-100' : 'bg-sky-50 border-sky-200 text-sky-950',
      title: 'text-[#0284c7]',
      icon: Info,
    },
    tip: {
      wrap: isDark ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-100' : 'bg-emerald-50 border-emerald-200 text-emerald-950',
      title: 'text-emerald-500',
      icon: Lightbulb,
    },
    warning: {
      wrap: isDark ? 'bg-amber-500/10 border-amber-500/35 text-amber-100' : 'bg-amber-50 border-amber-200 text-amber-950',
      title: 'text-amber-500',
      icon: AlertTriangle,
    },
  };

  return (
    <>
      <div ref={containerRef} className="space-y-4">
        {segments.map((seg, idx) => {
          if (seg.type === 'code') {
            return (
              <CodeBlockView
                key={idx}
                code={seg.code}
                language={seg.language}
                isDark={isDark}
                showLineNumbers={showLineNumbers}
                codeWrap={codeWrap}
                fontSize={fontSize}
                onTryInIdle={onTryInIdle}
              />
            );
          }

          if (seg.type === 'mermaid') {
            return (
              <MermaidBlockView
                key={idx}
                code={seg.code}
                isDark={isDark}
                onZoom={(html) => setZoomMedia({ kind: 'svg', html })}
              />
            );
          }

          if (seg.type === 'callout') {
            const st = calloutStyles[seg.variant];
            const Icon = st.icon;
            return (
              <div key={idx} className={`my-4 rounded-xl border p-4 space-y-1.5 ${st.wrap}`}>
                <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${st.title}`}>
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{seg.title}</span>
                </div>
                <div
                  className="text-sm leading-relaxed [&>p]:m-0 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:bg-black/10 dark:[&_code]:bg-white/10"
                  dangerouslySetInnerHTML={{ __html: seg.bodyHtml }}
                />
              </div>
            );
          }

          return (
            <div
              key={idx}
              className={`prose max-w-none leading-relaxed ${
                fontSize === 'sm'
                  ? 'text-xs sm:text-sm'
                  : fontSize === 'lg'
                  ? 'text-base sm:text-lg'
                  : 'text-sm sm:text-base'
              }
                ${isDark ? 'prose-invert text-slate-200' : 'text-slate-800'}
                [&_h3]:text-lg [&_h3]:font-bold [&_h3]:mt-5 [&_h3]:mb-2
                [&_p]:my-2.5
                [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-2.5
                [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-2.5
                [&_a]:text-[#0284c7] [&_a]:underline [&_a]:font-medium
                [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:font-mono [&_code]:text-xs
                ${isDark ? '[&_code]:bg-slate-800 [&_code]:text-sky-300' : '[&_code]:bg-slate-100 [&_code]:text-[#0284c7]'}
                [&_table]:w-full [&_table]:border-collapse [&_table]:my-4 [&_table]:text-xs sm:[&_table]:text-sm
                [&_th]:text-left [&_th]:p-2.5 [&_th]:font-bold [&_th]:border ${isDark ? '[&_th]:border-slate-700 [&_th]:bg-slate-800/70' : '[&_th]:border-slate-200 [&_th]:bg-slate-50'}
                [&_td]:p-2.5 [&_td]:border ${isDark ? '[&_td]:border-slate-800' : '[&_td]:border-slate-200'}
                [&_img]:max-w-full [&_img]:rounded-xl [&_img]:border [&_img]:cursor-zoom-in [&_img]:my-4 ${isDark ? '[&_img]:border-slate-800' : '[&_img]:border-slate-200'}
              `}
              dangerouslySetInnerHTML={{ __html: seg.html }}
            />
          );
        })}
      </div>

      {/* Click-to-Zoom Modal for Images & Mermaid Flowcharts */}
      {zoomMedia && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomMedia(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
        >
          <button
            type="button"
            onClick={() => setZoomMedia(null)}
            className="fixed top-4 right-4 p-2 rounded-full bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Close zoom"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl max-h-[88vh] w-full overflow-auto rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-2xl flex items-center justify-center"
          >
            {zoomMedia.kind === 'img' ? (
              <img src={zoomMedia.src} alt={zoomMedia.alt} className="max-w-full max-h-[80vh] object-contain rounded-lg" />
            ) : (
              <div
                className="w-full flex justify-center [&>svg]:max-w-full [&>svg]:h-auto"
                dangerouslySetInnerHTML={{ __html: zoomMedia.html }}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
};
