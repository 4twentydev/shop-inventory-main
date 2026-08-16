"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { importWorkbookAction } from "./import-action";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Users,
  Upload,
  Download,
  Settings,
  Plus,
  Pencil,
  Loader2,
  Check,
  AlertCircle,
  AlertTriangle,
  Shield,
  User,
  Package,
  Search,
  Trash2,
  Bell,
  Mail,
  MailOpen,
  CheckCheck,
  Warehouse,
  MinusCircle,
  PlusCircle,
  ArrowRight,
  Undo2,
  History,
  Filter,
  X,
  PackagePlus,
  ChevronDown,
  Copy,
  ClipboardPaste,
  ClipboardList,
  ImageIcon,
  Printer,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ProfileImagePreview } from "@/components/profile-image-preview";
import { AutocompleteInput } from "@/components/ui/autocomplete-input";
import { QuarterlyInventorySection } from "./quarterly-inventory-section";
import {
  generateExtrusionBarcode,
  generateSheetGoodsBarcode,
} from "@/lib/barcode";
import {
  PrintBarcodeButton,
  printBarcodeLabels,
  type BarcodePrintItem,
} from "@/components/barcode-label";
import {
  CATEGORIES,
  CATEGORY_GROUPS,
  CATEGORY_BY_VALUE,
  isExtrusionCategory as isExtCat,
  getCategoryDef,
  getExtrusionImagePrefix as getExtImgPrefix,
  getCatalogPart,
  CATALOG_PARTS,
} from "@/lib/parts-catalog";

// Maps category values to the location types that should appear in the receiving dropdown.
// Comparison is case-insensitive against the location's `type` field.
const CATEGORY_LOCATION_TYPES: Record<string, string[]> = {
  // Extrusion categories
  DRY_EXT:  ["Racks", "Receiving", "Shipping", "Yard", "Lot", "Ground", "Shop"],
  WET_EXT:  ["Racks", "Receiving", "Shipping", "Yard", "Lot", "Ground", "Shop"],
  SRS_EXT:  ["Racks", "Receiving", "Shipping", "Yard", "Lot", "Ground", "Shop"],
  PER_EXT:  ["Racks", "Receiving", "Shipping", "Yard", "Lot", "Ground", "Shop"],
  FC_EXT:   ["Racks", "Receiving", "Shipping", "Yard", "Lot", "Ground", "Shop"],
  HPL_EXT:  ["Racks", "Receiving", "Shipping", "Yard", "Lot", "Ground", "Shop"],
  CLIP_EXT: ["Racks", "Receiving", "Shipping", "Yard", "Lot", "Ground", "Shop"],
  OTHER_EXT:["Racks", "Receiving", "Shipping", "Yard", "Lot", "Ground", "Shop"],
  // Sheet categories
  ACM_SHT:  ["Rows", "Receiving", "Shipping", "Lot", "Yard", "Shop"],
  FC_SHT:   ["Tents", "Shop", "Receiving", "Shipping"],
  HPL_SHT:  ["Tents", "Shop", "Receiving", "Shipping"],
  // Rivets
  RIVET:    ["Rivet Room"],
  // Misc
  MISC:     ["Shop"],
};

interface UserData {
  id: string;
  name: string;
  role: "admin" | "user";
  isActive: boolean;
  createdAt: string;
}

interface ImportResult {
  success: boolean;
  report?: {
    parts: { created: number; updated: number; errors: string[] };
    locations: { created: number; updated: number; errors: string[] };
    inventory: { created: number; updated: number; errors: string[] };
    cleared?: boolean;
  };
  error?: string;
}

interface PartData {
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
  createdAt: string;
}

interface PartsPagination {
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
}

interface NotificationData {
  id: string;
  type: string;
  title: string;
  summary: string;
  date: string;
  emailSentAt: string | null;
  createdAt: string;
  isRead: boolean;
}

interface NotificationMoveData {
  moveId?: string;
  userName: string;
  sku: string;
  name: string;
  code: string;
  quantityChange: number;
  reason: string | null;
  note: string | null;
  jobNumber?: string | null;
  movedAt: string;
}

interface ProblemReportData {
  userId: string;
  userName: string;
  userRole: string;
  message: string;
  reportedAt: string;
}

interface NotificationDetail {
  id: string;
  type: string;
  title: string;
  summary: string;
  date: string;
  emailSentAt: string | null;
  createdAt: string;
  data: NotificationMoveData[] | ProblemReportData;
}

interface MoveData {
  id: string;
  movedAt: string;
  quantityChange: number;
  reason: string | null;
  note: string | null;
  user: { id: string; name: string; role: string };
  part: {
    id: string;
    sku: string;
    name: string;
    color: string | null;
    category: string | null;
    jobNumber: string | null;
    width: number | null;
    length: number | null;
  };
  location: { id: string; code: string; type: string | null; zone: string | null };
}

interface ReceivingItem {
  partId: string;
  partName: string;
  category: string;
  locationId: string;
  quantity: number;
  color?: string;
  jobNumber?: string;
  sizeW?: number;
  sizeL?: number;
  thickness?: number;
  brand?: string;
  unit?: string;
  pallet?: string;
  profileImage?: string;
  extrusionLength?: string;
  poNumber?: string;
  temper?: string;
  bundleNumber?: string;
  /** Receiving mode that created this item */
  receivingMode?: "standard" | "extrusion" | "sheet";
  /** Pre-computed barcode string for printing */
  barcodeValue?: string;
}

function PartImage({ partId, profileImage }: { partId: string; profileImage?: string | null }) {
  const src = profileImage ? `/${profileImage}` : null;
  return (
    <ProfileImagePreview
      src={src}
      alt={partId}
      thumbnailClassName="w-14 h-14 flex items-center justify-center flex-shrink-0 rounded-md bg-muted/40 p-1"
      fallback={
        <div className="w-14 h-14 flex items-center justify-center flex-shrink-0 rounded-md bg-muted/40">
          <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
        </div>
      }
    />
  );
}

