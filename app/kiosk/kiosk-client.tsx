"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Search, Package, Loader2, Pencil, ChevronLeft, ChevronRight } from "lucide-react";
import { AutocompleteInput } from "@/components/ui/autocomplete-input";
import { isExtrusionCategory } from "@/lib/parts-catalog";
import { ProfileImagePreview } from "@/components/profile-image-preview";

function PartImage({ sku, imageUrl }: { sku: string; partName: string; imageUrl?: string | null }) {
  return (
    <ProfileImagePreview
      src={imageUrl ? `/${imageUrl}` : null}
      alt={sku}
      thumbnailClassName="w-14 h-14 flex items-center justify-center flex-shrink-0 rounded-md bg-muted/40 p-1"
      fallback={
        <div className="w-14 h-14 flex items-center justify-center flex-shrink-0 rounded-md bg-muted/40">
          <Package className="w-8 h-8 text-muted-foreground/40" />
        </div>
      }
    />
  );
}

interface Part {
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
  totalQty: number;
}

interface EditForm {
  sku: string;
  name: string;
  color: string;
  category: string;
  jobNumber: string;
  width: string;
  length: string;
  thickness: string;
  brand: string;
  pallet: string;
  unit: string;
}

function PartDetails({ part }: { part: Part }) {
  // Always show partName as the bold headline (most human-readable identifier)
  const headlineText = part.name || part.sku;

  // Subtitle: key attributes depending on category type
  const isExtrusion = part.category && isExtrusionCategory(part.category);
  const subtitle: string[] = [];
  if (isExtrusion) {
    if (part.category) subtitle.push(part.category);
    if (part.color) subtitle.push(part.color);
  } else {
    if (part.brand) subtitle.push(part.brand);
    if (part.jobNumber) subtitle.push(part.jobNumber);
    if (part.color) subtitle.push(part.color);
    if (part.width && part.length) subtitle.push(`${part.width}×${part.length}`);
    if (part.thickness) subtitle.push(`${part.thickness}mm`);
    if (part.category) subtitle.push(part.category);
  }

  return (
    <div className="flex-1 min-w-0">
      <h3 className="font-bold text-lg text-foreground truncate">
        {headlineText}
      </h3>
      {subtitle.length > 0 && (
        <p className="text-sm text-foreground/50 mt-0.5 truncate">
          {subtitle.join(" • ")}
        </p>
      )}
    </div>
  );
}

function StockBadge({ qty }: { qty: number }) {
  return (
    <div className="text-right">
      <div
        className={`text-2xl font-bold ${
          qty === 0
            ? "text-destructive"
            : qty < 5
            ? "text-warning"
            : "text-success"
        }`}
      >
        {qty}
      </div>
      <div className="text-xs text-muted-foreground">in stock</div>
    </div>
  );
}

function PartCard({
  part,
  isAdmin,
  onNavigate,
  onEdit,
}: {
  part: Part;
  isAdmin: boolean;
  onNavigate: (sku: string) => void;
  onEdit: (part: Part) => void;
}) {
  return (
    <Card className="cursor-pointer hover:shadow-md transition-shadow active:scale-[0.99] bg-card text-card-foreground border-border">
      <CardContent className="p-4" onClick={() => onNavigate(part.sku)}>
        <div className="flex items-center justify-between gap-4">
          <PartImage sku={part.sku} partName={part.name} imageUrl={part.imageUrl} />
          <PartDetails part={part} />
          <div className="flex items-center gap-3">
            {isAdmin && (
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0"
                title="Edit Part"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(part);
                }}
              >
                <Pencil className="w-4 h-4 text-muted-foreground" />
              </Button>
            )}
            <StockBadge qty={part.totalQty} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface Pagination {
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
}

