"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Lock, User, Settings, Search, Menu, Bell } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

interface CurrentUser {
  id: string;
  name: string;
  role: "admin" | "user";
}

export function AppHeader() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const autoLockSeconds = 900; // 15 minutes
  const router = useRouter();
  const lastActivityRef = useRef(Date.now());

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.user) setUser(data.user);
      })
      .catch(() => {});
  }, []);

  // Fetch unread notification count for admins
  useEffect(() => {
    if (user?.role !== "admin") return;
    fetch("/api/admin/notifications?countOnly=true")
      .then((res) => res.json())
      .then((data) => {
        if (typeof data.unread === "number") setUnreadCount(data.unread);
      })
      .catch(() => {});
  }, [user]);

  const resetIdle = useCallback(() => {
    lastActivityRef.current = Date.now();
    setIdleSeconds(0);
  }, []);

  useEffect(() => {
    const events = ["mousedown", "keydown", "touchstart", "scroll"];
    events.forEach((event) => {
      window.addEventListener(event, resetIdle, { passive: true });
    });
    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, resetIdle);
      });
    };
  }, [resetIdle]);

  const handleLock = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/lock");
    router.refresh();
  }, [router]);

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      setIdleSeconds(elapsed);

      if (elapsed >= autoLockSeconds) {
        handleLock();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [autoLockSeconds, handleLock]);

  const remainingSeconds = Math.max(0, autoLockSeconds - idleSeconds);
  const showWarning = remainingSeconds <= 30 && remainingSeconds > 0;

  return (
    <header className="sticky top-0 z-50 bg-card border-b">
      <div className="mx-auto px-6 py-4 max-w-5xl">
        <div className="flex items-center justify-between">
          <div>
            <h1
              className="text-xl font-semibold text-foreground cursor-pointer"
              onClick={() => router.push("/kiosk")}
            >
              Inventory
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {showWarning && (
              <span className="text-sm text-warning font-medium">
                Lock in {remainingSeconds}s
              </span>
            )}

            {user?.role === "admin" && unreadCount > 0 && (
              <button
                onClick={() => router.push("/admin?tab=notifications")}
                className="relative rounded-full border border-border p-2.5 text-muted-foreground transition-all hover:border-border-strong hover:text-foreground"
              >
                <Bell className="h-5 w-5" />
                <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              </button>
            )}

            <ThemeToggle />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon">
                  <Menu className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {user && (
                  <>
                    <div className="px-2 py-1.5 text-sm font-medium flex items-center gap-2">
                      <User className="h-4 w-4" />
                      {user.name}
                    </div>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem onClick={() => router.push("/kiosk")}>
                  <Search className="h-4 w-4 mr-2" />
                  Search
                </DropdownMenuItem>
                {user?.role === "admin" && (
                  <DropdownMenuItem onClick={() => router.push("/admin")}>
                    <Settings className="h-4 w-4 mr-2" />
                    Admin
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLock}>
                  <Lock className="h-4 w-4 mr-2" />
                  Lock Now
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
