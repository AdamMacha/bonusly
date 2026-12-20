"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

interface MarkSeenOnVisitProps {
  seenAt: string;
  hasUnseen: boolean;
}

export function MarkSeenOnVisit({ seenAt, hasUnseen }: MarkSeenOnVisitProps) {
  const router = useRouter();
  const sentRef = useRef(false);

  useEffect(() => {
    if (!hasUnseen || sentRef.current) return;
    sentRef.current = true;

    fetch("/api/admin/transactions/mark-seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seenAt }),
    })
      .then((res) => {
        if (res.ok) {
          router.refresh();
        }
      })
      .catch(() => {
        // neblokujeme zobrazení stránky při chybě sítě
      });
  }, [hasUnseen, seenAt, router]);

  return null;
}
