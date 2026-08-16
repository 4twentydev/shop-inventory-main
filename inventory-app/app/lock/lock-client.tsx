"use client";

import { useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Lock, Delete, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function LockClient() {
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const redirect = searchParams.get("redirect") || "/kiosk";

  const submitPin = async (pinValue: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinValue }),
      });

      if (res.ok) {
        router.push(redirect);
        router.refresh();
      } else {
        setError(true);
        setPin("");
        toast({ title: "Invalid PIN", variant: "destructive" });
      }
    } catch {
      setError(true);
      setPin("");
      toast({ title: "Connection error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleDigit = useCallback(
    (digit: string) => {
      if (pin.length >= 6 || loading) return;
      const newPin = pin + digit;
      setPin(newPin);
      setError(false);

      if (newPin.length >= 4) {
        submitPin(newPin);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pin, loading]
  );

  const handleDelete = useCallback(() => {
    setPin((prev) => prev.slice(0, -1));
    setError(false);
  }, []);

  const handleClear = useCallback(() => {
    setPin("");
    setError(false);
  }, []);

  const digits = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "del"];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm"
      >
        {/* Header */}
        <div className="mb-10 text-center">
          <motion.div
            className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10"
            animate={error ? { x: [-12, 12, -12, 12, 0] } : {}}
            transition={{ duration: 0.4 }}
          >
            <Lock className="h-8 w-8 text-primary" />
          </motion.div>
          <h1 className="text-2xl font-bold text-foreground">Inventory</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter your PIN to continue
          </p>
        </div>

        {/* PIN dots */}
        <div className="mb-10 flex justify-center gap-4">
          {[0, 1, 2, 3].map((i) => (
            <motion.div
              key={i}
              className={`h-4 w-4 rounded-full border-2 transition-colors duration-200 ${
                i < pin.length
                  ? error
                    ? "border-destructive bg-destructive"
                    : "border-primary bg-primary"
                  : "border-border"
              }`}
              animate={i < pin.length ? { scale: [1, 1.4, 1] } : {}}
              transition={{ duration: 0.15 }}
            />
          ))}
        </div>

        {/* Numeric keypad */}
        <div className="grid grid-cols-3 gap-3">
          {digits.map((digit, i) => {
            if (digit === "clear") {
              return (
                <motion.button
                  key="clear"
                  whileTap={{ scale: 0.9 }}
                  onClick={handleClear}
                  disabled={loading || pin.length === 0}
                  className="flex h-16 items-center justify-center rounded-2xl text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-muted disabled:opacity-30"
                >
                  Clear
                </motion.button>
              );
            }
            if (digit === "del") {
              return (
                <motion.button
                  key="del"
                  whileTap={{ scale: 0.9 }}
                  onClick={handleDelete}
                  disabled={loading || pin.length === 0}
                  className="flex h-16 items-center justify-center rounded-2xl text-muted-foreground transition-colors hover:bg-surface-muted disabled:opacity-30"
                >
                  <Delete className="h-6 w-6" />
                </motion.button>
              );
            }
            return (
              <motion.button
                key={digit}
                whileTap={{ scale: 0.9 }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2, delay: i * 0.03 }}
                onClick={() => handleDigit(digit)}
                disabled={loading}
                className="flex h-16 items-center justify-center rounded-2xl bg-card text-xl font-semibold text-foreground shadow-sm transition-colors hover:bg-surface-muted disabled:opacity-50"
              >
                {digit}
              </motion.button>
            );
          })}
        </div>

        {/* Loading spinner */}
        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-6 flex justify-center"
          >
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
