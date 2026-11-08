"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, Card } from "@/components/ui/display";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/format";
import { ImportPanel } from "./import-panel";
import type { ExistingCategory } from "./review-table";

export function ImportPage(props: { categories: ExistingCategory[]; currency: string; aiConfigured: boolean; defaultTab: "voice" | "image" }) {
  const { locale, messages: m } = useI18n();
  const router = useRouter();
  const [imported, setImported] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  return (
    <div className="flex flex-col gap-4">
      {imported !== null ? (
        <Alert tone="success">
          <span className="flex flex-wrap items-center gap-3">
            <CheckCircle2 className="size-4" aria-hidden />
            {fmt(m.import.review.imported, { count: imported })}
            <Button asChild size="sm" variant="secondary">
              <Link href={`/${locale}/dashboard/menu`}>{m.nav.menu}</Link>
            </Button>
          </span>
        </Alert>
      ) : null}
      <Card className="p-5">
        <ImportPanel
          key={round}
          {...props}
          onImported={(n) => {
            setImported(n);
            setRound((r) => r + 1);
            router.refresh();
          }}
        />
      </Card>
    </div>
  );
}
