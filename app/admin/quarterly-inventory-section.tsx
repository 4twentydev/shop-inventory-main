"use client";

import { useState, useEffect, useCallback, useMemo, memo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Loader2,
  Plus,
  CheckCircle,
  Clock,
  XCircle,
  FileSpreadsheet,
  FileText,
  Trash2,
  Edit,
  ArrowLeft,
  Eye,
  ClipboardCheck,
  MapPin,
  Search,
  Package,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { isExtrusionCategory } from "@/lib/parts-catalog";
import { ProfileImagePreview } from "@/components/profile-image-preview";

// ---------- Types ----------

interface StockCount {
  id: string;
  name: string;
  description: string | null;
  status: "in_progress" | "completed" | "cancelled";
  createdBy: string;
  createdAt: string;
  completedAt: string | null;
  creatorName: string;
}

interface CountRecord {
  id: string;
  sku: string;
  name: string;
  color: string | null;
  category: string | null;
  jobNumber: string | null;
  width: number | null;
  length: number | null;
  thickness: number | null;
  brand: string | null;
  pallet: string | null;
  unit: string | null;
  imageUrl: string | null;
  code: string;
  locationType: string | null;
  locationZone: string | null;
  expectedQuantity: number;
  countedQuantity: number | null;
  variance: number | null;
  status: "pending" | "counted" | "verified";
  countedBy: string | null;
  countedAt: string | null;
  notes: string | null;
  counterName: string | null;
}

interface LocationGroup {
  code: string;
  locationType: string | null;
  locationZone: string | null;
  records: CountRecord[];
}

interface CountDetails {
  count: StockCount;
  locations: LocationGroup[];
  summary: {
    totalRecords: number;
    pending: number;
    counted: number;
    verified: number;
  };
}

interface SearchPart {
  id: string;
  sku: string;
  name: string;
  color: string | null;
  category: string | null;
  jobNumber: string | null;
  brand: string | null;
  imageUrl: string | null;
}

// ---------- Sub-components ----------

const StatusBadge = memo(function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string; label: string }> = {
    completed: { bg: "bg-emerald-100", text: "text-emerald-700", label: "Completed" },
    in_progress: { bg: "bg-amber-100", text: "text-amber-700", label: "In Progress" },
    cancelled: { bg: "bg-rose-100", text: "text-rose-700", label: "Cancelled" },
    counted: { bg: "bg-emerald-100", text: "text-emerald-700", label: "Counted" },
    verified: { bg: "bg-blue-100", text: "text-blue-700", label: "Verified" },
    pending: { bg: "bg-amber-100", text: "text-amber-700", label: "Pending" },
  };
  const c = config[status] || config.pending;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${c.bg} ${c.text}`}>
      {c.label}
    </span>
  );
});

const StatusIcon = memo(function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case "completed":
      return <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />;
    case "in_progress":
      return <Clock className="h-4 w-4 text-amber-600 shrink-0" />;
    case "cancelled":
      return <XCircle className="h-4 w-4 text-rose-600 shrink-0" />;
    default:
      return null;
  }
});

const ProgressBar = memo(function ProgressBar({
  total,
  completed,
}: {
  total: number;
  completed: number;
}) {
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
        <span>{completed} of {total} counted</span>
        <span className="font-medium">{pct}%</span>
      </div>
      <div className="h-2 w-full rounded-full bg-muted/30 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${pct}%`,
            backgroundColor: pct === 100 ? "var(--success, #10b981)" : "var(--accent-primary, #e16f47)",
          }}
        />
      </div>
    </div>
  );
});

