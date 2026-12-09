"use client";

import React, { useState, useMemo, useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUp,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  WifiOff,
  ChevronDown,
  RefreshCw,
  CheckCircle2
} from "lucide-react";
import { useUptimeChecker, SiteResult, setSiteHealthOverride } from "@/hooks/useUptimeChecker";
import { Category, Resource } from "@/lib/types";
import { analyzeSearchQuery } from "@/lib/search/intentMatcher";

const FMHY_SIDEBAR_WIKI = [
  { slug: "beginners-guide", name: "Quick Start", emoji: "📖", isPage: true, href: "/beginners-guide" },
  { slug: "privacy", name: "Adblocking / Privacy", emoji: "🛡️", isCategory: true, href: "/categories/privacy" },
  { slug: "ai", name: "Artificial Intelligence", emoji: "🤖", isCategory: true, href: "/categories/ai" },
  { slug: "video", name: "Movies / TV / Anime", emoji: "🎬", isCategory: true, href: "/categories/video" },
  { slug: "audio", name: "Music / Podcasts / Radio", emoji: "🎵", isCategory: true, href: "/categories/audio" },
  { slug: "gaming", name: "Gaming / Emulation", emoji: "🎮", isCategory: true, href: "/categories/gaming" },
  { slug: "reading", name: "Books / Comics / Manga", emoji: "📚", isCategory: true, href: "/categories/reading" },
  { slug: "downloading", name: "Downloading", emoji: "💾", isCategory: true, href: "/categories/downloading" },
  { slug: "torrenting", name: "Torrenting", emoji: "🌊", isCategory: true, href: "/categories/torrenting" },
  { slug: "educational", name: "Educational", emoji: "🎓", isCategory: true, href: "/categories/educational" },
  { slug: "mobile", name: "Android / iOS", emoji: "📱", isCategory: true, href: "/categories/mobile" },
  { slug: "linux-macos", name: "Linux / macOS", emoji: "🐧", isCategory: true, href: "/categories/linux-macos" },
  { slug: "non-english", name: "Non-English", emoji: "🌐", isCategory: true, href: "/categories/non-english" },
  { slug: "misc", name: "Miscellaneous", emoji: "✨", isCategory: true, href: "/categories/misc" },
];

const FMHY_SIDEBAR_TOOLS = [
  { slug: "system-tools", name: "System Tools", emoji: "🛠️", href: "/categories/system-tools" },
  { slug: "file-tools", name: "File Tools", emoji: "📁", href: "/categories/file-tools" },
  { slug: "internet-tools", name: "Internet Tools", emoji: "🌐", href: "/categories/internet-tools" },
  { slug: "social-media-tools", name: "Social Media Tools", emoji: "💬", href: "/categories/social-media-tools" },
  { slug: "text-tools", name: "Text Tools", emoji: "📝", href: "/categories/text-tools" },
  { slug: "gaming-tools", name: "Gaming Tools", emoji: "🕹️", href: "/categories/gaming-tools" },
  { slug: "image-tools", name: "Image Tools", emoji: "🖼️", href: "/categories/image-tools" },
  { slug: "video-tools", name: "Video Tools", emoji: "🎥", href: "/categories/video-tools" },
  { slug: "developer-tools", name: "Developer Tools", emoji: "💻", href: "/categories/developer-tools" },
  { slug: "storage", name: "Storage", emoji: "☁️", href: "/categories/storage" },
];

export type { PrivacySectionItem, PrivacySection, WebsiteEntry, TypedBox } from "@/lib/categories/boxExtractor";
import { filterCategoryWebsites } from "@/lib/categories/categoryMatcher";
import {
  PrivacySectionItem,
  PrivacySection,
  WebsiteEntry,
  TypedBox,
  ACCENT_MAP,
  ACCENT_CYCLE,
  GITHUB_BOX_SLUG,
  buildTypedBoxes,
  separateGitHubBoxes
} from "@/lib/categories/boxExtractor";

interface CategoryViewProps {
  category: Category;
  allResources?: Resource[];
  initialBoxesProp?: TypedBox[];
  initialSectionsProp?: PrivacySection[];
  initialSub?: string;
  initialSort?: string;
}

interface CategoryCacheData {
  id: string;
  slug: string;
  name: string;
  description?: string;
  boxes: TypedBox[];
}

let globalDeletedSet: Set<string> | null = null;

function useColumnCount() {
  const [cols, setCols] = useState(3);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const update = () => {
      const w = window.innerWidth;
      if (w < 768) setCols(1);
      else if (w < 1120) setCols(2);
      else if (w < 1650) setCols(3);
      else setCols(4);
    };
    update();
    window.addEventListener("resize", update, { passive: true });
    return () => window.removeEventListener("resize", update);
  }, []);

  return mounted ? cols : 3;
}

