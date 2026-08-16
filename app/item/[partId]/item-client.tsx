"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ArrowLeft,
  Minus,
  Plus,
  Loader2,
  MapPin,
  History,
  Package,
  ChevronDown,
  ChevronUp,
  Pencil,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ProfileImagePreview } from "@/components/profile-image-preview";

function PartImage({ partId, imageUrl }: { partId: string; partName: string; imageUrl?: string | null }) {
  return (
    <ProfileImagePreview
      src={imageUrl ? `/${imageUrl}` : null}
      alt={partId}
      thumbnailClassName="w-32 h-32 flex items-center justify-center rounded-lg bg-muted/40 p-2 flex-shrink-0"
      fallback={
        <div className="w-32 h-32 flex items-center justify-center rounded-lg bg-muted/40 flex-shrink-0">
          <Package className="w-16 h-16 text-muted-foreground/40" />
        </div>
      }
    />
  );
}

interface InventoryLocation {
  inventoryId: string;
  locationId: string;
  locationCode: string;
  locationType: string | null;
  zone: string | null;
  quantity: number;
}

interface Move {
  id: string;
  movedAt: string;
  quantityChange: number;
  reason: string | null;
  note: string | null;
  jobNumber: string | null;
  userName: string;
  locationCode: string;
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
  imageUrl: string | null;
  totalQty: number;
}

interface ItemData {
  part: Part;
  inventory: InventoryLocation[];
  recentMoves: Move[];
}