/** Mobile card for a single count record */
const RecordCard = memo(function RecordCard({
  record,
  isEditable,
  inputValue,
  onInputChange,
}: {
  record: CountRecord;
  isEditable: boolean;
  inputValue: string;
  onInputChange: (id: string, value: string) => void;
}) {
  const varianceColor =
    record.variance !== null && record.variance !== 0
      ? record.variance > 0
        ? "text-emerald-600"
        : "text-rose-600"
      : "text-muted-foreground";

  return (
    <div className="rounded-2xl border border-input bg-card p-4 space-y-3">
      {/* Header row: Part ID + Status */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <PartThumb
            src={resolveThumbSrc(record)}
            alt={record.name}
            className="h-12 w-12 rounded-lg border border-input"
          />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs text-muted-foreground truncate">{record.jobNumber || "—"}</p>
            <p className="font-medium text-sm truncate">{record.brand || "—"}</p>
            {record.color && (
              <p className="text-xs text-muted-foreground">{record.color}</p>
            )}
            {(record.width || record.length) && (
              <p className="text-xs text-muted-foreground">
                Size: {record.width ?? "—"} × {record.length ?? "—"}
              </p>
            )}
            {record.category && (
              <p className="text-xs text-muted-foreground">{record.category}</p>
            )}
          </div>
        </div>
        <StatusBadge status={record.status} />
      </div>

      {/* Quantities row */}
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-muted/20 p-2">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Expected</p>
          <p className="text-lg font-semibold tabular-nums">{record.expectedQuantity}</p>
        </div>
        <div className="rounded-xl bg-muted/20 p-2">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Counted</p>
          <p className="text-lg font-semibold tabular-nums">
            {record.countedQuantity !== null ? record.countedQuantity : "—"}
          </p>
        </div>
        <div className="rounded-xl bg-muted/20 p-2">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Variance</p>
          <p className={`text-lg font-semibold tabular-nums ${varianceColor}`}>
            {record.variance !== null
              ? record.variance > 0
                ? `+${record.variance}`
                : record.variance
              : "—"}
          </p>
        </div>
      </div>

      {/* Input for counting */}
      {isEditable && record.status === "pending" && (
        <div className="pt-1">
          <label className="text-xs font-medium text-muted-foreground mb-1 block">
            Enter Count
          </label>
          <Input
            type="number"
            inputMode="numeric"
            min="0"
            value={inputValue}
            onChange={(e) => onInputChange(record.id, e.target.value)}
            className="h-12 text-base tabular-nums"
          />
        </div>
      )}
    </div>
  );
});

/** Resolve a thumbnail src from the resolved imageUrl */
function resolveThumbSrc(record: CountRecord): string | null {
  if (record.imageUrl) return `/${record.imageUrl}`;
  return null;
}

/** Thumbnail with graceful fallback, padding for profile visibility, and click-to-enlarge */
const PartThumb = memo(function PartThumb({
  src,
  alt,
  className,
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  return (
    <ProfileImagePreview
      src={src}
      alt={alt}
      thumbnailClassName={`shrink-0 bg-white p-1 ${className ?? ""}`}
      fallback={
        <div className={`shrink-0 flex items-center justify-center bg-muted/30 ${className ?? ""}`}>
          <Package className="h-5 w-5 text-muted-foreground/40" />
        </div>
      }
    />
  );
});

// ---------- Rack-specific sub-components ----------

/** Mobile card for a rack count record — shows thumbnail, part name, color, category, expected, input */
const RackRecordCard = memo(function RackRecordCard({
  record,
  isEditable,
  inputValue,
  onInputChange,
}: {
  record: CountRecord;
  isEditable: boolean;
  inputValue: string;
  onInputChange: (id: string, value: string) => void;
}) {
  const thumbSrc = resolveThumbSrc(record);

  return (
    <div className="rounded-2xl border border-input bg-card p-4 space-y-3">
      {/* Header: Thumbnail + Part info + Status */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <PartThumb
            src={thumbSrc}
            alt={record.name}
            className="h-14 w-14 rounded-lg border border-input"
          />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-sm truncate">{record.name}</p>
            {record.color && (
              <p className="text-xs text-muted-foreground">{record.color}</p>
            )}
            {record.category && (
              <p className="text-xs text-muted-foreground">{record.category}</p>
            )}
          </div>
        </div>
        <StatusBadge status={record.status} />
      </div>

      {/* Expected qty */}
      <div className="rounded-xl bg-muted/20 p-2 text-center">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Expected</p>
        <p className="text-lg font-semibold tabular-nums">{record.expectedQuantity}</p>
      </div>

      {/* Input */}
      {isEditable && record.status === "pending" && (
        <div className="pt-1">
          <label className="text-xs font-medium text-muted-foreground mb-1 block">
            Enter Count
          </label>
          <Input
            type="number"
            inputMode="numeric"
            min="0"
            value={inputValue}
            onChange={(e) => onInputChange(record.id, e.target.value)}
            className="h-12 text-base tabular-nums"
          />
        </div>
      )}
    </div>
  );
});

/** Desktop table row for a rack count record */
const RackRecordRow = memo(function RackRecordRow({
  record,
  isEditable,
  inputValue,
  onInputChange,
}: {
  record: CountRecord;
  isEditable: boolean;
  inputValue: string;
  onInputChange: (id: string, value: string) => void;
}) {
  const thumbSrc = resolveThumbSrc(record);

  return (
    <tr className="border-t border-input/50 hover:bg-muted/10 transition-colors">
      <td className="px-3 py-2.5">
        <PartThumb
          src={thumbSrc}
          alt={record.name}
          className="h-10 w-10 rounded border border-input"
        />
      </td>
      <td className="px-3 py-2.5 text-sm font-medium">{record.name}</td>
      <td className="px-3 py-2.5 text-sm">{record.color || "—"}</td>
      <td className="px-3 py-2.5 text-sm text-muted-foreground">{record.category || "—"}</td>
      <td className="px-3 py-2.5 text-sm text-right tabular-nums">{record.expectedQuantity}</td>
      {isEditable && (
        <td className="px-3 py-2.5">
          <Input
            type="number"
            inputMode="numeric"
            min="0"
            value={inputValue}
            onChange={(e) => onInputChange(record.id, e.target.value)}
            disabled={record.status !== "pending"}
            className="h-9 w-24 text-sm tabular-nums ml-auto"
          />
        </td>
      )}
    </tr>
  );
});

/** Desktop table row for a single count record */
const RecordRow = memo(function RecordRow({
  record,
  isEditable,
  inputValue,
  onInputChange,
}: {
  record: CountRecord;
  isEditable: boolean;
  inputValue: string;
  onInputChange: (id: string, value: string) => void;
}) {
  const varianceColor =
    record.variance !== null && record.variance !== 0
      ? record.variance > 0
        ? "text-emerald-600"
        : "text-rose-600"
      : "";

  return (
    <tr className="border-t border-input/50 hover:bg-muted/10 transition-colors">
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-2">
          <PartThumb
            src={resolveThumbSrc(record)}
            alt={record.name}
            className="h-8 w-8 rounded border border-input"
          />
          <span className="font-mono text-xs whitespace-nowrap">{record.jobNumber || "—"}</span>
        </div>
      </td>
      <td className="px-3 py-2.5 text-sm">{record.color || "—"}</td>
      <td className="px-3 py-2.5 text-sm whitespace-nowrap">
        {record.width || record.length
          ? `${record.width ?? "—"} × ${record.length ?? "—"}`
          : "—"}
      </td>
      <td className="px-3 py-2.5 text-sm">{record.brand || "—"}</td>
      <td className="px-3 py-2.5 text-sm text-muted-foreground">{record.category || "—"}</td>
      <td className="px-3 py-2.5 text-sm text-right tabular-nums">{record.expectedQuantity}</td>
      <td className="px-3 py-2.5 text-sm text-right tabular-nums">
        {record.countedQuantity !== null ? record.countedQuantity : "—"}
      </td>
      <td className={`px-3 py-2.5 text-sm text-right tabular-nums font-medium ${varianceColor}`}>
        {record.variance !== null
          ? record.variance > 0
            ? `+${record.variance}`
            : record.variance
          : "—"}
      </td>
      <td className="px-3 py-2.5 text-center">
        <StatusBadge status={record.status} />
      </td>
      {isEditable && (
        <td className="px-3 py-2.5">
          <Input
            type="number"
            inputMode="numeric"
            min="0"
            value={inputValue}
            onChange={(e) => onInputChange(record.id, e.target.value)}
            disabled={record.status !== "pending"}
            className="h-9 w-24 text-sm tabular-nums ml-auto"
          />
        </td>
      )}
    </tr>
  );
});

// ---------- Persistence helpers ----------

const STORAGE_KEY = "stock-count-session";

function saveSession(countId: string, locationCode: string | null) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ countId, locationCode }));
  } catch {
    // localStorage unavailable (e.g. private browsing) – silently ignore
  }
}

