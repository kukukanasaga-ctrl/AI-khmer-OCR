import { useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import remarkSafeHtml from "./remarkSafeHtml";
import { ExternalLink } from "lucide-react";
import { cn } from "../../lib/utils";
import { API_BASE } from "../../config/api";
import { CodeBlock } from "./CodeBlock";
import { contentNeedsMath, useMathPlugins } from "./useMathPlugins";

// Wikimedia serves direct thumbnails only at its standard widths (Common_thumbnail_sizes).
// An old reply may still hold another width, so retry with the next standard size first.
const WM_THUMB = /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/)(\d+)px-(.+)$/;
const WM_WIDTHS = [20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840];

function standardImageSrc(src: string): string | null {
  const match = WM_THUMB.exec(src);
  if (!match) return null;
  const width = Number(match[2]);
  const next = WM_WIDTHS.find((w) => w >= width);
  return next && next !== width ? `${match[1]}${next}px-${match[3]}` : null;
}

/** A markdown image that repairs a too-small Wikimedia width and, if it still fails, becomes a link. */
function MarkdownImage({ src, alt }: { src: string; alt?: string }) {
  const [current, setCurrent] = useState(src);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        className="my-4 inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface/70 px-3 py-2 text-sm font-medium text-amber-700 hover:border-gold/50 dark:text-[#FCD34D]"
      >
        {alt || "Open image"}
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    );
  }

  return (
    <img
      src={current}
      alt={alt || "Response image"}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="my-4 max-h-[540px] max-w-full rounded-xl border border-line object-contain"
      onError={() => {
        const retry = standardImageSrc(current);
        if (retry) setCurrent(retry);
        else setFailed(true);
      }}
    />
  );
}

/**
 * Backend URLs (generated images, file downloads) are root-relative paths like
 * /generated/photo.png. When the frontend is hosted separately from the backend
 * (Vercel + Railway), point them at the API host.
 */
export function resolveBackendUrl(url: string): string {
  if (API_BASE && url.startsWith("/") && !url.startsWith("//")) {
    return `${API_BASE}${url}`;
  }
  return url;
}

function chatUrlTransform(url: string): string {
  const resolved = resolveBackendUrl(url);
  if (/^https?:/i.test(resolved) || /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(resolved)) {
    return resolved;
  }
  // Same-origin path (e.g. /generated/photo.png) when nginx serves both apps.
  if (/^\/(?!\/)/.test(resolved)) return resolved;
  return "";
}

/**
 * Markdown body of an assistant message. KaTeX (remark-math + rehype-katex + its CSS) is
 * fetched on demand the first time a message contains math syntax; until then — and for
 * content without math, where the output is identical — only GFM + line breaks run.
 */
