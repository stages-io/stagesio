"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTheme } from "../contexts/ThemeContext";

type Submission = {
  id: string;
  company: string;
  role: string;
  year: string;
  level?: string;
  stages: string[];
  logoUrl?: string;
};

type SubmissionsPageResponse = {
  submissions: Submission[];
  nextCursor: string | null;
  hasMore: boolean;
};

type Props = {
  initialSubmissions: Submission[];
  initialNextCursor: string | null;
  initialHasMore: boolean;
};

const PAGE_SIZE = 10;

const LEVEL_OPTIONS = [
  "Intern",
  "New Grad",
  "Entry Level",
  "Mid Level",
  "Senior Level",
  "Staff",
  "Principal",
  "Director",
  "VP",
  "C-Level",
];

async function fetchSubmissionsPage(
  limit: number,
  cursor: string | null
): Promise<SubmissionsPageResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set("cursor", cursor);
  const res = await fetch(`/api/submissions?${params}`, { cache: "no-store" });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(text || `Failed to fetch submissions (${res.status})`);
  }
  const data = text ? JSON.parse(text) : {};
  if (!Array.isArray(data.submissions)) {
    throw new Error("Invalid submissions response");
  }
  return {
    submissions: data.submissions,
    nextCursor: data.nextCursor ?? null,
    hasMore: Boolean(data.hasMore),
  };
}

function mergeLogoUpdates(
  prev: Submission[],
  polled: Submission[]
): Submission[] {
  const pollMap = new Map(polled.map((s) => [s.id, s]));
  return prev.map((item) => {
    const newer = pollMap.get(item.id);
    if (
      newer &&
      item.logoUrl === "LOADING" &&
      newer.logoUrl &&
      newer.logoUrl !== "LOADING"
    ) {
      return { ...item, logoUrl: newer.logoUrl };
    }
    return item;
  });
}

