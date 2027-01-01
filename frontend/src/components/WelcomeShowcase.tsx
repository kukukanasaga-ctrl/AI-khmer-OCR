import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { useSelector } from "react-redux";
import { ArrowRight, Clock, FileText, GraduationCap, Newspaper } from "lucide-react";
import type { RootState } from "../store";
import { useTranslation } from "../i18n/useTranslation";
import { navigate } from "../lib/route";
import { cn } from "../lib/utils";
import { useListAllFilesQuery } from "../features/workspace/workspaceApi";
import type { WorkspaceFile } from "../features/workspace/types";
import { useListMajorsQuery, type Major } from "../features/learning/learningApi";
import { majorThumbnail } from "../features/learning/thumbnail";
import { useLatestNewsQuery } from "../features/news/newsApi";

/** The same five card artworks the News page uses as fallbacks. */
const CARD_IMAGES = [
  "/images/cards/card-angkor.webp",
  "/images/cards/card-economy.webp",
  "/images/cards/card-tech.webp",
  "/images/cards/card-language.webp",
  "/images/cards/card-history.webp",
] as const;

const NEWS_IMAGE_OFFSET: Record<string, number> = {
  business: 1,
  economy: 1,
  startups: 1,
  technology: 2,
  environment: 2,
  world: 2,
  culture: 3,
  education: 3,
  language: 3,
  politics: 4,
  government: 4,
  history: 4,
  sports: 4,
  health: 1,
};

type HomeStory = {
  id: string;
  title: string;
  url: string;
  source: string;
  published_at: string;
  sector?: string;
  image_url?: string;
  language?: string;
};

function hash(text: string): number {
  let n = 0;
  for (const ch of text) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return n;
}

function docImage(file: WorkspaceFile): string {
  return CARD_IMAGES[hash(file.id) % CARD_IMAGES.length];
}

function fileTypeLabel(mime: string, name: string): string {
  if (mime === "application/pdf") return "PDF";
  if (mime.startsWith("image/")) return (name.split(".").pop() || "IMG").toUpperCase().slice(0, 4);
  if (mime.includes("word") || /\.docx?$/i.test(name)) return "DOC";
  if (mime.includes("text") || /\.(md|txt)$/i.test(name)) return "TXT";
  return "FILE";
}

function cleanHeadline(title: string, source: string): string {
  const trimmed = title.trim();
  const suffix = ` - ${source.trim()}`;
  return source.trim() && trimmed.endsWith(suffix) ? trimmed.slice(0, -suffix.length).trim() : trimmed;
}