/** `codeAction`: an extra button for each code block's header, given its code and language. */
export function MarkdownContent({ content, codeAction }: { content: string; codeAction?: (code: string, language: string) => ReactNode }) {
  const math = useMathPlugins(contentNeedsMath(content));

  return (
    <ReactMarkdown
      urlTransform={chatUrlTransform}
      // remarkSafeHtml: <br>, lists and bold/italic tags the AI writes (e.g. in table cells) become
      // formatting instead of showing as text; no HTML ever reaches the page.
      remarkPlugins={math ? [remarkGfm, remarkSafeHtml, math.remarkMath, remarkBreaks] : [remarkGfm, remarkSafeHtml, remarkBreaks]}
      rehypePlugins={math ? [[math.rehypeKatex, { throwOnError: false, strict: false }]] : []}
      components={{
        p({ children }) {
          return (
            <p className="my-3.5 first:mt-0 last:mb-0 leading-[1.75] text-stone-900 dark:text-stone-100 text-[15.5px] sm:text-[16px] font-normal tracking-normal">
              {children}
            </p>
          );
        },
        ul({ children }) {
          return (
            <ul className="my-3.5 ml-5 list-disc space-y-2 text-stone-900 dark:text-stone-100 marker:text-amber-600 dark:marker:text-gold">
              {children}
            </ul>
          );
        },
        ol({ children }) {
          return (
            <ol className="my-3.5 ml-5 list-decimal space-y-2 text-stone-900 dark:text-stone-100 marker:text-amber-600 dark:marker:text-gold">
              {children}
            </ol>
          );
        },
        li({ children }) {
          return <li className="leading-[1.75] text-stone-900 dark:text-stone-100 text-[15.5px] sm:text-[16px] font-normal">{children}</li>;
        },
        h1({ children }) {
          return (
            <h1 className="mb-3.5 mt-6 font-heading text-xl sm:text-2xl font-bold text-amber-800 dark:text-[#FCD34D] first:mt-0 tracking-normal leading-[1.35] flex items-center gap-2">
              {children}
            </h1>
          );
        },
        h2({ children }) {
          return (
            <h2 className="mb-3 mt-5 font-heading text-lg sm:text-xl font-semibold text-amber-800 dark:text-[#FCD34D] first:mt-0 tracking-normal leading-[1.4] flex items-center gap-2">
              {children}
            </h2>
          );
        },
        h3({ children }) {
          return (
            <h3 className="mb-2 mt-4 font-heading text-base sm:text-lg font-semibold text-amber-800 dark:text-[#FCD34D] first:mt-0 tracking-normal leading-[1.45]">
              {children}
            </h3>
          );
        },
        h4({ children }) {
          return <h4 className="mb-2 mt-4 text-[16px] font-semibold leading-[1.5] text-amber-800 dark:text-[#FCD34D] first:mt-0">{children}</h4>;
        },
        strong({ children }) {
          return (
            <strong className="font-bold text-black dark:text-white">
              {children}
            </strong>
          );
        },
        blockquote({ children }) {
          return (
            <blockquote className="my-4 border-l-2 border-[#DFB646] pl-4 text-stone-600 dark:text-[#A3AA9E]">{children}</blockquote>
          );
        },
        hr() {
          return <hr className="my-4 border-t border-line-strong/80" />;
        },
        table({ children }) {
          return (
            <div className="my-4 overflow-x-auto rounded-xl border border-line-strong/70 bg-basalt/40">
              <table className="!my-0 w-full text-left text-xs sm:text-sm border-collapse font-khmer">
                {children}
              </table>
            </div>
          );
        },
        th({ children }) {
          return (
            <th className="border-b border-line/80 bg-raised/70 px-4 py-2.5 font-bold text-amber-800 dark:text-[#E5C058]">
              {children}
            </th>
          );
        },
        td({ children }) {
          return (
            <td className="border-b border-raised/60 px-4 py-2.5 text-stone-800 dark:text-stone-200 hover:bg-gold/5 transition-colors">
              {children}
            </td>
          );
        },
        code({ className, children, ...props }) {
          const codeStr = String(children).replace(/\n$/, "");
          const match = /language-(\w+)/.exec(className || "");
          if (match || codeStr.includes("\n")) {
            return (
              <CodeBlock
                code={codeStr}
                language={match?.[1] ?? ""}
                action={codeAction?.(codeStr, match?.[1] ?? "")}
              />
            );
          }
          return (
            <code
              className={cn(
                "rounded-md bg-amber-100 dark:bg-raised px-2 py-0.5 font-mono text-[13px] text-amber-950 dark:text-[#FDE047] font-bold border border-amber-300/80 dark:border-line-strong",
                className,
              )}
              {...props}
            >
              {children}
            </code>
          );
        },
        pre({ children }) {
          return <>{children}</>;
        },
        a({ href, children }) {
          return (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-amber-700 dark:text-[#FCD34D] font-bold underline underline-offset-4 hover:opacity-80"
            >
              {children}
              <ExternalLink className="inline h-3 w-3 ml-0.5" />
            </a>
          );
        },
        img({ src, alt }) {
          return src ? <MarkdownImage src={src} alt={alt} /> : null;
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
