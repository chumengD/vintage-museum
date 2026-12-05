import { useState } from "react";

const sizeClasses = {
  xs: "h-6 w-6 text-xs",
  sm: "h-8 w-8 text-sm",
  md: "h-12 w-12 text-2xl",
  lg: "h-28 w-28 text-5xl",
};

export default function UserAvatar({
  name = "",
  avatarUrl = null,
  size = "md",
  fallback = "藏",
  className = "",
}) {
  const [failedUrl, setFailedUrl] = useState(null);
  const label = (name || fallback).trim();
  const initial = label.slice(0, 1) || fallback;
  const dims = sizeClasses[size] || sizeClasses.md;

  if (avatarUrl && failedUrl !== avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={label}
        onError={() => setFailedUrl(avatarUrl)}
        className={`shrink-0 rounded-sm border border-ink object-cover ${dims} ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-sm border border-ink bg-[#ddd4bf] font-serif leading-none text-ink ${dims} ${className}`}
    >
      {initial}
    </span>
  );
}
