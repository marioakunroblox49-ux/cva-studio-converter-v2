import { redirect } from "next/navigation";
import { StudioWorkspace } from "@/components/StudioWorkspace";
import type { Locale } from "@/types/audio";

export function generateStaticParams() {
  return [{ locale: "id" }, { locale: "en" }];
}

export default async function LocalePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (locale !== "id" && locale !== "en") {
    redirect("/id");
  }

  return <StudioWorkspace locale={locale as Locale} />;
}
