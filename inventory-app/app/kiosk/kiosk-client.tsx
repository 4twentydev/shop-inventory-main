"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Search, Package, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AppHeader } from "@/components/app-header";

interface Part {
  id: string;
  partId: string;
  partName: string;
  category: string;
  profileImage?: string;
  totalQty: number;
  attributes?: Record<string, string | number | boolean | null>;
}

interface AutocompleteResult {
  partId: string;
  partName: string;
  category: string;
}

interface Category {
  id: string;
  name: string;
  displayName: string;
}

const CATEGORY_COLORS = [
  "bg-blue-100 text-blue-700",
  "bg-purple-100 text-purple-700",
  "bg-orange-100 text-orange-700",
  "bg-teal-100 text-teal-700",
  "bg-pink-100 text-pink-700",
  "bg-gray-100 text-gray-700",
  "bg-yellow-100 text-yellow-700",
  "bg-emerald-100 text-emerald-700",
  "bg-red-100 text-red-700",
  "bg-indigo-100 text-indigo-700",
  "bg-cyan-100 text-cyan-700",
  "bg-amber-100 text-amber-700",
  "bg-lime-100 text-lime-700",
  "bg-rose-100 text-rose-700",
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
];

const PAGE_SIZE = 24;

export function KioskClient() {
  const [parts, setParts] = useState<Part[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [autocomplete, setAutocomplete] = useState<AutocompleteResult[]>([]);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [loading, setLoading] = useState(true);
  const searchRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Fetch categories from DB
  useEffect(() => {
    fetch("/api/categories")
      .then((res) => res.json())
      .then((data) => setCategories(data.categories || []))
      .catch(() => {});
  }, []);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Fetch parts
  useEffect(() => {
    const fetchParts = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        if (debouncedQuery) params.set("search", debouncedQuery);
        if (category !== "All") params.set("category", category);

        const res = await fetch(`/api/parts?${params}`);
        if (res.ok) {
          const data = await res.json();
          setParts(data.parts || []);
          setTotalCount(data.total || 0);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    fetchParts();
  }, [debouncedQuery, category, page]);

  // Fetch autocomplete
  useEffect(() => {
    if (query.length < 2) {
      setAutocomplete([]);
      return;
    }
    const controller = new AbortController();
    fetch(`/api/autocomplete?q=${encodeURIComponent(query)}`, {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data) => setAutocomplete(data.results || []))
      .catch(() => {});
    return () => controller.abort();
  }, [query]);

  // Close autocomplete on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowAutocomplete(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSelectAutocomplete = useCallback(
    (item: AutocompleteResult) => {
      setQuery(item.partName);
      setShowAutocomplete(false);
      router.push(`/item/${encodeURIComponent(item.partId)}`);
    },
    [router]
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const getCategoryColor = (cat: string) => {
    const idx = categories.findIndex((c) => c.name === cat);
    return idx >= 0
      ? CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
      : "bg-muted text-muted-foreground";
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        {/* Search */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="mb-6"
          ref={searchRef}
        >
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search parts by name, ID, or color..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
                setShowAutocomplete(true);
              }}
              onFocus={() => setShowAutocomplete(true)}
              className="h-12 rounded-2xl pl-12 pr-10 text-base"
            />
            {query && (
              <button
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            {/* Autocomplete dropdown */}
            {showAutocomplete && autocomplete.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="absolute top-full left-0 right-0 z-40 mt-1 overflow-hidden rounded-2xl border border-border bg-card shadow-lg"
              >
                {autocomplete.map((item) => (
                  <button
                    key={item.partId}
                    onClick={() => handleSelectAutocomplete(item)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-surface-muted"
                  >
                    <Package className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">
                        {item.partName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.partId} &middot; {item.category}
                      </p>
                    </div>
                  </button>
                ))}
              </motion.div>
            )}
          </div>
        </motion.div>

        {/* Category pills */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="mb-6 flex flex-wrap gap-2"
        >
          <button
            onClick={() => {
              setCategory("All");
              setPage(1);
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
              category === "All"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-card text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setCategory(cat.name);
                setPage(1);
              }}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                category === cat.name
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-card text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {cat.displayName}
            </button>
          ))}
        </motion.div>

        {/* Parts grid */}
        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-3xl bg-card"
              />
            ))}
          </div>
        ) : parts.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center py-20 text-center"
          >
            <Package className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-lg font-medium text-foreground">
              No parts found
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your search or filters
            </p>
          </motion.div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {parts.map((part, index) => (
              <motion.div
                key={part.partId}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.04 }}
              >
                <button
                  onClick={() =>
                    router.push(`/item/${encodeURIComponent(part.partId)}`)
                  }
                  className="group flex w-full flex-col overflow-hidden rounded-3xl bg-card text-left shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5"
                >
                  {/* Image */}
                  <div className="relative aspect-square w-full overflow-hidden bg-surface-muted">
                    {part.profileImage ? (
                      <img
                        src={part.profileImage}
                        alt={part.partName}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Package className="h-10 w-10 text-muted-foreground/40" />
                      </div>
                    )}
                    {/* Qty badge */}
                    <div className="absolute right-2 top-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          part.totalQty > 0
                            ? "bg-emerald-500 text-white"
                            : "bg-red-500 text-white"
                        }`}
                      >
                        {part.totalQty}
                      </span>
                    </div>
                  </div>

                  {/* Info */}
                  <div className="flex flex-1 flex-col gap-1.5 p-3">
                    <p className="line-clamp-2 text-sm font-semibold leading-tight text-foreground">
                      {part.partName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {part.partId}
                    </p>
                    <div className="mt-auto flex items-center gap-1.5 pt-1">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${getCategoryColor(
                          part.category
                        )}`}
                      >
                        {part.category}
                      </span>
                    </div>
                    {/* Key attributes */}
                    {part.attributes && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {Object.entries(part.attributes)
                          .filter(([, v]) => v != null && v !== "")
                          .slice(0, 3)
                          .map(([key, value]) => (
                            <span
                              key={key}
                              className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                            >
                              {String(value)}
                            </span>
                          ))}
                      </div>
                    )}
                  </div>
                </button>
              </motion.div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mt-8 flex items-center justify-center gap-3"
          >
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-foreground transition-colors hover:bg-surface-muted disabled:opacity-30"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-foreground transition-colors hover:bg-surface-muted disabled:opacity-30"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </motion.div>
        )}
      </main>
    </div>
  );
}
