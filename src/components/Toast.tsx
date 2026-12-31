"use client";

import { useEffect, useState } from "react";

const VISIBLE_MS = 3500;

/** Pesan singkat yang hilang sendiri. Pasangkan dengan <Toast>. */
export function useToast(): [message: string, show: (message: string) => void] {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [message]);
  return [message, setMessage];
}

export function Toast({ message }: { message: string }) {
  return (
    <div role="status">
      {message && (
        <p className="fixed top-4 left-1/2 z-20 -translate-x-1/2 rounded-lg bg-ink px-4 py-2.5 font-medium text-white">
          {message}
        </p>
      )}
    </div>
  );
}