function loadSession(): { countId: string; locationCode: string | null } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.countId === "string") return parsed;
  } catch {
    // corrupt or unavailable – ignore
  }
  return null;
}

function clearSession() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

// ---------- Main Component ----------

export function QuarterlyInventorySection() {
  const [counts, setCounts] = useState<StockCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [createDialog, setCreateDialog] = useState(false);
  const [countName, setCountName] = useState("");
  const [countDescription, setCountDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [activeCount, setActiveCount] = useState<CountDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [countRecords, setCountRecords] = useState<Record<string, string>>({});
  const [savingLocation, setSavingLocation] = useState<string | null>(null);
  const [completeDialog, setCompleteDialog] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [applyAdjustments, setApplyAdjustments] = useState(true);
  const [deleteDialog, setDeleteDialog] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const [restoredSession, setRestoredSession] = useState(false);
  const [addPartDialog, setAddPartDialog] = useState(false);
  const [partSearchQuery, setPartSearchQuery] = useState("");
  const [partSearchResults, setPartSearchResults] = useState<SearchPart[]>([]);
  const [searchingParts, setSearchingParts] = useState(false);
  const [addingPart, setAddingPart] = useState<string | null>(null);
  const { toast } = useToast();

  // On mount: fetch counts, then try to restore previous session
  useEffect(() => {
    fetchCounts().then(() => setRestoredSession(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After counts load, try restoring a saved session
  useEffect(() => {
    if (!restoredSession || loading) return;
    const session = loadSession();
    if (session) {
      // Only restore if the count actually exists and is in_progress
      const found = counts.find(
        (c) => c.id === session.countId && c.status === "in_progress"
      );
      if (found) {
        loadCountDetails(session.countId, session.locationCode);
      } else {
        clearSession();
      }
    }
    // Only run once after initial load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restoredSession, loading]);

  // Persist active count + selected location whenever they change
  useEffect(() => {
    if (activeCount) {
      saveSession(activeCount.count.id, selectedLocationId);
    }
  }, [activeCount, selectedLocationId]);

  const fetchCounts = useCallback(async (): Promise<void> => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/quarterly-count");
      if (!res.ok) throw new Error("Failed to fetch counts");
      const data = await res.json();
      setCounts(data);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to load counts",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const createCount = useCallback(async () => {
    if (!countName.trim()) {
      toast({
        title: "Error",
        description: "Count name is required",
        variant: "destructive",
      });
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/admin/quarterly-count", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: countName,
          description: countDescription || null,
        }),
      });

      if (!res.ok) throw new Error("Failed to create count");

      toast({ title: "Success", description: "Quarterly count created" });
      setCountName("");
      setCountDescription("");
      setCreateDialog(false);
      fetchCounts();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create count",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  }, [countName, countDescription, toast, fetchCounts]);

  const loadCountDetails = useCallback(
    async (countId: string, restoreLocationId?: string | null) => {
      setLoadingDetails(true);
      try {
        const res = await fetch(`/api/admin/quarterly-count/${countId}`);
        if (!res.ok) throw new Error("Failed to load count details");
        const data: CountDetails = await res.json();
        setActiveCount(data);
        setCountRecords({});

        // Restore or pick first incomplete location
        if (restoreLocationId && data.locations.some((l: LocationGroup) => l.code === restoreLocationId)) {
          setSelectedLocationId(restoreLocationId);
        } else {
          // Default to first location with pending items, or first location
          const firstPending = data.locations.find((l: LocationGroup) =>
            l.records.some((r: CountRecord) => r.status === "pending")
          );
          setSelectedLocationId(
            firstPending?.code ?? data.locations[0]?.code ?? null
          );
        }
      } catch (error) {
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to load count details",
          variant: "destructive",
        });
      } finally {
        setLoadingDetails(false);
      }
    },
    [toast]
  );

  const handleRecordInput = useCallback((recordId: string, value: string) => {
    setCountRecords((prev) => ({ ...prev, [recordId]: value }));
  }, []);

  const saveLocationRecords = useCallback(
    async (locationId: string) => {
      if (!activeCount) return;

      const location = activeCount.locations.find((l) => l.code === locationId);
      if (!location) return;

      const recordsToUpdate = location.records
        .filter((r) => countRecords[r.id] !== undefined && countRecords[r.id] !== "")
        .map((r) => ({
          recordId: r.id,
          countedQty: parseInt(countRecords[r.id]),
          notes: null,
        }));

      if (recordsToUpdate.length === 0) {
        toast({ title: "No Changes", description: "No counts entered for this location" });
        return;
      }

      setSavingLocation(locationId);
      try {
        const res = await fetch(
          `/api/admin/quarterly-count/${activeCount.count.id}/records`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ records: recordsToUpdate }),
          }
        );

        if (!res.ok) throw new Error("Failed to save counts");

        toast({
          title: "Saved",
          description: `${recordsToUpdate.length} count(s) saved for ${locationId}`,
        });

        // Reload details – the loadCountDetails will preserve selectedLocationId
        // but we want to advance to next incomplete location if this one is done
        const detailsRes = await fetch(`/api/admin/quarterly-count/${activeCount.count.id}`);
        if (detailsRes.ok) {
          const data: CountDetails = await detailsRes.json();
          setActiveCount(data);
          setCountRecords({});

          // Check if the current location is now fully counted
          const updatedLoc = data.locations.find((l: LocationGroup) => l.code === locationId);
          const allDone = updatedLoc?.records.every((r: CountRecord) => r.status !== "pending");
          if (allDone) {
            // Advance to next location with pending items
            const nextPending = data.locations.find((l: LocationGroup) =>
              l.records.some((r: CountRecord) => r.status === "pending")
            );
            if (nextPending) {
              setSelectedLocationId(nextPending.code);
            }
          }
        }
      } catch (error) {
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to save counts",
          variant: "destructive",
        });
      } finally {
        setSavingLocation(null);
      }
    },
    [activeCount, countRecords, toast]
  );

  const completeCount = useCallback(async () => {
    if (!activeCount) return;

    if (activeCount.summary.pending > 0) {
      toast({
        title: "Cannot Complete",
        description: `${activeCount.summary.pending} records still pending. Count all items first.`,
        variant: "destructive",
      });
      return;
    }

    setCompleting(true);
    try {
      const res = await fetch(
        `/api/admin/quarterly-count/${activeCount.count.id}/complete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ applyAdjustments }),
        }
      );

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to complete count");
      }

      const result = await res.json();

      toast({
        title: "Success",
        description: applyAdjustments
          ? `Count completed — ${result.summary.recordsWithVariance} adjustments applied`
          : "Count completed without adjustments",
      });

      setCompleteDialog(false);
      setActiveCount(null);
      setSelectedLocationId(null);
      clearSession();
      fetchCounts();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to complete count",
        variant: "destructive",
      });
    } finally {
      setCompleting(false);
    }
  }, [activeCount, applyAdjustments, toast, fetchCounts]);

  const deleteCount = useCallback(
    async (countId: string) => {
      setDeleting(true);
      try {
        const res = await fetch(`/api/admin/quarterly-count/${countId}`, {
          method: "DELETE",
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to delete count");
        }

        toast({ title: "Deleted", description: "Count deleted successfully" });
        setDeleteDialog(null);
        if (activeCount?.count.id === countId) {
          setActiveCount(null);
          setSelectedLocationId(null);
          clearSession();
        }
        fetchCounts();
      } catch (error) {
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to delete count",
          variant: "destructive",
        });
      } finally {
        setDeleting(false);
      }
    },
    [activeCount, toast, fetchCounts]
  );

  const exportCount = useCallback(
    async (countId: string, format: "xlsx" | "csv") => {
      try {
        const res = await fetch(
          `/api/admin/quarterly-count/${countId}/export?format=${format}`
        );
        if (!res.ok) throw new Error("Export failed");

        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `quarterly-count-${countId}.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        toast({
          title: "Exported",
          description: `Count exported as ${format.toUpperCase()}`,
        });
      } catch (error) {
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Export failed",
          variant: "destructive",
        });
      }
    },
    [toast]
  );

  const searchParts = useCallback(
    async (query: string) => {
      if (!activeCount || query.length < 2) {
        setPartSearchResults([]);
        return;
      }

      setSearchingParts(true);
      try {
        const res = await fetch(
          `/api/admin/quarterly-count/${activeCount.count.id}/add-part?q=${encodeURIComponent(query)}`
        );
        if (!res.ok) throw new Error("Search failed");
        const data = await res.json();
        setPartSearchResults(data.parts || []);
      } catch {
        setPartSearchResults([]);
      } finally {
        setSearchingParts(false);
      }
    },
    [activeCount]
  );

  // Debounced search
  useEffect(() => {
    if (partSearchQuery.length < 2) {
      setPartSearchResults([]);
      return;
    }
    const timer = setTimeout(() => searchParts(partSearchQuery), 300);
    return () => clearTimeout(timer);
  }, [partSearchQuery, searchParts]);

  const addPartToCount = useCallback(
    async (partUuid: string) => {
      if (!activeCount || !selectedLocationId) return;

      // Find the location's UUID from the active count data
      const loc = activeCount.locations.find((l) => l.code === selectedLocationId);
      // We need the location's database UUID, which the current data doesn't expose.
      // We'll pass the locationId text and let the API resolve the UUID — but actually the API expects UUIDs.
      // Let me look at the data more carefully... the records have locationId as text (locationId from locations table).
      // Actually, the quarterlyCountRecords store UUID references, but the GET endpoint returns the
      // text locationId from the locations table join. We need the UUID.
      // However, the records in the count already reference locations by UUID internally.
      // We can get the location UUID by looking at any existing record for this location,
      // or we can pass the text locationId and have the API resolve it.

      // The simplest approach: pass partId (UUID) and locationId (text) to the API, let it resolve.
      setAddingPart(partUuid);
      try {
        const res = await fetch(
          `/api/admin/quarterly-count/${activeCount.count.id}/add-part`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              partId: partUuid,
              locationId: selectedLocationId,
            }),
          }
        );

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to add part");
        }

        toast({
          title: "Part Added",
          description: "Part added to this location's count",
        });

        // Reload count details, stay on current location
        await loadCountDetails(activeCount.count.id, selectedLocationId);

        // Clear search
        setPartSearchQuery("");
        setPartSearchResults([]);
      } catch (error) {
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to add part",
          variant: "destructive",
        });
      } finally {
        setAddingPart(null);
      }
    },
    [activeCount, selectedLocationId, toast, loadCountDetails]
  );

  // Computed: location stats
  const locationStats = useMemo(() => {
    if (!activeCount) return new Map<string, { total: number; counted: number; pending: number }>();
    const map = new Map<string, { total: number; counted: number; pending: number }>();
    for (const loc of activeCount.locations) {
      const total = loc.records.length;
      const pending = loc.records.filter((r) => r.status === "pending").length;
      map.set(loc.code, { total, counted: total - pending, pending });
    }
    return map;
  }, [activeCount]);

  // The currently selected location object
  const selectedLocation = useMemo(() => {
    if (!activeCount || !selectedLocationId) return null;
    return activeCount.locations.find((l) => l.code === selectedLocationId) ?? null;
  }, [activeCount, selectedLocationId]);

  // ----- Loading State -----
  if (loadingDetails && activeCount === null) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  // ===========================
  //  COUNT DETAILS VIEW
  // ===========================
  if (activeCount) {
    const isEditable = activeCount.count.status === "in_progress";
    const progressCompleted = activeCount.summary.counted + activeCount.summary.verified;
    const selStats = selectedLocationId ? locationStats.get(selectedLocationId) : null;
    const selAllCounted = selStats ? selStats.pending === 0 : false;
    const isSaving = savingLocation === selectedLocationId;
    const isRackLocation = selectedLocation?.locationType?.toLowerCase() === "rack";

    return (
      <div className="space-y-4 sm:space-y-6">
        {/* ----- Top Bar ----- */}
        <div className="space-y-3">
          {/* Back + Title */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveCount(null);
                setSelectedLocationId(null);
                clearSession();
              }}
              className="shrink-0"
              aria-label="Back to list"
            >
              <ArrowLeft className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Back</span>
            </Button>
            <h2 className="text-lg sm:text-xl font-semibold truncate">
              {activeCount.count.name}
            </h2>
            <StatusBadge status={activeCount.count.status} />
          </div>

          {activeCount.count.description && (
            <p className="text-sm text-muted-foreground pl-0 sm:pl-[72px]">
              {activeCount.count.description}
            </p>
          )}

          {/* Actions bar */}
          <div className="flex flex-wrap gap-2">
            {isEditable && (
              <Button
                onClick={() => setCompleteDialog(true)}
                className="flex-1 sm:flex-none"
              >
                <ClipboardCheck className="h-4 w-4 sm:mr-1.5" />
                <span>Complete</span>
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportCount(activeCount.count.id, "xlsx")}
              className="flex-1 sm:flex-none"
            >
              <FileSpreadsheet className="h-4 w-4 sm:mr-1.5" />
              <span className="sm:inline">Excel</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportCount(activeCount.count.id, "csv")}
              className="flex-1 sm:flex-none"
            >
              <FileText className="h-4 w-4 sm:mr-1.5" />
              <span className="sm:inline">CSV</span>
            </Button>
          </div>
        </div>

        {/* ----- Summary Card ----- */}
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="space-y-4">
              <ProgressBar
                total={activeCount.summary.totalRecords}
                completed={progressCompleted}
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <SummaryStat label="Total" value={activeCount.summary.totalRecords} />
                <SummaryStat label="Pending" value={activeCount.summary.pending} color="text-amber-600" />
                <SummaryStat label="Counted" value={activeCount.summary.counted} color="text-emerald-600" />
                <SummaryStat label="Verified" value={activeCount.summary.verified} color="text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ----- Location Selector ----- */}
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="space-y-2">
              <Label htmlFor="locationSelect" className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                Select Location
              </Label>
              <select
                id="locationSelect"
                value={selectedLocationId ?? ""}
                onChange={(e) => {
                  setSelectedLocationId(e.target.value || null);
                  setCountRecords({});
                }}
                className="w-full h-11 rounded-xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="" disabled>Choose a location...</option>
                {activeCount.locations.map((loc) => {
                  const stats = locationStats.get(loc.code);
                  const done = stats ? stats.pending === 0 : false;
                  return (
                    <option key={loc.code} value={loc.code}>
                      {loc.code}
                      {loc.locationType ? ` — ${loc.locationType}` : ""}
                      {loc.locationZone ? ` · ${loc.locationZone}` : ""}
                      {done
                        ? ` ✓ Done`
                        : stats
                          ? ` (${stats.pending} left)`
                          : ""}
                    </option>
                  );
                })}
              </select>
            </div>
          </CardContent>
        </Card>

        {/* ----- Selected Location Records ----- */}
        {selectedLocation && (
          <Card>
            {/* Location header */}
            <div className="p-4 sm:p-6 flex items-center justify-between gap-3 border-b border-input/50">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="font-semibold text-sm sm:text-base truncate">
                  {selectedLocation.code}
                </span>
                {selectedLocation.locationType && (
                  <span className="text-xs text-muted-foreground">
                    {selectedLocation.locationType}
                    {selectedLocation.locationZone ? ` · ${selectedLocation.locationZone}` : ""}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isEditable && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPartSearchQuery("");
                      setPartSearchResults([]);
                      setAddPartDialog(true);
                    }}
                  >
                    <Plus className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">Add Part</span>
                  </Button>
                )}
                {selAllCounted ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle className="h-3 w-3" />
                    Done
                  </span>
                ) : selStats ? (
                  <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                    {selStats.pending} left
                  </span>
                ) : null}
                <span className="text-xs text-muted-foreground tabular-nums">
                  {selStats ? `${selStats.counted}/${selStats.total}` : ""}
                </span>
              </div>
            </div>

            <CardContent className="p-0">
              {/* Mobile card list (< md) */}
              <div className="md:hidden px-4 py-4 space-y-3">
                {selectedLocation.records.map((record) =>
                  isRackLocation || (record.category && isExtrusionCategory(record.category)) ? (
                    <RackRecordCard
                      key={record.id}
                      record={record}
                      isEditable={isEditable}
                      inputValue={countRecords[record.id] || ""}
                      onInputChange={handleRecordInput}
                    />
                  ) : (
                    <RecordCard
                      key={record.id}
                      record={record}
                      isEditable={isEditable}
                      inputValue={countRecords[record.id] || ""}
                      onInputChange={handleRecordInput}
                    />
                  )
                )}
              </div>

              {/* Desktop table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                {(() => {
                  // For non-rack locations, split extrusion records so they use the rack-style table
                  const extrusionRecords = isRackLocation
                    ? selectedLocation.records
                    : selectedLocation.records.filter((r) => r.category && isExtrusionCategory(r.category));
                  const nonExtrusionRecords = isRackLocation
                    ? []
                    : selectedLocation.records.filter((r) => !r.category || !isExtrusionCategory(r.category));

                  return (
                    <>
                      {extrusionRecords.length > 0 && (
                        <table className="w-full text-sm">
                          <thead className="bg-muted/40 border-t border-input/50">
                            <tr>
                              <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide w-12"></th>
                              <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Part Name</th>
                              <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Color</th>
                              <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Category</th>
                              <th className="text-right px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Expected</th>
                              {isEditable && (
                                <th className="text-right px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide w-28">Count</th>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {extrusionRecords.map((record) => (
                              <RackRecordRow
                                key={record.id}
                                record={record}
                                isEditable={isEditable}
                                inputValue={countRecords[record.id] || ""}
                                onInputChange={handleRecordInput}
                              />
                            ))}
                          </tbody>
                        </table>
                      )}
                      {nonExtrusionRecords.length > 0 && (
                        <table className="w-full text-sm">
                          <thead className="bg-muted/40 border-t border-input/50">
                            <tr>
                              <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Job Number</th>
                              <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Color</th>
                              <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Size</th>
                              <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Brand</th>
                              <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Category</th>
                              <th className="text-right px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Expected</th>
                              <th className="text-right px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Counted</th>
                              <th className="text-right px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Variance</th>
                              <th className="text-center px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">Status</th>
                              {isEditable && (
                                <th className="text-right px-3 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide w-28">Count</th>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {nonExtrusionRecords.map((record) => (
                              <RecordRow
                                key={record.id}
                                record={record}
                                isEditable={isEditable}
                                inputValue={countRecords[record.id] || ""}
                                onInputChange={handleRecordInput}
                              />
                            ))}
                          </tbody>
                        </table>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Save button for this location */}
              {isEditable && selStats && selStats.pending > 0 && (
                <div className="p-4 sm:px-6">
                  <Button
                    onClick={() => saveLocationRecords(selectedLocation.code)}
                    disabled={isSaving}
                    className="w-full sm:w-auto"
                  >
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <CheckCircle className="h-4 w-4 mr-2" />
                    )}
                    Save Counts for {selectedLocation.code}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* ----- Complete Dialog ----- */}
        <Dialog open={completeDialog} onOpenChange={setCompleteDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Complete Count</DialogTitle>
              <DialogDescription>
                Finalize all counted quantities. This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyAdjustments}
                  onChange={(e) => setApplyAdjustments(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded"
                />
                <div>
                  <span className="font-medium text-sm">Apply inventory adjustments</span>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Update inventory quantities to match counted values and create audit records.
                  </p>
                </div>
              </label>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCompleteDialog(false)}>
                Cancel
              </Button>
              <Button onClick={completeCount} disabled={completing}>
                {completing ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4 mr-2" />
                )}
                Complete Count
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ----- Add Part Dialog ----- */}
        <Dialog open={addPartDialog} onOpenChange={(open) => {
          setAddPartDialog(open);
          if (!open) {
            setPartSearchQuery("");
            setPartSearchResults([]);
          }
        }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add Part to {selectedLocationId}</DialogTitle>
              <DialogDescription>
                Search for a part to add to this location&apos;s count. Parts added here will have an expected quantity of 0.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, ID, job number, color..."
                  value={partSearchQuery}
                  onChange={(e) => setPartSearchQuery(e.target.value)}
                  className="pl-9 h-11"
                  autoFocus
                />
              </div>

              {/* Search results */}
              <div className="max-h-72 overflow-y-auto space-y-1">
                {searchingParts && (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                )}
                {!searchingParts && partSearchQuery.length >= 2 && partSearchResults.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    No parts found matching &quot;{partSearchQuery}&quot;
                  </p>
                )}
                {!searchingParts && partSearchResults.map((part) => (
                  <button
                    key={part.id}
                    type="button"
                    onClick={() => addPartToCount(part.id)}
                    disabled={addingPart === part.id}
                    className="w-full flex items-center gap-3 rounded-xl border border-input p-3 text-left hover:bg-muted/20 transition-colors disabled:opacity-50"
                  >
                    <PartThumb
                      src={part.imageUrl ? `/${part.imageUrl}` : part.name ? `/${part.name.replace(/\s+/g, "")}.png` : null}
                      alt={part.name}
                      className="h-10 w-10 rounded border border-input"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm truncate">{part.name}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-mono">{part.sku}</span>
                        {part.color && <span>· {part.color}</span>}
                        {part.category && <span>· {part.category}</span>}
                      </div>
                      {(part.jobNumber || part.brand) && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {part.jobNumber && <span>Job: {part.jobNumber}</span>}
                          {part.brand && <span>· {part.brand}</span>}
                        </div>
                      )}
                    </div>
                    {addingPart === part.id ? (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground shrink-0" />
                    ) : (
                      <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAddPartDialog(false)}>
                Done
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ===========================
  //  COUNT LIST VIEW
  // ===========================
  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl sm:text-2xl font-semibold">Quarterly Inventory</h2>
        <Button onClick={() => setCreateDialog(true)} size="sm" className="shrink-0">
          <Plus className="h-4 w-4 sm:mr-1.5" />
          <span className="hidden sm:inline">New Count</span>
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--accent-primary)]" />
        </div>
      ) : counts.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <div className="text-center space-y-3">
              <ClipboardCheck className="h-10 w-10 text-muted-foreground mx-auto" />
              <p className="text-muted-foreground text-sm">
                No quarterly counts yet. Create one to get started.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCreateDialog(true)}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Create First Count
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {counts.map((count) => (
            <Card key={count.id} className="hover:shadow-md transition-shadow">
              <div className="p-4 sm:p-6">
                {/* Top: Status icon + title + badge */}
                <div className="flex items-start gap-3">
                  <StatusIcon status={count.status} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-base sm:text-lg truncate">
                        {count.name}
                      </span>
                      <StatusBadge status={count.status} />
                    </div>
                    {count.description && (
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                        {count.description}
                      </p>
                    )}
                    {/* Meta info */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3 gap-0.5 mt-2 text-xs text-muted-foreground">
                      <span>by {count.creatorName}</span>
                      <span className="hidden sm:inline">·</span>
                      <span>
                        {new Date(count.createdAt).toLocaleDateString()}
                      </span>
                      {count.completedAt && (
                        <>
                          <span className="hidden sm:inline">·</span>
                          <span>
                            Completed {new Date(count.completedAt).toLocaleDateString()}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap gap-2 mt-3 sm:mt-4 sm:pl-7">
                  {count.status === "in_progress" && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => loadCountDetails(count.id)}
                        className="flex-1 sm:flex-none"
                      >
                        <Edit className="h-4 w-4 sm:mr-1.5" />
                        <span>Count</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteDialog(count.id)}
                        aria-label="Delete count"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                  {count.status === "completed" && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => loadCountDetails(count.id)}
                        className="flex-1 sm:flex-none"
                      >
                        <Eye className="h-4 w-4 sm:mr-1.5" />
                        <span>View</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => exportCount(count.id, "xlsx")}
                        aria-label="Export as Excel"
                      >
                        <FileSpreadsheet className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => exportCount(count.id, "csv")}
                        aria-label="Export as CSV"
                      >
                        <FileText className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* ----- Create Dialog ----- */}
      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Quarterly Count</DialogTitle>
            <DialogDescription>
              Creates a new count session with all current inventory items.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="countName">Count Name *</Label>
              <Input
                id="countName"
                placeholder="Q1 2026 Inventory Count"
                value={countName}
                onChange={(e) => setCountName(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">
                e.g. Q1 2026 Inventory Count
              </p>
            </div>
            <div>
              <Label htmlFor="countDescription">Description (Optional)</Label>
              <Textarea
                id="countDescription"
                placeholder="Full warehouse count for quarterly audit"
                value={countDescription}
                onChange={(e) => setCountDescription(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={createCount} disabled={creating}>
              {creating ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Create Count
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ----- Delete Dialog ----- */}
      <Dialog open={deleteDialog !== null} onOpenChange={() => setDeleteDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Count</DialogTitle>
            <DialogDescription>
              Are you sure? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialog(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteDialog && deleteCount(deleteDialog)}
              disabled={deleting}
            >
              {deleting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------- Small helper ----------

function SummaryStat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color?: string;
}) {
  return (
    <div className="rounded-2xl bg-muted/15 p-3 text-center">
      <p className="text-[10px] sm:text-xs uppercase tracking-wide text-muted-foreground mb-0.5">
        {label}
      </p>
      <p className={`text-xl sm:text-2xl font-bold tabular-nums ${color || ""}`}>
        {value}
      </p>
    </div>
  );
}
