"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface AutocompleteInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  field: "color" | "category" | "brand" | "unit" | "pallet" | "jobNumber";
  placeholder?: string;
  hint?: string;
  className?: string;
  disabled?: boolean;
}

export function AutocompleteInput({
  id,
  value,
  onChange,
  field,
  placeholder,
  hint,
  className,
  disabled,
}: AutocompleteInputProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchSuggestions = useCallback(
    async (query: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ field });
        if (query) params.set("query", query);
        const res = await fetch(`/api/autocomplete?${params}`);
        const data = await res.json();
        setSuggestions(data.values || []);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    },
    [field]
  );

  const debouncedFetch = useCallback(
    (query: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => fetchSuggestions(query), 250);
    },
    [fetchSuggestions]
  );

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleChange = (val: string) => {
    onChange(val);
    setShowSuggestions(true);
    debouncedFetch(val);
  };

  const handleFocus = () => {
    setShowSuggestions(true);
    fetchSuggestions(value);
  };

  const handleBlur = () => {
    // Delay to allow click on suggestion
    setTimeout(() => setShowSuggestions(false), 200);
  };

  const selectSuggestion = (val: string) => {
    onChange(val);
    setShowSuggestions(false);
  };

  // Filter suggestions to those matching current value (client-side for responsiveness)
  const filtered = value
    ? suggestions.filter((s) => s.toLowerCase().includes(value.toLowerCase()))
    : suggestions;

  return (
    <div ref={containerRef} className="relative">
      <Input
        id={id}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={handleFocus}
        onBlur={handleBlur}
        placeholder={placeholder}
        className={cn("mt-1", className)}
        autoComplete="off"
        disabled={disabled}
      />
      {showSuggestions && filtered.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-background border rounded-xl shadow-lg max-h-40 overflow-auto">
          {filtered.map((s) => (
            <button
              key={s}
              type="button"
              className="w-full px-4 py-2 text-left text-sm hover:bg-muted border-b last:border-b-0 truncate"
              onMouseDown={() => selectSuggestion(s)}
            >
              {s}
            </button>
          ))}
        </div>
      )}
      {hint && (
        <p className="text-xs text-muted-foreground mt-1">{hint}</p>
      )}
    </div>
  );
}