export function KioskClient() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [parts, setParts] = useState<Part[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const resultsTopRef = useRef<HTMLDivElement>(null);

  // Edit dialog state
  const [editDialog, setEditDialog] = useState<{ open: boolean; part: Part | null }>({ open: false, part: null });
  const [editForm, setEditForm] = useState<EditForm>({
    sku: "", name: "", color: "", category: "",
    jobNumber: "", width: "", length: "", thickness: "",
    brand: "", pallet: "", unit: "",
  });
  const [savingPart, setSavingPart] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const isAdmin = userRole === "admin";

  // Auto-focus search input on mount for quick searching
  useEffect(() => {
    // Small delay helps with mobile keyboard activation
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  // Fetch current user
  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.user) {
          setUserName(data.user.name);
          setUserRole(data.user.role);
        }
      })
      .catch(() => {});
  }, []);

  // Get time-based greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  const partsByCategory = useMemo(() => {
    const groups = new Map<string, Part[]>();
    for (const part of parts) {
      const key = part.category?.trim() || "Uncategorized";
      const group = groups.get(key);
      if (group) {
        group.push(part);
      } else {
        groups.set(key, [part]);
      }
    }
    return groups;
  }, [parts]);

  const categoryKeys = useMemo(() => {
    return Array.from(partsByCategory.keys()).sort((a, b) => a.localeCompare(b));
  }, [partsByCategory]);

  const hasMultipleCategories = categoryKeys.length > 1;

  const searchParts = useCallback(async (searchQuery: string, page = 1) => {
    if (!searchQuery.trim()) {
      setParts([]);
      setPagination(null);
      setSearched(false);
      return;
    }

    setLoading(true);
    setSearched(true);

    try {
      const res = await fetch(
        `/api/parts?query=${encodeURIComponent(searchQuery)}&limit=250&page=${page}`
      );
      if (!res.ok) throw new Error(`Search failed: ${res.status}`);
      const data = await res.json();

      if (data.parts) {
        setParts(data.parts);
      }
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced search - reset to page 1 on new query
  useEffect(() => {
    setCurrentPage(1);
    const timer = setTimeout(() => {
      searchParts(query, 1);
    }, 300);

    return () => clearTimeout(timer);
  }, [query, searchParts]);

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    searchParts(query, newPage);
    resultsTopRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handlePartClick = (sku: string) => {
    const encodedSku = encodeURIComponent(sku);
    const destination = query.trim()
      ? `/item/${encodedSku}?q=${encodeURIComponent(query)}`
      : `/item/${encodedSku}`;
    router.push(destination);
  };

  // Edit part handlers
  const openEditDialog = (part: Part) => {
    setEditDialog({ open: true, part });
    setEditForm({
      sku: part.sku || "",
      name: part.name || "",
      color: part.color || "",
      category: part.category || "",
      jobNumber: part.jobNumber || "",
      width: part.width?.toString() || "",
      length: part.length?.toString() || "",
      thickness: part.thickness?.toString() || "",
      brand: part.brand || "",
      pallet: part.pallet || "",
      unit: part.unit || "",
    });
    setEditError(null);
  };

  const handleSavePart = async () => {
    if (!editDialog.part) return;

    if (!editForm.sku.trim()) {
      setEditError("SKU is required");
      return;
    }
    if (!editForm.name.trim()) {
      setEditError("Part name is required");
      return;
    }

    setSavingPart(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/admin/parts/${editDialog.part.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save part");
      }

      setEditDialog({ open: false, part: null });
      // Re-run search to refresh results
      searchParts(query);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to save part");
    } finally {
      setSavingPart(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search Input */}
      <div className="relative">
        <label htmlFor="kiosk-search" className="sr-only">Search parts</label>
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-6 w-6 text-muted-foreground" />
        <Input
          id="kiosk-search"
          ref={searchInputRef}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="Search by name, ID, color, job, size, brand..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-12 h-16 text-lg rounded-xl shadow-sm bg-card text-foreground placeholder:text-muted-foreground border-border"
          autoFocus
        />
        {loading && (
          <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 h-6 w-6 animate-spin text-muted-foreground" />
        )}
      </div>
      <p className="text-xs text-muted-foreground mt-1 ml-1">e.g. ACM, 23012, 62x196, Alucobond Plus, Light Copper Metallic, 4mm, SLCIA</p>

      {/* Results */}
      {!searched && !loading && (
        <div className="text-center py-12 text-muted-foreground">
          <Package className="w-16 h-16 mx-auto mb-4 opacity-50" />
          <p className="text-lg">
            {getGreeting()}
            {userName ? ` ${userName}` : ""}! Please search for the material you would like to move.
          </p>
        </div>
      )}

      {searched && !loading && parts.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-lg">No parts found for &quot;{query}&quot;</p>
        </div>
      )}

      {parts.length > 0 && (
        <div className="space-y-2">
          <div ref={resultsTopRef} />
          <p className="text-sm text-muted-foreground px-1">
            {pagination
              ? `${pagination.totalCount} result${pagination.totalCount !== 1 ? "s" : ""}${pagination.totalPages > 1 ? ` — page ${pagination.page} of ${pagination.totalPages}` : ""}`
              : `${parts.length} result${parts.length !== 1 ? "s" : ""}`}
          </p>
          <div className="space-y-2">
            {hasMultipleCategories ? (
              <div className="space-y-4">
                {categoryKeys.map((category) => {
                  const categoryParts = partsByCategory.get(category) || [];
                  return (
                    <div key={category} className="space-y-2">
                      <div className="flex items-baseline justify-between px-1">
                        <p className="text-sm font-semibold text-foreground bg-muted/60 px-2 py-1 rounded-md">
                          {category}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {categoryParts.length} result
                          {categoryParts.length !== 1 ? "s" : ""}
                        </p>
                      </div>
                      <div className="space-y-2">
                        {categoryParts.map((part) => (
                          <PartCard
                            key={part.id}
                            part={part}
                            isAdmin={isAdmin}
                            onNavigate={handlePartClick}
                            onEdit={openEditDialog}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              parts.map((part) => (
                <PartCard
                  key={part.id}
                  part={part}
                  isAdmin={isAdmin}
                  onNavigate={handlePartClick}
                  onEdit={openEditDialog}
                />
              ))
            )}
          </div>

          {/* Pagination Controls */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 pt-4 pb-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => handlePageChange(pagination.page - 1)}
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>
              <span className="flex items-center px-3 text-sm text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => handlePageChange(pagination.page + 1)}
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Admin Edit Part Dialog */}
      <Dialog
        open={editDialog.open}
        onOpenChange={(open) => !open && setEditDialog({ open: false, part: null })}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Part</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            {editError && (
              <div className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
                {editError}
              </div>
            )}

            {/* Basic Info */}
            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">Basic Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="kioskEditPartId">SKU *</Label>
                  <Input
                    id="kioskEditPartId"
                    value={editForm.sku}
                    onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })}
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">e.g. ACM-100, EXT-001</p>
                </div>
                <div>
                  <Label htmlFor="kioskEditPartName">Part Name *</Label>
                  <Input
                    id="kioskEditPartName"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">e.g. Aluminum Channel 4&quot;</p>
                </div>
                <div>
                  <Label htmlFor="kioskEditColor">Color</Label>
                  <AutocompleteInput
                    id="kioskEditColor"
                    field="color"
                    value={editForm.color}
                    onChange={(v) => setEditForm({ ...editForm, color: v })}
                    hint="e.g. White, Bronze, Mill Finish"
                  />
                </div>
                <div>
                  <Label htmlFor="kioskEditCategory">Category</Label>
                  <AutocompleteInput
                    id="kioskEditCategory"
                    field="category"
                    value={editForm.category}
                    onChange={(v) => setEditForm({ ...editForm, category: v })}
                    hint="e.g. DRY_EXT, PER_EXT, ACM, SPL, HPL"
                  />
                </div>
              </div>
            </div>

            {/* Dimensions */}
            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">Dimensions</h3>
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="kioskEditSizeW">Width</Label>
                  <Input
                    id="kioskEditSizeW"
                    type="number"
                    step="any"
                    value={editForm.width}
                    onChange={(e) => setEditForm({ ...editForm, width: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="kioskEditSizeL">Length</Label>
                  <Input
                    id="kioskEditSizeL"
                    type="number"
                    step="any"
                    value={editForm.length}
                    onChange={(e) => setEditForm({ ...editForm, length: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="kioskEditThickness">Thickness</Label>
                  <Input
                    id="kioskEditThickness"
                    type="number"
                    step="any"
                    value={editForm.thickness}
                    onChange={(e) => setEditForm({ ...editForm, thickness: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="kioskEditUnit">Unit</Label>
                  <AutocompleteInput
                    id="kioskEditUnit"
                    field="unit"
                    value={editForm.unit}
                    onChange={(v) => setEditForm({ ...editForm, unit: v })}
                    hint="e.g. box, each, roll"
                  />
                </div>
              </div>
            </div>

            {/* Other */}
            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">Other</h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="kioskEditJobNumber">Job Number</Label>
                  <AutocompleteInput
                    id="kioskEditJobNumber"
                    field="jobNumber"
                    value={editForm.jobNumber}
                    onChange={(v) => setEditForm({ ...editForm, jobNumber: v })}
                    hint="e.g. 23012"
                  />
                </div>
                <div>
                  <Label htmlFor="kioskEditBrand">Brand</Label>
                  <AutocompleteInput
                    id="kioskEditBrand"
                    field="brand"
                    value={editForm.brand}
                    onChange={(v) => setEditForm({ ...editForm, brand: v })}
                    hint="e.g. Alpolic, Alucobond"
                  />
                </div>
                <div>
                  <Label htmlFor="kioskEditPallet">Pallet</Label>
                  <AutocompleteInput
                    id="kioskEditPallet"
                    field="pallet"
                    value={editForm.pallet}
                    onChange={(v) => setEditForm({ ...editForm, pallet: v })}
                    hint="e.g. PLT-A1, PLT-B2"
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialog({ open: false, part: null })}>
              Cancel
            </Button>
            <Button onClick={handleSavePart} disabled={savingPart}>
              {savingPart && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
