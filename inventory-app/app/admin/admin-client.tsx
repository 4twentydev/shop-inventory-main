"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { motion } from "motion/react";
import {
  Users,
  Upload,
  ArrowRightLeft,
  History,
  Bell,
  Package,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  Check,
  Eye,
  EyeOff,
  ImageIcon,
  X,
  Mail,
  MailOpen,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface User {
  id: string;
  name: string;
  role: "admin" | "user";
  active: boolean;
  createdAt: string;
}

interface Part {
  id: string;
  partId: string;
  partName: string;
  color?: string | null;
  category?: string | null;
  profileImage?: string | null;
}

interface Location {
  id: string;
  locationId: string;
  name?: string | null;
  type?: string | null;
  zone?: string | null;
}

interface InventoryEntry {
  locationId: string;
  locationName?: string;
  quantity: number;
}

interface Move {
  id: string;
  createdAt: string;
  userName: string;
  partName: string;
  partId: string;
  locationId: string;
  locationName?: string;
  deltaQty: number;
  jobNumber?: string | null;
  reason?: string | null;
}

interface Notification {
  id: string;
  title: string;
  type: string;
  createdAt: string;
  moveCount?: number;
  body?: string;
  read: boolean;
}

interface Category {
  value: string;
  label: string;
}

// ─── Animation wrapper ───────────────────────────────────────────────────────

function TabMotion({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

// ─── Users Tab ───────────────────────────────────────────────────────────────

function UsersTab() {
  const { toast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [form, setForm] = useState({ name: "", pin: "", role: "user" });
  const [editForm, setEditForm] = useState({ name: "", pin: "", role: "user", active: true });
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      if (!res.ok) throw new Error("Failed to fetch users");
      const data = await res.json();
      setUsers(data.users || []);
    } catch {
      toast({ title: "Error loading users", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleCreate = async () => {
    if (!form.name.trim() || !form.pin.trim()) {
      toast({ title: "Name and PIN are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create user");
      }
      toast({ title: "User created" });
      setCreateOpen(false);
      setForm({ name: "", pin: "", role: "user" });
      fetchUsers();
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async () => {
    if (!editUser) return;
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        name: editForm.name,
        role: editForm.role,
        active: editForm.active,
      };
      if (editForm.pin.trim()) body.pin = editForm.pin;
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editUser.id, ...body }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update user");
      }
      toast({ title: "User updated" });
      setEditOpen(false);
      setEditUser(null);
      fetchUsers();
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (userId: string) => {
    if (!confirm("Are you sure you want to delete this user?")) return;
    try {
      const res = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: userId }),
      });
      if (!res.ok) throw new Error("Failed to delete user");
      toast({ title: "User deleted" });
      fetchUsers();
    } catch {
      toast({ title: "Error deleting user", variant: "destructive" });
    }
  };

  const openEdit = (u: User) => {
    setEditUser(u);
    setEditForm({ name: u.name, pin: "", role: u.role, active: u.active });
    setEditOpen(true);
  };

  return (
    <TabMotion>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Users</h2>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="w-4 h-4 mr-1" />
                Add User
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create User</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Name</label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="User name"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">PIN</label>
                  <Input
                    value={form.pin}
                    onChange={(e) => setForm({ ...form, pin: e.target.value })}
                    placeholder="4-6 digit PIN"
                    type="password"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Role</label>
                  <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleCreate} disabled={saving} className="w-full">
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Create User
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-2">
            {users.map((u) => (
              <Card key={u.id} className="bg-card border-border">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                      <Users className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{u.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant={u.role === "admin" ? "default" : "secondary"}>
                          {u.role}
                        </Badge>
                        {!u.active && <Badge variant="destructive">Inactive</Badge>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(u)}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(u.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {users.length === 0 && (
              <p className="text-center text-muted-foreground py-8">No users found</p>
            )}
          </div>
        )}

        {/* Edit Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit User</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <label className="text-sm font-medium text-foreground">Name</label>
                <Input
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">New PIN (leave blank to keep)</label>
                <Input
                  value={editForm.pin}
                  onChange={(e) => setEditForm({ ...editForm, pin: e.target.value })}
                  type="password"
                  placeholder="New PIN"
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Role</label>
                <Select
                  value={editForm.role}
                  onValueChange={(v) => setEditForm({ ...editForm, role: v })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant={editForm.active ? "default" : "outline"}
                  size="sm"
                  onClick={() => setEditForm({ ...editForm, active: !editForm.active })}
                >
                  {editForm.active ? (
                    <><Eye className="w-4 h-4 mr-1" /> Active</>
                  ) : (
                    <><EyeOff className="w-4 h-4 mr-1" /> Inactive</>
                  )}
                </Button>
              </div>
              <Button onClick={handleEdit} disabled={saving} className="w-full">
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </TabMotion>
  );
}

// ─── Import Tab ──────────────────────────────────────────────────────────────

function ImportTab() {
  const { toast } = useToast();
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<Record<string, unknown> | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [imageResult, setImageResult] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const zipRef = useRef<HTMLInputElement>(null);

  const handleImport = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      toast({ title: "Please select an .xlsx file", variant: "destructive" });
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      setImportResult(data);
      toast({ title: "Import completed successfully" });
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Import failed", variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const handleImageUpload = async () => {
    const file = zipRef.current?.files?.[0];
    if (!file) {
      toast({ title: "Please select a ZIP file", variant: "destructive" });
      return;
    }
    setUploadingImages(true);
    setImageResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/profiles", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setImageResult(`Uploaded ${data.count ?? 0} profile images`);
      toast({ title: "Images uploaded successfully" });
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Upload failed", variant: "destructive" });
    } finally {
      setUploadingImages(false);
    }
  };

  return (
    <TabMotion>
      <div className="space-y-6">
        {/* Excel Import */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="w-5 h-5" />
              Excel Workbook Import
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Upload an .xlsx workbook with Parts, Locations, and Inventory sheets.
            </p>
            <Input
              ref={fileRef}
              type="file"
              accept=".xlsx"
              className="cursor-pointer"
            />
            <Button onClick={handleImport} disabled={importing}>
              {importing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Import Workbook
            </Button>
            {importResult && (
              <Card className="bg-muted/50 border-border">
                <CardContent className="p-4">
                  <h4 className="font-medium text-foreground mb-2">Import Results</h4>
                  <pre className="text-xs text-muted-foreground whitespace-pre-wrap overflow-auto max-h-64">
                    {JSON.stringify(importResult, null, 2)}
                  </pre>
                </CardContent>
              </Card>
            )}
          </CardContent>
        </Card>

        {/* Image Upload */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5" />
              Profile Images Upload
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Upload a ZIP file containing profile images for parts.
            </p>
            <Input
              ref={zipRef}
              type="file"
              accept=".zip"
              className="cursor-pointer"
            />
            <Button onClick={handleImageUpload} disabled={uploadingImages}>
              {uploadingImages && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Upload Images
            </Button>
            {imageResult && (
              <p className="text-sm text-foreground">{imageResult}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </TabMotion>
  );
}

// ─── Transfer Tab ────────────────────────────────────────────────────────────

function TransferTab() {
  const { toast } = useToast();
  const [partSearch, setPartSearch] = useState("");
  const [partResults, setPartResults] = useState<Part[]>([]);
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);
  const [inventory, setInventory] = useState<InventoryEntry[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [sourceLocation, setSourceLocation] = useState("");
  const [destLocation, setDestLocation] = useState("");
  const [quantity, setQuantity] = useState("");
  const [searching, setSearching] = useState(false);
  const [transferring, setTransferring] = useState(false);

  // Fetch all locations once
  useEffect(() => {
    fetch("/api/admin/locations")
      .then((res) => res.json())
      .then((data) => setLocations(data.locations || []))
      .catch(() => {});
  }, []);

  // Debounced part search
  useEffect(() => {
    if (!partSearch.trim()) {
      setPartResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/parts?query=${encodeURIComponent(partSearch)}&limit=10`);
        const data = await res.json();
        setPartResults(data.parts || []);
      } catch {
        // ignore
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [partSearch]);

  // Fetch inventory for selected part
  useEffect(() => {
    if (!selectedPart) {
      setInventory([]);
      return;
    }
    fetch(`/api/admin/inventory?partId=${encodeURIComponent(selectedPart.partId)}`)
      .then((res) => res.json())
      .then((data) => setInventory(data.inventory || []))
      .catch(() => {});
  }, [selectedPart]);

  const sourceLocations = inventory.filter((inv) => inv.quantity > 0);

  const handleTransfer = async () => {
    if (!selectedPart || !sourceLocation || !destLocation || !quantity) {
      toast({ title: "All fields are required", variant: "destructive" });
      return;
    }
    if (sourceLocation === destLocation) {
      toast({ title: "Source and destination must differ", variant: "destructive" });
      return;
    }
    const qty = parseInt(quantity, 10);
    if (isNaN(qty) || qty <= 0) {
      toast({ title: "Enter a valid quantity", variant: "destructive" });
      return;
    }
    setTransferring(true);
    try {
      const res = await fetch("/api/admin/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partId: selectedPart.partId,
          fromLocationId: sourceLocation,
          toLocationId: destLocation,
          quantity: qty,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Transfer failed");
      }
      toast({ title: "Transfer completed" });
      setSelectedPart(null);
      setPartSearch("");
      setSourceLocation("");
      setDestLocation("");
      setQuantity("");
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Transfer failed", variant: "destructive" });
    } finally {
      setTransferring(false);
    }
  };

  return (
    <TabMotion>
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5" />
            Transfer Inventory
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Part Search */}
          <div>
            <label className="text-sm font-medium text-foreground">Part</label>
            {selectedPart ? (
              <div className="mt-1 flex items-center justify-between rounded-2xl border border-border bg-muted/30 px-4 py-3">
                <div>
                  <p className="font-medium text-foreground">{selectedPart.partName}</p>
                  <p className="text-sm text-muted-foreground">{selectedPart.partId}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setSelectedPart(null);
                    setPartSearch("");
                    setSourceLocation("");
                  }}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <div className="relative mt-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={partSearch}
                  onChange={(e) => setPartSearch(e.target.value)}
                  placeholder="Search parts by name or ID..."
                  className="pl-9"
                />
                {searching && (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
                )}
                {partResults.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full rounded-xl border border-border bg-card shadow-lg max-h-60 overflow-auto">
                    {partResults.map((p) => (
                      <button
                        key={p.id}
                        className="w-full text-left px-4 py-2.5 hover:bg-muted/50 transition-colors first:rounded-t-xl last:rounded-b-xl"
                        onClick={() => {
                          setSelectedPart(p);
                          setPartResults([]);
                          setPartSearch("");
                        }}
                      >
                        <p className="font-medium text-foreground text-sm">{p.partName}</p>
                        <p className="text-xs text-muted-foreground">{p.partId}{p.color ? ` — ${p.color}` : ""}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Source Location */}
          <div>
            <label className="text-sm font-medium text-foreground">Source Location</label>
            <Select value={sourceLocation} onValueChange={setSourceLocation}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select source..." />
              </SelectTrigger>
              <SelectContent>
                {sourceLocations.length === 0 ? (
                  <SelectItem value="_none" disabled>
                    {selectedPart ? "No locations with stock" : "Select a part first"}
                  </SelectItem>
                ) : (
                  sourceLocations.map((inv) => (
                    <SelectItem key={inv.locationId} value={inv.locationId}>
                      {inv.locationName || inv.locationId} (qty: {inv.quantity})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Destination Location */}
          <div>
            <label className="text-sm font-medium text-foreground">Destination Location</label>
            <Select value={destLocation} onValueChange={setDestLocation}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select destination..." />
              </SelectTrigger>
              <SelectContent>
                {locations.map((loc) => (
                  <SelectItem key={loc.id} value={loc.locationId}>
                    {loc.name || loc.locationId}
                    {loc.zone ? ` (${loc.zone})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Quantity */}
          <div>
            <label className="text-sm font-medium text-foreground">Quantity</label>
            <Input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Enter quantity"
              className="mt-1"
            />
          </div>

          <Button onClick={handleTransfer} disabled={transferring} className="w-full">
            {transferring && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Transfer
          </Button>
        </CardContent>
      </Card>
    </TabMotion>
  );
}

// ─── Moves Tab ───────────────────────────────────────────────────────────────

function MovesTab() {
  const { toast } = useToast();
  const [moves, setMoves] = useState<Move[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [partFilter, setPartFilter] = useState("");
  const [userFilter, setUserFilter] = useState("");

  const fetchMoves = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "25");
      if (dateFrom) params.set("from", dateFrom);
      if (dateTo) params.set("to", dateTo);
      if (partFilter) params.set("partId", partFilter);
      if (userFilter) params.set("user", userFilter);

      const res = await fetch(`/api/admin/moves?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch moves");
      const data = await res.json();
      setMoves(data.moves || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch {
      toast({ title: "Error loading moves", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [page, dateFrom, dateTo, partFilter, userFilter, toast]);

  useEffect(() => {
    fetchMoves();
  }, [fetchMoves]);

  const handleApplyFilters = () => {
    setPage(1);
    fetchMoves();
  };

  return (
    <TabMotion>
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Movement History</h2>

        {/* Filters */}
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">From Date</label>
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">To Date</label>
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Part ID</label>
                <Input
                  value={partFilter}
                  onChange={(e) => setPartFilter(e.target.value)}
                  placeholder="Filter by part..."
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">User</label>
                <Input
                  value={userFilter}
                  onChange={(e) => setUserFilter(e.target.value)}
                  placeholder="Filter by user..."
                  className="mt-1"
                />
              </div>
            </div>
            <Button size="sm" className="mt-3" onClick={handleApplyFilters}>
              Apply Filters
            </Button>
          </CardContent>
        </Card>

        {/* Table */}
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50 text-left text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Time</th>
                    <th className="px-4 py-3 font-medium">User</th>
                    <th className="px-4 py-3 font-medium">Part</th>
                    <th className="px-4 py-3 font-medium">Location</th>
                    <th className="px-4 py-3 font-medium text-right">Qty</th>
                    <th className="px-4 py-3 font-medium">Job #</th>
                    <th className="px-4 py-3 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {moves.map((m) => (
                    <tr key={m.id} className="bg-card hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                        {new Date(m.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">{m.userName}</td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-foreground">{m.partName}</span>
                        <span className="text-muted-foreground ml-1 text-xs">({m.partId})</span>
                      </td>
                      <td className="px-4 py-3">{m.locationName || m.locationId}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">
                        <span className={m.deltaQty > 0 ? "text-emerald-600" : "text-red-500"}>
                          {m.deltaQty > 0 ? "+" : ""}{m.deltaQty}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{m.jobNumber || "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{m.reason || "—"}</td>
                    </tr>
                  ))}
                  {moves.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                        No moves found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center items-center gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground px-3">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </TabMotion>
  );
}

// ─── Notifications Tab ───────────────────────────────────────────────────────

function NotificationsTab() {
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/notifications");
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setNotifications(data.notifications || []);
    } catch {
      toast({ title: "Error loading notifications", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markAsRead = async (id: string) => {
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, read: true }),
      });
      if (!res.ok) throw new Error("Failed to mark as read");
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch {
      toast({ title: "Error updating notification", variant: "destructive" });
    }
  };

  return (
    <TabMotion>
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Notifications</h2>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Bell className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p>No notifications yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <Card
                key={n.id}
                className={`bg-card border-border transition-colors ${
                  !n.read ? "border-l-4 border-l-primary" : ""
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1">
                      <div className="mt-0.5">
                        {n.read ? (
                          <MailOpen className="w-5 h-5 text-muted-foreground" />
                        ) : (
                          <Mail className="w-5 h-5 text-primary" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-medium text-foreground">{n.title}</h3>
                          <Badge variant={n.type === "daily_summary" ? "default" : "secondary"}>
                            {n.type === "daily_summary" ? "Daily Summary" : n.type}
                          </Badge>
                          {n.moveCount !== undefined && (
                            <Badge variant="outline">{n.moveCount} moves</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {new Date(n.createdAt).toLocaleDateString(undefined, {
                            weekday: "short",
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                        {/* Expandable detail */}
                        {expandedId === n.id && n.body && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            transition={{ duration: 0.2 }}
                            className="mt-3 text-sm text-muted-foreground whitespace-pre-wrap bg-muted/30 rounded-xl p-3 overflow-auto max-h-64"
                          >
                            {n.body}
                          </motion.div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExpandedId(expandedId === n.id ? null : n.id)}
                      >
                        {expandedId === n.id ? "Hide" : "Details"}
                      </Button>
                      {!n.read && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => markAsRead(n.id)}
                        >
                          <Check className="w-4 h-4 mr-1" />
                          Read
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </TabMotion>
  );
}

// ─── Parts Tab ───────────────────────────────────────────────────────────────

function PartsTab() {
  const { toast } = useToast();
  const [parts, setParts] = useState<Part[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editPart, setEditPart] = useState<Part | null>(null);
  const [form, setForm] = useState({ partId: "", partName: "", category: "", profileImage: "" });
  const [editFormState, setEditFormState] = useState({ partId: "", partName: "", category: "", profileImage: "" });
  const [saving, setSaving] = useState(false);

  const fetchParts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("query", search);
      params.set("limit", "100");
      const res = await fetch(`/api/admin/parts?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch parts");
      const data = await res.json();
      setParts(data.parts || []);
    } catch {
      toast({ title: "Error loading parts", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    fetchParts();
  }, [fetchParts]);

  useEffect(() => {
    fetch("/api/categories")
      .then((res) => res.json())
      .then((data) => setCategories(data.categories || []))
      .catch(() => {});
  }, []);

  const handleCreate = async () => {
    if (!form.partId.trim() || !form.partName.trim()) {
      toast({ title: "Part ID and Name are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/parts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create part");
      }
      toast({ title: "Part created" });
      setCreateOpen(false);
      setForm({ partId: "", partName: "", category: "", profileImage: "" });
      fetchParts();
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async () => {
    if (!editPart) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/parts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editPart.id, ...editFormState }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update part");
      }
      toast({ title: "Part updated" });
      setEditOpen(false);
      setEditPart(null);
      fetchParts();
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (partId: string) => {
    if (!confirm("Are you sure you want to delete this part?")) return;
    try {
      const res = await fetch("/api/admin/parts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: partId }),
      });
      if (!res.ok) throw new Error("Failed to delete");
      toast({ title: "Part deleted" });
      fetchParts();
    } catch {
      toast({ title: "Error deleting part", variant: "destructive" });
    }
  };

  const openEdit = (p: Part) => {
    setEditPart(p);
    setEditFormState({
      partId: p.partId,
      partName: p.partName,
      category: p.category || "",
      profileImage: p.profileImage || "",
    });
    setEditOpen(true);
  };

  return (
    <TabMotion>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search parts..."
              className="pl-9"
            />
          </div>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="w-4 h-4 mr-1" />
                Add Part
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Part</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Part ID</label>
                  <Input
                    value={form.partId}
                    onChange={(e) => setForm({ ...form, partId: e.target.value })}
                    placeholder="e.g. ACM-100"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Part Name</label>
                  <Input
                    value={form.partName}
                    onChange={(e) => setForm({ ...form, partName: e.target.value })}
                    placeholder="e.g. Aluminum Panel 4mm"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Category</label>
                  <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select category..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Profile Image URL</label>
                  <Input
                    value={form.profileImage}
                    onChange={(e) => setForm({ ...form, profileImage: e.target.value })}
                    placeholder="e.g. profiles/ACM-100.png"
                    className="mt-1"
                  />
                </div>
                <Button onClick={handleCreate} disabled={saving} className="w-full">
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Create Part
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-2">
            {parts.map((p) => (
              <Card key={p.id} className="bg-card border-border">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-muted/40 flex items-center justify-center shrink-0">
                      <Package className="w-5 h-5 text-muted-foreground/50" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">{p.partName}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-muted-foreground">{p.partId}</span>
                        {p.category && (
                          <Badge variant="outline" className="text-xs">
                            {p.category}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(p.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {parts.length === 0 && (
              <p className="text-center text-muted-foreground py-8">No parts found</p>
            )}
          </div>
        )}

        {/* Edit Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Part</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <label className="text-sm font-medium text-foreground">Part ID</label>
                <Input
                  value={editFormState.partId}
                  onChange={(e) => setEditFormState({ ...editFormState, partId: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Part Name</label>
                <Input
                  value={editFormState.partName}
                  onChange={(e) => setEditFormState({ ...editFormState, partName: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Category</label>
                <Select
                  value={editFormState.category}
                  onValueChange={(v) => setEditFormState({ ...editFormState, category: v })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select category..." />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Profile Image URL</label>
                <Input
                  value={editFormState.profileImage}
                  onChange={(e) => setEditFormState({ ...editFormState, profileImage: e.target.value })}
                  className="mt-1"
                />
              </div>
              <Button onClick={handleUpdate} disabled={saving} className="w-full">
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </TabMotion>
  );
}

// ─── Locations Tab ───────────────────────────────────────────────────────────

function LocationsTab() {
  const { toast } = useToast();
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editLocation, setEditLocation] = useState<Location | null>(null);
  const [form, setForm] = useState({ locationId: "", name: "", zone: "" });
  const [editFormState, setEditFormState] = useState({ locationId: "", name: "", zone: "" });
  const [saving, setSaving] = useState(false);

  const fetchLocations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/locations");
      if (!res.ok) throw new Error("Failed to fetch locations");
      const data = await res.json();
      setLocations(data.locations || []);
    } catch {
      toast({ title: "Error loading locations", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchLocations();
  }, [fetchLocations]);

  const handleCreate = async () => {
    if (!form.locationId.trim()) {
      toast({ title: "Location ID is required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create location");
      }
      toast({ title: "Location created" });
      setCreateOpen(false);
      setForm({ locationId: "", name: "", zone: "" });
      fetchLocations();
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async () => {
    if (!editLocation) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/locations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editLocation.id, ...editFormState }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update location");
      }
      toast({ title: "Location updated" });
      setEditOpen(false);
      setEditLocation(null);
      fetchLocations();
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (locId: string) => {
    if (!confirm("Are you sure you want to delete this location?")) return;
    try {
      const res = await fetch("/api/admin/locations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: locId }),
      });
      if (!res.ok) throw new Error("Failed to delete");
      toast({ title: "Location deleted" });
      fetchLocations();
    } catch {
      toast({ title: "Error deleting location", variant: "destructive" });
    }
  };

  const openEdit = (loc: Location) => {
    setEditLocation(loc);
    setEditFormState({
      locationId: loc.locationId,
      name: loc.name || "",
      zone: loc.zone || "",
    });
    setEditOpen(true);
  };

  return (
    <TabMotion>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Locations</h2>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="w-4 h-4 mr-1" />
                Add Location
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Location</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <label className="text-sm font-medium text-foreground">Location ID</label>
                  <Input
                    value={form.locationId}
                    onChange={(e) => setForm({ ...form, locationId: e.target.value })}
                    placeholder="e.g. RACK-A1"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Name</label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Rack A Row 1"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground">Zone</label>
                  <Input
                    value={form.zone}
                    onChange={(e) => setForm({ ...form, zone: e.target.value })}
                    placeholder="e.g. Warehouse A"
                    className="mt-1"
                  />
                </div>
                <Button onClick={handleCreate} disabled={saving} className="w-full">
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Create Location
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-2">
            {locations.map((loc) => (
              <Card key={loc.id} className="bg-card border-border">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-muted/40 flex items-center justify-center shrink-0">
                      <MapPin className="w-5 h-5 text-muted-foreground/50" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {loc.name || loc.locationId}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-muted-foreground">{loc.locationId}</span>
                        {loc.zone && (
                          <Badge variant="outline" className="text-xs">
                            {loc.zone}
                          </Badge>
                        )}
                        {loc.type && (
                          <Badge variant="secondary" className="text-xs">
                            {loc.type}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(loc)}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(loc.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {locations.length === 0 && (
              <p className="text-center text-muted-foreground py-8">No locations found</p>
            )}
          </div>
        )}

        {/* Edit Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Location</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <label className="text-sm font-medium text-foreground">Location ID</label>
                <Input
                  value={editFormState.locationId}
                  onChange={(e) => setEditFormState({ ...editFormState, locationId: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Name</label>
                <Input
                  value={editFormState.name}
                  onChange={(e) => setEditFormState({ ...editFormState, name: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Zone</label>
                <Input
                  value={editFormState.zone}
                  onChange={(e) => setEditFormState({ ...editFormState, zone: e.target.value })}
                  className="mt-1"
                />
              </div>
              <Button onClick={handleUpdate} disabled={saving} className="w-full">
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </TabMotion>
  );
}

// ─── Main Admin Client ───────────────────────────────────────────────────────

export function AdminClient() {
  const searchParams = useSearchParams();
  const defaultTab = searchParams.get("tab") || "users";

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="container mx-auto px-4 py-6 max-w-7xl">
        <Tabs defaultValue={defaultTab} className="space-y-6">
          <div className="overflow-x-auto pb-1">
            <TabsList className="inline-flex w-auto">
              <TabsTrigger value="users" className="gap-1.5">
                <Users className="w-4 h-4" />
                <span className="hidden sm:inline">Users</span>
              </TabsTrigger>
              <TabsTrigger value="import" className="gap-1.5">
                <Upload className="w-4 h-4" />
                <span className="hidden sm:inline">Import</span>
              </TabsTrigger>
              <TabsTrigger value="transfer" className="gap-1.5">
                <ArrowRightLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Transfer</span>
              </TabsTrigger>
              <TabsTrigger value="moves" className="gap-1.5">
                <History className="w-4 h-4" />
                <span className="hidden sm:inline">Moves</span>
              </TabsTrigger>
              <TabsTrigger value="notifications" className="gap-1.5">
                <Bell className="w-4 h-4" />
                <span className="hidden sm:inline">Notifications</span>
              </TabsTrigger>
              <TabsTrigger value="parts" className="gap-1.5">
                <Package className="w-4 h-4" />
                <span className="hidden sm:inline">Parts</span>
              </TabsTrigger>
              <TabsTrigger value="locations" className="gap-1.5">
                <MapPin className="w-4 h-4" />
                <span className="hidden sm:inline">Locations</span>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="users">
            <UsersTab />
          </TabsContent>
          <TabsContent value="import">
            <ImportTab />
          </TabsContent>
          <TabsContent value="transfer">
            <TransferTab />
          </TabsContent>
          <TabsContent value="moves">
            <MovesTab />
          </TabsContent>
          <TabsContent value="notifications">
            <NotificationsTab />
          </TabsContent>
          <TabsContent value="parts">
            <PartsTab />
          </TabsContent>
          <TabsContent value="locations">
            <LocationsTab />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
