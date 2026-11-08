"use client";

import { useRef, useState, useTransition } from "react";
import Papa from "papaparse";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/display";
import { Dialog } from "@/components/ui/primitives";
import { downloadFile } from "@/components/qr-code";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt } from "@/i18n/format";
import { CSV_COLUMNS, productsToRows, rowsToImport, sanitizeCell, type CsvImportResult } from "@/lib/csv";
import { importProductsAction } from "@/server/actions/menu";
import type { OwnerCategory, OwnerProduct } from "@/server/menu/owner";

export function CsvTools({
  products,
  categories,
  currency,
  slug,
  onImported,
}: {
  products: OwnerProduct[];
  categories: OwnerCategory[];
  currency: string;
  slug: string;
  onImported: () => void;
}) {
  const { messages: m } = useI18n();
  const c = m.menu.csv;
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<CsvImportResult | null>(null);
  const [pending, start] = useTransition();

  function exportCsv(template = false) {
    const rows = template
      ? [{ category_ar: "المشروبات", category_en: "Drinks", name_ar: "شاي", name_en: "Tea", description_ar: "", description_en: "", price: "750", available: "yes", featured: "no", tags: "hot" }]
      : productsToRows(products, categories);
    const csv = Papa.unparse(
      rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, sanitizeCell(String(v ?? ""))]))),
      { columns: [...CSV_COLUMNS] },
    );
    // BOM so Excel opens Arabic text correctly.
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    downloadFile(url, template ? "tastly-template.csv" : `${slug}-menu.csv`);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return void toast.error(fmt(m.errors.uploadSize, { max: 2 }));
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase().replace(/^﻿/, ""),
      complete: (res) => setPreview(rowsToImport(res.data.slice(0, 300), categories, currency)),
      error: () => toast.error(m.common.unknownError),
    });
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => exportCsv()} disabled={!products.length}>
        <Download className="size-3.5" aria-hidden />
        {c.export}
      </Button>
      <Button variant="secondary" size="sm" onClick={() => input.current?.click()}>
        <Upload className="size-3.5" aria-hidden />
        {c.import}
      </Button>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <Dialog
        open={Boolean(preview)}
        onOpenChange={(o) => !o && setPreview(null)}
        title={c.importTitle}
        description={c.importBody}
        closeLabel={m.common.close}
        footer={
          <>
            <Button variant="ghost" className="me-auto" onClick={() => exportCsv(true)}>
              {c.template}
            </Button>
            <Button variant="secondary" onClick={() => setPreview(null)}>
              {m.common.cancel}
            </Button>
            <Button
              loading={pending}
              disabled={!preview?.payload.items.length}
              onClick={() =>
                start(async () => {
                  if (!preview) return;
                  const r = await importProductsAction(preview.payload);
                  if (!r.ok) return void toast.error(errorText(m, r.error));
                  toast.success(fmt(c.importDone, { count: r.data.products }));
                  setPreview(null);
                  onImported();
                })
              }
            >
              {m.common.confirm}
            </Button>
          </>
        }
      >
        {preview ? (
          <div className="flex flex-col gap-3">
            <Alert tone="info">{fmt(c.importPreview, { count: preview.payload.items.length })}</Alert>
            {preview.errors.length ? (
              <Alert tone="warning" title={fmt(c.importErrors, { count: preview.errors.length })}>
                {preview.errors
                  .slice(0, 10)
                  .map((e) => `#${e.row} (${e.reason === "price" ? m.product.priceInvalid : m.product.nameRequired})`)
                  .join(" · ")}
              </Alert>
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