function shortDate(unixSeconds: number, locale: string): string {
  try {
    return new Date(unixSeconds * 1000).toLocaleDateString(locale, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

function storyDate(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  try {
    return d.toLocaleDateString(locale, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

/** Fades and lifts a block into view the first time it scrolls on screen. */
function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn("welcome-pop", shown && "is-visible", className)}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

function SectionHead({ icon: Icon, title, onMore }: { icon: ComponentType<{ className?: string }>; title: string; onMore: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-bold text-stone-900 dark:text-[#F5F3EA]">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold/15 text-amber-700 dark:text-gold">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        {title}
      </h2>
      <button
        type="button"
        onClick={onMore}
        className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-amber-700 transition-colors hover:bg-gold/10 dark:text-gold cursor-pointer"
      >
        {t.newsPanel.viewAll}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

const CARD_CLASS =
  "group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface/80 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-lg hover:shadow-gold/5 cursor-pointer";

function DocCard({ file, locale }: { file: WorkspaceFile; locale: string }) {
  const { t } = useTranslation();
  return (
    <button type="button" onClick={() => navigate({ name: "files" })} className={CARD_CLASS}>
      <div className="relative aspect-[16/9] shrink-0 overflow-hidden bg-raised">
        <img
          src={docImage(file)}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-black/25" aria-hidden="true" />
        <span className="absolute left-3 top-3 inline-flex items-center rounded-md border border-gold/50 bg-black/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200 backdrop-blur-sm">
          {fileTypeLabel(file.mime_type, file.name)}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 title={file.name} className="line-clamp-2 break-words font-khmer text-sm font-semibold leading-snug text-stone-900 transition-colors group-hover:text-amber-700 dark:text-[#F5F3EA] dark:group-hover:text-gold">
          {file.name}
        </h3>
        <div className="mt-auto flex items-center gap-1.5 pt-3 text-[11px] text-stone-500 dark:text-stone-400">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{shortDate(file.updated_at, locale)}</span>
          {file.status === "ready" && file.word_count > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{t.files.wordsCount.replace("{n}", String(file.word_count))}</span>
            </>
          )}
        </div>
      </div>
    </button>
  );
}

function LearningCard({ major, locale }: { major: Major; locale: string }) {
  const { t } = useTranslation();
  const km = locale === "km";
  const category = major.category && major.category in t.learning.categories
    ? t.learning.categories[major.category as keyof typeof t.learning.categories]
    : "";
  return (
    <button type="button" onClick={() => navigate({ name: "learn", major: major.id })} className={CARD_CLASS}>
      <div className="relative aspect-[16/9] shrink-0 overflow-hidden bg-raised">
        <img
          src={majorThumbnail(major)}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-black/25" aria-hidden="true" />
        {category && (
          <span className="absolute left-3 top-3 inline-flex items-center rounded-md bg-black/55 px-2 py-0.5 font-khmer text-[10px] font-semibold text-white backdrop-blur-sm">
            {category}
          </span>
        )}
        <span className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-0.5 font-khmer text-[10px] font-medium text-white backdrop-blur-sm">
          {t.learning.lessonsCount.replace("{n}", String(major.lessons))}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 font-khmer text-sm font-semibold leading-snug text-stone-900 transition-colors group-hover:text-amber-700 dark:text-[#F5F3EA] dark:group-hover:text-gold">
          {km ? major.km : major.en}
        </h3>
        <p className="mt-2 line-clamp-2 font-khmer text-[13px] leading-relaxed text-stone-600 dark:text-stone-400">
          {km ? major.desc_km : major.desc_en}
        </p>
      </div>
    </button>
  );
}

function NewsCard({ story, index, locale }: { story: HomeStory; index: number; locale: string }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const own = story.image_url && /^https:\/\//i.test(story.image_url) ? story.image_url : "";
  const sector = (story.sector || "").toLowerCase().trim();
  const fallback = CARD_IMAGES[((NEWS_IMAGE_OFFSET[sector] ?? 0) + index) % CARD_IMAGES.length];
  const src = own && !failed ? own : fallback;
  return (
    <button
      type="button"
      onClick={() => navigate({ name: "news" })}
      className={CARD_CLASS}
    >
      <div className="relative aspect-[16/9] shrink-0 overflow-hidden bg-raised">
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy={own && !failed ? "no-referrer" : undefined}
          onError={own && !failed ? () => setFailed(true) : undefined}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-black/25" aria-hidden="true" />
        <span className="absolute left-3 top-3 inline-flex items-center rounded-md border border-amber-500/40 bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200 backdrop-blur-sm">
          {t.nav.news}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className={cn(
          "line-clamp-2 text-sm font-semibold leading-snug text-stone-900 transition-colors group-hover:text-amber-700 dark:text-[#F5F3EA] dark:group-hover:text-gold",
          story.language === "km" && "font-khmer leading-relaxed",
        )}>
          {cleanHeadline(story.title, story.source)}
        </h3>
        <div className="mt-auto flex flex-wrap items-center gap-x-1.5 pt-3 text-[11px] text-stone-500 dark:text-stone-400">
          <span className="font-medium text-stone-700 dark:text-stone-300">{story.source}</span>
          <span aria-hidden="true">·</span>
          <span>{storyDate(story.published_at, locale)}</span>
        </div>
      </div>
    </button>
  );
}

/**
 * The library shelf under the home hero: a few recent documents, courses and news
 * stories. Each card pops in as it scrolls on screen (see `.welcome-pop` in index.css).
 */
export default function WelcomeShowcase() {
  const { t, locale } = useTranslation();
  const { isAuthenticated, isGuest } = useSelector((s: RootState) => s.auth);
  const canUseLibrary = isAuthenticated && !isGuest;

  const { data: files } = useListAllFilesQuery(undefined, { skip: !canUseLibrary });
  const { data: majors } = useListMajorsQuery();
  const { data: news } = useLatestNewsQuery(undefined, { skip: !canUseLibrary });

  const docs = useMemo(
    () => [...(files ?? [])].sort((a, b) => b.updated_at - a.updated_at).slice(0, 4),
    [files],
  );
  const courses = useMemo(
    () => (majors ?? []).filter((m) => m.available).slice(0, 4),
    [majors],
  );
  const stories = useMemo(() => ((news ?? []) as HomeStory[]).slice(0, 4), [news]);

  const hasAny = docs.length > 0 || courses.length > 0 || stories.length > 0;
  if (!hasAny) return null;

  return (
    <div className="relative z-10 mx-auto w-full max-w-[86rem] space-y-10 px-4 pb-20 sm:px-6 lg:px-8">
      {courses.length > 0 && (
        <section aria-label={t.nav.learning}>
          <Reveal>
            <SectionHead icon={GraduationCap} title={t.nav.learning} onMore={() => navigate({ name: "learn" })} />
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {courses.map((major, i) => (
              <Reveal key={major.id} delay={i * 80}>
                <LearningCard major={major} locale={locale} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {docs.length > 0 && (
        <section aria-label={t.files.navMyFiles}>
          <Reveal>
            <SectionHead icon={FileText} title={t.files.navMyFiles} onMore={() => navigate({ name: "files" })} />
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {docs.map((file, i) => (
              <Reveal key={file.id} delay={i * 80}>
                <DocCard file={file} locale={locale} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {stories.length > 0 && (
        <section aria-label={t.nav.news}>
          <Reveal>
            <SectionHead icon={Newspaper} title={t.nav.news} onMore={() => navigate({ name: "news" })} />
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stories.map((story, i) => (
              <Reveal key={story.id || story.url} delay={i * 80}>
                <NewsCard story={story} index={i} locale={locale} />
              </Reveal>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
