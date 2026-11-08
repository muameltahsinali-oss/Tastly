import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { LoginForm } from "@/features/auth/auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").auth.loginTitle, robots: { index: false } };
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