export default function SubmissionsClient({
  initialSubmissions,
  initialNextCursor,
  initialHasMore,
}: Props) {
  const { theme, toggleTheme } = useTheme();

  const [data, setData] = useState<Submission[]>(initialSubmissions);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [hasLoadingLogos, setHasLoadingLogos] = useState(
    initialSubmissions.some((s) => s.logoUrl === "LOADING")
  );
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const [yearFilter, setYearFilter] = useState<string>("");
  const [levelFilter, setLevelFilter] = useState<string>("");
  const [yearDropdownOpen, setYearDropdownOpen] = useState(false);
  const [levelDropdownOpen, setLevelDropdownOpen] = useState(false);

  const [mobileYearDropdownOpen, setMobileYearDropdownOpen] = useState(false);
  const [mobileLevelDropdownOpen, setMobileLevelDropdownOpen] = useState(false);
  const [companySearchOpen, setCompanySearchOpen] = useState(false);
  const [titleSearchOpen, setTitleSearchOpen] = useState(false);

  const [mobileCompanySearchOpen, setMobileCompanySearchOpen] = useState(false);
  const [mobileTitleSearchOpen, setMobileTitleSearchOpen] = useState(false);
  const [mobileCompanySearchQuery, setMobileCompanySearchQuery] = useState("");
  const [mobileTitleSearchQuery, setMobileTitleSearchQuery] = useState("");
  const [companyFilters, setCompanyFilters] = useState<string[]>([]);
  const [titleFilters, setTitleFilters] = useState<string[]>([]);
  const [companySuggestions, setCompanySuggestions] = useState<string[]>([]);
  const [titleSuggestions, setTitleSuggestions] = useState<string[]>([]);
  const [companySearchQuery, setCompanySearchQuery] = useState<string>("");
  const [titleSearchQuery, setTitleSearchQuery] = useState<string>("");

  const [reportSubmissionId, setReportSubmissionId] = useState<string | null>(null);
  const [reportMessage, setReportMessage] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);

  const openReport = (id: string | undefined) => {
    if (!id) {
      alert("Missing submission id; cannot report.");
      return;
    }
    setReportSubmissionId(id);
    setReportMessage("");
  };

  const closeReport = () => {
    if (reportSubmitting) return;
    setReportSubmissionId(null);
    setReportMessage("");
  };

  const submitReport = async () => {
    if (!reportSubmissionId) return;
    if (reportMessage.trim().length < 5) return;
    setReportSubmitting(true);
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: reportSubmissionId, message: reportMessage.trim() }),
      });
      alert(res.ok ? "✅ Report sent. Thanks!" : "❌ Could not send report.");
      setReportSubmissionId(null);
      setReportMessage("");
    } catch {
      alert("❌ Could not send report.");
    } finally {
      setReportSubmitting(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!target.closest('.relative.inline-block') && !target.closest('.search-container')) {
        setYearDropdownOpen(false);
        setLevelDropdownOpen(false);
        setCompanySearchOpen(false);
        setTitleSearchOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const { submissions, nextCursor: cursor, hasMore: more } =
        await fetchSubmissionsPage(PAGE_SIZE, nextCursor);
      setData((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        const merged = submissions.filter((s) => !seen.has(s.id));
        return [...prev, ...merged];
      });
      setNextCursor(cursor);
      setHasMore(more);
    } catch (err) {
      console.error("Load more error:", err);
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, hasMore]);

  useEffect(() => {
    if (!hasMore || loadingMore) return;
    const el = loadMoreSentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { root: null, rootMargin: "120px", threshold: 0 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, loadingMore, loadMore, data.length]);

  // Poll first page only to refresh LOADING logos without refetching all pages
  useEffect(() => {
    if (!hasLoadingLogos) return;

    const pollForUpdates = async () => {
      try {
        const { submissions: polled } = await fetchSubmissionsPage(
          initialSubmissions.length || 20,
          null
        );
        let stillLoading = false;
        setData((prev) => {
          const merged = mergeLogoUpdates(prev, polled);
          stillLoading = merged.some((s) => s.logoUrl === "LOADING");
          return merged;
        });
        setHasLoadingLogos(stillLoading);
      } catch (err) {
        console.error("Polling error:", err);
      }
    };

    const interval = setInterval(pollForUpdates, 10000);
    const timeout = setTimeout(() => setHasLoadingLogos(false), 60000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [hasLoadingLogos, initialSubmissions.length]);

  const filteredData = data.filter(entry => {
    const yearMatch = !yearFilter || entry.year === yearFilter;
    const levelMatch = !levelFilter || entry.level === levelFilter;
    const companyMatch = companyFilters.length === 0 || companyFilters.some(filter =>
      entry.company.toLowerCase().includes(filter.toLowerCase())
    );
    const titleMatch = titleFilters.length === 0 || titleFilters.some(filter =>
      entry.role.toLowerCase().includes(filter.toLowerCase())
    );
    return yearMatch && levelMatch && companyMatch && titleMatch;
  });

  const uniqueYears = [...new Set(data.map(entry => entry.year))].sort((a, b) => b.localeCompare(a));
  const uniqueCompanies = [...new Set(data.map(entry => entry.company))].sort();
  const uniqueTitles = [...new Set(data.map(entry => entry.role))].sort();

  const handleCompanySearch = (query: string) => {
    setCompanySearchQuery(query);
    if (query.length >= 2) {
      const filtered = uniqueCompanies.filter(company =>
        company.toLowerCase().includes(query.toLowerCase()) &&
        !companyFilters.includes(company)
      );
      setCompanySuggestions(filtered.slice(0, 8));
    } else {
      setCompanySuggestions([]);
    }
  };

  const handleTitleSearch = (query: string) => {
    setTitleSearchQuery(query);
    if (query.length >= 2) {
      const filtered = uniqueTitles.filter(title =>
        title.toLowerCase().includes(query.toLowerCase()) &&
        !titleFilters.includes(title)
      );
      setTitleSuggestions(filtered.slice(0, 8));
    } else {
      setTitleSuggestions([]);
    }
  };

  const handleMobileCompanySearch = (query: string) => {
    setMobileCompanySearchQuery(query);
    if (query.length >= 2) {
      const filtered = uniqueCompanies.filter(company =>
        company.toLowerCase().includes(query.toLowerCase()) &&
        !companyFilters.includes(company)
      );
      setCompanySuggestions(filtered.slice(0, 8));
    } else {
      setCompanySuggestions([]);
    }
  };

  const handleMobileTitleSearch = (query: string) => {
    setMobileTitleSearchQuery(query);
    if (query.length >= 2) {
      const filtered = uniqueTitles.filter(title =>
        title.toLowerCase().includes(query.toLowerCase()) &&
        !titleFilters.includes(title)
      );
      setTitleSuggestions(filtered.slice(0, 8));
    } else {
      setTitleSuggestions([]);
    }
  };

  const addCompanyFilter = (company: string) => {
    if (companyFilters.length < 3 && !companyFilters.includes(company)) {
      setCompanyFilters([...companyFilters, company]);
    }
    setCompanySearchQuery("");
    setCompanySuggestions([]);
    setCompanySearchOpen(false);
  };

  const addTitleFilter = (title: string) => {
    if (titleFilters.length < 3 && !titleFilters.includes(title)) {
      setTitleFilters([...titleFilters, title]);
    }
    setTitleSearchQuery("");
    setTitleSuggestions([]);
    setTitleSearchOpen(false);
  };

  const addMobileCompanyFilter = (company: string) => {
    if (companyFilters.length < 3 && !companyFilters.includes(company)) {
      setCompanyFilters([...companyFilters, company]);
    }
    setMobileCompanySearchQuery("");
    setCompanySuggestions([]);
    setMobileCompanySearchOpen(false);
  };

  const addMobileTitleFilter = (title: string) => {
    if (titleFilters.length < 3 && !titleFilters.includes(title)) {
      setTitleFilters([...titleFilters, title]);
    }
    setMobileTitleSearchQuery("");
    setTitleSuggestions([]);
    setMobileTitleSearchOpen(false);
  };

  const removeCompanyFilter = (company: string) => {
    setCompanyFilters(companyFilters.filter(f => f !== company));
  };

  const removeTitleFilter = (title: string) => {
    setTitleFilters(titleFilters.filter(f => f !== title));
  };

  const clearCompanyFilters = () => setCompanyFilters([]);
  const clearTitleFilters = () => setTitleFilters([]);

  return (
    <main className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="bg-white dark:bg-gray-700 dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700 dark:border-gray-700 mb-4 rounded-xl">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4">
            <div className="flex items-center justify-between">
              {/* Logo */}
              <div className="flex flex-col items-center gap-1">
                <h1 className="font-display font-semibold text-2xl sm:text-3xl lg:text-4xl leading-none flex items-baseline gap-1.5">
                  <span className="text-[#1f2937] dark:text-[#ffffff] tracking-tight">interview</span>
                  <span className="text-[#02A9F7]">stages</span>
                </h1>
                <img
                  src="/logo3-light.png"
                  alt=""
                  aria-hidden="true"
                  className="h-3 sm:h-4 lg:h-5 w-auto object-contain dark:hidden"
                />
                <img
                  src="/logo3-dark.png"
                  alt=""
                  aria-hidden="true"
                  className="h-3 sm:h-4 lg:h-5 w-auto object-contain hidden dark:block"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 sm:gap-3">
                {/* Dark Mode Toggle */}
                <button
                  onClick={toggleTheme}
                  className="bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 dark:text-gray-300 px-2 py-2 sm:px-3 sm:py-2 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 font-medium text-sm sm:text-base inline-flex items-center gap-1.5"
                  title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                >
                  {theme === 'light' ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                  )}
                </button>

                <Link
                  href="/feedback"
                  className="bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 dark:text-gray-300 px-2 py-2 sm:px-3 sm:py-2 lg:px-6 lg:py-3 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 font-medium text-sm sm:text-base inline-flex items-center gap-1.5"
                  title="Feedback"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <span className="hidden lg:inline">Feedback</span>
                </Link>
                <Link
                  href="/submit"
                  className="bg-[#02A9F7] hover:bg-[#1E40AF] text-white px-3 py-2 sm:px-4 sm:py-2 lg:px-6 lg:py-3 rounded-lg shadow-lg hover:shadow-xl transition-all duration-200 font-medium text-sm sm:text-base hidden md:inline-block"
                >
                  + New Submission
                </Link>
              </div>
            </div>
          </div>
        </header>

        {/* Tagline */}
        <div className="text-center mb-8">
          <p className="text-base sm:text-lg text-gray-600 dark:text-gray-400 dark:text-gray-500 font-medium">Know every step of the job application process</p>
        </div>

        {/* Mobile Filter Interface */}
        <div className="md:hidden mb-6">
          <div className="bg-white dark:bg-gray-700 dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-gray-200 dark:border-gray-700 dark:border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200 dark:text-gray-200">Filters</h2>
              <button
                onClick={() => {
                  setYearFilter("");
                  setLevelFilter("");
                  setCompanyFilters([]);
                  setTitleFilters([]);
                  setMobileYearDropdownOpen(false);
                  setMobileLevelDropdownOpen(false);
                  setMobileCompanySearchOpen(false);
                  setMobileTitleSearchOpen(false);
                  setCompanySearchOpen(false);
                  setTitleSearchOpen(false);
                }}
                className="text-sm text-[#02A9F7] hover:text-[#1E40AF] font-medium"
              >
                Clear All
              </button>
            </div>

            {/* Company Filter */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Company</label>
              <div className="relative">
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-[#02A9F7] focus:border-[#02A9F7] flex items-center gap-2"
                  onClick={() => setMobileCompanySearchOpen(!mobileCompanySearchOpen)}
                >
                  <svg className="w-4 h-4 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  Search companies...
                </button>
                {mobileCompanySearchOpen && (
                  <div className="absolute z-10 mt-1 w-full bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg">
                    <div className="p-2">
                      <input
                        type="text"
                        placeholder="Search companies..."
                        value={mobileCompanySearchQuery}
                        onChange={(e) => handleMobileCompanySearch(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#02A9F7] focus:border-[#02A9F7]"
                        autoFocus
                      />
                      {companySuggestions.length > 0 && (
                        <div className="mt-2 max-h-32 overflow-y-auto">
                          {companySuggestions.map(company => (
                            <button
                              key={company}
                              type="button"
                              className="block w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 focus:outline-none"
                              onClick={() => addMobileCompanyFilter(company)}
                            >
                              {company}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              {companyFilters.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {companyFilters.map(company => (
                    <span key={company} className="inline-flex items-center gap-1 bg-[#02A9F7] text-white rounded-full px-2 py-1 text-xs">
                      <button
                        onClick={() => removeCompanyFilter(company)}
                        className="text-white hover:text-gray-200 font-bold"
                      >
                        ×
                      </button>
                      {company}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Title Filter */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Job Title</label>
              <div className="relative">
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-[#02A9F7] focus:border-[#02A9F7] flex items-center gap-2"
                  onClick={() => setMobileTitleSearchOpen(!mobileTitleSearchOpen)}
                >
                  <svg className="w-4 h-4 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  Search job titles...
                </button>
                {mobileTitleSearchOpen && (
                  <div className="absolute z-10 mt-1 w-full bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg">
                    <div className="p-2">
                      <input
                        type="text"
                        placeholder="Search job titles..."
                        value={mobileTitleSearchQuery}
                        onChange={(e) => handleMobileTitleSearch(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#02A9F7] focus:border-[#02A9F7]"
                        autoFocus
                      />
                      {titleSuggestions.length > 0 && (
                        <div className="mt-2 max-h-32 overflow-y-auto">
                          {titleSuggestions.map(title => (
                            <button
                              key={title}
                              type="button"
                              className="block w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 focus:outline-none"
                              onClick={() => addMobileTitleFilter(title)}
                            >
                              {title}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              {titleFilters.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {titleFilters.map(title => (
                    <span key={title} className="inline-flex items-center gap-1 bg-[#02A9F7] text-white rounded-full px-2 py-1 text-xs">
                      <button
                        onClick={() => removeTitleFilter(title)}
                        className="text-white hover:text-gray-200 font-bold"
                      >
                        ×
                      </button>
                      {title}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Year Filter */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Year</label>
              <div className="relative">
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-[#02A9F7] focus:border-[#02A9F7] text-gray-900 dark:text-gray-100"
                  onClick={() => setMobileYearDropdownOpen(!mobileYearDropdownOpen)}
                >
                  {yearFilter || "All Years"}
                  <span className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                    <svg className="w-4 h-4 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </button>
                {mobileYearDropdownOpen && (
                  <div className="absolute z-10 mt-1 w-full bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-40 overflow-y-auto">
                    <button
                      type="button"
                      className="block w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 focus:outline-none"
                      onClick={() => {
                        setYearFilter("");
                        setMobileYearDropdownOpen(false);
                      }}
                    >
                      All Years
                    </button>
                    {uniqueYears.map(year => (
                      <button
                        key={year}
                        type="button"
                        className="block w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 focus:outline-none"
                        onClick={() => {
                          setYearFilter(year);
                          setMobileYearDropdownOpen(false);
                        }}
                      >
                        {year}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {yearFilter && (
                <div className="mt-2">
                  <span className="inline-flex items-center gap-1 bg-[#02A9F7] text-white rounded-full px-2 py-1 text-xs">
                    <button
                      onClick={() => setYearFilter("")}
                      className="text-white hover:text-gray-200 font-bold"
                    >
                      ×
                    </button>
                    {yearFilter}
                  </span>
                </div>
              )}
            </div>

            {/* Level Filter */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Level</label>
              <div className="relative">
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-[#02A9F7] focus:border-[#02A9F7] text-gray-900 dark:text-gray-100"
                  onClick={() => setMobileLevelDropdownOpen(!mobileLevelDropdownOpen)}
                >
                  {levelFilter || "All Levels"}
                  <span className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                    <svg className="w-4 h-4 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </button>
                {mobileLevelDropdownOpen && (
                  <div className="absolute z-10 mt-1 w-full bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-40 overflow-y-auto">
                    <button
                      type="button"
                      className="block w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 focus:outline-none"
                      onClick={() => {
                        setLevelFilter("");
                        setMobileLevelDropdownOpen(false);
                      }}
                    >
                      All Levels
                    </button>
                    {LEVEL_OPTIONS.map(level => (
                      <button
                        key={level}
                        type="button"
                        className="block w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 focus:outline-none"
                        onClick={() => {
                          setLevelFilter(level);
                          setMobileLevelDropdownOpen(false);
                        }}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {levelFilter && (
                <div className="mt-2">
                  <span className="inline-flex items-center gap-1 bg-[#02A9F7] text-white rounded-full px-2 py-1 text-xs">
                    <button
                      onClick={() => setLevelFilter("")}
                      className="text-white hover:text-gray-200 font-bold"
                    >
                      ×
                    </button>
                    {levelFilter?.startsWith("other:") ? levelFilter.replace(/^other:/, "") : levelFilter}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto bg-white dark:bg-gray-700 dark:bg-gray-800 shadow-xl rounded-xl border border-gray-200 dark:border-gray-700 dark:border-gray-700">
          {data.length === 0 ? (
            <div className="p-8 text-center">
              <div className="text-6xl mb-4">📋</div>
              <p className="text-gray-600 dark:text-gray-400 dark:text-gray-500 font-medium text-lg">No submissions yet.</p>
              <p className="text-gray-500 dark:text-gray-500 text-sm mt-2">Start tracking your job applications!</p>
            </div>
          ) : (
            <table className="min-w-full table-auto text-left text-sm hidden md:table">
              <thead className="bg-gradient-to-r from-[#F8FAFC] to-[#E2E8F0] dark:from-gray-800 dark:to-gray-700 border-b-2 border-[#3B82F6]">
                <tr>
                  <th className="px-5 py-4 w-40">
                    <div className="relative inline-block">
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 bg-transparent border-none text-gray-800 dark:text-gray-200 dark:text-gray-200 font-semibold focus:outline-none cursor-pointer hover:text-[#3B82F6] transition-colors duration-200"
                        onClick={() => setCompanySearchOpen(!companySearchOpen)}
                      >
                        Company
                        <svg className="w-4 h-4 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </button>
                      {companySearchOpen && (
                        <div className="search-container absolute top-full left-0 mt-1 w-64 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg z-10">
                          <div className="p-2">
                            <input
                              type="text"
                              placeholder="Search companies..."
                              value={companySearchQuery}
                              onChange={(e) => handleCompanySearch(e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                              autoFocus
                            />
                            {companySuggestions.length > 0 && (
                              <div className="mt-2 max-h-40 overflow-y-auto">
                                {companySuggestions.map(company => (
                                  <button
                                    key={company}
                                    type="button"
                                    className="block w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 focus:outline-none"
                                    onClick={() => addCompanyFilter(company)}
                                  >
                                    {company}
                                  </button>
                                ))}
                              </div>
                            )}
                            {companyFilters.length >= 3 && (
                              <div className="mt-2 text-xs text-gray-500 text-center">
                                Maximum 3 companies selected
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    {companyFilters.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1 items-center">
                        {companyFilters.map(company => (
                          <span key={company} className="inline-flex items-center gap-1 border-2 border-[#02A9F7] rounded px-1 py-0.5">
                            <button
                              onClick={() => removeCompanyFilter(company)}
                              className="text-[#02A9F7] hover:text-[#1E40AF] font-bold text-xs"
                            >
                              ×
                            </button>
                            <span className="text-gray-700 dark:text-gray-300 font-medium text-xs">
                              {company}
                            </span>
                          </span>
                        ))}
                        <button
                          onClick={clearCompanyFilters}
                          className="text-gray-500 hover:text-gray-700 dark:text-gray-300 text-xs underline ml-1"
                        >
                          Clear all
                        </button>
                      </div>
                    )}
                  </th>
                  <th className="px-4 py-4 w-28">
                    <div className="relative inline-block">
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 bg-transparent border-none text-gray-800 dark:text-gray-200 dark:text-gray-200 font-semibold focus:outline-none cursor-pointer hover:text-[#3B82F6] transition-colors duration-200"
                        onClick={() => setTitleSearchOpen(!titleSearchOpen)}
                      >
                        Title
                        <svg className="w-4 h-4 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </button>
                      {titleSearchOpen && (
                        <div className="search-container absolute top-full left-0 mt-1 w-64 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg z-10">
                          <div className="p-2">
                            <input
                              type="text"
                              placeholder="Search titles..."
                              value={titleSearchQuery}
                              onChange={(e) => handleTitleSearch(e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                              autoFocus
                            />
                            {titleSuggestions.length > 0 && (
                              <div className="mt-2 max-h-40 overflow-y-auto">
                                {titleSuggestions.map(title => (
                                  <button
                                    key={title}
                                    type="button"
                                    className="block w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 focus:outline-none"
                                    onClick={() => addTitleFilter(title)}
                                  >
                                    {title}
                                  </button>
                                ))}
                              </div>
                            )}
                            {titleFilters.length >= 3 && (
                              <div className="mt-2 text-xs text-gray-500 text-center">
                                Maximum 3 titles selected
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    {titleFilters.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1 items-center">
                        {titleFilters.map(title => (
                          <span key={title} className="inline-flex items-center gap-1 border-2 border-[#02A9F7] rounded px-1 py-0.5">
                            <button
                              onClick={() => removeTitleFilter(title)}
                              className="text-[#02A9F7] hover:text-[#1E40AF] font-bold text-xs"
                            >
                              ×
                            </button>
                            <span className="text-gray-700 dark:text-gray-300 font-medium text-xs">
                              {title}
                            </span>
                          </span>
                        ))}
                        <button
                          onClick={clearTitleFilters}
                          className="text-gray-500 hover:text-gray-700 dark:text-gray-300 text-xs underline ml-1"
                        >
                          Clear all
                        </button>
                      </div>
                    )}
                  </th>
                  <th className="px-3 py-4 w-18 text-center">
                    <div className="relative inline-block">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 bg-transparent border-none text-gray-800 dark:text-gray-200 dark:text-gray-200 font-semibold focus:outline-none cursor-pointer hover:text-[#3B82F6] transition-colors duration-200"
                        onClick={() => setYearDropdownOpen(!yearDropdownOpen)}
                      >
                        Year
                        <svg className="w-4 h-4 text-gray-400 dark:text-gray-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
                        </svg>
                      </button>
                      {yearDropdownOpen && (
                        <div className="absolute top-full left-0 mt-1 w-32 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg z-10">
                          <div className="py-1 max-h-40 overflow-y-auto">
                            {uniqueYears.map(year => (
                              <button
                                key={year}
                                type="button"
                                className="block w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 focus:outline-none"
                                onClick={() => {
                                  setYearFilter(year);
                                  setYearDropdownOpen(false);
                                }}
                              >
                                {year}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    {yearFilter && (
                      <div className="mt-1">
                        <span className="inline-flex items-center gap-1 border-2 border-[#02A9F7] rounded px-1 py-0.5">
                          <button
                            onClick={() => setYearFilter("")}
                            className="text-[#02A9F7] hover:text-[#1E40AF] font-bold text-xs"
                          >
                            ×
                          </button>
                          <span className="text-gray-700 dark:text-gray-300 font-medium text-xs">
                            {yearFilter}
                          </span>
                        </span>
                      </div>
                    )}
                  </th>
                  <th className="px-3 py-4 w-24 text-center">
                    <div className="relative inline-block">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 bg-transparent border-none text-gray-800 dark:text-gray-200 dark:text-gray-200 font-semibold focus:outline-none cursor-pointer hover:text-[#3B82F6] transition-colors duration-200"
                        onClick={() => setLevelDropdownOpen(!levelDropdownOpen)}
                      >
                        Level
                        <svg className="w-4 h-4 text-gray-400 dark:text-gray-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
                        </svg>
                      </button>
                      {levelDropdownOpen && (
                        <div className="absolute top-full left-0 mt-1 w-32 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg z-10">
                          <div className="py-1 max-h-40 overflow-y-auto">
                            {LEVEL_OPTIONS.map(level => (
                              <button
                                key={level}
                                type="button"
                                className="block w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 focus:outline-none"
                                onClick={() => {
                                  setLevelFilter(level);
                                  setLevelDropdownOpen(false);
                                }}
                              >
                                {level}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    {levelFilter && (
                      <div className="mt-1">
                        <span className="inline-flex items-center gap-1 border-2 border-[#02A9F7] rounded px-1 py-0.5">
                          <button
                            onClick={() => setLevelFilter("")}
                            className="text-[#02A9F7] hover:text-[#1E40AF] font-bold text-xs"
                          >
                            ×
                          </button>
                          <span className="text-gray-700 dark:text-gray-300 font-medium text-xs">
                            {levelFilter?.startsWith("other:") ? levelFilter.replace(/^other:/, "") : levelFilter}
                          </span>
                        </span>
                      </div>
                    )}
                  </th>
                  <th className="px-3 py-4 text-gray-800 dark:text-gray-200 dark:text-gray-200 font-semibold">Stages</th>
                  <th className="px-3 py-4 w-14 text-right"></th>
                </tr>
              </thead>
              <tbody>
                {filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-gray-600">
                      No submissions match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredData.map((entry) => (
                    <tr key={entry.id} className="border-t border-gray-200 dark:border-gray-700 align-top hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-150">
                      {/* Company + logo */}
                      <td className="px-5 py-4 text-gray-800 dark:text-gray-200 w-40">
                        <div className="flex items-start gap-2">
                          {entry.logoUrl === "LOADING" ? (
                            <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center">
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-400"></div>
                            </div>
                          ) : (
                            <img
                              src={entry.logoUrl || "/logos/default-briefcase.svg"}
                              alt=""
                              className="w-8 h-8 rounded object-contain"
                              style={{
                                imageRendering: 'auto',
                                objectFit: 'contain'
                              }}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = "/logos/default-briefcase.svg";
                              }}
                            />
                          )}
                          <span className="text-sm leading-tight break-words">{entry.company}</span>
                        </div>
                      </td>

                      {/* Role, Year, Level */}
                      <td className="px-4 py-4 text-gray-800 dark:text-gray-200 font-medium w-28">{entry.role}</td>
                      <td className="px-3 py-4 text-gray-800 dark:text-gray-200 w-18 text-center">{entry.year}</td>
                      <td className="px-3 py-4 text-gray-800 dark:text-gray-200 w-24 text-center">
                        {entry.level?.startsWith("other:")
                          ? entry.level.replace(/^other:/, "")
                          : entry.level}
                      </td>

                      {/* Stages */}
                      <td className="px-3 py-4">
                        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1">
                          {entry.stages.map((stage, idx) => {
                            const cleaned = stage.replace(/^other:/, "");
                            const parts = cleaned.split(":");
                            return (
                              <div key={idx} className="flex flex-col items-center sm:flex-row sm:items-center">
                                <span className="bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 px-1.5 py-0.5 rounded text-xs font-medium text-center sm:whitespace-nowrap border-2 border-[#02A9F7] hover:bg-gray-200 dark:hover:bg-gray-600 transition-all duration-200">
                                  {parts.map((part, i) => (
                                    <div key={i}>{part.trim().split(' ').map((word, wordIndex) => (
                                      <div key={wordIndex}>{word}</div>
                                    ))}</div>
                                  ))}
                                </span>
                                {idx < entry.stages.length - 1 && (
                                  <>
                                    <span className="text-[#02A9F7] text-sm sm:hidden block my-0.5">↓</span>
                                    <span className="text-[#02A9F7] text-sm hidden sm:inline mx-1">→</span>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </td>

                      {/* Actions (Report) */}
                      <td className="px-3 py-4 text-right w-14">
                        <button
                          onClick={() => openReport(entry.id)}
                          className="cursor-pointer text-gray-400 hover:text-[#3B82F6] transition-colors duration-150"
                          title="Report an issue"
                        >
                          <span className="text-lg">⚑</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {/* Mobile Card Layout - Only visible on small screens */}
          <div className="md:hidden space-y-4 mt-6">
            {/* Mobile Floating Action Button */}
            <div className="fixed bottom-6 right-6 z-50">
              <Link
                href="/submit"
                className="bg-[#02A9F7] hover:bg-[#1E40AF] text-white rounded-full p-4 shadow-lg hover:shadow-xl transition-all duration-200 flex items-center gap-2 text-sm font-medium"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                <span className="hidden sm:inline">New Submission</span>
              </Link>
            </div>
            {filteredData.length === 0 ? (
              <div className="p-8 text-center bg-white dark:bg-gray-700 rounded-lg shadow">
                <div className="text-6xl mb-4">🔍</div>
                <p className="text-gray-600 font-medium text-lg">No submissions match the selected filters.</p>
                <p className="text-gray-500 text-sm mt-2">Try adjusting your filters to see more results.</p>
              </div>
            ) : (
              filteredData.map((entry) => (
                <div key={entry.id} className="bg-white dark:bg-gray-700 rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-200 p-6 border border-gray-200 dark:border-gray-700">
                  {/* Header with company and logo */}
                  <div className="flex items-center gap-3 mb-3">
                    {entry.logoUrl === "LOADING" ? (
                      <div className="w-10 h-10 rounded bg-gray-100 flex items-center justify-center">
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-gray-400"></div>
                      </div>
                    ) : (
                      <img
                        src={entry.logoUrl || "/logos/default-briefcase.svg"}
                        alt=""
                        className="w-10 h-10 rounded object-contain"
                        style={{
                          imageRendering: 'auto',
                          objectFit: 'contain'
                        }}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/logos/default-briefcase.svg";
                        }}
                      />
                    )}
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-lg">{entry.company}</h3>
                      <p className="text-gray-600 text-sm">{entry.role}</p>
                    </div>
                    <button
                      onClick={() => openReport(entry.id)}
                      className="cursor-pointer text-gray-400 dark:text-gray-500 hover:text-[#3B82F6] transition-colors duration-150 p-2"
                      title="Report an issue"
                    >
                      <span className="text-lg">⚑</span>
                    </button>
                  </div>

                  {/* Job details */}
                  <div className="flex items-center gap-4 mb-3 text-sm text-gray-600">
                    <span className="bg-blue-50 text-blue-700 px-2 py-1 rounded-full font-medium">
                      {entry.year}
                    </span>
                    <span className="bg-green-50 text-green-700 px-2 py-1 rounded-full font-medium">
                      {entry.level?.startsWith("other:")
                        ? entry.level.replace(/^other:/, "")
                        : entry.level}
                    </span>
                  </div>

                  {/* Stages */}
                  <div className="mb-3">
                    <div className="flex flex-wrap gap-1">
                      {entry.stages.map((stage, index) => {
                        const cleaned = stage.replace(/^other:/, "");
                        const parts = cleaned.split(":");
                        return (
                          <div key={index} className="flex items-center">
                            <span className="text-xs bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 px-1 py-0.5 rounded font-medium border-2 border-[#02A9F7]">
                              {parts.map((part, i) => (
                                <div key={i}>{part.trim().split(' ').map((word, wordIndex) => (
                                  <div key={wordIndex}>{word}</div>
                                ))}</div>
                              ))}
                            </span>
                            {index < entry.stages.length - 1 && (
                              <span className="text-[#02A9F7] mx-0.5 text-sm">→</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {data.length > 0 && hasMore && (
            <div className="border-t border-gray-200 dark:border-gray-600 px-4 py-6 text-center bg-white dark:bg-gray-800 rounded-b-xl">
              <div
                ref={loadMoreSentinelRef}
                className="pointer-events-none h-2 w-full"
                aria-hidden
              />
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={loadingMore}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#02A9F7] text-white font-medium hover:bg-[#0290d3] disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {loadingMore ? "Loading…" : "View more"}
              </button>
              <p className="text-gray-500 dark:text-gray-400 text-sm mt-2">
                {!loadingMore && `Scroll to the bottom or use the button to load ${PAGE_SIZE} more.`}
              </p>
            </div>
          )}
        </div>
      </div>

      {reportSubmissionId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closeReport}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                Report an issue
              </h2>
              <button
                onClick={closeReport}
                disabled={reportSubmitting}
                className="cursor-pointer text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-2xl leading-none disabled:opacity-50"
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="px-6 py-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                What&apos;s wrong with this entry?
              </label>
              <textarea
                value={reportMessage}
                onChange={(e) => setReportMessage(e.target.value.slice(0, 2000))}
                rows={8}
                autoFocus
                placeholder="Describe the issue (minimum 5 characters)..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-[#02A9F7] focus:border-[#02A9F7] resize-y min-h-[160px]"
              />
              <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 text-right">
                {reportMessage.length}/2000
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end gap-2">
              <button
                onClick={closeReport}
                disabled={reportSubmitting}
                className="cursor-pointer px-4 py-2 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={submitReport}
                disabled={reportSubmitting || reportMessage.trim().length < 5}
                className="cursor-pointer px-4 py-2 rounded-lg text-sm font-medium text-white bg-[#02A9F7] hover:bg-[#1E40AF] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {reportSubmitting ? "Sending…" : "Send report"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
