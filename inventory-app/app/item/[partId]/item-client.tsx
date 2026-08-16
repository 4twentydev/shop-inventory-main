"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { ArrowLeft, Package, Minus, Plus, X, MapPin } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

interface Part {
  id: string;
  partId: string;
  partName: string;
  category: string;
  profileImage?: string;
  attributes?: Record<string, string | number | boolean | null>;
  totalQty: number;
}

interface InventoryEntry {
  locationId: string;
  locationName: string;
  zone: string | null;
  qty: number;
}

interface Location {
  id: string;
  locationId: string;
  zone: string | null;
}

type FlowType = "TAKE" | "RETURN" | null;

const CATEGORY_COLORS: Record<string, string> = {
  DRY_EXT: "bg-blue-100 text-blue-700",
  PER_EXT: "bg-purple-100 text-purple-700",
  ACM: "bg-orange-100 text-orange-700",
  SPL: "bg-teal-100 text-teal-700",
  HPL: "bg-pink-100 text-pink-700",
  RIVET: "bg-gray-100 text-gray-700",
  MISC: "bg-yellow-100 text-yellow-700",
  SEALANT: "bg-emerald-100 text-emerald-700",
  FASTENER: "bg-red-100 text-red-700",
  INSULATION: "bg-indigo-100 text-indigo-700",
  FLASHING: "bg-cyan-100 text-cyan-700",
  BRACKET: "bg-amber-100 text-amber-700",
};

