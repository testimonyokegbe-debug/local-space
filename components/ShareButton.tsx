"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

export default function ShareButton({ className }: { className: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({ url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // the person closed the share window
    }
  };

  return (
    <button type="button" onClick={share} className={className}>
      <Share2 size={15} />
      {copied ? "Link copied" : "Share"}
    </button>
  );
}