export default function CategoryView({
  category,
  allResources,
  initialBoxesProp,
  initialSectionsProp,
}: CategoryViewProps) {
  const mainRef = useRef<HTMLDivElement>(null);
  const pillsRef = useRef<HTMLDivElement>(null);
  const [activeCategory, setActiveCategory] = useState<Category>(category);
  const [activeBoxes, setActiveBoxes] = useState<TypedBox[]>(() => initialBoxesProp || []);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkPillsScroll = () => {
    const el = pillsRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 6);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 6);
  };

  const slidePills = (direction: "left" | "right") => {
    if (!pillsRef.current) return;
    const scrollAmount = Math.max(300, Math.floor(pillsRef.current.clientWidth * 0.65));
    pillsRef.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
    setTimeout(checkPillsScroll, 320);
  };

  const handlePillsWheel = (e: React.WheelEvent) => {
    if (!pillsRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      pillsRef.current.scrollLeft += e.deltaY;
      checkPillsScroll();
    }
  };

  useEffect(() => {
    checkPillsScroll();
    const handleResize = () => checkPillsScroll();
    window.addEventListener("resize", handleResize);
    const timer = setTimeout(checkPillsScroll, 200);
    return () => {
      window.removeEventListener("resize", handleResize);
      clearTimeout(timer);
    };
  }, [activeCategory.slug, activeBoxes.length]);

  const [selectedPill, setSelectedPill] = useState<string>("all");
  const [isPending, startTransition] = useTransition();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handlePillClick = (slug: string) => {
    startTransition(() => {
      setSelectedPill(slug);
    });
    const container = document.getElementById("category-boxes-container");
    if (container) {
      const isMobile = window.innerWidth < 768;
      const targetTop = container.getBoundingClientRect().top + window.scrollY - (isMobile ? 180 : 130);
      if (window.scrollY > targetTop) {
        window.scrollTo({ top: targetTop, behavior: "smooth" });
      }
    }
  };

  useEffect(() => {
    const handleSelectBox = (e: any) => {
      if (e?.detail?.slug) {
        handlePillClick(e.detail.slug);
      }
    };
    window.addEventListener("select-category-box", handleSelectBox as EventListener);
    return () => window.removeEventListener("select-category-box", handleSelectBox as EventListener);
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterStarredOnly, setFilterStarredOnly] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [deletedSet, setDeletedSet] = useState<Set<string>>(() => new Set());

  // Sync if prop category changes from external navigation
  useEffect(() => {
    setActiveCategory(category);
    if (initialBoxesProp && initialBoxesProp.length > 0) {
      setActiveBoxes(initialBoxesProp);
    }
    setSelectedPill("all");
    setSearchQuery("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [category.slug, initialBoxesProp]);

  // Fetch site-config deleted websites once
  useEffect(() => {
    if (globalDeletedSet) {
      setDeletedSet(globalDeletedSet);
      return;
    }
    fetch("/api/site-config")
      .then((r) => r.json())
      .then((cfg) => {
        if (cfg && Array.isArray(cfg.deletedWebsites)) {
          const s = new Set<string>();
          cfg.deletedWebsites.forEach((u: string) => {
            const clean = u.trim();
            s.add(clean);
            s.add(clean.replace(/\/+$/, ""));
          });
          globalDeletedSet = s;
          setDeletedSet(s);
        }
      })
      .catch(() => { });
  }, []);

  const initialSections: PrivacySection[] = useMemo(() => {
    if (initialSectionsProp && initialSectionsProp.length > 0) return initialSectionsProp;
    return (category.subcategories || []).map((sub) => {
      const subItems = (allResources || [])
        .filter((r) => r.subcategoryId === sub.id)
        .map((r, i) => ({
          id: `${sub.id}-${i}`,
          raw: `**[${r.name}](${r.url})** - ${r.description}`,
          isStarred: !!r.featured,
          isIndex: false,
          isCrossLink: false,
        }));
      return { id: sub.slug, slug: sub.slug, title: sub.name, level: 2, tip: null, items: subItems };
    });
  }, [category, allResources, initialSectionsProp]);

  const typedBoxes: TypedBox[] = useMemo(() => {
    const sourceBoxes = activeBoxes.length > 0 ? activeBoxes : buildTypedBoxes(activeCategory.slug, initialSections, deletedSet);
    const cleaned = deletedSet.size === 0
      ? sourceBoxes
      : sourceBoxes
          .map((box) => ({
            ...box,
            websites: box.websites.filter(
              (w) => !deletedSet.has(w.url) && !deletedSet.has(w.url.replace(/\/+$/, ""))
            ),
          }))
          .filter((b) => b.websites.length > 0);
    return separateGitHubBoxes(cleaned);
  }, [activeBoxes, activeCategory.slug, initialSections, deletedSet]);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setShowBackToTop(window.scrollY > 400);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // ── Uptime checking ──
  const allUrls = useMemo(() => {
    return typedBoxes.flatMap((b) => b.websites.map((s) => s.url));
  }, [typedBoxes]);
  const uptimeMap = useUptimeChecker(allUrls);

  // Clean typed boxes directly
  const cleanTypedBoxes = typedBoxes;

  // Show the GitHub & Git pill right after "All" in the horizontal pill bar for quick access
  const orderedPills = useMemo(() => {
    const gitBox = cleanTypedBoxes.find((b) => b.slug === GITHUB_BOX_SLUG);
    if (!gitBox) return cleanTypedBoxes;
    return [gitBox, ...cleanTypedBoxes.filter((b) => b.slug !== GITHUB_BOX_SLUG)];
  }, [cleanTypedBoxes]);

  const filteredBoxes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    // If a specific subcategory pill is clicked:
    // Place the clicked category at the TOP, followed by the NEXT categories in the line, wrapping around!
    let orderedBoxes = cleanTypedBoxes;
    if (selectedPill !== "all") {
      const selectedIndex = cleanTypedBoxes.findIndex((b) => b.slug === selectedPill);
      if (selectedIndex !== -1) {
        const fromSelected = cleanTypedBoxes.slice(selectedIndex);
        const beforeSelected = cleanTypedBoxes.slice(0, selectedIndex);
        orderedBoxes = [...fromSelected, ...beforeSelected];
      }
    }

    const analysis = q ? analyzeSearchQuery(q) : null;

    return orderedBoxes
      .map((box) => {
        if (!filterStarredOnly && !q) return box;
        let websites = box.websites;
        if (filterStarredOnly) websites = websites.filter((w) => w.isStarred);
        if (q && analysis) {
          const boxTitleLower = box.title.toLowerCase();
          const boxTaglineLower = (box.tagline || "").toLowerCase();

          if (analysis.isSpecificKeyword) {
            // Specific keyword search: Match strictly on website name, url, or box title
            const kw = analysis.normalizedQuery;
            websites = websites.filter(
              (w) =>
                w.name.toLowerCase().includes(kw) ||
                w.url.toLowerCase().includes(kw) ||
                boxTitleLower.includes(kw)
            );
          } else {
            // Topic / Intent / Multilingual / "What it does" search
            const tokens = q.split(/[\s,+/_-]+/).filter((t) => t.length > 1);
            const boxMatchesIntent =
              analysis.expandedTerms.some((term) => boxTitleLower.includes(term) || boxTaglineLower.includes(term)) ||
              analysis.matchedIntents.some((intent) =>
                intent.boxKeywords.some((bk) => boxTitleLower.includes(bk.toLowerCase()))
              );

            websites = websites.filter((w) => {
              const nameLower = w.name.toLowerCase();
              const urlLower = w.url.toLowerCase();

              // Token direct match
              if (tokens.some((t) => nameLower.includes(t) || urlLower.includes(t))) return true;

              // Expanded intent terms match
              if (analysis.expandedTerms.some((term) => nameLower.includes(term))) return true;

              // If the box itself covers the searched topic/intent, keep its tools (prioritizing starred)
              if (boxMatchesIntent) return true;

              return false;
            });
          }
        }
        return { ...box, websites };
      })
      .filter((box): box is TypedBox => box !== null && (box.websites.length > 0 || (!filterStarredOnly && !q)));
  }, [cleanTypedBoxes, selectedPill, filterStarredOnly, searchQuery]);

  const colCount = useColumnCount();

  const columnBuckets = useMemo(() => {
    const buckets: TypedBox[][] = Array.from({ length: colCount }, () => []);
    filteredBoxes.forEach((box, i) => {
      buckets[i % colCount].push(box);
    });
    return buckets;
  }, [filteredBoxes, colCount]);

  const totalCount = useMemo(() => cleanTypedBoxes.reduce((a, b) => a + b.websites.length, 0), [cleanTypedBoxes]);

  return (
    <div className="flex flex-col min-h-screen">

      <div className="flex gap-4 xl:gap-5 flex-1 max-w-[1880px] mx-auto w-full px-3 sm:px-5 xl:px-6 pt-5 sm:pt-6 pb-12">

        {/* ── LEFT SIDEBAR ── */}
        <aside className="w-52 xl:w-56 shrink-0 hidden lg:flex flex-col gap-3 sticky top-20 z-10 self-start max-h-[calc(100vh-5rem)] overflow-y-auto no-scrollbar pb-4">

          <div className="bg-[#0b0e15] border border-[#1c2132] rounded-2xl p-3.5 shadow-lg">
            <p className="text-[10.5px] font-bold text-zinc-500 uppercase tracking-[0.12em] px-1 pb-2.5 mb-1.5 border-b border-[#1a2030] font-mono">
              📋 Wiki Directory
            </p>
            <nav className="space-y-1">
              {FMHY_SIDEBAR_WIKI.map((item) => {
                const isActive = item.isCategory && activeCategory.slug === item.slug;
                return (
                  <Link
                    key={item.slug}
                    href={item.href}
                    prefetch={true}
                    className={`flex items-center gap-2.5 py-2 px-3 rounded-xl text-[13.5px] font-sans tracking-tight transition-all duration-150 truncate cursor-pointer ${isActive
                        ? "bg-sky-500/12 text-sky-300 font-semibold border border-sky-500/25 shadow-sm"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/5 font-medium"
                      }`}
                  >
                    <span className="text-sm select-none">{item.emoji}</span>
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="bg-[#0b0e15] border border-[#1c2132] rounded-2xl p-3.5 shadow-lg">
            <p className="text-[10.5px] font-bold text-zinc-500 uppercase tracking-[0.12em] px-1 pb-2.5 mb-1.5 border-b border-[#1a2030] font-mono">
              🔧 Tools Directory
            </p>
            <nav className="space-y-1">
              {FMHY_SIDEBAR_TOOLS.map((item) => {
                const isActive = activeCategory.slug === item.slug;
                return (
                  <Link
                    key={item.slug}
                    href={item.href}
                    prefetch={true}
                    className={`flex items-center gap-2.5 py-2 px-3 rounded-xl text-[13.5px] font-sans tracking-tight transition-all duration-150 truncate cursor-pointer ${isActive
                        ? "bg-sky-500/12 text-sky-300 font-semibold border border-sky-500/25 shadow-sm"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/5 font-medium"
                      }`}
                  >
                    <span className="text-sm select-none">{item.emoji}</span>
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Filter Panel */}
          <div className="bg-[#0b0e15] border border-[#1c2132] rounded-2xl p-3.5 shadow-lg">
            <p className="text-[10.5px] font-bold text-zinc-500 uppercase tracking-[0.12em] px-1 pb-2.5 mb-1.5 border-b border-[#1a2030] font-mono">
              ⚙️ Filters
            </p>
            <label className="flex items-center justify-between text-zinc-300 cursor-pointer hover:text-white transition-colors py-1 px-1 text-[13.5px] font-sans font-medium">
              <span className="flex items-center gap-2"><span>⭐</span><span>Top Picks Only</span></span>
              <input
                type="checkbox"
                checked={filterStarredOnly}
                onChange={(e) => setFilterStarredOnly(e.target.checked)}
                className="rounded-md accent-sky-400 w-4 h-4 cursor-pointer"
              />
            </label>
          </div>

        </aside>

        {/* ── MAIN CONTENT ── */}
        <div className="flex-1 min-w-0 space-y-3 sm:space-y-4 page-smooth-enter" ref={mainRef}>

          {/* Mobile Breadcrumb (scrolls away cleanly to give maximum screen space) */}
          <div className="flex sm:hidden items-center justify-between gap-2 px-1 pt-0.5 pb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <Link href="/" prefetch={true} className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-100 text-xs font-medium py-1">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Home</span>
              </Link>
              <ChevronRight className="w-3 h-3 text-zinc-600 shrink-0" />
              <span className="text-white font-bold text-xs truncate">
                {activeCategory.name}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold bg-[#131824] text-zinc-400 border border-[#1e2637] shrink-0">
              {totalCount} sites
            </span>
          </div>

          {/* ── STICKY TOP CATEGORY CONTROLS & FILTER PILLS BAR ── */}
          <div className="sticky top-[88px] md:top-[60px] z-30 bg-[#0B0C0E]/95 backdrop-blur-xl border-b border-[#1b2130]/80 shadow-[0_12px_30px_-12px_rgba(0,0,0,0.85)] -mx-3 px-3 sm:-mx-4 sm:px-4 xl:-mx-5 xl:px-5 pt-2 pb-2 space-y-2">
            {/* Desktop Top Bar with Breadcrumb and Search */}
            <div className="hidden sm:flex sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <Link href="/" prefetch={true} className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-zinc-100 transition-colors text-xs sm:text-sm font-sans font-medium group py-1">
                  <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
                  <span>Home</span>
                </Link>
                <ChevronRight className="w-3 h-3 text-zinc-600 shrink-0" />
                <span className="text-white font-extrabold text-sm font-heading tracking-[-0.015em] truncate">
                  {activeCategory.name}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[#131824] text-zinc-400 border border-[#1e2637] shrink-0">
                  {totalCount} sites
                </span>

              </div>

              <div className="relative w-72">
                <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
                <input
                  type="text"
                  inputMode="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search websites in this category..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#0f1420] border border-[#1e2637] text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-sky-500/60 focus:bg-[#101624] transition-all font-sans font-normal"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    title="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Mobile Compact Controls Row (Search + Category Switcher + Top Picks in 1 Row) */}
            <div className="flex sm:hidden items-center gap-1.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
                <input
                  type="text"
                  inputMode="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search in category..."
                  className="w-full pl-7 pr-6 py-1.5 rounded-lg bg-[#0f1420] border border-[#1e2637] text-[13px] text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-sky-500/60 transition-all font-sans h-[36px]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-400"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="h-[36px] px-2.5 rounded-lg bg-[#0e121d] border border-[#1c2438] text-[11.5px] font-semibold text-zinc-200 flex items-center gap-1 shrink-0 active:scale-95 shadow-sm"
              >
                <span>📂</span>
                <span className="truncate max-w-[85px]">{activeCategory.name}</span>
                <span className="text-[10px] text-sky-400">▾</span>
              </button>

              <button
                type="button"
                onClick={() => setFilterStarredOnly(!filterStarredOnly)}
                className={`h-[36px] px-2 rounded-lg border text-[11.5px] font-semibold flex items-center gap-1 shrink-0 active:scale-95 ${
                  filterStarredOnly
                    ? "bg-amber-400/20 border-amber-400/40 text-amber-300"
                    : "bg-[#0e121d] border-[#1c2438] text-zinc-400"
                }`}
                title="Filter Top Picks"
              >
                <span>⭐</span>
              </button>
            </div>

            {/* Type Filter Pills Slider Bar */}
            <div className="relative group/pills flex items-center">
            {/* Left slide button with gradient fade (desktop only) */}
            {canScrollLeft && (
              <div className="hidden sm:flex absolute left-0 top-0 bottom-0 z-20 items-center pr-5 bg-gradient-to-r from-[#0B0C0E] via-[#0B0C0E]/95 to-transparent">
                <button
                  type="button"
                  onClick={() => slidePills("left")}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#161c28] hover:bg-[#20283a] border border-white/15 text-white flex items-center justify-center shadow-xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
                  aria-label="Slide subcategories left"
                  title="Slide left"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Scrollable Pills Container */}
            <div
              ref={pillsRef}
              onScroll={checkPillsScroll}
              onWheel={handlePillsWheel}
              className="flex items-center gap-1.5 overflow-x-auto pb-1.5 no-scrollbar scroll-smooth w-full select-none px-1 sm:px-0"
              style={{
                scrollbarWidth: "none",
                msOverflowStyle: "none",
                WebkitOverflowScrolling: "touch",
              }}
            >
              <button
                type="button"
                onClick={() => handlePillClick("all")}
                className={`px-3 sm:px-3.5 py-1.5 rounded-full text-[11.5px] sm:text-[12px] font-heading whitespace-nowrap transition-colors duration-75 flex items-center gap-1.5 tracking-[-0.01em] shrink-0 cursor-pointer active:scale-95 ${selectedPill === "all"
                    ? "bg-white text-zinc-950 font-bold shadow-sm"
                    : "bg-[#0f1420] text-zinc-400 hover:text-zinc-200 hover:bg-[#141c2c] border border-[#1e2637] font-medium"
                  }`}
              >
                All ({cleanTypedBoxes.length})
              </button>
              {orderedPills.map((box) => {
                const ac = ACCENT_MAP[box.accent] || ACCENT_MAP.sky;
                const isActive = selectedPill === box.slug;
                return (
                  <button
                    key={box.id}
                    type="button"
                    onClick={() => handlePillClick(box.slug)}
                    className={`px-3 sm:px-3.5 py-1.5 rounded-full text-[11.5px] sm:text-[12px] font-heading whitespace-nowrap transition-colors duration-75 flex items-center gap-1.5 tracking-[-0.01em] shrink-0 cursor-pointer active:scale-95 ${isActive
                        ? `${ac.pillActive} font-bold shadow-sm`
                        : "bg-[#0f1420] text-zinc-400 hover:text-zinc-200 hover:bg-[#141c2c] border border-[#1e2637] font-medium"
                      }`}
                  >
                    <span className="text-sm select-none">{box.emoji}</span>
                    <span>{box.title}</span>
                    <span className={`text-[10.5px] font-mono font-medium px-1.5 rounded-full ${isActive ? "bg-black/20 text-white/90" : "bg-[#1a2233] text-zinc-500"}`}>
                      {box.websites.length}
                    </span>
                  </button>
                );
              })}

            </div>

            {/* Right slide button with gradient fade (desktop only) */}
            {canScrollRight && (
              <div className="hidden sm:flex absolute right-0 top-0 bottom-0 z-20 items-center pl-5 bg-gradient-to-l from-[#0B0C0E] via-[#0B0C0E]/95 to-transparent">
                <button
                  type="button"
                  onClick={() => slidePills("right")}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#161c28] hover:bg-[#20283a] border border-white/15 text-white flex items-center justify-center shadow-xl transition-all hover:scale-110 active:scale-95 cursor-pointer"
                  aria-label="Slide subcategories right"
                  title="Slide right"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
          </div>

          {/* ── BOXES MASONRY COLUMNS ── */}
          {filteredBoxes.length === 0 ? (
            <div className="p-16 text-center rounded-3xl bg-[#0c0f16] border border-[#1b212f] text-zinc-500 space-y-3 shadow-lg">
              <p className="text-sm font-heading font-semibold text-zinc-300">No websites found matching your filter.</p>
              <button
                onClick={() => { setSearchQuery(""); setSelectedPill("all"); setFilterStarredOnly(false); }}
                className="text-xs font-sans text-sky-400 hover:text-sky-300 hover:underline"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div id="category-boxes-container" className="flex flex-col md:flex-row gap-3 items-start w-full">
              {columnBuckets.map((colBoxes, colIndex) => (
                <div key={colIndex} className="flex-1 flex flex-col gap-3 min-w-0 w-full">
                  {colBoxes.map((box) => {
                    const ac = ACCENT_MAP[box.accent] || ACCENT_MAP.sky;
                    const isSelected = selectedPill === box.slug;
                    return (
                      <section
                        key={box.id}
                        id={box.slug}
                        className={`category-box-card w-full rounded-2xl bg-[#0c0f17] border shadow-md flex flex-col overflow-hidden transition-all duration-200 ${
                          isSelected
                            ? "border-sky-500/60 ring-2 ring-sky-500/25 shadow-2xl scale-[1.002]"
                            : "border-[#1b2130] hover:border-opacity-70"
                        } ${ac.border} ${ac.glow} group hover:shadow-xl`}
                        style={{
                          boxShadow: isSelected
                            ? "0 8px 30px -4px rgba(56, 189, 248, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.08)"
                            : "0 4px 20px -2px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.03)",
                        }}
                      >
                        {/* Box Header */}
                        <div className={`px-5 py-3.5 bg-gradient-to-r ${ac.header} to-transparent border-b border-[#181f2e] flex items-start justify-between gap-3`}>
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-2xl select-none leading-none pt-0.5 shrink-0">
                              {box.emoji}
                            </span>
                            <div className="min-w-0">
                              <h2 className="text-[15px] font-extrabold text-white leading-snug tracking-[-0.015em] font-heading truncate">
                                {box.title}
                              </h2>
                              {box.tagline && (
                                <p className="text-[11.5px] text-zinc-400 mt-0.5 font-sans font-normal tracking-[-0.005em] truncate">
                                  {box.tagline}
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="text-[11px] font-mono font-semibold text-zinc-400 bg-[#111827]/80 border border-[#1e2840] px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0">
                            {box.websites.length}
                          </span>
                        </div>

                        {/* Website list — split up/down */}
                        <BoxWebsiteList
                          box={box}
                          ac={ac}
                          uptimeMap={uptimeMap}
                        />
                      </section>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

        </div>
      </div>

      {/* ── MOBILE CATEGORIES & FILTERS BOTTOM SHEET / DRAWER ── */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden bg-black/80 backdrop-blur-md animate-fade-in"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="w-full bg-[#0D0F14] border-t border-[#1E2638] rounded-t-3xl shadow-2xl max-h-[85vh] flex flex-col overflow-hidden animate-slide-up"
            onClick={(e) => e.stopPropagation()}
            style={{
              paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 1rem))",
            }}
          >
            {/* Drawer Drag Pill & Header */}
            <div className="pt-3 pb-2.5 px-4 sm:px-5 flex flex-col items-center border-b border-[#1A2030] relative shrink-0">
              <div className="w-12 h-1.5 rounded-full bg-zinc-700/80 mb-3" />
              <div className="w-full flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-base shrink-0">📂</span>
                  <span className="font-heading font-extrabold text-white text-[15px] truncate">Browse Categories</span>
                  <span className="text-[11px] font-mono text-zinc-400 bg-[#141A28] px-2 py-0.5 rounded-full border border-[#1E2638] shrink-0">
                    24 Categories
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                  aria-label="Close drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Top Picks toggle inside Drawer */}
            <div className="px-4 sm:px-5 py-2.5 bg-[#121622] border-b border-[#1A2030] flex items-center justify-between shrink-0">
              <span className="text-xs font-semibold text-zinc-300 flex items-center gap-2">
                <span>⭐</span> Show Top Picks Only
              </span>
              <button
                type="button"
                onClick={() => setFilterStarredOnly(!filterStarredOnly)}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 flex items-center cursor-pointer ${
                  filterStarredOnly ? "bg-amber-400 justify-end" : "bg-zinc-700 justify-start"
                }`}
              >
                <div className="w-5 h-5 rounded-full bg-white shadow-md" />
              </button>
            </div>

            {/* Scrollable Category Lists */}
            <div className="overflow-y-auto px-3.5 sm:px-4 py-3 space-y-4 no-scrollbar">
              {/* Wiki Directory */}
              <div>
                <p className="text-[10.5px] font-bold text-zinc-500 uppercase tracking-wider px-1.5 mb-2 font-mono">
                  📋 Wiki Directory
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {FMHY_SIDEBAR_WIKI.map((item) => {
                    const isActive = item.isCategory && activeCategory.slug === item.slug;
                    return (
                      <Link
                        key={item.slug}
                        href={item.href}
                        prefetch={true}
                        onClick={() => setMobileDrawerOpen(false)}
                        className={`flex items-center gap-2 py-2 px-2.5 rounded-xl text-[12.5px] font-sans transition-all truncate min-h-[42px] ${
                          isActive
                            ? "bg-sky-500/20 text-sky-300 font-bold border border-sky-500/35 shadow-sm"
                            : "bg-[#141824] text-zinc-300 hover:text-white hover:bg-[#1a2030] border border-[#1E2638]"
                        }`}
                      >
                        <span className="text-sm shrink-0 select-none">{item.emoji}</span>
                        <span className="truncate">{item.name}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Tools Directory */}
              <div>
                <p className="text-[10.5px] font-bold text-zinc-500 uppercase tracking-wider px-1.5 mb-2 font-mono">
                  🔧 Tools Directory
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {FMHY_SIDEBAR_TOOLS.map((item) => {
                    const isActive = activeCategory.slug === item.slug;
                    return (
                      <Link
                        key={item.slug}
                        href={item.href}
                        prefetch={true}
                        onClick={() => setMobileDrawerOpen(false)}
                        className={`flex items-center gap-2 py-2 px-2.5 rounded-xl text-[12.5px] font-sans transition-all truncate min-h-[42px] ${
                          isActive
                            ? "bg-sky-500/20 text-sky-300 font-bold border border-sky-500/35 shadow-sm"
                            : "bg-[#141824] text-zinc-300 hover:text-white hover:bg-[#1a2030] border border-[#1E2638]"
                        }`}
                      >
                        <span className="text-sm shrink-0 select-none">{item.emoji}</span>
                        <span className="truncate">{item.name}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Back to Top */}
      {showBackToTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] right-4 sm:right-6 p-3 sm:p-3.5 rounded-2xl bg-[#141824]/90 hover:bg-[#1E2436] backdrop-blur-md text-white border border-white/15 shadow-2xl active:scale-90 transition-all duration-150 z-40 cursor-pointer"
          title="Back to Top"
          aria-label="Back to Top"
        >
          <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
        </button>
      )}

    </div>
  );
}


/* ─────────────────────────────────────────────────────────────────────────
   BoxWebsiteList — renders live sites + collapsible "Down" section
   ───────────────────────────────────────────────────────────────────────── */

interface BoxWebsiteListProps {
  box: TypedBox;
  ac: (typeof ACCENT_MAP)[string];
  uptimeMap: Record<string, SiteResult>;
}

function StatusDot({ status }: { status: SiteResult["status"] }) {
  if (status === "checking") {
    return (
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-60" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-300" />
      </span>
    );
  }
  if (status === "up")
    return <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_4px_rgba(52,211,153,0.7)]" />;
  if (status === "down")
    return <span className="w-2 h-2 rounded-full bg-red-500 shrink-0 shadow-[0_0_4px_rgba(239,68,68,0.6)]" />;
  return <span className="w-2 h-2 rounded-full bg-zinc-600 shrink-0" />;
}

function OfflineBoxWebsiteItem({ site }: { site: WebsiteEntry & { originalBoxTitle?: string } }) {
  const [testing, setTesting] = useState(false);
  const [restored, setRestored] = useState(false);

  const handleRetest = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setTesting(true);
    try {
      const res = await fetch(`/api/uptime?url=${encodeURIComponent(site.url)}`);
      const data = await res.json();
      if (data && data.ok) {
        setRestored(true);
        setSiteHealthOverride(site.url, "up", data.latency, data.updatedUrl);
      }
    } catch {
      // Still down
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg bg-red-950/20 border border-red-500/15 hover:border-red-500/30 transition-all duration-150">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span className={`w-2 h-2 rounded-full shrink-0 ${restored ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" : "bg-red-500 shadow-[0_0_4px_rgba(239,68,68,0.7)]"}`} />
        <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2">
          <a
            href={site.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`text-[13.5px] sm:text-[13px] font-sans font-medium truncate transition-colors ${restored ? "text-emerald-300" : "text-zinc-400 hover:text-white line-through hover:no-underline"}`}
            title="Attempt to open offline website in new tab"
          >
            {site.name}
          </a>
          {site.originalBoxTitle && (
            <span className="text-[10px] font-mono text-zinc-500 bg-[#141a29] px-1.5 py-0.5 rounded border border-[#20293d] shrink-0 w-fit">
              from {site.originalBoxTitle}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {restored ? (
          <span className="text-[10.5px] font-mono text-emerald-400 font-semibold">Restored!</span>
        ) : (
          <button
            type="button"
            onClick={handleRetest}
            disabled={testing}
            className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1 text-[11px] font-sans"
            title="Re-test if site has come back online"
          >
            <RefreshCw className={`w-3 h-3 ${testing ? "animate-spin text-sky-400" : ""}`} />
            <span className="hidden sm:inline">{testing ? "Probing..." : "Re-test"}</span>
          </button>
        )}
      </div>
    </div>
  );
}

const BoxWebsiteList = React.memo(function BoxWebsiteList({ box, ac, uptimeMap }: BoxWebsiteListProps) {
  const [downOpen, setDownOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // If this is the dedicated offline box, render the offline list directly
  if (box.slug === "offline-sites") {
    return (
      <div className="flex flex-col">
        <div className="p-2 sm:p-2.5 flex flex-col gap-1">
          {box.websites.map((site) => (
            <OfflineBoxWebsiteItem key={site.id + site.url} site={site as any} />
          ))}
        </div>
      </div>
    );
  }

  const { liveSites, downSites } = useMemo(() => {
    const live: typeof box.websites = [];
    const down: typeof box.websites = [];
    const map = mounted ? (uptimeMap || {}) : {};
    const list = box?.websites || [];
    for (const site of list) {
      if (!site || !site.url) continue;
      if (map[site.url]?.status === "down") down.push(site);
      else live.push(site);
    }
    return { liveSites: live, downSites: down };
  }, [box?.websites, uptimeMap, mounted]);

  const checkingCount = useMemo(
    () => (mounted ? box.websites.filter((s) => uptimeMap[s.url]?.status === "checking").length : 0),
    [box.websites, uptimeMap, mounted]
  );

  const allChecked = mounted && checkingCount === 0 && liveSites.some((s) => uptimeMap[s.url]?.status === "up");

  return (
    <div className="flex flex-col">
      {/* Live / unchecked sites */}
      <div className="p-1.5 sm:p-2">
        <div className="flex flex-col gap-0.5">
          {liveSites.map((site) => {
            const r = uptimeMap[site.url];
            const targetUrl = r?.updatedUrl || site.url;
            const isRedirected = Boolean(r?.updatedUrl && r.updatedUrl !== site.url);

            return (
              <a
                key={site.id}
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group/link flex items-center gap-2 py-2 sm:py-1.5 px-2.5 sm:px-2 rounded-lg text-[15px] sm:text-[14.5px] font-sans font-medium text-zinc-100 hover:text-white transition-all duration-150 hover:bg-white/[0.07] active:bg-white/[0.12] active:scale-[0.99] cursor-pointer tracking-[-0.01em]"
              >
                <StatusDot status={r?.status ?? "up"} />
                {site.isStarred && (
                  <span className="text-amber-400 text-[11px] select-none shrink-0" title="Top Pick">⭐</span>
                )}
                <span className="truncate leading-normal flex-1 font-medium text-[15px] sm:text-[14.5px] text-zinc-100 group-hover/link:text-white">{site.name}</span>
                {isRedirected && (
                  <span
                    className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/25 shrink-0"
                    title={`Domain automatically updated to: ${targetUrl}`}
                  >
                    updated
                  </span>
                )}
                {r?.status === "up" && r.latency && (
                  <span className="text-[10px] font-mono text-zinc-600 shrink-0 hidden group-hover/link:inline">
                    {r.latency}ms
                  </span>
                )}
              </a>
            );
          })}
          {checkingCount > 0 && (
            <div className="flex items-center gap-2 py-1.5 px-3 text-[11.5px] text-zinc-600 font-sans">
              <RefreshCw className="w-3 h-3 animate-spin opacity-50" />
              <span>Checking {checkingCount} site{checkingCount > 1 ? "s" : ""}…</span>
            </div>
          )}
        </div>
      </div>



      {/* Down sites collapsible */}
      {downSites.length > 0 && (
        <div className="mx-2.5 mb-2.5 rounded-xl border border-red-500/20 bg-red-950/20 overflow-hidden">
          <button
            type="button"
            onClick={() => setDownOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer hover:bg-red-500/5 active:bg-red-500/10 transition-colors"
          >
            <div className="flex items-center gap-2">
              <WifiOff className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span className="text-[12px] font-semibold text-red-400 font-heading tracking-tight">
                Down / Unreachable
              </span>
              <span className="text-[10.5px] font-mono bg-red-500/15 text-red-400 border border-red-500/25 px-1.5 py-0.5 rounded-full">
                {downSites.length}
              </span>
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 text-red-500/60 transition-transform duration-200 ${downOpen ? "rotate-180" : ""}`}
            />
          </button>

          {downOpen && (
            <div className="flex flex-col gap-0.5 px-2 pb-2.5">
              {downSites.map((site) => {
                const r = uptimeMap?.[site.url];
                const targetUrl = r?.updatedUrl || site.url || "#";
                return (
                  <a
                    key={site.id}
                    href={targetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 py-1 px-2 rounded-md text-[12px] font-sans font-medium text-zinc-500 hover:text-red-300 transition-all duration-150 hover:bg-red-500/[0.07] cursor-pointer"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0 opacity-70" />
                    <span className="truncate leading-none flex-1 line-through decoration-red-800/60">
                      {site.name}
                    </span>
                    <span className="text-[10px] font-mono text-red-600/70 shrink-0">
                      {!r?.httpStatus || r.httpStatus === 0
                        ? "offline"
                        : r.httpStatus === 408
                          ? "timeout"
                          : `${r.httpStatus}`}
                    </span>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