export function ItemClient({ partId }: { partId: string }) {
  const router = useRouter();
  const { toast } = useToast();

  const [part, setPart] = useState<Part | null>(null);
  const [inventory, setInventory] = useState<InventoryEntry[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialog state
  const [activeFlow, setActiveFlow] = useState<FlowType>(null);
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [jobNumber, setJobNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchPartData = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch part by searching for the exact partId
      const partsRes = await fetch(
        `/api/parts?search=${encodeURIComponent(partId)}&limit=50`
      );
      if (!partsRes.ok) throw new Error("Failed to fetch part");
      const partsData = await partsRes.json();

      // Find exact match
      const match = (partsData.parts || []).find(
        (p: Part) => p.partId === partId
      );
      if (!match) {
        setPart(null);
        setLoading(false);
        return;
      }
      setPart(match);

      // Fetch locations
      const locRes = await fetch("/api/admin/locations");
      if (locRes.ok) {
        const locData = await locRes.json();
        setLocations(locData.locations || []);
      }

      // Build inventory by location from the parts inventory data
      // We need a separate query for inventory breakdown - use the move API context
      // Fetch inventory for this part across all locations
      const invRes = await fetch(
        `/api/parts?search=${encodeURIComponent(partId)}&limit=50`
      );
      if (invRes.ok) {
        const locationsRes = await fetch("/api/admin/locations");
        if (locationsRes.ok) {
          const locsData = await locationsRes.json();
          const allLocs = locsData.locations || [];

          // We need inventory breakdown - fetch from admin inventory endpoint or build from locations
          // Try fetching inventory records for this specific part
          const invBreakdownRes = await fetch(
            `/api/admin/inventory?partId=${match.id}`
          );
          if (invBreakdownRes.ok) {
            const invBreakdownData = await invBreakdownRes.json();
            const entries: InventoryEntry[] = (
              invBreakdownData.inventory || []
            )
              .filter((inv: { qty: number }) => inv.qty > 0)
              .map(
                (inv: {
                  locationId: string;
                  qty: number;
                  location?: { locationId: string; zone: string | null };
                }) => {
                  const loc = allLocs.find(
                    (l: Location) => l.id === inv.locationId
                  );
                  return {
                    locationId: inv.locationId,
                    locationName: loc?.locationId || "Unknown",
                    zone: loc?.zone || null,
                    qty: inv.qty,
                  };
                }
              );
            setInventory(entries);
          }
        }
      }
    } catch (err) {
      console.error("Failed to load part:", err);
    } finally {
      setLoading(false);
    }
  }, [partId]);

  useEffect(() => {
    fetchPartData();
  }, [fetchPartData]);

  const handleOpenFlow = (flow: FlowType) => {
    setActiveFlow(flow);
    setSelectedLocationId("");
    setQuantity("");
    setJobNumber("");
  };

  const handleCloseFlow = () => {
    setActiveFlow(null);
    setSelectedLocationId("");
    setQuantity("");
    setJobNumber("");
  };

  const handleSubmit = async () => {
    if (!part || !selectedLocationId || !quantity) return;

    const qty = parseInt(quantity, 10);
    if (isNaN(qty) || qty <= 0) {
      toast({
        title: "Invalid quantity",
        description: "Please enter a positive number.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const deltaQty = activeFlow === "TAKE" ? -qty : qty;
      const res = await fetch("/api/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partId: part.id,
          locationId: selectedLocationId,
          deltaQty,
          reason: activeFlow,
          jobNumber: jobNumber || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        toast({
          title: "Error",
          description: data.error || "Move failed",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: activeFlow === "TAKE" ? "Items taken" : "Items returned",
        description: `${qty} unit${qty > 1 ? "s" : ""} ${activeFlow === "TAKE" ? "taken from" : "returned to"} inventory.`,
      });

      handleCloseFlow();
      // Refresh data
      fetchPartData();
    } catch {
      toast({
        title: "Error",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered locations for the TAKE flow (only locations with qty > 0)
  const takeLocations = inventory
    .filter((inv) => inv.qty > 0)
    .map((inv) => ({
      id: inv.locationId,
      locationId: inv.locationName,
      zone: inv.zone,
      qty: inv.qty,
    }));

  const totalQty = inventory.reduce((sum, inv) => sum + inv.qty, 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
          <div className="animate-pulse space-y-4">
            <div className="h-8 w-32 rounded-xl bg-card" />
            <div className="aspect-square w-full rounded-3xl bg-card" />
            <div className="h-6 w-48 rounded-xl bg-card" />
            <div className="h-4 w-32 rounded-xl bg-card" />
          </div>
        </main>
      </div>
    );
  }

  if (!part) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center py-20 text-center"
          >
            <Package className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-lg font-medium text-foreground">
              Part not found
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              No part with ID &ldquo;{partId}&rdquo; was found.
            </p>
            <Button
              onClick={() => router.push("/kiosk")}
              className="mt-6 rounded-full"
            >
              Back to Search
            </Button>
          </motion.div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
        {/* Back button */}
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2 }}
        >
          <button
            onClick={() => router.push("/kiosk")}
            className="mb-4 flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Search
          </button>
        </motion.div>

        {/* Part detail card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="overflow-hidden rounded-3xl bg-card shadow-sm"
        >
          {/* Profile image */}
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
            {part.profileImage ? (
              <img
                src={part.profileImage}
                alt={part.partName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Package className="h-16 w-16 text-muted-foreground/30" />
              </div>
            )}
            {/* Total qty badge */}
            <div className="absolute right-3 top-3">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-bold shadow-sm ${
                  totalQty > 0
                    ? "bg-emerald-500 text-white"
                    : "bg-red-500 text-white"
                }`}
              >
                {totalQty} in stock
              </span>
            </div>
          </div>

          {/* Part info */}
          <div className="p-5 space-y-4">
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                {part.partName}
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {part.partId}
              </p>
            </div>

            {/* Category badge */}
            <div>
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                  CATEGORY_COLORS[part.category] ||
                  "bg-muted text-muted-foreground"
                }`}
              >
                {part.category}
              </span>
            </div>

            {/* Dynamic attributes */}
            {part.attributes &&
              Object.entries(part.attributes).filter(
                ([, v]) => v != null && v !== ""
              ).length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Attributes
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(part.attributes)
                      .filter(([, v]) => v != null && v !== "")
                      .map(([key, value]) => (
                        <div
                          key={key}
                          className="rounded-2xl bg-surface-muted px-3 py-2"
                        >
                          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                            {key.replace(/([A-Z])/g, " $1").trim()}
                          </p>
                          <p className="text-sm font-medium text-foreground">
                            {String(value)}
                          </p>
                        </div>
                      ))}
                  </div>
                </div>
              )}

            {/* Inventory by location */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Inventory by Location
              </h3>
              {inventory.length > 0 ? (
                <div className="space-y-1.5">
                  {inventory.map((inv) => (
                    <div
                      key={inv.locationId}
                      className="flex items-center justify-between rounded-2xl bg-surface-muted px-4 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {inv.locationName}
                          </p>
                          {inv.zone && (
                            <p className="text-xs text-muted-foreground">
                              {inv.zone}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-foreground">
                        {inv.qty}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl bg-surface-muted px-4 py-3 text-center text-sm text-muted-foreground">
                  No inventory recorded
                </p>
              )}
            </div>
          </div>
        </motion.div>

        {/* Action buttons */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="mt-4 grid grid-cols-2 gap-3"
        >
          <Button
            onClick={() => handleOpenFlow("TAKE")}
            className="h-14 rounded-2xl text-base font-semibold"
            variant="destructive"
            disabled={totalQty === 0}
          >
            <Minus className="mr-2 h-5 w-5" />
            Take
          </Button>
          <Button
            onClick={() => handleOpenFlow("RETURN")}
            className="h-14 rounded-2xl bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="mr-2 h-5 w-5" />
            Return
          </Button>
        </motion.div>
      </main>

      {/* Dialog overlay */}
      <AnimatePresence>
        {activeFlow && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={handleCloseFlow}
              className="fixed inset-0 z-50 bg-black/50"
            />

            {/* Drawer */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-card p-6 shadow-xl"
            >
              {/* Handle */}
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-muted-foreground/20" />

              {/* Header */}
              <div className="mb-5 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-foreground">
                  {activeFlow === "TAKE" ? "Take Items" : "Return Items"}
                </h3>
                <button
                  onClick={handleCloseFlow}
                  className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Location select */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">
                    Location
                  </label>
                  <Select
                    value={selectedLocationId}
                    onValueChange={setSelectedLocationId}
                  >
                    <SelectTrigger className="h-12 rounded-2xl">
                      <SelectValue placeholder="Select a location" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeFlow === "TAKE"
                        ? takeLocations.map((loc) => (
                            <SelectItem key={loc.id} value={loc.id}>
                              {loc.locationId}
                              {loc.zone ? ` (${loc.zone})` : ""} - Qty:{" "}
                              {loc.qty}
                            </SelectItem>
                          ))
                        : locations.map((loc) => (
                            <SelectItem key={loc.id} value={loc.id}>
                              {loc.locationId}
                              {loc.zone ? ` (${loc.zone})` : ""}
                            </SelectItem>
                          ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Quantity input */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">
                    Quantity
                  </label>
                  <Input
                    type="number"
                    min={1}
                    placeholder="Enter quantity"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="h-12 rounded-2xl text-base"
                  />
                </div>

                {/* Job number input */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">
                    Job Number{" "}
                    <span className="text-muted-foreground">(optional)</span>
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. 24013"
                    value={jobNumber}
                    onChange={(e) => setJobNumber(e.target.value)}
                    className="h-12 rounded-2xl text-base"
                  />
                </div>

                {/* Confirm button */}
                <Button
                  onClick={handleSubmit}
                  disabled={!selectedLocationId || !quantity || submitting}
                  className="h-14 w-full rounded-2xl text-base font-semibold"
                  variant={activeFlow === "TAKE" ? "destructive" : "default"}
                >
                  {submitting
                    ? "Processing..."
                    : activeFlow === "TAKE"
                      ? "Confirm Take"
                      : "Confirm Return"}
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