function ProfileImagePicker({
  value,
  profiles,
  uploading,
  onChange,
  onUpload,
}: {
  value: string;
  profiles: string[];
  uploading: boolean;
  onChange: (v: string) => void;
  onUpload: (file: File) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-3">
      <h3 className="font-medium text-sm text-muted-foreground">Profile Image</h3>

      {/* Current selection preview */}
      {value ? (
        <div className="flex items-center gap-3 p-2 border rounded-lg bg-muted/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={encodeURI(`/${value}`)}
            alt={value}
            className="w-16 h-16 object-contain rounded border bg-white"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{value}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange("")}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2 p-3 border rounded-lg border-dashed text-muted-foreground text-sm">
          <ImageIcon className="w-5 h-5 shrink-0" />
          <span>No profile image selected</span>
        </div>
      )}

      {/* Upload new */}
      <div className="flex items-center gap-2">
        <input
          id="profile-image-upload"
          ref={fileInputRef}
          type="file"
          accept="image/*"
          aria-label="Upload profile image"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Upload className="w-4 h-4 mr-2" />
          )}
          Upload New Image
        </Button>
        <span className="text-xs text-muted-foreground">
          PNG, JPG, GIF, WebP, SVG supported
        </span>
      </div>

      {/* Existing profiles grid */}
      {profiles.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Or choose an existing profile:</p>
          <div className="grid grid-cols-6 gap-2 max-h-48 overflow-y-auto p-1 border rounded-lg">
            {profiles.map((filename) => (
              <button
                key={filename}
                type="button"
                title={filename}
                onClick={() => onChange(filename)}
                className={cn(
                  "flex flex-col items-center gap-1 p-1.5 rounded border text-center transition-colors hover:bg-accent",
                  value === filename
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/10"
                    : "border-transparent"
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={encodeURI(`/${filename}`)}
                  alt={filename}
                  className="w-10 h-10 object-contain bg-white rounded"
                />
                <span className="text-[10px] leading-tight truncate w-full text-center">
                  {filename.replace(/^PROFILES\/[^/]+\//, "").replace(/\.[^.]+$/, "")}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminClient() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userDialog, setUserDialog] = useState<{
    open: boolean;
    mode: "create" | "edit";
    user?: UserData;
  } | null>(null);
  const [userName, setUserName] = useState("");
  const [userPin, setUserPin] = useState("");
  const [userRole, setUserRole] = useState<"admin" | "user">("user");
  const [savingUser, setSavingUser] = useState(false);

  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [clearBeforeImport, setClearBeforeImport] = useState(false);

  // Parts state
  const [parts, setParts] = useState<PartData[]>([]);
  const [loadingParts, setLoadingParts] = useState(false);
  const [partsPagination, setPartsPagination] = useState<PartsPagination | null>(null);
  const [partsSearch, setPartsSearch] = useState("");
  const [partsCategory, setPartsCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [editPartDialog, setEditPartDialog] = useState<{
    open: boolean;
    part: PartData | null;
  }>({ open: false, part: null });
  const [createPartDialog, setCreatePartDialog] = useState(false);
  const [deletePartDialog, setDeletePartDialog] = useState<{
    open: boolean;
    part: PartData | null;
  }>({ open: false, part: null });
  const [savingPart, setSavingPart] = useState(false);
  const [deletingPart, setDeletingPart] = useState(false);
  const [editForm, setEditForm] = useState({
    partId: "",
    partName: "",
    color: "",
    category: "",
    jobNumber: "",
    sizeW: "",
    sizeL: "",
    thickness: "",
    brand: "",
    pallet: "",
    unit: "",
    profileImage: "",
  });
  const [createForm, setCreateForm] = useState({
    partId: "",
    partName: "",
    color: "",
    category: "",
    jobNumber: "",
    sizeW: "",
    sizeL: "",
    thickness: "",
    brand: "",
    pallet: "",
    unit: "",
    profileImage: "",
  });
  const [availableProfiles, setAvailableProfiles] = useState<string[]>([]);
  const [uploadingProfile, setUploadingProfile] = useState(false);
  const [profileColorFilter, setProfileColorFilter] = useState<string>("all");
  const profilesFileInputRef = useRef<HTMLInputElement>(null);

  // Inventory management state
  const [inventoryDialog, setInventoryDialog] = useState<{
    open: boolean;
    part: PartData | null;
  }>({ open: false, part: null });
  const [inventoryData, setInventoryData] = useState<{
    locationId: string;
    locationType: string | null;
    zone: string | null;
    qty: number;
  }[]>([]);
  const [locations, setLocations] = useState<{
    id: string;
    locationId: string;
    type: string | null;
    zone: string | null;
  }[]>([]);
  const [loadingInventory, setLoadingInventory] = useState(false);
  const [adjustmentForm, setAdjustmentForm] = useState({
    locationId: "",
    deltaQty: "",
    note: "",
  });
  const [adjustingInventory, setAdjustingInventory] = useState(false);

  // Notifications state
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationDialog, setNotificationDialog] = useState<{
    open: boolean;
    notification: NotificationDetail | null;
  }>({ open: false, notification: null });
  const [loadingNotificationDetail, setLoadingNotificationDetail] = useState(false);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [editingJobNumber, setEditingJobNumber] = useState<{ moveId: string; value: string } | null>(null);
  const [savingJobNumber, setSavingJobNumber] = useState(false);

  // Material Routing state
  const [moves, setMoves] = useState<MoveData[]>([]);
  const [loadingMoves, setLoadingMoves] = useState(false);
  const [movesFilters, setMovesFilters] = useState({
    partId: "",
    locationId: "",
    userId: "",
    startDate: "",
    endDate: "",
  });
  const [transferDialog, setTransferDialog] = useState(false);
  const [transferForm, setTransferForm] = useState({
    partId: "",
    fromLocationId: "",
    toLocationId: "",
    qty: "",
    note: "",
  });
  const [transferring, setTransferring] = useState(false);

  // Receiving state — powered by parts-catalog
  const isExtrusionCategory = (cat: string) => isExtCat(cat);
  const getPartNameHint = (cat: string): string =>
    getCategoryDef(cat)?.partNameHint || "Enter Part Name";
  const getExtrusionImagePrefix = (cat: string): string => getExtImgPrefix(cat);

  const [receivingCategory, setReceivingCategory] = useState("");
  const [receivingForm, setReceivingForm] = useState({
    partId: "",
    partName: "",
    locationId: "",
    quantity: "",
    color: "",
    jobNumber: "",
    sizeW: "",
    sizeL: "",
    thickness: "",
    brand: "",
    unit: "",
    pallet: "",
    profileImage: "",
    extrusionLength: "",
  });
  const [receivingQueue, setReceivingQueue] = useState<ReceivingItem[]>([]);
  const [submittingReceiving, setSubmittingReceiving] = useState(false);
  const [extrusionProfiles, setExtrusionProfiles] = useState<string[]>([]);
  const [loadingExtrusionProfiles, setLoadingExtrusionProfiles] = useState(false);
  const [receivingLocations, setReceivingLocations] = useState<{
    id: string;
    locationId: string;
    type: string | null;
    zone: string | null;
  }[]>([]);
  const [loadingReceivingLocations, setLoadingReceivingLocations] = useState(false);

  // Part ID autocomplete state
  const [partSuggestions, setPartSuggestions] = useState<PartData[]>([]);
  const [loadingPartSuggestions, setLoadingPartSuggestions] = useState(false);
  const [showPartSuggestions, setShowPartSuggestions] = useState(false);
  const [searchDebounceTimer, setSearchDebounceTimer] = useState<NodeJS.Timeout | null>(null);

  // Receiving mode: standard (existing), extrusion, or sheet
  const [receivingMode, setReceivingMode] = useState<"standard" | "extrusion" | "sheet">("standard");

  // Extrusion receiving form
  const [extrusionForm, setExtrusionForm] = useState({
    poNumber: "",
    partNumber: "",
    color: "",
    temper: "",
    manufacturer: "",
    bundleNumber: "",
    length: "",
    quantity: "",
    locationId: "",
  });

  // Sheet goods receiving form
  const [sheetForm, setSheetForm] = useState({
    poNumber: "",
    palletNumber: "",
    color: "",
    length: "",
    width: "",
    sheets: "",
    locationId: "",
  });

  // Bulk paste state
  const [bulkPasteDialog, setBulkPasteDialog] = useState(false);
  const [bulkPasteText, setBulkPasteText] = useState("");
  const [bulkPastePreview, setBulkPastePreview] = useState<{
    valid: ReceivingItem[];
    errors: string[];
  } | null>(null);

  // Navigation state
  const [activeSection, setActiveSection] = useState("users");

  // Navigation items
  const navItems = [
    { id: "users", label: "Users", icon: Users },
    { id: "parts", label: "Parts", icon: Package },
    { id: "profiles", label: "Profiles", icon: ImageIcon },
    { id: "routing", label: "Routing", icon: Warehouse },
    { id: "receiving", label: "Receiving", icon: PackagePlus },
    { id: "quarterly", label: "Quarterly Inventory", icon: ClipboardList },
    { id: "import", label: "Import", icon: Upload },
    { id: "export", label: "Export", icon: Download },
    { id: "notifications", label: "Notifications", icon: Bell, badge: unreadCount },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const { toast } = useToast();

  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch("/api/admin/users");
      if (!res.ok) throw new Error(`Failed to fetch users: ${res.status}`);
      const data = await res.json();
      if (data.users) {
        setUsers(data.users);
      }
    } catch (error) {
      console.error("Failed to fetch users:", error);
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Fetch data when section changes
  useEffect(() => {
    if (activeSection === "parts") fetchParts();
    if (activeSection === "routing") fetchMoves();
    if (activeSection === "receiving") { fetchReceivingLocations(); fetchAvailableProfiles(); }
    if (activeSection === "profiles") fetchAvailableProfiles();
    if (activeSection === "notifications") fetchNotifications();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection]);

  // Auto-populate Part ID for extrusion categories based on partName_partColor
  useEffect(() => {
    if (isExtrusionCategory(receivingCategory) && receivingForm.partName && receivingForm.color) {
      const autoId = `${receivingForm.partName.trim()}_${receivingForm.color.trim()}`;
      setReceivingForm((prev) => ({ ...prev, partId: autoId }));
    }
  }, [receivingForm.partName, receivingForm.color, receivingCategory]);

  // Auto-populate Part ID for ACM based on ACM_{partName}_{jobNumber}_{width}_{length}_{brand}_{color}
  useEffect(() => {
    if (receivingCategory === "ACM_SHT") {
      const segments = [
        "ACM",
        receivingForm.partName.trim(),
        receivingForm.jobNumber.trim(),
        receivingForm.sizeW,
        receivingForm.sizeL,
        receivingForm.brand.trim(),
        receivingForm.color.trim(),
      ].filter((v) => v !== "" && v !== null && v !== undefined);
      if (segments.length > 1) {
        const autoId = segments.map((v) => String(v).replace(/\s+/g, "")).join("_");
        setReceivingForm((prev) => ({ ...prev, partId: autoId }));
      } else {
        setReceivingForm((prev) => ({ ...prev, partId: "" }));
      }
    }
  }, [receivingForm.partName, receivingForm.jobNumber, receivingForm.sizeW, receivingForm.sizeL, receivingForm.brand, receivingForm.color, receivingCategory]);

  // Auto-populate Part ID for SPL/HPL based on {category}_{partName}_{jobNumber}_{width}_{length}_{thickness}_{color}
  useEffect(() => {
    if (["FC_SHT", "HPL_SHT"].includes(receivingCategory)) {
      const segments = [
        receivingCategory,
        receivingForm.partName.trim(),
        receivingForm.jobNumber.trim(),
        receivingForm.sizeW,
        receivingForm.sizeL,
        receivingForm.thickness,
        receivingForm.color.trim(),
      ].filter((v) => v !== "" && v !== null && v !== undefined);
      if (segments.length > 1) {
        const autoId = segments.map((v) => String(v).replace(/\s+/g, "")).join("_");
        setReceivingForm((prev) => ({ ...prev, partId: autoId }));
      } else {
        setReceivingForm((prev) => ({ ...prev, partId: "" }));
      }
    }
  }, [receivingForm.partName, receivingForm.jobNumber, receivingForm.sizeW, receivingForm.sizeL, receivingForm.thickness, receivingForm.color, receivingCategory]);

  const fetchParts = useCallback(async (page = 1, categoryOverride?: string) => {
    setLoadingParts(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "250");
      if (partsSearch) params.set("query", partsSearch);
      const effectiveCategory = categoryOverride !== undefined ? categoryOverride : partsCategory;
      if (effectiveCategory) params.set("category", effectiveCategory);

      const res = await fetch(`/api/admin/parts?${params}`);
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Error loading parts", description: data.error || "Failed to fetch parts", variant: "destructive" });
        return;
      }
      setParts(data.parts || []);
      setPartsPagination(data.pagination || null);
      setCategories(data.categories || []);
    } catch (error) {
      console.error("Failed to fetch parts:", error);
      toast({ title: "Error loading parts", description: "Network error. Please try again.", variant: "destructive" });
    } finally {
      setLoadingParts(false);
    }
  }, [partsSearch, partsCategory, toast]);

  const fetchNotifications = useCallback(async () => {
    setLoadingNotifications(true);
    try {
      const res = await fetch("/api/admin/notifications");
      if (!res.ok) throw new Error(`Failed to fetch notifications: ${res.status}`);
      const data = await res.json();
      if (data.notifications) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    } finally {
      setLoadingNotifications(false);
    }
  }, []);

  const openNotificationDetail = async (id: string) => {
    setLoadingNotificationDetail(true);
    setNotificationDialog({ open: true, notification: null });
    try {
      const res = await fetch(`/api/admin/notifications/${id}`);
      if (!res.ok) throw new Error(`Failed to fetch notification: ${res.status}`);
      const data = await res.json();
      if (data.notification) {
        setNotificationDialog({ open: true, notification: data.notification });
        // Update the list to mark this one as read
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error("Failed to fetch notification detail:", error);
      toast({
        title: "Error",
        description: "Failed to load notification details",
        variant: "destructive",
      });
      setNotificationDialog({ open: false, notification: null });
    } finally {
      setLoadingNotificationDetail(false);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAllRead(true);
    try {
      const res = await fetch("/api/admin/notifications/mark-read", {
        method: "POST",
      });
      if (!res.ok) throw new Error(`Failed to mark notifications read: ${res.status}`);
      const data = await res.json();
      if (data.marked !== undefined) {
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, isRead: true }))
        );
        setUnreadCount(0);
        toast({
          title: "Notifications marked as read",
          variant: "success",
        });
      }
    } catch (error) {
      console.error("Failed to mark all read:", error);
      toast({
        title: "Error",
        description: "Failed to mark notifications as read",
        variant: "destructive",
      });
    } finally {
      setMarkingAllRead(false);
    }
  };

  const handleSaveJobNumber = async (moveId: string, jobNumber: string) => {
    setSavingJobNumber(true);
    try {
      const res = await fetch(`/api/admin/moves/${moveId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobNumber: jobNumber.trim() || null }),
      });
      if (!res.ok) throw new Error(`Failed to update job number: ${res.status}`);

      // Update the notification dialog data in-place
      if (notificationDialog.notification) {
        const moves = notificationDialog.notification.data as NotificationMoveData[];
        const updatedMoves = moves.map((m) =>
          m.moveId === moveId ? { ...m, jobNumber: jobNumber.trim() || null } : m
        );
        setNotificationDialog({
          open: true,
          notification: {
            ...notificationDialog.notification,
            data: updatedMoves,
          },
        });
      }

      setEditingJobNumber(null);
      toast({ title: "Job number updated", variant: "success" });
    } catch (error) {
      console.error("Failed to update job number:", error);
      toast({
        title: "Error",
        description: "Failed to update job number",
        variant: "destructive",
      });
    } finally {
      setSavingJobNumber(false);
    }
  };

  // Material Routing functions
  const fetchMoves = useCallback(async () => {
    setLoadingMoves(true);
    try {
      const params = new URLSearchParams();
      if (movesFilters.partId) params.set("partId", movesFilters.partId);
      if (movesFilters.locationId) params.set("locationId", movesFilters.locationId);
      if (movesFilters.userId) params.set("userId", movesFilters.userId);
      if (movesFilters.startDate) params.set("startDate", movesFilters.startDate);
      if (movesFilters.endDate) params.set("endDate", movesFilters.endDate);
      params.set("limit", "100");

      const res = await fetch(`/api/admin/moves?${params}`);
      if (!res.ok) throw new Error(`Failed to fetch moves: ${res.status}`);
      const data = await res.json();
      if (data.moves) {
        setMoves(data.moves);
      }
    } catch (error) {
      console.error("Failed to fetch moves:", error);
      toast({
        title: "Error",
        description: "Failed to load move history",
        variant: "destructive",
      });
    } finally {
      setLoadingMoves(false);
    }
  }, [movesFilters, toast]);

  const openTransferDialog = async () => {
    setTransferDialog(true);
    if (locations.length === 0) {
      try {
        const res = await fetch("/api/admin/locations");
        const data = await res.json();
        if (data.locations) {
          setLocations(data.locations);
        }
      } catch (error) {
        console.error("Failed to fetch locations:", error);
      }
    }
  };

  const handleTransfer = async () => {
    if (!transferForm.partId || !transferForm.fromLocationId || !transferForm.toLocationId || !transferForm.qty) {
      toast({
        title: "Missing fields",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    const qty = parseInt(transferForm.qty);
    if (isNaN(qty) || qty <= 0) {
      toast({
        title: "Invalid quantity",
        description: "Quantity must be a positive number",
        variant: "destructive",
      });
      return;
    }

    setTransferring(true);
    try {
      const res = await fetch("/api/admin/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partId: transferForm.partId,
          fromLocationId: transferForm.fromLocationId,
          toLocationId: transferForm.toLocationId,
          qty,
          note: transferForm.note || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Transfer failed");
      }

      toast({
        title: "Transfer complete",
        description: "Material has been transferred successfully",
        variant: "success",
      });

      setTransferDialog(false);
      setTransferForm({
        partId: "",
        fromLocationId: "",
        toLocationId: "",
        qty: "",
        note: "",
      });
      fetchMoves();
    } catch (error) {
      toast({
        title: "Transfer failed",
        description: error instanceof Error ? error.message : "Failed to transfer material",
        variant: "destructive",
      });
    } finally {
      setTransferring(false);
    }
  };

  const handleUndoMove = async (moveId: string) => {
    if (!confirm("Are you sure you want to undo this move? This will create a compensating move.")) {
      return;
    }

    try {
      const res = await fetch("/api/admin/moves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moveId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Undo failed");
      }

      toast({
        title: "Move undone",
        description: "A compensating move has been created",
        variant: "success",
      });

      fetchMoves();
    } catch (error) {
      toast({
        title: "Undo failed",
        description: error instanceof Error ? error.message : "Failed to undo move",
        variant: "destructive",
      });
    }
  };

  // Receiving functions
  const fetchReceivingLocations = async () => {
    if (receivingLocations.length > 0) return;
    setLoadingReceivingLocations(true);
    try {
      const res = await fetch("/api/admin/locations");
      if (!res.ok) throw new Error(`Failed to fetch locations: ${res.status}`);
      const data = await res.json();
      if (data.locations) {
        setReceivingLocations(data.locations);
      }
    } catch (error) {
      console.error("Failed to fetch locations:", error);
    } finally {
      setLoadingReceivingLocations(false);
    }
  };

  const resetReceivingForm = () => {
    setReceivingForm({
      partId: "",
      partName: "",
      locationId: "",
      quantity: "",
      color: "",
      jobNumber: "",
      sizeW: "",
      sizeL: "",
      thickness: "",
      brand: "",
      unit: "",
      pallet: "",
      profileImage: "",
      extrusionLength: "",
    });
  };

  const handleAddToQueue = () => {
    if (!receivingCategory) {
      toast({ title: "Please select a category", variant: "destructive" });
      return;
    }
    if (!receivingForm.partId.trim()) {
      toast({ title: "Part ID is required", variant: "destructive" });
      return;
    }
    if (!receivingForm.partName.trim()) {
      toast({ title: "Part Name is required", variant: "destructive" });
      return;
    }
    if (!receivingForm.locationId) {
      toast({ title: "Location is required", variant: "destructive" });
      return;
    }
    const qty = parseInt(receivingForm.quantity);
    if (isNaN(qty) || qty <= 0) {
      toast({ title: "Quantity must be a positive number", variant: "destructive" });
      return;
    }

    const item: ReceivingItem = {
      partId: receivingForm.partId.trim(),
      partName: receivingForm.partName.trim(),
      category: receivingCategory,
      locationId: receivingForm.locationId,
      quantity: qty,
    };

    // Add category-specific fields based on catalog definition
    const catDef = getCategoryDef(receivingCategory);
    if (catDef) {
      if (catDef.showColor && receivingForm.color) item.color = receivingForm.color.trim();
      if (catDef.showBrand && receivingForm.brand) item.brand = receivingForm.brand.trim();
      if (catDef.showJobNumber && receivingForm.jobNumber) item.jobNumber = receivingForm.jobNumber.trim();
      if (catDef.showDimensions) {
        if (receivingForm.sizeW) item.sizeW = parseFloat(receivingForm.sizeW);
        if (receivingForm.sizeL) item.sizeL = parseFloat(receivingForm.sizeL);
      }
      if (catDef.showThickness && receivingForm.thickness) item.thickness = parseFloat(receivingForm.thickness);
      if (catDef.showLength && receivingForm.extrusionLength) item.extrusionLength = receivingForm.extrusionLength;
      if (isExtrusionCategory(receivingCategory) && receivingForm.profileImage) item.profileImage = receivingForm.profileImage;
    }

    setReceivingQueue([...receivingQueue, item]);
    // Only clear part-specific fields, keep location and attributes for faster data entry
    setReceivingForm((prev) => ({
      ...prev,
      partId: "",
      partName: "",
      quantity: "",
    }));
    toast({ title: "Item added to queue", variant: "success" });
  };

  const handleRemoveFromQueue = (index: number) => {
    setReceivingQueue(receivingQueue.filter((_, i) => i !== index));
  };

  const handleClearQueue = () => {
    if (receivingQueue.length === 0) return;
    if (confirm("Clear all items from the queue?")) {
      setReceivingQueue([]);
    }
  };

  const handleSubmitReceiving = async () => {
    if (receivingQueue.length === 0) {
      toast({ title: "Queue is empty", variant: "destructive" });
      return;
    }

    setSubmittingReceiving(true);
    try {
      const res = await fetch("/api/admin/receiving", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: receivingQueue }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Receiving failed");
      }

      if (data.errors && data.errors.length > 0) {
        toast({
          title: `Receiving complete with ${data.errors.length} error(s)`,
          description: data.errors.slice(0, 3).join("; ") + (data.errors.length > 3 ? "…" : ""),
          variant: "destructive",
        });
      } else {
        toast({
          title: "Receiving complete",
          description: `Created ${data.created} parts, updated ${data.updated} inventory records`,
          variant: "success",
        });
      }

      setReceivingQueue([]);
      resetReceivingForm();
    } catch (error) {
      toast({
        title: "Receiving failed",
        description: error instanceof Error ? error.message : "Failed to process receiving",
        variant: "destructive",
      });
    } finally {
      setSubmittingReceiving(false);
    }
  };

  // Part ID autocomplete search function
  const searchParts = useCallback(async (query: string) => {
    if (query.length < 2) {
      setPartSuggestions([]);
      return;
    }
    setLoadingPartSuggestions(true);
    try {
      const res = await fetch(`/api/parts?query=${encodeURIComponent(query)}&limit=10`);
      if (!res.ok) throw new Error(`Parts search failed: ${res.status}`);
      const data = await res.json();
      setPartSuggestions(data.parts || []);
    } catch (error) {
      console.error("Failed to search parts:", error);
      setPartSuggestions([]);
    } finally {
      setLoadingPartSuggestions(false);
    }
  }, []);

  // Debounced search for part ID autocomplete
  const debouncedSearchParts = useCallback((query: string) => {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
    }
    const timer = setTimeout(() => {
      searchParts(query);
    }, 300);
    setSearchDebounceTimer(timer);
  }, [searchDebounceTimer, searchParts]);

  // Select a part suggestion and fill the form
  const selectPartSuggestion = (part: PartData) => {
    // Update category if part has one
    if (part.category) {
      setReceivingCategory(part.category);
    }
    // Fill form with part data
    setReceivingForm((prev) => ({
      ...prev,
      partId: part.sku,
      partName: part.name,
      color: part.color || "",
      jobNumber: part.jobNumber || "",
      sizeW: part.width?.toString() || "",
      sizeL: part.length?.toString() || "",
      thickness: part.thickness?.toString() || "",
      brand: part.brand || "",
      unit: part.unit || "",
      pallet: part.pallet || "",
      profileImage: part.imageUrl || "",
    }));
    setShowPartSuggestions(false);
    setPartSuggestions([]);
  };

  // Duplicate last entry function
  const duplicateLastEntry = () => {
    if (receivingQueue.length === 0) return;
    const last = receivingQueue[receivingQueue.length - 1];

    setReceivingCategory(last.category);
    setReceivingForm({
      partId: last.partId,
      partName: last.partName,
      locationId: last.locationId,
      quantity: last.quantity.toString(),
      color: last.color || "",
      jobNumber: last.jobNumber || "",
      sizeW: last.sizeW?.toString() || "",
      sizeL: last.sizeL?.toString() || "",
      thickness: last.thickness?.toString() || "",
      brand: last.brand || "",
      unit: last.unit || "",
      pallet: last.pallet || "",
      profileImage: last.profileImage || "",
      extrusionLength: last.extrusionLength || "",
    });
  };

  // Parse bulk paste data from spreadsheet
  const parseBulkPaste = (text: string) => {
    const lines = text.trim().split('\n');
    const valid: ReceivingItem[] = [];
    const errors: string[] = [];

    lines.forEach((line, idx) => {
      const cols = line.split('\t');
      if (cols.length < 4) {
        errors.push(`Row ${idx + 1}: Need at least 4 columns (Part ID, Name, Location, Qty)`);
        return;
      }

      const qty = parseInt(cols[3]);
      if (isNaN(qty) || qty <= 0) {
        errors.push(`Row ${idx + 1}: Invalid quantity "${cols[3]}"`);
        return;
      }

      valid.push({
        partId: cols[0].trim(),
        partName: cols[1].trim(),
        category: receivingCategory || "OTHER_EXT",
        locationId: cols[2].trim(),
        quantity: qty,
        color: cols[4]?.trim() || undefined,
        jobNumber: cols[5]?.trim() || undefined,
        sizeW: cols[6] ? parseFloat(cols[6]) : undefined,
        sizeL: cols[7] ? parseFloat(cols[7]) : undefined,
        thickness: cols[8] ? parseFloat(cols[8]) : undefined,
        brand: cols[9]?.trim() || undefined,
        unit: cols[10]?.trim() || undefined,
        pallet: cols[11]?.trim() || undefined,
      });
    });

    setBulkPastePreview({ valid, errors });
  };

  // Add bulk paste items to queue
  const handleBulkAdd = () => {
    if (!bulkPastePreview || bulkPastePreview.valid.length === 0) return;
    setReceivingQueue([...receivingQueue, ...bulkPastePreview.valid]);
    setBulkPasteDialog(false);
    setBulkPasteText("");
    setBulkPastePreview(null);
    toast({
      title: `Added ${bulkPastePreview.valid.length} items to queue`,
      variant: "success"
    });
  };

  // --- Extrusion receiving handlers ---
  const handleAddExtrusionToQueue = () => {
    if (!extrusionForm.partNumber.trim()) {
      toast({ title: "Part # is required", variant: "destructive" });
      return;
    }
    if (!extrusionForm.locationId) {
      toast({ title: "Location is required", variant: "destructive" });
      return;
    }
    const qty = parseInt(extrusionForm.quantity);
    if (isNaN(qty) || qty <= 0) {
      toast({ title: "Quantity must be a positive number", variant: "destructive" });
      return;
    }

    const barcodeValue = generateExtrusionBarcode({
      poNumber: extrusionForm.poNumber,
      partNumber: extrusionForm.partNumber,
      color: extrusionForm.color,
      temper: extrusionForm.temper,
      manufacturer: extrusionForm.manufacturer,
      bundleNumber: extrusionForm.bundleNumber,
      length: extrusionForm.length,
    });

    const partId = [
      extrusionForm.partNumber.trim(),
      extrusionForm.color.trim(),
      extrusionForm.poNumber.trim(),
    ]
      .filter(Boolean)
      .join("_");

    const item: ReceivingItem = {
      partId,
      partName: extrusionForm.partNumber.trim(),
      category: "DRY_EXT",
      locationId: extrusionForm.locationId,
      quantity: qty,
      color: extrusionForm.color.trim() || undefined,
      brand: extrusionForm.manufacturer.trim() || undefined,
      sizeL: extrusionForm.length ? parseFloat(extrusionForm.length) : undefined,
      poNumber: extrusionForm.poNumber.trim() || undefined,
      temper: extrusionForm.temper.trim() || undefined,
      bundleNumber: extrusionForm.bundleNumber.trim() || undefined,
      receivingMode: "extrusion",
      barcodeValue,
    };

    setReceivingQueue([...receivingQueue, item]);
    setExtrusionForm((prev) => ({
      ...prev,
      partNumber: "",
      color: "",
      temper: "",
      bundleNumber: "",
      length: "",
      quantity: "",
    }));
    toast({ title: "Extrusion added to queue", variant: "success" });
  };

  const resetExtrusionForm = () => {
    setExtrusionForm({
      poNumber: "",
      partNumber: "",
      color: "",
      temper: "",
      manufacturer: "",
      bundleNumber: "",
      length: "",
      quantity: "",
      locationId: "",
    });
  };

  // --- Sheet goods receiving handlers ---
  const handleAddSheetToQueue = () => {
    if (!sheetForm.palletNumber.trim()) {
      toast({ title: "Pallet # is required", variant: "destructive" });
      return;
    }
    if (!sheetForm.locationId) {
      toast({ title: "Location is required", variant: "destructive" });
      return;
    }
    const qty = parseInt(sheetForm.sheets);
    if (isNaN(qty) || qty <= 0) {
      toast({ title: "# of Sheets must be a positive number", variant: "destructive" });
      return;
    }

    const barcodeValue = generateSheetGoodsBarcode({
      poNumber: sheetForm.poNumber,
      palletNumber: sheetForm.palletNumber,
      color: sheetForm.color,
      length: sheetForm.length,
      width: sheetForm.width,
      sheets: sheetForm.sheets,
    });

    const partId = [
      "SHEET",
      sheetForm.palletNumber.trim(),
      sheetForm.color.trim(),
      sheetForm.poNumber.trim(),
    ]
      .filter(Boolean)
      .join("_");

    const item: ReceivingItem = {
      partId,
      partName: `Sheet_${sheetForm.palletNumber.trim()}`,
      category: "ACM_SHT",
      locationId: sheetForm.locationId,
      quantity: qty,
      color: sheetForm.color.trim() || undefined,
      pallet: sheetForm.palletNumber.trim() || undefined,
      sizeL: sheetForm.length ? parseFloat(sheetForm.length) : undefined,
      sizeW: sheetForm.width ? parseFloat(sheetForm.width) : undefined,
      poNumber: sheetForm.poNumber.trim() || undefined,
      receivingMode: "sheet",
      barcodeValue,
    };

    setReceivingQueue([...receivingQueue, item]);
    setSheetForm((prev) => ({
      ...prev,
      palletNumber: "",
      color: "",
      length: "",
      width: "",
      sheets: "",
    }));
    toast({ title: "Sheet goods added to queue", variant: "success" });
  };

  const resetSheetForm = () => {
    setSheetForm({
      poNumber: "",
      palletNumber: "",
      color: "",
      length: "",
      width: "",
      sheets: "",
      locationId: "",
    });
  };

  /** Build barcode detail lines for display/print from a queue item */
  const getBarcodeDetails = (item: ReceivingItem): { label: string; value: string }[] => {
    if (item.receivingMode === "extrusion") {
      return [
        { label: "PO #", value: item.poNumber || "" },
        { label: "Part #", value: item.partName || "" },
        { label: "Color", value: item.color || "" },
        { label: "Temper", value: item.temper || "" },
        { label: "Mfg", value: item.brand || "" },
        { label: "Bundle #", value: item.bundleNumber || "" },
        { label: "Length", value: item.sizeL?.toString() || "" },
        { label: "Qty", value: item.quantity.toString() },
      ].filter((d) => d.value);
    }
    if (item.receivingMode === "sheet") {
      return [
        { label: "PO #", value: item.poNumber || "" },
        { label: "Pallet #", value: item.pallet || "" },
        { label: "Color", value: item.color || "" },
        { label: "Length", value: item.sizeL?.toString() || "" },
        { label: "Width", value: item.sizeW?.toString() || "" },
        { label: "Sheets", value: item.quantity.toString() },
      ].filter((d) => d.value);
    }
    return [];
  };

  /** Handle submit with barcode print for extrusion/sheet items */
  const handleSubmitReceivingWithBarcodes = async () => {
    if (receivingQueue.length === 0) {
      toast({ title: "Queue is empty", variant: "destructive" });
      return;
    }

    setSubmittingReceiving(true);
    try {
      const res = await fetch("/api/admin/receiving", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: receivingQueue }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Receiving failed");
      }

      if (data.errors && data.errors.length > 0) {
        toast({
          title: `Receiving complete with ${data.errors.length} error(s)`,
          description: data.errors.slice(0, 3).join("; ") + (data.errors.length > 3 ? "…" : ""),
          variant: "destructive",
        });
      } else {
        toast({
          title: "Receiving complete",
          description: `Created ${data.created} parts, updated ${data.updated} inventory records`,
          variant: "success",
        });
      }

      // Collect barcode items for batch printing
      const barcodePrintItems: BarcodePrintItem[] = receivingQueue
        .filter((item) => item.barcodeValue && item.receivingMode)
        .map((item) => ({
          value: item.barcodeValue!,
          type: item.receivingMode as "extrusion" | "sheet",
          details: getBarcodeDetails(item),
        }));

      if (barcodePrintItems.length > 0) {
        printBarcodeLabels(barcodePrintItems);
      }

      setReceivingQueue([]);
      resetReceivingForm();
      resetExtrusionForm();
      resetSheetForm();
    } catch (error) {
      toast({
        title: "Receiving failed",
        description: error instanceof Error ? error.message : "Failed to process receiving",
        variant: "destructive",
      });
    } finally {
      setSubmittingReceiving(false);
    }
  };

  const openEditPart = (part: PartData) => {
    setEditPartDialog({ open: true, part });
    setEditForm({
      partId: part.sku || "",
      partName: part.name || "",
      color: part.color || "",
      category: part.category || "",
      jobNumber: part.jobNumber || "",
      sizeW: part.width?.toString() || "",
      sizeL: part.length?.toString() || "",
      thickness: part.thickness?.toString() || "",
      brand: part.brand || "",
      pallet: part.pallet || "",
      unit: part.unit || "",
      profileImage: part.imageUrl || "",
    });
    fetchAvailableProfiles();
  };

  const fetchAvailableProfiles = async () => {
    try {
      const res = await fetch("/api/admin/profiles");
      if (res.ok) {
        const data = await res.json();
        setAvailableProfiles(data.profiles || []);
      }
    } catch {
      // silently fail
    }
  };

  const handleProfileUpload = async (
    file: File,
    target: "edit" | "create"
  ) => {
    setUploadingProfile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/profiles", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Upload failed");
      }
      const data = await res.json();
      await fetchAvailableProfiles();
      if (target === "edit") {
        setEditForm((f) => ({ ...f, profileImage: data.filename }));
      } else {
        setCreateForm((f) => ({ ...f, profileImage: data.filename }));
      }
      toast({ title: "Profile image uploaded", variant: "success" });
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Failed to upload image",
        variant: "destructive",
      });
    } finally {
      setUploadingProfile(false);
    }
  };

  const handleProfileUploadStandalone = async (file: File) => {
    setUploadingProfile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/profiles", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Upload failed");
      }
      await fetchAvailableProfiles();
      toast({ title: "Profile image uploaded", variant: "success" });
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Failed to upload image",
        variant: "destructive",
      });
    } finally {
      setUploadingProfile(false);
    }
  };

  const handleDeleteProfile = async (filename: string) => {
    try {
      const res = await fetch(`/api/admin/profiles?filename=${encodeURIComponent(filename)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Delete failed");
      }
      await fetchAvailableProfiles();
      toast({ title: "Profile image deleted", variant: "success" });
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Failed to delete image",
        variant: "destructive",
      });
    }
  };

  const handleSavePart = async () => {
    if (!editPartDialog.part) return;

    if (!editForm.partId.trim()) {
      toast({ title: "Part ID is required", variant: "destructive" });
      return;
    }
    if (!editForm.partName.trim()) {
      toast({ title: "Part name is required", variant: "destructive" });
      return;
    }

    setSavingPart(true);
    try {
      const res = await fetch(`/api/admin/parts/${editPartDialog.part.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save part");
      }

      toast({ title: "Part updated", variant: "success" });
      setEditPartDialog({ open: false, part: null });
      fetchParts(partsPagination?.page || 1);
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to save part",
        variant: "destructive",
      });
    } finally {
      setSavingPart(false);
    }
  };

  const handleDeletePart = async () => {
    if (!deletePartDialog.part) return;

    setDeletingPart(true);
    try {
      const res = await fetch(`/api/admin/parts/${deletePartDialog.part.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete part");
      }

      toast({ title: "Part deleted", variant: "success" });
      setDeletePartDialog({ open: false, part: null });
      fetchParts(partsPagination?.page || 1);
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to delete part",
        variant: "destructive",
      });
    } finally {
      setDeletingPart(false);
    }
  };

  const openCreatePart = () => {
    setCreatePartDialog(true);
    setCreateForm({
      partId: "",
      partName: "",
      color: "",
      category: "",
      jobNumber: "",
      sizeW: "",
      sizeL: "",
      thickness: "",
      brand: "",
      pallet: "",
      unit: "",
      profileImage: "",
    });
    fetchAvailableProfiles();
  };

  const handleCreatePart = async () => {
    if (!createForm.partId.trim()) {
      toast({ title: "Part ID is required", variant: "destructive" });
      return;
    }

    if (!createForm.partName.trim()) {
      toast({ title: "Part name is required", variant: "destructive" });
      return;
    }

    setSavingPart(true);
    try {
      const res = await fetch("/api/admin/parts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create part");
      }

      toast({ title: "Part created", variant: "success" });
      setCreatePartDialog(false);
      fetchParts(partsPagination?.page || 1);
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to create part",
        variant: "destructive",
      });
    } finally {
      setSavingPart(false);
    }
  };

  const openInventoryManager = async (part: PartData) => {
    setInventoryDialog({ open: true, part });
    setLoadingInventory(true);
    setAdjustmentForm({ locationId: "", deltaQty: "", note: "" });

    try {
      // Fetch part inventory details
      const [partRes, locationsRes] = await Promise.all([
        fetch(`/api/admin/parts/${part.id}`),
        fetch("/api/admin/locations"),
      ]);

      const partData = await partRes.json();
      const locationsData = await locationsRes.json();

      if (partData.inventory) {
        setInventoryData(partData.inventory);
      }

      if (locationsData.locations) {
        setLocations(locationsData.locations);
      }
    } catch (error) {
      console.error("Failed to fetch inventory data:", error);
      toast({
        title: "Error",
        description: "Failed to load inventory data",
        variant: "destructive",
      });
    } finally {
      setLoadingInventory(false);
    }
  };

  const handleInventoryAdjustment = async () => {
    if (!inventoryDialog.part) return;

    if (!adjustmentForm.locationId) {
      toast({ title: "Please select a location", variant: "destructive" });
      return;
    }

    const deltaQty = parseInt(adjustmentForm.deltaQty);
    if (isNaN(deltaQty) || deltaQty === 0) {
      toast({
        title: "Please enter a valid quantity adjustment (non-zero)",
        variant: "destructive",
      });
      return;
    }

    setAdjustingInventory(true);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partId: inventoryDialog.part.id,
          locationId: adjustmentForm.locationId,
          deltaQty,
          reason: "Admin adjustment",
          note: adjustmentForm.note || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to adjust inventory");
      }

      const result = await res.json();

      toast({
        title: "Inventory adjusted",
        description: `New quantity: ${result.newQty}`,
        variant: "success",
      });

      // Refresh inventory data
      const partRes = await fetch(`/api/admin/parts/${inventoryDialog.part.id}`);
      const partData = await partRes.json();
      if (partData.inventory) {
        setInventoryData(partData.inventory);
      }

      // Reset form
      setAdjustmentForm({ locationId: "", deltaQty: "", note: "" });
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to adjust inventory",
        variant: "destructive",
      });
    } finally {
      setAdjustingInventory(false);
    }
  };

  const openCreateUser = () => {
    setUserDialog({ open: true, mode: "create" });
    setUserName("");
    setUserPin("");
    setUserRole("user");
  };

  const openEditUser = (user: UserData) => {
    setUserDialog({ open: true, mode: "edit", user });
    setUserName(user.name);
    setUserPin("");
    setUserRole(user.role);
  };

  const handleSaveUser = async () => {
    if (!userName.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }

    if (userDialog?.mode === "create" && !userPin) {
      toast({ title: "PIN is required for new users", variant: "destructive" });
      return;
    }

    if (userPin && !/^\d{4}$/.test(userPin)) {
      toast({
        title: "PIN must be 4 digits",
        variant: "destructive",
      });
      return;
    }

    setSavingUser(true);

    try {
      const isCreate = userDialog?.mode === "create";
      const url = isCreate
        ? "/api/admin/users"
        : `/api/admin/users/${userDialog?.user?.id}`;
      const method = isCreate ? "POST" : "PATCH";

      const body: Record<string, string | boolean> = {
        name: userName.trim(),
        role: userRole,
      };

      if (userPin) {
        body.pin = userPin;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save user");
      }

      toast({
        title: isCreate ? "User created" : "User updated",
        variant: "success",
      });

      setUserDialog(null);
      fetchUsers();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to save user",
        variant: "destructive",
      });
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleActive = async (user: UserData) => {
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !user.isActive }),
      });

      if (!res.ok) {
        throw new Error("Failed to update user");
      }

      toast({
        title: user.isActive ? "User disabled" : "User enabled",
        variant: "success",
      });

      fetchUsers();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to update user",
        variant: "destructive",
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      !file.name.endsWith(".xlsx") &&
      !file.name.endsWith(".xls")
    ) {
      toast({
        title: "Invalid file type",
        description: "Please upload an Excel file (.xlsx or .xls)",
        variant: "destructive",
      });
      return;
    }

    setImporting(true);
    setImportResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("clearBeforeImport", String(clearBeforeImport));

      // Use Server Action (benefits from serverActions.bodySizeLimit: 10mb)
      const result = await importWorkbookAction(formData) as ImportResult;
      setImportResult(result);

      if (result.success) {
        toast({
          title: "Import complete",
          description: "Data has been imported successfully",
          variant: "success",
        });
      } else {
        toast({
          title: "Import failed",
          description: result.error || "Unknown error occurred",
          variant: "destructive",
        });
      }
    } catch (err) {
      toast({
        title: "Import error",
        description: err instanceof Error ? err.message : "Failed to import file",
        variant: "destructive",
      });
    } finally {
      setImporting(false);
      // Reset file input
      e.target.value = "";
    }
  };

  const handleStarterWorkbookImport = async () => {
    setImporting(true);
    setImportResult(null);

    try {
      const formData = new FormData();
      formData.append("useStarterWorkbook", "true");
      formData.append("clearBeforeImport", String(clearBeforeImport));

      const res = await fetch("/api/admin/import", {
        method: "POST",
        body: formData,
      });

      const result: ImportResult = await res.json();
      setImportResult(result);

      if (result.success) {
        toast({
          title: "Import complete",
          description: "Starter workbook imported successfully",
          variant: "success",
        });
      } else {
        toast({
          title: "Import failed",
          description: result.error || "Unknown error occurred",
          variant: "destructive",
        });
      }
    } catch (err) {
      toast({
        title: "Import error",
        description: err instanceof Error ? err.message : "Failed to import starter workbook",
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header with navigation dropdown */}
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">Admin Panel</h1>
        <span className="text-muted-foreground text-2xl font-light">/</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-2 text-sm font-medium">
              {(() => {
                const active = navItems.find((item) => item.id === activeSection);
                if (!active) return null;
                const Icon = active.icon;
                return (
                  <>
                    <Icon className="w-4 h-4" />
                    {active.label}
                    {active.badge !== undefined && active.badge > 0 && (
                      <span className="px-1.5 py-0.5 text-xs font-medium bg-primary/20 text-primary rounded-full">
                        {active.badge}
                      </span>
                    )}
                  </>
                );
              })()}
              <ChevronDown className="w-4 h-4 opacity-50" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {navItems.map((item) => (
              <DropdownMenuItem
                key={item.id}
                onClick={() => setActiveSection(item.id)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 cursor-pointer",
                  activeSection === item.id && "bg-accent"
                )}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 text-xs font-medium bg-primary/20 text-primary rounded-full">
                    {item.badge}
                  </span>
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div>
        {/* Main Content */}
        <main className="min-w-0">
          {/* Users Section */}
          {activeSection === "users" && (
            <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Manage Users</h2>
            <Button onClick={openCreateUser}>
              <Plus className="w-4 h-4 mr-2" />
              Add User
            </Button>
          </div>

          {loadingUsers ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-2">
              {users.map((user) => (
                <Card key={user.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            user.role === "admin"
                              ? "bg-primary/10 text-primary"
                              : "bg-muted"
                          }`}
                        >
                          {user.role === "admin" ? (
                            <Shield className="w-5 h-5" />
                          ) : (
                            <User className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <div className="font-medium flex items-center gap-2">
                            {user.name}
                            {!user.isActive && (
                              <span className="text-xs px-2 py-0.5 bg-muted rounded">
                                Disabled
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground capitalize">
                            {user.role}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditUser(user)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant={user.isActive ? "outline" : "default"}
                          size="sm"
                          onClick={() => handleToggleActive(user)}
                        >
                          {user.isActive ? "Disable" : "Enable"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
            </div>
          )}

          {/* Parts Section */}
          {activeSection === "parts" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <h2 className="text-lg font-semibold">Manage Parts</h2>
            <div className="flex gap-2 w-full sm:w-auto flex-wrap">
              <div className="relative flex-1 sm:flex-none">
                <label htmlFor="admin-parts-search" className="sr-only">Search parts</label>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="admin-parts-search"
                  placeholder="Search parts..."
                  value={partsSearch}
                  onChange={(e) => setPartsSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && fetchParts(1)}
                  className="pl-9 w-full sm:w-64"
                />
              </div>
              <label htmlFor="admin-parts-category" className="sr-only">Filter by category</label>
              <select
                id="admin-parts-category"
                value={partsCategory}
                onChange={(e) => {
                  setPartsCategory(e.target.value);
                  fetchParts(1, e.target.value);
                }}
                className="border rounded-md px-3 py-2 text-sm bg-background"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <Button onClick={() => fetchParts(1)} variant="outline" size="icon">
                <Search className="w-4 h-4" />
              </Button>
              <Button onClick={openCreatePart}>
                <Plus className="w-4 h-4 mr-2" />
                Add Part
              </Button>
            </div>
          </div>

          {loadingParts ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : (
            <>
              {partsPagination && (
                <p className="text-sm text-muted-foreground px-1">
                  {partsPagination.totalCount} part{partsPagination.totalCount !== 1 ? "s" : ""}{partsPagination.totalPages > 1 ? ` — page ${partsPagination.page} of ${partsPagination.totalPages}` : ""}
                </p>
              )}
              <div className="space-y-2">
                {parts.map((part) => {
                  // Look up the catalog entry to know which fields are fixed
                  const catalogEntry = getCatalogPart(part.name);

                  const strip = (v: string) => v.replace(/\s+/g, "");
                  const idSegments: string[] = [];
                  if (part.category) idSegments.push(strip(part.category));
                  if (part.name) idSegments.push(strip(part.name));
                  // Only include fields in the ID that the catalog specifies as fixed
                  if (catalogEntry?.brand && part.brand) idSegments.push(strip(part.brand));
                  if (catalogEntry?.thickness != null && part.thickness != null) idSegments.push(String(part.thickness));
                  if (catalogEntry?.color && part.color) idSegments.push(strip(part.color));
                  const formattedId = idSegments.join("_");

                  // Only show details that are fixed in the catalog (not "options" fields)
                  const details: string[] = [];
                  if (part.category) details.push(part.category);
                  if (catalogEntry?.brand && part.brand) details.push(part.brand);
                  if (catalogEntry?.thickness != null && part.thickness) details.push(`${part.thickness}mm`);
                  if (catalogEntry?.color && part.color) details.push(part.color);

                  const titleText = part.name || "";

                  return (
                  <Card key={part.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-4">
                        <PartImage partId={part.sku} profileImage={part.imageUrl} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <div className="font-bold truncate">
                              {titleText || part.sku}
                            </div>
                            {part.color && (
                              <span className="text-sm font-normal text-muted-foreground truncate">
                                {part.color}
                              </span>
                            )}
                            <span className="text-sm text-muted-foreground ml-auto">
                              Qty: {part.totalQty}
                            </span>
                          </div>
                          <div className="font-mono text-sm text-muted-foreground truncate mt-0.5">
                            {formattedId}
                          </div>
                          {details.length > 0 && (
                            <div className="text-sm text-muted-foreground mt-0.5 truncate">
                              {details.join(" • ")}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 ml-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openInventoryManager(part)}
                            title="Adjust Inventory"
                          >
                            <Warehouse className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditPart(part)}
                            title="Edit Part"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDeletePartDialog({ open: true, part })}
                            title="Delete Part"
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  );
                })}
                {parts.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    No parts found
                  </div>
                )}
              </div>

              {partsPagination && partsPagination.totalPages > 1 && (
                <div className="flex justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={partsPagination.page <= 1}
                    onClick={() => fetchParts(partsPagination.page - 1)}
                  >
                    Previous
                  </Button>
                  <span className="flex items-center px-3 text-sm">
                    Page {partsPagination.page} of {partsPagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={partsPagination.page >= partsPagination.totalPages}
                    onClick={() => fetchParts(partsPagination.page + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
            </div>
          )}

          {/* Import Section */}
          {activeSection === "import" && (
            <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="w-5 h-5" />
                Excel Import
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                Upload an Excel workbook to seed or update inventory data. The
                workbook should contain sheets for Parts, Locations, and
                inventory data.
              </p>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleStarterWorkbookImport}
                  disabled={importing}
                >
                  Import from /public/inventory-import-ready.xlsx
                </Button>
                <p className="text-xs text-muted-foreground self-center">
                  Reads the file directly from the server filesystem. Place your data file at{" "}
                  <code className="bg-muted px-1 rounded">/public/inventory-import-ready.xlsx</code>{" "}
                  to bypass the browser upload size limit.
                </p>
              </div>

              <div className="flex items-start gap-2">
                <input
                  type="checkbox"
                  id="clearBeforeImport"
                  checked={clearBeforeImport}
                  onChange={(e) => setClearBeforeImport(e.target.checked)}
                  className="mt-1"
                />
                <div>
                  <Label htmlFor="clearBeforeImport" className="cursor-pointer">
                    Clear existing data before import
                  </Label>
                  {clearBeforeImport && (
                    <p className="text-sm text-destructive mt-1">
                      <AlertCircle className="w-4 h-4 inline mr-1" />
                      Warning: This will delete ALL existing parts, locations, inventory, and move history before importing.
                    </p>
                  )}
                </div>
              </div>

              <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileUpload}
                  disabled={importing}
                  className="hidden"
                  id="file-upload"
                />
                <label htmlFor="file-upload" className="cursor-pointer">
                  {importing ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                      <span>Importing...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <Upload className="w-8 h-8 text-muted-foreground" />
                      <span className="text-lg font-medium">
                        Click to upload Excel file
                      </span>
                      <span className="text-sm text-muted-foreground">
                        .xlsx or .xls
                      </span>
                    </div>
                  )}
                </label>
              </div>

              {importResult && (
                <Card className={importResult.success ? "border-success" : "border-destructive"}>
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-2 mb-3">
                      {importResult.success ? (
                        <Check className="w-5 h-5 text-success" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-destructive" />
                      )}
                      <span className="font-medium">
                        {importResult.success ? "Import Successful" : "Import Failed"}
                      </span>
                    </div>

                    {importResult.report && (
                      <div className="space-y-2 text-sm">
                        {importResult.report.cleared && (
                          <div className="text-muted-foreground">
                            Existing data was cleared before import.
                          </div>
                        )}
                        <div>
                          <strong>Parts:</strong>{" "}
                          {importResult.report.parts.created} created,{" "}
                          {importResult.report.parts.updated} updated
                          {importResult.report.parts.errors.length > 0 && (
                            <span className="text-destructive">
                              {" "}
                              ({importResult.report.parts.errors.length} errors)
                            </span>
                          )}
                        </div>
                        <div>
                          <strong>Locations:</strong>{" "}
                          {importResult.report.locations.created} created,{" "}
                          {importResult.report.locations.updated} updated
                          {importResult.report.locations.errors.length > 0 && (
                            <span className="text-destructive">
                              {" "}
                              ({importResult.report.locations.errors.length} errors)
                            </span>
                          )}
                        </div>
                        <div>
                          <strong>Inventory:</strong>{" "}
                          {importResult.report.inventory.created} created,{" "}
                          {importResult.report.inventory.updated} updated
                          {importResult.report.inventory.errors.length > 0 && (
                            <span className="text-destructive">
                              {" "}
                              ({importResult.report.inventory.errors.length} errors)
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {importResult.error && (
                      <p className="text-destructive">{importResult.error}</p>
                    )}
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>
            </div>
          )}

          {/* Export Section */}
          {activeSection === "export" && (
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Download className="w-5 h-5" />
                    Export Data
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-muted-foreground">
                    Download all inventory data as an Excel file. This includes parts, locations, and current inventory quantities.
                  </p>

                  <Button
                    onClick={async () => {
                      try {
                        toast({
                          title: "Exporting...",
                          description: "Preparing your data for download",
                        });

                        const response = await fetch("/api/admin/export");

                        if (!response.ok) {
                          const error = await response.json();
                          throw new Error(error.error || "Export failed");
                        }

                        const blob = await response.blob();
                        const url = window.URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `inventory-export-${new Date().toISOString().split("T")[0]}.xlsx`;
                        document.body.appendChild(a);
                        a.click();
                        window.URL.revokeObjectURL(url);
                        document.body.removeChild(a);

                        toast({
                          title: "Export successful",
                          description: "Your data has been downloaded",
                        });
                      } catch (error) {
                        toast({
                          title: "Export failed",
                          description: error instanceof Error ? error.message : "Failed to export data",
                          variant: "destructive",
                        });
                      }
                    }}
                    className="w-full"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download Excel File
                  </Button>

                  <div className="text-sm text-muted-foreground space-y-2">
                    <p className="font-medium">The export includes:</p>
                    <ul className="list-disc list-inside space-y-1 ml-2">
                      <li>Parts sheet: All parts with their details (ID, name, color, category, dimensions, etc.)</li>
                      <li>Locations sheet: All storage locations with type and zone</li>
                      <li>Inventory sheets by category: Extrusion, ACM, SPL, HPL, Rivet, and Misc (re-importable format)</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Quarterly Inventory Section */}
          {activeSection === "quarterly" && <QuarterlyInventorySection />}

          {/* Notifications Section */}
          {activeSection === "notifications" && (
            <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Notifications</h2>
            {unreadCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleMarkAllRead}
                disabled={markingAllRead}
              >
                {markingAllRead ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <CheckCheck className="w-4 h-4 mr-2" />
                )}
                Mark all read
              </Button>
            )}
          </div>

          {loadingNotifications ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : notifications.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No notifications yet</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {notifications.map((notification) => (
                <Card
                  key={notification.id}
                  className={`cursor-pointer transition-colors hover:bg-muted/50 ${
                    !notification.isRead ? "border-primary/50 bg-primary/5" : ""
                  }`}
                  onClick={() => openNotificationDetail(notification.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-1 ${
                          notification.type === "problem_report"
                            ? "text-amber-500"
                            : notification.isRead
                            ? "text-muted-foreground"
                            : "text-primary"
                        }`}
                      >
                        {notification.type === "problem_report" ? (
                          <AlertTriangle className="w-5 h-5" />
                        ) : notification.isRead ? (
                          <MailOpen className="w-5 h-5" />
                        ) : (
                          <Mail className="w-5 h-5" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-medium ${
                              !notification.isRead ? "text-foreground" : ""
                            }`}
                          >
                            {notification.title}
                          </span>
                          {notification.emailSentAt && (
                            <span className="text-xs text-muted-foreground">
                              (Email sent)
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {notification.summary}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {new Date(notification.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
            </div>
          )}

          {/* Routing Section */}
          {activeSection === "routing" && (
            <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Material Routing & Movement</h2>
            <Button onClick={openTransferDialog}>
              <ArrowRight className="w-4 h-4 mr-2" />
              Transfer Material
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="w-5 h-5" />
                Move History
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingMoves ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : moves.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No moves found
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="border-b">
                        <tr className="text-left">
                          <th className="pb-2 pr-4">Date & Time</th>
                          <th className="pb-2 pr-4">Part</th>
                          <th className="pb-2 pr-4">Color</th>
                          <th className="pb-2 pr-4">Job Number</th>
                          <th className="pb-2 pr-4">Size</th>
                          <th className="pb-2 pr-4">Location</th>
                          <th className="pb-2 pr-4">Qty</th>
                          <th className="pb-2 pr-4">User</th>
                          <th className="pb-2 pr-4">Reason</th>
                          <th className="pb-2">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...moves].sort((a, b) => {
                          const locationOrder = (locationId: string) => {
                            const id = locationId.toLowerCase();
                            if (id.includes("tent")) return 0;
                            if (id.includes("row")) return 1;
                            if (id.includes("rack")) return 2;
                            if (id.includes("ground")) return 3;
                            if (id.includes("lot")) return 4;
                            if (id.includes("yard")) return 5;
                            if (id.includes("shipping") || id.includes("ship")) return 6;
                            if (id.includes("receiving") || id.includes("rec")) return 7;
                            if (id.includes("shop")) return 8;
                            if (id.includes("rivet")) return 9;
                            return 10;
                          };
                          const orderA = locationOrder(a.location.code);
                          const orderB = locationOrder(b.location.code);
                          if (orderA !== orderB) return orderA - orderB;
                          return a.location.code.localeCompare(b.location.code);
                        }).map((move) => (
                          <tr key={move.id} className="border-b last:border-0">
                            <td className="py-3 pr-4">
                              <div className="text-xs">
                                {new Date(move.movedAt).toLocaleDateString()}
                                <br />
                                {new Date(move.movedAt).toLocaleTimeString()}
                              </div>
                            </td>
                            <td className="py-3 pr-4">
                              <div className="font-medium truncate max-w-[150px]">{move.part.name}</div>
                            </td>
                            <td className="py-3 pr-4">
                              <div className="text-sm">{move.part.color || "-"}</div>
                            </td>
                            <td className="py-3 pr-4">
                              <div className="text-sm">{move.part.jobNumber || "-"}</div>
                            </td>
                            <td className="py-3 pr-4">
                              <div className="text-sm">
                                {move.part.width && move.part.length
                                  ? `${move.part.width} x ${move.part.length}`
                                  : move.part.width || move.part.length || "-"}
                              </div>
                            </td>
                            <td className="py-3 pr-4">
                              <div className="font-medium">{move.location.code}</div>
                              {move.location.type && (
                                <div className="text-xs text-muted-foreground">
                                  {move.location.type}
                                </div>
                              )}
                            </td>
                            <td className="py-3 pr-4">
                              <span
                                className={`font-medium ${
                                  move.quantityChange > 0 ? "text-success" : "text-destructive"
                                }`}
                              >
                                {move.quantityChange > 0 ? "+" : ""}
                                {move.quantityChange}
                              </span>
                            </td>
                            <td className="py-3 pr-4">
                              <div>{move.user.name}</div>
                              <div className="text-xs text-muted-foreground">{move.user.role}</div>
                            </td>
                            <td className="py-3 pr-4">
                              <div className="text-xs">
                                {move.reason || "-"}
                                {move.note && (
                                  <div className="text-muted-foreground mt-0.5">
                                    {move.note}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="py-3">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleUndoMove(move.id)}
                                title="Undo this move"
                              >
                                <Undo2 className="w-3 h-3" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
            </div>
          )}

          {/* Receiving Section */}
          {activeSection === "receiving" && (
            <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Receiving Inventory</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Receiving Mode Toggle */}
              <div>
                <Label className="mb-2 block">Receiving Mode</Label>
                <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
                  {([
                    { value: "standard", label: "Standard" },
                    { value: "extrusion", label: "Extrusions" },
                    { value: "sheet", label: "Sheet Goods" },
                  ] as const).map((mode) => (
                    <button
                      key={mode.value}
                      onClick={() => {
                        setReceivingMode(mode.value);
                        if (mode.value === "standard" || mode.value === "extrusion" || mode.value === "sheet") {
                          fetchReceivingLocations();
                        }
                      }}
                      className={cn(
                        "px-4 py-1.5 text-sm font-medium rounded-md transition-colors",
                        receivingMode === mode.value
                          ? "bg-background shadow-sm text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ===== EXTRUSION RECEIVING FORM ===== */}
              {receivingMode === "extrusion" && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <Label htmlFor="extPo">PO # *</Label>
                      <Input
                        id="extPo"
                        value={extrusionForm.poNumber}
                        onChange={(e) => setExtrusionForm({ ...extrusionForm, poNumber: e.target.value })}
                        placeholder="Purchase Order #"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="extPart">Part # *</Label>
                      <Input
                        id="extPart"
                        value={extrusionForm.partNumber}
                        onChange={(e) => setExtrusionForm({ ...extrusionForm, partNumber: e.target.value })}
                        placeholder="Part number"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="extColor">Color</Label>
                      <AutocompleteInput
                        id="extColor"
                        field="color"
                        value={extrusionForm.color}
                        onChange={(v) => setExtrusionForm({ ...extrusionForm, color: v })}
                        placeholder="Color"
                        hint="e.g. Black, Mill, Bronze"
                      />
                    </div>
                    <div>
                      <Label htmlFor="extTemper">Temper</Label>
                      <Input
                        id="extTemper"
                        value={extrusionForm.temper}
                        onChange={(e) => setExtrusionForm({ ...extrusionForm, temper: e.target.value })}
                        placeholder="e.g. T5, T6"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="extMfg">Manufacturer</Label>
                      <Input
                        id="extMfg"
                        value={extrusionForm.manufacturer}
                        onChange={(e) => setExtrusionForm({ ...extrusionForm, manufacturer: e.target.value })}
                        placeholder="Manufacturer name"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="extBundle">Mfg Bundle #</Label>
                      <Input
                        id="extBundle"
                        value={extrusionForm.bundleNumber}
                        onChange={(e) => setExtrusionForm({ ...extrusionForm, bundleNumber: e.target.value })}
                        placeholder="Bundle number"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="extLength">Length</Label>
                      <Input
                        id="extLength"
                        type="number"
                        step="0.01"
                        value={extrusionForm.length}
                        onChange={(e) => setExtrusionForm({ ...extrusionForm, length: e.target.value })}
                        placeholder="Length"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="extQty">Quantity *</Label>
                      <Input
                        id="extQty"
                        type="number"
                        min="1"
                        value={extrusionForm.quantity}
                        onChange={(e) => setExtrusionForm({ ...extrusionForm, quantity: e.target.value })}
                        placeholder="Qty"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="extLocation">Location *</Label>
                      <select
                        id="extLocation"
                        value={extrusionForm.locationId}
                        onChange={(e) => setExtrusionForm({ ...extrusionForm, locationId: e.target.value })}
                        className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                        disabled={loadingReceivingLocations}
                      >
                        <option value="">Select location...</option>
                        {receivingLocations
                          .filter((loc) => {
                            const allowed = CATEGORY_LOCATION_TYPES["DRY_EXT"];
                            if (!allowed) return true;
                            const locType = (loc.type ?? "").toLowerCase();
                            const locZone = (loc.zone ?? "").toLowerCase();
                            return allowed.some(
                              (t) => t.toLowerCase() === locType || t.toLowerCase() === locZone
                            );
                          })
                          .map((loc) => (
                            <option key={loc.id} value={loc.locationId}>
                              {loc.locationId} {loc.zone ? `(${loc.zone})` : ""}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={resetExtrusionForm}>Clear</Button>
                    <Button onClick={handleAddExtrusionToQueue}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add to Queue
                    </Button>
                  </div>
                </>
              )}

              {/* ===== SHEET GOODS RECEIVING FORM ===== */}
              {receivingMode === "sheet" && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <Label htmlFor="sheetPo">PO #</Label>
                      <Input
                        id="sheetPo"
                        value={sheetForm.poNumber}
                        onChange={(e) => setSheetForm({ ...sheetForm, poNumber: e.target.value })}
                        placeholder="Purchase Order #"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="sheetPallet">Pallet # *</Label>
                      <Input
                        id="sheetPallet"
                        value={sheetForm.palletNumber}
                        onChange={(e) => setSheetForm({ ...sheetForm, palletNumber: e.target.value })}
                        placeholder="Pallet number"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="sheetColor">Color</Label>
                      <AutocompleteInput
                        id="sheetColor"
                        field="color"
                        value={sheetForm.color}
                        onChange={(v) => setSheetForm({ ...sheetForm, color: v })}
                        placeholder="Color"
                        hint="e.g. White, Red, Blue"
                      />
                    </div>
                    <div>
                      <Label htmlFor="sheetLength">Length</Label>
                      <Input
                        id="sheetLength"
                        type="number"
                        step="0.01"
                        value={sheetForm.length}
                        onChange={(e) => setSheetForm({ ...sheetForm, length: e.target.value })}
                        placeholder="Length"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="sheetWidth">Width</Label>
                      <Input
                        id="sheetWidth"
                        type="number"
                        step="0.01"
                        value={sheetForm.width}
                        onChange={(e) => setSheetForm({ ...sheetForm, width: e.target.value })}
                        placeholder="Width"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="sheetSheets"># Of Sheets *</Label>
                      <Input
                        id="sheetSheets"
                        type="number"
                        min="1"
                        value={sheetForm.sheets}
                        onChange={(e) => setSheetForm({ ...sheetForm, sheets: e.target.value })}
                        placeholder="Number of sheets"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="sheetLocation">Location *</Label>
                      <select
                        id="sheetLocation"
                        value={sheetForm.locationId}
                        onChange={(e) => setSheetForm({ ...sheetForm, locationId: e.target.value })}
                        className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                        disabled={loadingReceivingLocations}
                      >
                        <option value="">Select location...</option>
                        {receivingLocations
                          .filter((loc) => {
                            const allowed = CATEGORY_LOCATION_TYPES["ACM_SHT"];
                            if (!allowed) return true;
                            const locType = (loc.type ?? "").toLowerCase();
                            const locZone = (loc.zone ?? "").toLowerCase();
                            return allowed.some(
                              (t) => t.toLowerCase() === locType || t.toLowerCase() === locZone
                            );
                          })
                          .map((loc) => (
                            <option key={loc.id} value={loc.locationId}>
                              {loc.locationId} {loc.zone ? `(${loc.zone})` : ""}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={resetSheetForm}>Clear</Button>
                    <Button onClick={handleAddSheetToQueue}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add to Queue
                    </Button>
                  </div>
                </>
              )}

              {/* ===== STANDARD RECEIVING FORM (existing) ===== */}
              {receivingMode === "standard" && (
              <>
              {/* Category Selection */}
              <div>
                <Label htmlFor="receivingCategory">Category</Label>
                <select
                  id="receivingCategory"
                  value={receivingCategory}
                  onChange={(e) => {
                    const cat = e.target.value;
                    setReceivingCategory(cat);
                    resetReceivingForm();
                    if (isExtrusionCategory(cat)) {
                      setLoadingExtrusionProfiles(true);
                      fetch("/api/autocomplete?field=partName&limit=200")
                        .then((r) => r.json())
                        .then((data) => setExtrusionProfiles(data.values || []))
                        .catch(() => setExtrusionProfiles([]))
                        .finally(() => setLoadingExtrusionProfiles(false));
                      fetchAvailableProfiles();
                    }
                  }}
                  className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                >
                  <option value="">Select a category...</option>
                  {CATEGORY_GROUPS.map((grp) => (
                    <optgroup key={grp.group} label={grp.group}>
                      {grp.categories.map((cat) => (
                        <option key={cat.value} value={cat.value}>
                          {cat.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              {receivingCategory && (
                <>
                  {/* Common Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="relative">
                      <Label htmlFor="receivingPartId">Part ID *</Label>
                      {getCategoryDef(receivingCategory)?.autoGenerateId ? (
                        <>
                          <Input
                            id="receivingPartId"
                            value={receivingForm.partId}
                            readOnly
                            placeholder="Auto-Generated"
                            className="mt-1 bg-muted text-muted-foreground cursor-default"
                          />
                          <p className="text-xs text-muted-foreground mt-1">Auto-Generated</p>
                        </>
                      ) : (
                        <>
                          <Input
                            id="receivingPartId"
                            value={receivingForm.partId}
                            onChange={(e) => {
                              setReceivingForm({ ...receivingForm, partId: e.target.value });
                              setShowPartSuggestions(true);
                              debouncedSearchParts(e.target.value);
                            }}
                            onFocus={() => receivingForm.partId.length >= 2 && setShowPartSuggestions(true)}
                            onBlur={() => setTimeout(() => setShowPartSuggestions(false), 200)}
                            placeholder="Type to search or enter new"
                            className="mt-1"
                            autoComplete="off"
                          />
                          <p className="text-xs text-muted-foreground mt-1">Enter Part ID</p>
                        </>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="receivingPartName">Part Name *</Label>
                      <select
                        id="receivingPartName"
                        value={receivingForm.partName}
                        onChange={(e) => {
                          const partName = e.target.value;
                          // Look up catalog entry for this part + category to auto-populate fixed fields
                          const catalogEntry = CATALOG_PARTS.find(
                            (cp) => cp.partName === partName && cp.category === receivingCategory
                          );
                          setReceivingForm((prev) => ({
                            ...prev,
                            partName,
                            ...(catalogEntry?.color ? { color: catalogEntry.color } : { color: "" }),
                            ...(catalogEntry?.brand ? { brand: catalogEntry.brand } : {}),
                            ...(catalogEntry?.thickness != null ? { thickness: String(catalogEntry.thickness) } : {}),
                          }));
                        }}
                        className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                        disabled={!receivingCategory}
                      >
                        <option value="">{receivingCategory ? "Select a part..." : "Select a category first"}</option>
                        {receivingCategory && CATALOG_PARTS
                          .filter((cp) => cp.category === receivingCategory)
                          .map((cp) => (
                            <option key={cp.partName} value={cp.partName}>
                              {cp.partName}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <Label htmlFor="receivingLocation">Location *</Label>
                      <select
                        id="receivingLocation"
                        value={receivingForm.locationId}
                        onChange={(e) => setReceivingForm({ ...receivingForm, locationId: e.target.value })}
                        className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                        disabled={loadingReceivingLocations}
                      >
                        <option value="">Select location...</option>
                        {receivingLocations
                          .filter((loc) => {
                            const allowed = CATEGORY_LOCATION_TYPES[receivingCategory];
                            if (!allowed) return true;
                            const locType = (loc.type ?? "").toLowerCase();
                            const locZone = (loc.zone ?? "").toLowerCase();
                            return allowed.some(
                              (t) => t.toLowerCase() === locType || t.toLowerCase() === locZone
                            );
                          })
                          .map((loc) => (
                            <option key={loc.id} value={loc.locationId}>
                              {loc.locationId} {loc.zone ? `(${loc.zone})` : ""}
                            </option>
                          ))}
                      </select>
                      <p className="text-xs text-muted-foreground mt-1">Storage location for received items</p>
                    </div>
                    <div>
                      <Label htmlFor="receivingQty">Quantity *</Label>
                      <Input
                        id="receivingQty"
                        type="number"
                        min="1"
                        value={receivingForm.quantity}
                        onChange={(e) => setReceivingForm({ ...receivingForm, quantity: e.target.value })}
                        placeholder="Enter quantity"
                        className="mt-1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">e.g. 10, 25, 100</p>
                    </div>
                  </div>

                  {/* Dynamic category-specific fields */}
                  {(() => {
                    const catDef = getCategoryDef(receivingCategory);
                    if (!catDef) return null;
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Color field */}
                        {catDef.showColor && (
                          <div>
                            <Label htmlFor="receivingColor">Color{isExtrusionCategory(receivingCategory) ? " *" : ""}</Label>
                            {catDef.colorOptions ? (
                              <>
                                <select
                                  id="receivingColor"
                                  value={receivingForm.color}
                                  onChange={(e) => setReceivingForm({ ...receivingForm, color: e.target.value })}
                                  className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                                >
                                  <option value="">Select color...</option>
                                  {catDef.colorOptions.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                  ))}
                                </select>
                                <p className="text-xs text-muted-foreground mt-1">{catDef.colorOptions.join(", ")}</p>
                              </>
                            ) : (
                              <AutocompleteInput
                                id="receivingColor"
                                field="color"
                                value={receivingForm.color}
                                onChange={(v) => setReceivingForm({ ...receivingForm, color: v })}
                                placeholder="Color"
                                hint="e.g. Light Copper, White"
                              />
                            )}
                          </div>
                        )}

                        {/* Brand field */}
                        {catDef.showBrand && (
                          <div>
                            <Label htmlFor="receivingBrand">Brand</Label>
                            {catDef.brandOptions ? (
                              <>
                                <select
                                  id="receivingBrand"
                                  value={receivingForm.brand}
                                  onChange={(e) => setReceivingForm({ ...receivingForm, brand: e.target.value })}
                                  className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                                >
                                  <option value="">Select brand...</option>
                                  {catDef.brandOptions.map((b) => (
                                    <option key={b} value={b}>{b}</option>
                                  ))}
                                </select>
                                <p className="text-xs text-muted-foreground mt-1">{catDef.brandOptions.join(", ")}</p>
                              </>
                            ) : (
                              <AutocompleteInput
                                id="receivingBrand"
                                field="brand"
                                value={receivingForm.brand}
                                onChange={(v) => setReceivingForm({ ...receivingForm, brand: v })}
                                placeholder="Brand"
                                hint="e.g. Alpolic, Alucobond"
                              />
                            )}
                          </div>
                        )}

                        {/* Job Number field */}
                        {catDef.showJobNumber && (
                          <div>
                            <Label htmlFor="receivingJobNumber">Job Number</Label>
                            <AutocompleteInput
                              id="receivingJobNumber"
                              field="jobNumber"
                              value={receivingForm.jobNumber}
                              onChange={(v) => setReceivingForm({ ...receivingForm, jobNumber: v })}
                              placeholder="Job #"
                              hint="e.g. 23012"
                            />
                          </div>
                        )}

                        {/* Dimensions */}
                        {catDef.showDimensions && (
                          <>
                            <div>
                              <Label htmlFor="receivingSizeW2">Width</Label>
                              <Input
                                id="receivingSizeW2"
                                type="number"
                                step="0.01"
                                value={receivingForm.sizeW}
                                onChange={(e) => setReceivingForm({ ...receivingForm, sizeW: e.target.value })}
                                placeholder="Width"
                                className="mt-1"
                              />
                              <p className="text-xs text-muted-foreground mt-1">e.g. 50</p>
                            </div>
                            <div>
                              <Label htmlFor="receivingSizeL2">Length</Label>
                              <Input
                                id="receivingSizeL2"
                                type="number"
                                step="0.01"
                                value={receivingForm.sizeL}
                                onChange={(e) => setReceivingForm({ ...receivingForm, sizeL: e.target.value })}
                                placeholder="Length"
                                className="mt-1"
                              />
                              <p className="text-xs text-muted-foreground mt-1">e.g. 120</p>
                            </div>
                          </>
                        )}

                        {/* Thickness field */}
                        {catDef.showThickness && (
                          <div>
                            <Label htmlFor="receivingThickness2">Thickness (mm)</Label>
                            {catDef.thicknessOptions ? (
                              <>
                                <select
                                  id="receivingThickness2"
                                  value={receivingForm.thickness}
                                  onChange={(e) => setReceivingForm({ ...receivingForm, thickness: e.target.value })}
                                  className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                                >
                                  <option value="">Select thickness...</option>
                                  {catDef.thicknessOptions.map((t) => (
                                    <option key={t} value={t}>{t}mm</option>
                                  ))}
                                </select>
                                <p className="text-xs text-muted-foreground mt-1">{catDef.thicknessOptions.map((t) => `${t}mm`).join(", ")}</p>
                              </>
                            ) : (
                              <>
                                <Input
                                  id="receivingThickness2"
                                  type="number"
                                  step="0.01"
                                  value={receivingForm.thickness}
                                  onChange={(e) => setReceivingForm({ ...receivingForm, thickness: e.target.value })}
                                  placeholder="Thickness"
                                  className="mt-1"
                                />
                                <p className="text-xs text-muted-foreground mt-1">e.g. 4, 10</p>
                              </>
                            )}
                          </div>
                        )}

                        {/* Length dropdown for extrusions */}
                        {catDef.showLength && (
                          <div>
                            <Label htmlFor="receivingLength">Length</Label>
                            {catDef.lengthOptions ? (
                              <>
                                <select
                                  id="receivingLength"
                                  value={receivingForm.extrusionLength}
                                  onChange={(e) => setReceivingForm({ ...receivingForm, extrusionLength: e.target.value })}
                                  className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                                >
                                  <option value="">Select length...</option>
                                  {catDef.lengthOptions.map((l) => (
                                    <option key={l} value={l}>{l}</option>
                                  ))}
                                </select>
                                <p className="text-xs text-muted-foreground mt-1">{catDef.lengthOptions.join(", ")}</p>
                              </>
                            ) : (
                              <>
                                <Input
                                  id="receivingLength"
                                  type="text"
                                  value={receivingForm.extrusionLength}
                                  onChange={(e) => setReceivingForm({ ...receivingForm, extrusionLength: e.target.value })}
                                  placeholder="Length"
                                  className="mt-1"
                                />
                              </>
                            )}
                          </div>
                        )}

                        {/* Profile Image for extrusions */}
                        {isExtrusionCategory(receivingCategory) && (
                          <div>
                            <Label htmlFor="receivingProfileImage">Profile Image</Label>
                            <select
                              id="receivingProfileImage"
                              value={receivingForm.profileImage}
                              onChange={(e) => setReceivingForm({ ...receivingForm, profileImage: e.target.value })}
                              className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                            >
                              <option value="">Select profile image...</option>
                              {availableProfiles
                                .filter((img) => {
                                  const prefix = getExtrusionImagePrefix(receivingCategory);
                                  if (prefix === "") return true;
                                  const basename = img.split("/").pop() || img;
                                  return basename.toUpperCase().startsWith(prefix);
                                })
                                .map((img) => (
                                  <option key={img} value={img}>{(img.split("/").pop() || img).replace(/\.[^.]+$/, "")}</option>
                                ))}
                            </select>
                            <p className="text-xs text-muted-foreground mt-1">Image from /public matching this extrusion type</p>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Action Buttons */}
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setBulkPasteDialog(true)}>
                      <ClipboardPaste className="w-4 h-4 mr-2" />
                      Bulk Paste
                    </Button>
                    {receivingQueue.length > 0 && (
                      <Button variant="outline" onClick={duplicateLastEntry}>
                        <Copy className="w-4 h-4 mr-2" />
                        Duplicate Last
                      </Button>
                    )}
                    <Button onClick={handleAddToQueue}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add to Queue
                    </Button>
                  </div>
                </>
              )}
              </>
              )}

              {/* Queue Display — shared by all modes */}
              {receivingQueue.length > 0 && (
                <div className="border-t pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-medium">Queue ({receivingQueue.length} items)</h3>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={handleClearQueue}>
                        Clear
                      </Button>
                      {receivingQueue.some((i) => i.barcodeValue) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const items: BarcodePrintItem[] = receivingQueue
                              .filter((i) => i.barcodeValue && i.receivingMode)
                              .map((i) => ({
                                value: i.barcodeValue!,
                                type: i.receivingMode as "extrusion" | "sheet",
                                details: getBarcodeDetails(i),
                              }));
                            if (items.length > 0) printBarcodeLabels(items);
                          }}
                        >
                          <Printer className="w-4 h-4 mr-2" />
                          Print All Labels
                        </Button>
                      )}
                      <Button
                        onClick={
                          receivingQueue.some((i) => i.barcodeValue)
                            ? handleSubmitReceivingWithBarcodes
                            : handleSubmitReceiving
                        }
                        disabled={submittingReceiving}
                      >
                        {submittingReceiving ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Submitting...
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4 mr-2" />
                            Submit All
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left p-2">Part ID</th>
                          <th className="text-left p-2">Part Name</th>
                          <th className="text-left p-2">Category</th>
                          <th className="text-left p-2">Location</th>
                          <th className="text-right p-2">Qty</th>
                          <th className="text-left p-2">Details</th>
                          <th className="p-2"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {receivingQueue.map((item, index) => (
                          <tr key={index} className="border-b">
                            <td className="p-2 font-mono text-xs">{item.partId}</td>
                            <td className="p-2">{item.partName}</td>
                            <td className="p-2">
                              {item.receivingMode === "extrusion" ? "Extrusion" :
                               item.receivingMode === "sheet" ? "Sheet" :
                               item.category}
                            </td>
                            <td className="p-2">{item.locationId}</td>
                            <td className="p-2 text-right">{item.quantity}</td>
                            <td className="p-2 text-muted-foreground text-xs">
                              {item.color && `Color: ${item.color} `}
                              {item.poNumber && `PO: ${item.poNumber} `}
                              {item.temper && `Temper: ${item.temper} `}
                              {item.brand && `Mfg: ${item.brand} `}
                              {item.bundleNumber && `Bundle: ${item.bundleNumber} `}
                              {item.jobNumber && `Job: ${item.jobNumber} `}
                              {item.pallet && `Pallet: ${item.pallet} `}
                              {item.sizeW && `W: ${item.sizeW} `}
                              {item.sizeL && `L: ${item.sizeL} `}
                            </td>
                            <td className="p-2">
                              <div className="flex items-center gap-1">
                                {item.barcodeValue && item.receivingMode && (
                                  <PrintBarcodeButton
                                    barcodeValue={item.barcodeValue}
                                    type={item.receivingMode as "extrusion" | "sheet"}
                                    details={getBarcodeDetails(item)}
                                  />
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRemoveFromQueue(index)}
                                >
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
            </div>
          )}

          {/* Profiles Section */}
          {activeSection === "profiles" && (() => {
            const filteredProfiles = profileColorFilter === "all"
              ? availableProfiles
              : availableProfiles.filter((f) => {
                  const parts = f.split("/");
                  return parts.length >= 2 && parts[1] === profileColorFilter;
                });
            const colorFolders = Array.from(
              new Set(
                availableProfiles
                  .map((f) => f.split("/")[1])
                  .filter(Boolean)
              )
            ).sort();
            return (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Extrusion Profile Images</h2>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">{filteredProfiles.length} images</span>
                  <input
                    id="profiles-file-upload"
                    ref={profilesFileInputRef}
                    type="file"
                    accept="image/*"
                    aria-label="Upload profile image"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleProfileUploadStandalone(file);
                      e.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={uploadingProfile}
                    onClick={() => profilesFileInputRef.current?.click()}
                  >
                    {uploadingProfile ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4 mr-2" />
                    )}
                    Upload Image
                  </Button>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <p className="text-sm text-muted-foreground flex-1">
                  Profile images are displayed in search results, part detail pages, and the receiving form.
                  Upload PNG, JPG, GIF, WebP, or SVG files. Filenames should match the extrusion part name
                  (e.g. <span className="font-mono">PERR.png</span> for part PERR).
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <Filter className="w-4 h-4 text-muted-foreground" />
                  <select
                    value={profileColorFilter}
                    onChange={(e) => setProfileColorFilter(e.target.value)}
                    className="text-sm border rounded-md px-2 py-1.5 bg-background"
                  >
                    <option value="all">All Colors</option>
                    {colorFolders.map((color) => (
                      <option key={color} value={color}>
                        {color.charAt(0).toUpperCase() + color.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredProfiles.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center text-muted-foreground">
                    <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-40" />
                    {availableProfiles.length === 0 ? (
                      <>
                        <p>No profile images uploaded yet.</p>
                        <p className="text-sm mt-1">Upload an image using the button above.</p>
                      </>
                    ) : (
                      <p>No profile images match the selected color filter.</p>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
                  {filteredProfiles.map((filename) => {
                    const displayName = filename.split("/").pop()?.replace(/\.[^.]+$/, "") || filename;
                    return (
                    <Card key={filename} className="relative group overflow-hidden">
                      <CardContent className="p-2 flex flex-col items-center gap-1">
                        <ProfileImagePreview
                          src={`/${filename}`}
                          alt={displayName}
                          thumbnailClassName="w-full aspect-square bg-white rounded border overflow-hidden flex items-center justify-center"
                          imageClassName="w-full h-full object-contain"
                        />
                        <span className="text-[10px] text-muted-foreground text-center truncate w-full leading-tight" title={displayName}>
                          {displayName}
                        </span>
                        <button
                          type="button"
                          title={`Delete ${displayName}`}
                          onClick={() => {
                            if (confirm(`Delete profile image "${displayName}"? Parts using this image will no longer show it.`)) {
                              handleDeleteProfile(filename);
                            }
                          }}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-destructive text-destructive-foreground items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity flex"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </CardContent>
                    </Card>
                    );
                  })}
                </div>
              )}
            </div>
            );
          })()}

          {activeSection === "settings" && (
            <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Application Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="autoLock">Auto-lock timeout (minutes)</Label>
                <Input
                  id="autoLock"
                  type="number"
                  defaultValue={15}
                  min={1}
                  max={60}
                  className="w-32 mt-1"
                />
                <p className="text-sm text-muted-foreground mt-1">
                  Screen will lock after this many minutes of inactivity
                </p>
              </div>
            </CardContent>
          </Card>
            </div>
          )}
        </main>
      </div>

      {/* User Dialog */}
      <Dialog
        open={userDialog?.open ?? false}
        onOpenChange={(open) => !open && setUserDialog(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {userDialog?.mode === "create" ? "Create User" : "Edit User"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="userName">Name</Label>
              <Input
                id="userName"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Enter name"
              />
              <p className="text-xs text-muted-foreground mt-1">e.g. John Smith</p>
            </div>

            <div>
              <Label htmlFor="userPin">
                PIN {userDialog?.mode === "edit" && "(leave empty to keep current)"}
              </Label>
              <Input
                id="userPin"
                type="password"
                value={userPin}
                onChange={(e) => setUserPin(e.target.value)}
                placeholder="4 digits"
                maxLength={4}
              />
              <p className="text-xs text-muted-foreground mt-1">4 digit numeric code, e.g. 1234</p>
            </div>

            <div>
              <Label>Role</Label>
              <div className="flex gap-2 mt-2">
                <Button
                  type="button"
                  variant={userRole === "user" ? "default" : "outline"}
                  onClick={() => setUserRole("user")}
                >
                  <User className="w-4 h-4 mr-2" />
                  User
                </Button>
                <Button
                  type="button"
                  variant={userRole === "admin" ? "default" : "outline"}
                  onClick={() => setUserRole("admin")}
                >
                  <Shield className="w-4 h-4 mr-2" />
                  Admin
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setUserDialog(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveUser} disabled={savingUser}>
              {savingUser && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Part Dialog */}
      <Dialog
        open={editPartDialog.open}
        onOpenChange={(open) => !open && setEditPartDialog({ open: false, part: null })}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Part</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            {/* Basic Info */}
            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">Basic Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="editPartId">Part ID *</Label>
                  <Input
                    id="editPartId"
                    value={editForm.partId}
                    onChange={(e) => setEditForm({ ...editForm, partId: e.target.value })}
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">e.g. ACM-100, EXT-001</p>
                </div>
                <div>
                  <Label htmlFor="editPartName">Part Name *</Label>
                  <Input
                    id="editPartName"
                    value={editForm.partName}
                    onChange={(e) => setEditForm({ ...editForm, partName: e.target.value })}
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">e.g. Aluminum Channel 4&quot;</p>
                </div>
                <div>
                  <Label htmlFor="editColor">Color</Label>
                  {(() => {
                    const catDef = getCategoryDef(editForm.category);
                    if (catDef?.colorOptions) {
                      return (
                        <>
                          <select
                            id="editColor"
                            value={editForm.color}
                            onChange={(e) => setEditForm({ ...editForm, color: e.target.value })}
                            className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                          >
                            <option value="">Select color...</option>
                            {catDef.colorOptions.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                          <p className="text-xs text-muted-foreground mt-1">{catDef.colorOptions.join(", ")}</p>
                        </>
                      );
                    }
                    return (
                      <AutocompleteInput
                        id="editColor"
                        field="color"
                        value={editForm.color}
                        onChange={(v) => setEditForm({ ...editForm, color: v })}
                        hint="e.g. White, Bronze, Mill Finish"
                      />
                    );
                  })()}
                </div>
                <div>
                  <Label htmlFor="editCategory">Category</Label>
                  <select
                    id="editCategory"
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                  >
                    <option value="">Select category...</option>
                    {CATEGORY_GROUPS.map((grp) => (
                      <optgroup key={grp.group} label={grp.group}>
                        {grp.categories.map((cat) => (
                          <option key={cat.value} value={cat.value}>
                            {cat.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground mt-1">Select the part category</p>
                </div>
              </div>
            </div>

            {/* Dimensions */}
            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">Dimensions</h3>
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="editSizeW">Width</Label>
                  <Input
                    id="editSizeW"
                    type="number"
                    step="any"
                    value={editForm.sizeW}
                    onChange={(e) => setEditForm({ ...editForm, sizeW: e.target.value })}
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">e.g. 48.0</p>
                </div>
                <div>
                  <Label htmlFor="editSizeL">Length</Label>
                  <Input
                    id="editSizeL"
                    type="number"
                    step="any"
                    value={editForm.sizeL}
                    onChange={(e) => setEditForm({ ...editForm, sizeL: e.target.value })}
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">e.g. 96.0</p>
                </div>
                <div>
                  <Label htmlFor="editThickness">Thickness</Label>
                  {(() => {
                    const catDef = getCategoryDef(editForm.category);
                    if (catDef?.thicknessOptions) {
                      return (
                        <>
                          <select
                            id="editThickness"
                            value={editForm.thickness}
                            onChange={(e) => setEditForm({ ...editForm, thickness: e.target.value })}
                            className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                          >
                            <option value="">Select thickness...</option>
                            {catDef.thicknessOptions.map((t) => (
                              <option key={t} value={t}>{t}mm</option>
                            ))}
                          </select>
                          <p className="text-xs text-muted-foreground mt-1">{catDef.thicknessOptions.map((t) => `${t}mm`).join(", ")}</p>
                        </>
                      );
                    }
                    return (
                      <>
                        <Input
                          id="editThickness"
                          type="number"
                          step="any"
                          value={editForm.thickness}
                          onChange={(e) => setEditForm({ ...editForm, thickness: e.target.value })}
                          className="mt-1"
                        />
                        <p className="text-xs text-muted-foreground mt-1">e.g. 4, 10</p>
                      </>
                    );
                  })()}
                </div>
                <div>
                  <Label htmlFor="editUnit">Unit</Label>
                  <AutocompleteInput
                    id="editUnit"
                    field="unit"
                    value={editForm.unit}
                    onChange={(v) => setEditForm({ ...editForm, unit: v })}
                    hint="e.g. box, each, roll, bag"
                  />
                </div>
              </div>
            </div>

            {/* Other */}
            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">Other</h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="editJobNumber">Job Number</Label>
                  <AutocompleteInput
                    id="editJobNumber"
                    field="jobNumber"
                    value={editForm.jobNumber}
                    onChange={(v) => setEditForm({ ...editForm, jobNumber: v })}
                    hint="e.g. 23012"
                  />
                </div>
                <div>
                  <Label htmlFor="editBrand">Brand</Label>
                  {(() => {
                    const catDef = getCategoryDef(editForm.category);
                    if (catDef?.brandOptions) {
                      return (
                        <>
                          <select
                            id="editBrand"
                            value={editForm.brand}
                            onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })}
                            className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                          >
                            <option value="">Select brand...</option>
                            {catDef.brandOptions.map((b) => (
                              <option key={b} value={b}>{b}</option>
                            ))}
                          </select>
                          <p className="text-xs text-muted-foreground mt-1">{catDef.brandOptions.join(", ")}</p>
                        </>
                      );
                    }
                    return (
                      <AutocompleteInput
                        id="editBrand"
                        field="brand"
                        value={editForm.brand}
                        onChange={(v) => setEditForm({ ...editForm, brand: v })}
                        hint="e.g. Alpolic, Alucobond"
                      />
                    );
                  })()}
                </div>
                <div>
                  <Label htmlFor="editPallet">Pallet</Label>
                  <AutocompleteInput
                    id="editPallet"
                    field="pallet"
                    value={editForm.pallet}
                    onChange={(v) => setEditForm({ ...editForm, pallet: v })}
                    hint="e.g. PLT-A1, PLT-B2"
                  />
                </div>
              </div>
            </div>

            {/* Profile Image */}
            <ProfileImagePicker
              value={editForm.profileImage}
              profiles={availableProfiles}
              uploading={uploadingProfile}
              onChange={(v) => setEditForm({ ...editForm, profileImage: v })}
              onUpload={(file) => handleProfileUpload(file, "edit")}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditPartDialog({ open: false, part: null })}>
              Cancel
            </Button>
            <Button onClick={handleSavePart} disabled={savingPart}>
              {savingPart && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Part Confirmation Dialog */}
      <Dialog
        open={deletePartDialog.open}
        onOpenChange={(open) => !open && setDeletePartDialog({ open: false, part: null })}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Part</DialogTitle>
          </DialogHeader>

          <div className="py-4">
            <p>
              Are you sure you want to delete part{" "}
              <strong>{deletePartDialog.part?.sku}</strong>?
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              This will also delete all inventory records and move history for this part.
              This action cannot be undone.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletePartDialog({ open: false, part: null })}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeletePart} disabled={deletingPart}>
              {deletingPart && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Notification Detail Dialog */}
      <Dialog
        open={notificationDialog.open}
        onOpenChange={(open) => {
          if (!open) {
            setNotificationDialog({ open: false, notification: null });
            setEditingJobNumber(null);
          }
        }}
      >
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {notificationDialog.notification?.title || "Loading..."}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto py-4">
            {loadingNotificationDetail ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : notificationDialog.notification ? (
              <div className="space-y-6">
                {notificationDialog.notification.type === "problem_report" ? (
                  // Problem Report Display
                  (() => {
                    const reportData = notificationDialog.notification.data as ProblemReportData;
                    return (
                      <div className="space-y-4">
                        <div className="flex items-center gap-3 p-4 bg-amber-50 rounded-lg border border-amber-200">
                          <AlertTriangle className="w-6 h-6 text-amber-500 flex-shrink-0" />
                          <div>
                            <div className="font-medium text-amber-800">Problem Report</div>
                            <div className="text-sm text-amber-700">
                              Submitted on {new Date(reportData.reportedAt).toLocaleString()}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center gap-2 bg-muted px-3 py-2 rounded-lg">
                            <User className="w-4 h-4" />
                            <span className="font-medium">{reportData.userName}</span>
                            <span className="text-xs px-2 py-0.5 bg-background rounded capitalize">
                              {reportData.userRole}
                            </span>
                          </div>

                          <div className="border rounded-lg p-4">
                            <div className="text-sm font-medium text-muted-foreground mb-2">
                              Message
                            </div>
                            <p className="whitespace-pre-wrap">{reportData.message}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  // Daily Summary Display (existing code)
                  <>
                    {/* Summary Stats */}
                    {(() => {
                      const moves = notificationDialog.notification.data as NotificationMoveData[];
                      return (
                        <>
                          <div className="grid grid-cols-3 gap-4">
                            <div className="text-center p-4 bg-destructive/10 rounded-lg">
                              <div className="text-2xl font-bold text-destructive">
                                {moves.filter((m) => m.quantityChange < 0).length}
                              </div>
                              <div className="text-sm text-muted-foreground">Pulls</div>
                            </div>
                            <div className="text-center p-4 bg-success/10 rounded-lg">
                              <div className="text-2xl font-bold text-success">
                                {moves.filter((m) => m.quantityChange > 0).length}
                              </div>
                              <div className="text-sm text-muted-foreground">Returns</div>
                            </div>
                            <div className="text-center p-4 bg-muted rounded-lg">
                              <div className="text-2xl font-bold">{moves.length}</div>
                              <div className="text-sm text-muted-foreground">Total Moves</div>
                            </div>
                          </div>

                          {/* Moves grouped by user */}
                          {(() => {
                            const movesByUser: Record<string, NotificationMoveData[]> = {};
                            for (const move of moves) {
                              if (!movesByUser[move.userName]) {
                                movesByUser[move.userName] = [];
                              }
                              movesByUser[move.userName].push(move);
                            }

                            return Object.entries(movesByUser).map(([userName, userMoves]) => (
                              <div key={userName} className="space-y-2">
                                <div className="flex items-center gap-2 bg-muted px-3 py-2 rounded-t-lg">
                                  <User className="w-4 h-4" />
                                  <span className="font-medium">{userName}</span>
                                  <span className="text-sm text-muted-foreground">
                                    ({userMoves.length} move{userMoves.length !== 1 ? "s" : ""})
                                  </span>
                                </div>
                                <div className="border rounded-b-lg overflow-hidden">
                                  <table className="w-full text-sm">
                                    <thead className="bg-muted/50">
                                      <tr>
                                        <th className="px-3 py-2 text-left font-medium">Time</th>
                                        <th className="px-3 py-2 text-left font-medium">Action</th>
                                        <th className="px-3 py-2 text-left font-medium">Qty</th>
                                        <th className="px-3 py-2 text-left font-medium">Part</th>
                                        <th className="px-3 py-2 text-left font-medium">Location</th>
                                        <th className="px-3 py-2 text-left font-medium">Job #</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {userMoves.map((move, idx) => (
                                        <tr key={idx} className="border-t">
                                          <td className="px-3 py-2">
                                            {new Date(move.movedAt).toLocaleTimeString("en-US", {
                                              hour: "numeric",
                                              minute: "2-digit",
                                              hour12: true,
                                            })}
                                          </td>
                                          <td className="px-3 py-2">
                                            <span
                                              className={`px-2 py-0.5 rounded text-xs font-medium ${
                                                move.quantityChange < 0
                                                  ? "bg-destructive/10 text-destructive"
                                                  : "bg-success/10 text-success"
                                              }`}
                                            >
                                              {move.quantityChange < 0 ? "Pull" : "Return"}
                                            </span>
                                          </td>
                                          <td className="px-3 py-2 font-medium">
                                            {Math.abs(move.quantityChange)}
                                          </td>
                                          <td className="px-3 py-2">
                                            <div className="font-medium">{move.sku}</div>
                                            <div className="text-muted-foreground text-xs truncate max-w-[200px]">
                                              {move.name}
                                            </div>
                                          </td>
                                          <td className="px-3 py-2">{move.code}</td>
                                          <td className="px-3 py-2">
                                            {move.moveId && editingJobNumber?.moveId === move.moveId ? (
                                              <div className="flex items-center gap-1">
                                                <Input
                                                  className="h-7 w-24 text-xs"
                                                  value={editingJobNumber.value}
                                                  onChange={(e) =>
                                                    setEditingJobNumber({ moveId: move.moveId!, value: e.target.value })
                                                  }
                                                  onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                      handleSaveJobNumber(move.moveId!, editingJobNumber.value);
                                                    } else if (e.key === "Escape") {
                                                      setEditingJobNumber(null);
                                                    }
                                                  }}
                                                  disabled={savingJobNumber}
                                                  autoFocus
                                                />
                                                <Button
                                                  variant="ghost"
                                                  size="icon"
                                                  className="h-6 w-6"
                                                  onClick={() => handleSaveJobNumber(move.moveId!, editingJobNumber.value)}
                                                  disabled={savingJobNumber}
                                                >
                                                  {savingJobNumber ? (
                                                    <Loader2 className="w-3 h-3 animate-spin" />
                                                  ) : (
                                                    <Check className="w-3 h-3" />
                                                  )}
                                                </Button>
                                                <Button
                                                  variant="ghost"
                                                  size="icon"
                                                  className="h-6 w-6"
                                                  onClick={() => setEditingJobNumber(null)}
                                                  disabled={savingJobNumber}
                                                >
                                                  <X className="w-3 h-3" />
                                                </Button>
                                              </div>
                                            ) : (
                                              <button
                                                type="button"
                                                className="text-left hover:bg-muted/50 rounded px-1 py-0.5 -mx-1 min-w-[60px] cursor-pointer"
                                                onClick={() => {
                                                  if (move.moveId) {
                                                    setEditingJobNumber({
                                                      moveId: move.moveId,
                                                      value: move.jobNumber || "",
                                                    });
                                                  }
                                                }}
                                                title={move.moveId ? "Click to edit job number" : "Job number editing not available for older entries"}
                                              >
                                                {move.jobNumber ? (
                                                  <span className="text-xs font-medium">{move.jobNumber}</span>
                                                ) : (
                                                  <span className="text-xs text-muted-foreground italic">
                                                    {move.moveId ? "Add job #" : "-"}
                                                  </span>
                                                )}
                                              </button>
                                            )}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            ));
                          })()}

                          {moves.length === 0 && (
                            <div className="text-center py-8 text-muted-foreground">
                              No inventory moves for this day.
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </>
                )}
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setNotificationDialog({ open: false, notification: null })
              }
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Part Dialog */}
      <Dialog
        open={createPartDialog}
        onOpenChange={(open) => !open && setCreatePartDialog(false)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Part</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            {/* Basic Info */}
            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">Basic Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="createPartId">Part ID *</Label>
                  <Input
                    id="createPartId"
                    value={createForm.partId}
                    onChange={(e) => setCreateForm({ ...createForm, partId: e.target.value })}
                    placeholder="e.g., PART-001"
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">e.g. EXT-001, ACM-100, RVT-050</p>
                </div>
                <div>
                  <Label htmlFor="createPartName">Part Name *</Label>
                  <Input
                    id="createPartName"
                    value={createForm.partName}
                    onChange={(e) => setCreateForm({ ...createForm, partName: e.target.value })}
                    placeholder="e.g., Widget A"
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">e.g. Aluminum Channel 4&quot;</p>
                </div>
                <div>
                  <Label htmlFor="createColor">Color</Label>
                  {(() => {
                    const catDef = getCategoryDef(createForm.category);
                    if (catDef?.colorOptions) {
                      return (
                        <>
                          <select
                            id="createColor"
                            value={createForm.color}
                            onChange={(e) => setCreateForm({ ...createForm, color: e.target.value })}
                            className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                          >
                            <option value="">Select color...</option>
                            {catDef.colorOptions.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                          <p className="text-xs text-muted-foreground mt-1">{catDef.colorOptions.join(", ")}</p>
                        </>
                      );
                    }
                    return (
                      <AutocompleteInput
                        id="createColor"
                        field="color"
                        value={createForm.color}
                        onChange={(v) => setCreateForm({ ...createForm, color: v })}
                        hint="e.g. White, Bronze, Mill Finish"
                      />
                    );
                  })()}
                </div>
                <div>
                  <Label htmlFor="createCategory">Category</Label>
                  <select
                    id="createCategory"
                    value={createForm.category}
                    onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
                    className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                  >
                    <option value="">Select category...</option>
                    {CATEGORY_GROUPS.map((grp) => (
                      <optgroup key={grp.group} label={grp.group}>
                        {grp.categories.map((cat) => (
                          <option key={cat.value} value={cat.value}>
                            {cat.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground mt-1">Select the part category</p>
                </div>
              </div>
            </div>

            {/* Dimensions */}
            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">Dimensions</h3>
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="createSizeW">Width</Label>
                  <Input
                    id="createSizeW"
                    type="number"
                    step="any"
                    value={createForm.sizeW}
                    onChange={(e) => setCreateForm({ ...createForm, sizeW: e.target.value })}
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">e.g. 48.0</p>
                </div>
                <div>
                  <Label htmlFor="createSizeL">Length</Label>
                  <Input
                    id="createSizeL"
                    type="number"
                    step="any"
                    value={createForm.sizeL}
                    onChange={(e) => setCreateForm({ ...createForm, sizeL: e.target.value })}
                    className="mt-1"
                  />
                  <p className="text-xs text-muted-foreground mt-1">e.g. 96.0</p>
                </div>
                <div>
                  <Label htmlFor="createThickness">Thickness</Label>
                  {(() => {
                    const catDef = getCategoryDef(createForm.category);
                    if (catDef?.thicknessOptions) {
                      return (
                        <>
                          <select
                            id="createThickness"
                            value={createForm.thickness}
                            onChange={(e) => setCreateForm({ ...createForm, thickness: e.target.value })}
                            className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                          >
                            <option value="">Select thickness...</option>
                            {catDef.thicknessOptions.map((t) => (
                              <option key={t} value={t}>{t}mm</option>
                            ))}
                          </select>
                          <p className="text-xs text-muted-foreground mt-1">{catDef.thicknessOptions.map((t) => `${t}mm`).join(", ")}</p>
                        </>
                      );
                    }
                    return (
                      <>
                        <Input
                          id="createThickness"
                          type="number"
                          step="any"
                          value={createForm.thickness}
                          onChange={(e) => setCreateForm({ ...createForm, thickness: e.target.value })}
                          className="mt-1"
                        />
                        <p className="text-xs text-muted-foreground mt-1">e.g. 4, 10</p>
                      </>
                    );
                  })()}
                </div>
                <div>
                  <Label htmlFor="createUnit">Unit</Label>
                  <AutocompleteInput
                    id="createUnit"
                    field="unit"
                    value={createForm.unit}
                    onChange={(v) => setCreateForm({ ...createForm, unit: v })}
                    hint="e.g. box, each, roll, bag"
                  />
                </div>
              </div>
            </div>

            {/* Other */}
            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">Other</h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="createJobNumber">Job Number</Label>
                  <AutocompleteInput
                    id="createJobNumber"
                    field="jobNumber"
                    value={createForm.jobNumber}
                    onChange={(v) => setCreateForm({ ...createForm, jobNumber: v })}
                    hint="e.g. 23012"
                  />
                </div>
                <div>
                  <Label htmlFor="createBrand">Brand</Label>
                  {(() => {
                    const catDef = getCategoryDef(createForm.category);
                    if (catDef?.brandOptions) {
                      return (
                        <>
                          <select
                            id="createBrand"
                            value={createForm.brand}
                            onChange={(e) => setCreateForm({ ...createForm, brand: e.target.value })}
                            className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
                          >
                            <option value="">Select brand...</option>
                            {catDef.brandOptions.map((b) => (
                              <option key={b} value={b}>{b}</option>
                            ))}
                          </select>
                          <p className="text-xs text-muted-foreground mt-1">{catDef.brandOptions.join(", ")}</p>
                        </>
                      );
                    }
                    return (
                      <AutocompleteInput
                        id="createBrand"
                        field="brand"
                        value={createForm.brand}
                        onChange={(v) => setCreateForm({ ...createForm, brand: v })}
                        hint="e.g. Alpolic, Alucobond"
                      />
                    );
                  })()}
                </div>
                <div>
                  <Label htmlFor="createPallet">Pallet</Label>
                  <AutocompleteInput
                    id="createPallet"
                    field="pallet"
                    value={createForm.pallet}
                    onChange={(v) => setCreateForm({ ...createForm, pallet: v })}
                    hint="e.g. PLT-A1, PLT-B2"
                  />
                </div>
              </div>
            </div>

            {/* Profile Image */}
            <ProfileImagePicker
              value={createForm.profileImage}
              profiles={availableProfiles}
              uploading={uploadingProfile}
              onChange={(v) => setCreateForm({ ...createForm, profileImage: v })}
              onUpload={(file) => handleProfileUpload(file, "create")}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreatePartDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreatePart} disabled={savingPart}>
              {savingPart && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inventory Management Dialog */}
      <Dialog
        open={inventoryDialog.open}
        onOpenChange={(open) => !open && setInventoryDialog({ open: false, part: null })}
      >
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>
              Manage Inventory: {inventoryDialog.part?.sku}
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              {inventoryDialog.part?.name}
            </p>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto py-4 space-y-6">
            {loadingInventory ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : (
              <>
                {/* Current Inventory */}
                <div className="space-y-2">
                  <h3 className="font-medium">Current Inventory by Location</h3>
                  {inventoryData.length > 0 ? (
                    <div className="border rounded-lg overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-muted">
                          <tr>
                            <th className="px-4 py-2 text-left font-medium">Location</th>
                            <th className="px-4 py-2 text-left font-medium">Type</th>
                            <th className="px-4 py-2 text-left font-medium">Zone</th>
                            <th className="px-4 py-2 text-right font-medium">Quantity</th>
                          </tr>
                        </thead>
                        <tbody>
                          {inventoryData.map((inv, idx) => (
                            <tr key={idx} className="border-t">
                              <td className="px-4 py-2 font-medium">{inv.locationId}</td>
                              <td className="px-4 py-2">{inv.locationType || "-"}</td>
                              <td className="px-4 py-2">{inv.zone || "-"}</td>
                              <td className="px-4 py-2 text-right font-medium">{inv.qty}</td>
                            </tr>
                          ))}
                          <tr className="border-t bg-muted/50 font-bold">
                            <td colSpan={3} className="px-4 py-2 text-right">Total:</td>
                            <td className="px-4 py-2 text-right">
                              {inventoryData.reduce((sum, inv) => sum + inv.qty, 0)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground py-4 text-center border rounded-lg">
                      No inventory found for this part
                    </p>
                  )}
                </div>

                {/* Adjustment Form */}
                <div className="space-y-4 border rounded-lg p-4 bg-muted/20">
                  <h3 className="font-medium">Adjust Inventory</h3>

                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <Label htmlFor="adjustLocation">Location *</Label>
                      <select
                        id="adjustLocation"
                        value={adjustmentForm.locationId}
                        onChange={(e) =>
                          setAdjustmentForm({ ...adjustmentForm, locationId: e.target.value })
                        }
                        className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                      >
                        <option value="">Select location...</option>
                        {locations.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.locationId} {loc.type && `- ${loc.type}`} {loc.zone && `(${loc.zone})`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <Label htmlFor="adjustQty">Quantity Adjustment *</Label>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const current = parseInt(adjustmentForm.deltaQty) || 0;
                            setAdjustmentForm({ ...adjustmentForm, deltaQty: String(current - 1) });
                          }}
                        >
                          <MinusCircle className="w-4 h-4" />
                        </Button>
                        <Input
                          id="adjustQty"
                          type="number"
                          value={adjustmentForm.deltaQty}
                          onChange={(e) =>
                            setAdjustmentForm({ ...adjustmentForm, deltaQty: e.target.value })
                          }
                          placeholder="e.g., 10 or -5"
                          className="flex-1"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const current = parseInt(adjustmentForm.deltaQty) || 0;
                            setAdjustmentForm({ ...adjustmentForm, deltaQty: String(current + 1) });
                          }}
                        >
                          <PlusCircle className="w-4 h-4" />
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Use positive numbers to add, negative to subtract
                      </p>
                    </div>

                    <div>
                      <Label htmlFor="adjustNote">Note (optional)</Label>
                      <Input
                        id="adjustNote"
                        value={adjustmentForm.note}
                        onChange={(e) =>
                          setAdjustmentForm({ ...adjustmentForm, note: e.target.value })
                        }
                        placeholder="Reason for adjustment"
                      />
                      <p className="text-xs text-muted-foreground mt-1">e.g. Physical count correction, Damaged items</p>
                    </div>

                    <Button
                      onClick={handleInventoryAdjustment}
                      disabled={adjustingInventory}
                      className="w-full"
                    >
                      {adjustingInventory && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Apply Adjustment
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setInventoryDialog({ open: false, part: null })}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Material Dialog */}
      <Dialog open={transferDialog} onOpenChange={setTransferDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer Material Between Locations</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="transferPart">Part ID *</Label>
              <Input
                id="transferPart"
                value={transferForm.partId}
                onChange={(e) => setTransferForm({ ...transferForm, partId: e.target.value })}
                placeholder="Enter part UUID"
              />
              <p className="text-xs text-muted-foreground mt-1">Internal UUID of the part</p>
            </div>

            <div>
              <Label htmlFor="fromLocation">From Location *</Label>
              <select
                id="fromLocation"
                value={transferForm.fromLocationId}
                onChange={(e) =>
                  setTransferForm({ ...transferForm, fromLocationId: e.target.value })
                }
                className="w-full border rounded-md px-3 py-2 text-sm bg-background"
              >
                <option value="">Select source location...</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.locationId} {loc.type && `- ${loc.type}`} {loc.zone && `(${loc.zone})`}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1">Where the material is currently stored</p>
            </div>

            <div>
              <Label htmlFor="toLocation">To Location *</Label>
              <select
                id="toLocation"
                value={transferForm.toLocationId}
                onChange={(e) =>
                  setTransferForm({ ...transferForm, toLocationId: e.target.value })
                }
                className="w-full border rounded-md px-3 py-2 text-sm bg-background"
              >
                <option value="">Select destination location...</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.locationId} {loc.type && `- ${loc.type}`} {loc.zone && `(${loc.zone})`}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1">Where the material will be moved to</p>
            </div>

            <div>
              <Label htmlFor="transferQty">Quantity *</Label>
              <Input
                id="transferQty"
                type="number"
                min="1"
                value={transferForm.qty}
                onChange={(e) => setTransferForm({ ...transferForm, qty: e.target.value })}
                placeholder="Enter quantity"
              />
              <p className="text-xs text-muted-foreground mt-1">e.g. 5, 10, 25</p>
            </div>

            <div>
              <Label htmlFor="transferNote">Note (optional)</Label>
              <Input
                id="transferNote"
                value={transferForm.note}
                onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })}
                placeholder="Reason for transfer"
              />
              <p className="text-xs text-muted-foreground mt-1">e.g. Relocating for job setup</p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleTransfer} disabled={transferring}>
              {transferring && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Transfer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Paste Dialog */}
      <Dialog open={bulkPasteDialog} onOpenChange={setBulkPasteDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Bulk Paste from Spreadsheet</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Paste tab-separated data from Excel. Columns: Part ID, Part Name, Location, Quantity,
              [Color, Job#, Width, Length, Thickness, Brand, Unit, Pallet]
            </p>
            <label htmlFor="bulk-paste-data" className="sr-only">Paste spreadsheet data</label>
            <textarea
              id="bulk-paste-data"
              className="w-full h-40 p-3 border rounded-xl font-mono text-sm bg-background resize-none"
              placeholder="Paste data here..."
              value={bulkPasteText}
              onChange={(e) => {
                setBulkPasteText(e.target.value);
                if (e.target.value.trim()) {
                  parseBulkPaste(e.target.value);
                } else {
                  setBulkPastePreview(null);
                }
              }}
            />
            {bulkPastePreview && (
              <div className="space-y-2">
                {bulkPastePreview.errors.length > 0 && (
                  <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
                    {bulkPastePreview.errors.map((err, i) => <div key={i}>{err}</div>)}
                  </div>
                )}
                <div className="text-sm font-medium">
                  {bulkPastePreview.valid.length} valid item{bulkPastePreview.valid.length !== 1 ? "s" : ""} ready to add
                  {receivingCategory && <span className="text-muted-foreground"> (category: {receivingCategory})</span>}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setBulkPasteDialog(false);
              setBulkPasteText("");
              setBulkPastePreview(null);
            }}>
              Cancel
            </Button>
            <Button
              onClick={handleBulkAdd}
              disabled={!bulkPastePreview || bulkPastePreview.valid.length === 0}
            >
              Add {bulkPastePreview?.valid.length || 0} Items
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