export function ItemClient({ partId }: { partId: string }) {
  const searchParams = useSearchParams();
  const backQuery = searchParams.get("q");
  const backHref = backQuery ? `/kiosk?q=${encodeURIComponent(backQuery)}` : "/kiosk";
  const [data, setData] = useState<ItemData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [moveDialog, setMoveDialog] = useState<{
    open: boolean;
    type: "take" | "return";
    locationId: string;
    locationCode: string;
    currentQty: number;
  } | null>(null);
  const [qtyInput, setQtyInput] = useState("");
  const [wholeSkid, setWholeSkid] = useState(false);
  const [note, setNote] = useState("");
  const [jobNumberInput, setJobNumberInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [returnLocationId, setReturnLocationId] = useState<string>("");
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [destinationId, setDestinationId] = useState<string>("");
  const [showDestinationPicker, setShowDestinationPicker] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adjustDialog, setAdjustDialog] = useState<{
    open: boolean;
    locationId: string;
    locationCode: string;
    currentQty: number;
  } | null>(null);
  const [adjustQtyInput, setAdjustQtyInput] = useState("");
  const [adjustNote, setAdjustNote] = useState("");
  const [destinations, setDestinations] = useState<{
    id: string;
    code: string;
    type: string | null;
    zone: string | null;
  }[]>([]);
  const router = useRouter();
  const { toast } = useToast();

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/parts/${encodeURIComponent(partId)}`);
      if (!res.ok) {
        if (res.status === 404) {
          setError("Part not found");
        } else {
          setError("Failed to load part details");
        }
        return;
      }

      const itemData = await res.json();
      setData(itemData);
    } catch {
      setError("Connection error");
    } finally {
      setLoading(false);
    }
  }, [partId]);

  const fetchDestinations = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/locations");
      const data = await res.json();
      if (data.locations) {
        // Filter for destination type locations
        setDestinations(
          data.locations.filter(
            (loc: { id: string; code: string; type: string | null; zone: string | null }) =>
              loc.type === "Destination"
          )
        );
      }
    } catch (error) {
      console.error("Failed to fetch destinations:", error);
    }
  }, []);

  useEffect(() => {
    fetchData();
    fetchDestinations();
  }, [fetchData, fetchDestinations]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.role === "admin") setIsAdmin(true);
      })
      .catch(() => {});
  }, []);

  const handleTake = (location: InventoryLocation) => {
    setMoveDialog({
      open: true,
      type: "take",
      locationId: location.locationId,
      locationCode: location.locationCode,
      currentQty: location.quantity,
    });
    setQtyInput("");
    setWholeSkid(false);
    setNote("");
    setJobNumberInput("");
    setDestinationId("");
    setShowDestinationPicker(false);
  };

  const handleReturn = (location: InventoryLocation) => {
    setMoveDialog({
      open: true,
      type: "return",
      locationId: location.locationId,
      locationCode: location.locationCode,
      currentQty: location.quantity,
    });
    setQtyInput("");
    setWholeSkid(false);
    setNote("");
    setJobNumberInput("");
    setReturnLocationId(location.locationId);
    setShowLocationPicker(false);
  };

  const handleAdjust = (location: InventoryLocation) => {
    setAdjustDialog({
      open: true,
      locationId: location.locationId,
      locationCode: location.locationCode,
      currentQty: location.quantity,
    });
    setAdjustQtyInput(String(location.quantity));
    setAdjustNote("");
  };

  const handleSubmitAdjust = async () => {
    if (!adjustDialog || !data) return;

    const newQty = parseInt(adjustQtyInput, 10);
    if (isNaN(newQty) || newQty < 0) {
      toast({ title: "Enter a valid quantity (0 or more)", variant: "destructive" });
      return;
    }

    const deltaQty = newQty - adjustDialog.currentQty;
    if (deltaQty === 0) {
      toast({ title: "Quantity unchanged", variant: "destructive" });
      return;
    }

    if (!adjustNote.trim()) {
      toast({ title: "A reason is required for adjustments", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partId: data.part.id,
          locationId: adjustDialog.locationId,
          deltaQty,
          reason: "Admin adjustment",
          note: adjustNote.trim(),
        }),
      });

      if (!res.ok) {
        let errorMsg = `Adjustment failed (${res.status})`;
        try {
          const errData = await res.json();
          errorMsg = errData.error || errorMsg;
        } catch {
          // Response wasn't JSON
        }
        throw new Error(errorMsg);
      }

      toast({
        title: "Adjusted",
        description: `${data.part.name} at ${adjustDialog.locationCode}: ${adjustDialog.currentQty} → ${newQty}`,
        variant: "success",
      });
      setAdjustDialog(null);
      fetchData();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Adjustment failed",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitMove = async () => {
    if (!moveDialog || !data) return;

    const finalQty =
      moveDialog.type === "take" && wholeSkid
        ? moveDialog.currentQty
        : parseInt(qtyInput, 10);
    if (isNaN(finalQty) || finalQty <= 0) {
      toast({ title: "Invalid quantity", variant: "destructive" });
      return;
    }

    if (moveDialog.type === "take" && finalQty > moveDialog.currentQty) {
      toast({
        title: "Not enough stock",
        description: `Only ${moveDialog.currentQty} available`,
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);

    try {
      // If pulling to a destination, use the transfer API
      if (moveDialog.type === "take" && destinationId) {
        const destination = destinations.find((d) => d.id === destinationId);
        const res = await fetch("/api/admin/transfer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            partId: data.part.id,
            fromLocationId: moveDialog.locationId,
            toLocationId: destinationId,
            quantity: finalQty,
            note: note || undefined,
            jobNumber: jobNumberInput.trim() || undefined,
          }),
        });

        if (!res.ok) {
          let errorMsg = `Transfer failed (${res.status})`;
          try {
            const errData = await res.json();
            errorMsg = errData.error || errorMsg;
          } catch {
            // Response wasn't JSON (e.g. server crash)
          }
          throw new Error(errorMsg);
        }

        toast({
          title: "Transferred",
          description: `${finalQty} x ${data?.part.name} moved from ${moveDialog.locationCode} to ${destination?.code}`,
          variant: "success",
        });
      } else {
        // Standard move (pull without destination or return)
        // For returns, use the selected return location; for takes, use original
        const targetLocationId =
          moveDialog.type === "return" ? returnLocationId : moveDialog.locationId;
        const targetLocation =
          moveDialog.type === "return"
            ? data?.inventory.find((loc) => loc.locationId === returnLocationId)
            : null;
        const targetLocationCode =
          moveDialog.type === "return" && targetLocation
            ? targetLocation.locationCode
            : moveDialog.locationCode;

        const res = await fetch("/api/move", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            partId: data.part.id,
            locationId: targetLocationId,
            deltaQty: moveDialog.type === "take" ? -finalQty : finalQty,
            reason: moveDialog.type === "take" ? "Pull" : "Return",
            note: note || undefined,
            jobNumber: jobNumberInput.trim() || undefined,
          }),
        });

        if (!res.ok) {
          let errorMsg = `Move failed (${res.status})`;
          try {
            const errData = await res.json();
            errorMsg = errData.error || errorMsg;
          } catch {
            // Response wasn't JSON (e.g. server crash)
          }
          throw new Error(errorMsg);
        }

        toast({
          title: moveDialog.type === "take" ? "Pulled" : "Returned",
          description: `${finalQty} x ${data?.part.name} ${
            moveDialog.type === "take" ? "pulled from" : "returned to"
          } ${targetLocationCode}`,
          variant: "success",
        });
      }

      setMoveDialog(null);
      fetchData();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Move failed",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="text-center py-16">
        <p className="text-lg text-destructive mb-4">{error}</p>
        <Button variant="outline" onClick={() => router.push(backHref)}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Search
        </Button>
      </div>
    );
  }

  const { part, inventory, recentMoves } = data;
  const detailSegments: string[] = [];
  const isPanelCategory = part.category
    ? ["ACM_SHT", "FC_SHT", "HPL_SHT"].includes(part.category)
    : false;

  if (isPanelCategory) {
    if (part.jobNumber) detailSegments.push(`Job ${part.jobNumber}`);
    if (part.color) detailSegments.push(part.color);
    if (part.width && part.length) {
      detailSegments.push(`${part.width}×${part.length}`);
    }
    if (part.category) detailSegments.push(part.category);
  } else {
    if (part.color) detailSegments.push(part.color);
    if (part.category) detailSegments.push(part.category);
  }

  return (
    <div className="space-y-4">
      {/* Back Button */}
      <Button variant="ghost" onClick={() => router.push(backHref)} className="mb-2">
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Search
      </Button>

      {/* Part Header */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4 flex-1 min-w-0">
              <PartImage partId={part.sku} partName={part.name} imageUrl={part.imageUrl} />
              <div className="min-w-0">
                <CardTitle className="text-2xl">{part.name}</CardTitle>
                <div className="mt-2 text-muted-foreground space-y-1">
                  <div className="font-mono text-sm">{part.sku}</div>
                  {detailSegments.length > 0 && (
                    <div className="flex flex-wrap items-center text-sm">
                      {detailSegments.map((segment, index) => (
                        <span key={`${segment}-${index}`} className="flex items-center">
                          {index > 0 && <span className="mx-2">–</span>}
                          <span>{segment}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div
                className={`text-4xl font-bold ${
                  part.totalQty === 0
                    ? "text-destructive"
                    : part.totalQty < 5
                    ? "text-warning"
                    : "text-success"
                }`}
              >
                {part.totalQty}
              </div>
              <div className="text-sm text-muted-foreground">total in stock</div>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Inventory by Location */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            By Location
          </CardTitle>
        </CardHeader>
        <CardContent>
          {inventory.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center">
              No inventory found for this part
            </p>
          ) : (
            <div className="space-y-3">
              {inventory.map((loc) => (
                <div
                  key={loc.inventoryId}
                  className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 p-3 rounded-lg bg-card text-card-foreground border border-border"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">{loc.locationCode}</div>
                    {(loc.locationType || loc.zone) && (
                      <div className="text-sm text-muted-foreground">
                        {[loc.locationType, loc.zone].filter(Boolean).join(" / ")}
                      </div>
                    )}
                  </div>
                  <div className="text-xl font-bold min-w-[60px] text-right">
                    {loc.quantity}
                  </div>
                  <div className="flex w-full sm:w-auto gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 sm:flex-none border-[#E46F47] text-[#E46F47] hover:bg-[#E46F47]/10"
                      onClick={() => handleTake(loc)}
                      disabled={loc.quantity === 0}
                    >
                      <Minus className="w-4 h-4 mr-1" />
                      PULL
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 sm:flex-none border-[#033F63] text-[#033F63] hover:bg-[#033F63]/10"
                      onClick={() => handleReturn(loc)}
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      RETURN
                    </Button>
                    {isAdmin && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 sm:flex-none"
                        onClick={() => handleAdjust(loc)}
                      >
                        <Pencil className="w-4 h-4 mr-1" />
                        ADJUST
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Moves */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <History className="w-5 h-5" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recentMoves.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center">
              No recent activity
            </p>
          ) : (
            <div className="space-y-2">
              {recentMoves.map((move) => (
                <div
                  key={move.id}
                  className="flex items-center justify-between gap-4 py-2 border-b last:border-0"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-medium ${
                          move.quantityChange < 0 ? "text-destructive" : "text-success"
                        }`}
                      >
                        {move.quantityChange > 0 ? "+" : ""}
                        {move.quantityChange}
                      </span>
                      <span className="text-muted-foreground">@</span>
                      <span>{move.locationCode}</span>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {move.userName} •{" "}
                      {new Date(move.movedAt).toLocaleDateString()}{" "}
                      {new Date(move.movedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {move.jobNumber && (
                        <span className="ml-2 font-medium text-foreground">Job {move.jobNumber}</span>
                      )}
                      {move.note && (
                        <span className="ml-2 italic">"{move.note}"</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Adjust Dialog (admin only) */}
      <Dialog
        open={adjustDialog?.open ?? false}
        onOpenChange={(open) => !open && setAdjustDialog(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="w-5 h-5" />
              Adjust Quantity at {adjustDialog?.locationCode}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Correct the inventory quantity for this part at the selected location
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-card text-card-foreground border border-border">
              <Package className="w-6 h-6 text-muted-foreground" />
              <div>
                <div className="font-medium">{part.name}</div>
                <div className="text-sm text-muted-foreground">
                  Current quantity: {adjustDialog?.currentQty}
                </div>
              </div>
            </div>

            <div>
              <Label htmlFor="adjust-qty" className="mb-2 block">New Quantity</Label>
              <Input
                id="adjust-qty"
                type="number"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="Enter new quantity"
                value={adjustQtyInput}
                onChange={(e) => setAdjustQtyInput(e.target.value)}
                className="h-12 text-center text-lg"
                min={0}
              />
              {adjustQtyInput !== "" && !isNaN(parseInt(adjustQtyInput, 10)) && adjustDialog && (
                <p className="text-sm text-muted-foreground mt-1 text-center">
                  Change: {(() => {
                    const delta = parseInt(adjustQtyInput, 10) - adjustDialog.currentQty;
                    return delta > 0 ? `+${delta}` : delta === 0 ? "no change" : String(delta);
                  })()}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="adjust-note" className="mb-2 block">
                Reason <span className="text-destructive">*</span>
              </Label>
              <Input
                id="adjust-note"
                placeholder="Why is this being adjusted?"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">e.g. Physical count correction, Damaged units removed</p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjustDialog(null)}>
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={handleSubmitAdjust}
              disabled={submitting}
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Confirm Adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Move Dialog */}
      <Dialog
        open={moveDialog?.open ?? false}
        onOpenChange={(open) => !open && setMoveDialog(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {moveDialog?.type === "take" ? (
                <>
                  <Minus className="w-5 h-5 text-destructive" />
                  Pull from {moveDialog?.locationCode}
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5 text-success" />
                  Return to{" "}
                  {data?.inventory.find((loc) => loc.locationId === returnLocationId)
                    ?.locationCode || moveDialog?.locationCode}
                </>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Part info */}
            <div className="flex items-center gap-3 p-3 rounded-lg bg-card text-card-foreground border border-border">
              <Package className="w-6 h-6 text-muted-foreground" />
              <div>
                <div className="font-medium">{part.name}</div>
                <div className="text-sm text-muted-foreground">
                  {moveDialog?.type === "take" ? "Available: " : "Current: "}
                  {moveDialog?.currentQty}
                </div>
              </div>
            </div>

            {/* Location picker for returns */}
            {moveDialog?.type === "return" && inventory.length > 1 && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowLocationPicker(!showLocationPicker)}
                  className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showLocationPicker ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  Change location
                </button>
                {showLocationPicker && (
                  <div className="mt-2 space-y-1">
                    {inventory.map((loc) => (
                      <button
                        key={loc.locationId}
                        type="button"
                        onClick={() => {
                          setReturnLocationId(loc.locationId);
                          setShowLocationPicker(false);
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-md text-left text-sm transition-colors ${
                          returnLocationId === loc.locationId
                            ? "bg-primary/10 border border-primary"
                            : "bg-muted hover:bg-muted/80 border border-transparent"
                        }`}
                      >
                        <span className="font-medium">{loc.locationCode}</span>
                        <span className="text-muted-foreground">qty: {loc.quantity}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Destination picker for pulls */}
            {moveDialog?.type === "take" && destinations.length > 0 && (
              <div>
                <Label className="mb-2 block">Where is this material going?</Label>
                <button
                  type="button"
                  onClick={() => setShowDestinationPicker(!showDestinationPicker)}
                  className={`w-full flex items-center justify-between p-3 rounded-md border transition-colors ${
                    destinationId
                      ? "bg-primary/10 border-primary"
                      : "bg-muted hover:bg-muted/80 border-border"
                  }`}
                >
                  <span className="font-medium">
                    {destinationId
                      ? destinations.find((d) => d.id === destinationId)?.code
                      : "Select destination (optional)"}
                  </span>
                  {showDestinationPicker ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {showDestinationPicker && (
                  <div className="mt-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDestinationId("");
                        setShowDestinationPicker(false);
                      }}
                      className={`w-full p-2 rounded-md text-left text-sm transition-colors ${
                        !destinationId
                          ? "bg-primary/10 border border-primary"
                          : "bg-muted hover:bg-muted/80 border border-transparent"
                      }`}
                    >
                      <span className="text-muted-foreground">None (just pull)</span>
                    </button>
                    {destinations.map((dest) => (
                      <button
                        key={dest.id}
                        type="button"
                        onClick={() => {
                          setDestinationId(dest.id);
                          setShowDestinationPicker(false);
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-md text-left text-sm transition-colors ${
                          destinationId === dest.id
                            ? "bg-primary/10 border border-primary"
                            : "bg-muted hover:bg-muted/80 border border-transparent"
                        }`}
                      >
                        <span className="font-medium">{dest.code}</span>
                        {dest.zone && (
                          <span className="text-muted-foreground text-xs">{dest.zone}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Quantity */}
            <div>
              <Label htmlFor="move-qty" className="mb-2 block">Quantity</Label>
              <div className="space-y-3">
                <Input
                  id="move-qty"
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder={
                    moveDialog?.type === "take" ? "Enter quantity" : "Required"
                  }
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="h-12 text-center text-lg"
                  min={1}
                  max={
                    moveDialog?.type === "take" ? moveDialog.currentQty : undefined
                  }
                  required={moveDialog?.type !== "take" || !wholeSkid}
                  disabled={moveDialog?.type === "take" && wholeSkid}
                />
                <p className="text-xs text-muted-foreground text-center">
                  {moveDialog?.type === "take"
                    ? `e.g. 1, 5, 10 (max: ${moveDialog.currentQty})`
                    : "e.g. 1, 5, 10"}
                </p>
                {moveDialog?.type === "take" && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      checked={wholeSkid}
                      onChange={(e) => setWholeSkid(e.target.checked)}
                    />
                    Whole skid (take all from this location)
                  </label>
                )}
              </div>
            </div>

            {/* Job Number */}
            <div>
              <Label htmlFor="job-number" className="mb-2 block">
                Job Number (optional)
              </Label>
              <Input
                id="job-number"
                placeholder="e.g. 24-001"
                value={jobNumberInput}
                onChange={(e) => setJobNumberInput(e.target.value)}
              />
            </div>

            {/* Note */}
            <div>
              <Label htmlFor="note" className="mb-2 block">
                Note (optional)
              </Label>
              <Input
                id="note"
                placeholder="Add a note..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">e.g. For job site delivery, Restocking shelf</p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setMoveDialog(null)}>
              Cancel
            </Button>
            <Button
              variant="default"
              className={
                moveDialog?.type === "take"
                  ? "bg-[#E46F47] text-white hover:bg-[#E46F47]/90"
                  : "bg-[#033F63] text-white hover:bg-[#033F63]/90"
              }
              onClick={handleSubmitMove}
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : moveDialog?.type === "take" ? (
                <Minus className="w-4 h-4 mr-2" />
              ) : (
                <Plus className="w-4 h-4 mr-2" />
              )}
              {moveDialog?.type === "take" ? "Pull" : "Return"}{" "}
              {moveDialog?.type === "take" && wholeSkid
                ? moveDialog.currentQty
                : qtyInput || ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
