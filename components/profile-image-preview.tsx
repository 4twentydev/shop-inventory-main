"use client";

import { useState, useEffect, type ReactNode } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

type ProfileImagePreviewProps = {
  src: string | null;
  alt: string;
  thumbnailClassName: string;
  imageClassName?: string;
  fallback?: ReactNode;
};

export function ProfileImagePreview({
  src,
  alt,
  thumbnailClassName,
  imageClassName = "h-full w-full object-contain",
  fallback = null,
}: ProfileImagePreviewProps) {
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);

  // Reset hidden state when src changes so new images can display
  useEffect(() => {
    setHidden(false);
  }, [src]);

  if (!src || hidden) {
    return <>{fallback}</>;
  }

  // Encode the path to handle filenames with spaces/special characters
  const encodedSrc = encodeURI(src);

  return (
    <>
      <button
        type="button"
        className={`${thumbnailClassName} cursor-pointer hover:ring-2 hover:ring-[var(--accent-primary)] transition-shadow`}
        onClick={() => setOpen(true)}
        title="Tap to view larger"
      >
        <img
          src={encodedSrc}
          alt={alt}
          className={imageClassName}
          onError={() => setHidden(true)}
        />
      </button>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="max-h-[85vh]">
          <DrawerHeader>
            <DrawerTitle>{alt}</DrawerTitle>
            <DrawerDescription>Profile preview</DrawerDescription>
          </DrawerHeader>
          <div className="px-4 pb-6">
            <div className="w-full rounded-xl border border-input bg-white p-3">
              <img
                src={encodedSrc}
                alt={alt}
                className="mx-auto h-[55vh] max-h-[55vh] w-full object-contain"
              />
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
