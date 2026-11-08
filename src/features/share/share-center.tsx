"use client";

import { useState } from "react";
import { Copy, Download, ExternalLink, Printer, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Alert, Card, CardHeader, PageHeader } from "@/components/ui/display";
import { QrCode, downloadFile, qrPngDataUrl, qrSvgString } from "@/components/qr-code";
import { useI18n } from "@/i18n/client";
import { menuUrl, shortMenuUrl } from "@/lib/site";

export function ShareCenter({
  slug,
  name,
  defaultLocale,
  locales,
  published,
}: {
  slug: string;
  name: string;
  defaultLocale: "ar" | "en";
  locales: ("ar" | "en")[];
  published: boolean;
}) {
  const { locale, messages: m } = useI18n();
  const s = m.share;
  const [qrLocale, setQrLocale] = useState(defaultLocale);
  const qrTarget = menuUrl(slug, qrLocale, { qr: true });
  const links = [shortMenuUrl(slug), ...locales.map((l) => menuUrl(slug, l))];

  const copy = (u: string) => navigator.clipboard.writeText(u).then(() => toast.success(m.common.copied));

  async function downloadPng() {
    downloadFile(await qrPngDataUrl(qrTarget, 2048), `${slug}-qr.png`);
  }
  async function downloadSvg() {
    const svg = await qrSvgString(qrTarget);
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    downloadFile(url, `${slug}-qr.svg`);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function printCard() {
    const png = await qrPngDataUrl(qrTarget, 1200);
    const w = window.open("", "_blank", "noopener=no,width=600,height=800");
    if (!w) return;
    const doc = w.document;
    doc.title = name;
    const style = doc.createElement("style");
    style.textContent = `body{font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
      .card{border:2px solid #1b1916;border-radius:24px;padding:40px;text-align:center;width:320px}
      h1{font-size:26px;margin:0 0 6px}p{margin:0 0 20px;color:#555}img{width:240px;height:240px}`;
    doc.head.appendChild(style);
    const card = doc.createElement("div");
    card.className = "card";
    card.dir = locale === "ar" ? "rtl" : "ltr";
    const h1 = doc.createElement("h1");
    h1.textContent = name; // textContent: no HTML injection from the restaurant name
    const p = doc.createElement("p");
    p.textContent = s.tableCardTitle;
    const img = doc.createElement("img");
    img.src = png;
    img.alt = "QR";
    card.append(h1, p, img);
    doc.body.appendChild(card);
    img.onload = () => w.print();
  }

  return (
    <div>
      <PageHeader title={s.title} description={s.subtitle} />
      {!published ? <Alert tone="warning" className="mb-4">{s.notPublished}</Alert> : null}
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader title={s.link} />
          <ul className="flex flex-col gap-2 p-5">
            {links.map((u) => (
              <li key={u} className="flex items-center gap-2 rounded-md border border-line bg-canvas py-1.5 ps-3 pe-1.5" dir="ltr">
                <span className="min-w-0 flex-1 truncate text-sm">{u}</span>
                <Button size="sm" variant="ghost" onClick={() => copy(u)} aria-label={`${m.common.copy} ${u}`}>
                  <Copy className="size-3.5" aria-hidden />
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <a href={u} target="_blank" rel="noopener noreferrer" aria-label={`${m.common.open} ${u}`}>
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 px-5 pb-5">
            <Button asChild variant="secondary">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${name} — ${menuUrl(slug, defaultLocale)}?src=share`)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Share2 className="size-4" aria-hidden />
                {s.shareWhatsapp}
              </a>
            </Button>
          </div>
        </Card>
        <Card>
          <CardHeader
            title={s.qr}
            description={s.qrNote}
            action={
              locales.length > 1 ? (
                <select value={qrLocale} onChange={(e) => setQrLocale(e.target.value as "ar" | "en")} className="h-8 rounded-md border border-line-strong bg-surface px-2 text-sm" aria-label={m.common.language}>
                  {locales.map((l) => (
                    <option key={l} value={l}>
                      {l === "ar" ? "العربية" : "English"}
                    </option>
                  ))}
                </select>
              ) : null
            }
          />
          <div className="flex flex-col items-center gap-4 p-5">
            <QrCode value={qrTarget} label={`${s.qr}: ${qrTarget}`} className="w-56 rounded-lg border border-line p-2" />
            <div className="grid w-full grid-cols-2 gap-2">
              <Button variant="secondary" onClick={downloadPng}>
                <Download className="size-4" aria-hidden />
                PNG
              </Button>
              <Button variant="secondary" onClick={downloadSvg}>
                <Download className="size-4" aria-hidden />
                SVG
              </Button>
              <Button className="col-span-2" onClick={printCard}>
                <Printer className="size-4" aria-hidden />
                {s.print}
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
