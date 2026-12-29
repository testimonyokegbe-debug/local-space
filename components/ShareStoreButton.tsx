"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

export default function ShareStoreButton({ name }: { name: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.origin + window.location.pathname;

    try {
      if (navigator.share) {
        await navigator.share({ title: name, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // the buyer closed the share box
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
    >
      <Share2 size={16} />
      {copied ? "Link copied" : "Share Store"}
    </button>
  );
}