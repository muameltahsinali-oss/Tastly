"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { cn } from "@/lib/utils";

/** Renders a QR code as inline SVG (crisp at any print size). */
export function QrCode({ value, className, label }: { value: string; className?: string; label: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#1b1916", light: "#ffffff" } })
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setSvg(null));
    return () => {
      alive = false;
    };
  }, [value]);
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("aspect-square bg-white [&>svg]:h-full [&>svg]:w-full", !svg && "animate-pulse bg-sunken", className)}
      // The SVG is generated locally by the qrcode library from our own URL string.
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}

export async function qrPngDataUrl(value: string, size = 1024): Promise<string> {
  return QRCode.toDataURL(value, { errorCorrectionLevel: "M", margin: 2, width: size });
}

export async function qrSvgString(value: string): Promise<string> {
  return QRCode.toString(value, { type: "svg", errorCorrectionLevel: "M", margin: 2 });
}

export function downloadFile(href: string, filename: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
