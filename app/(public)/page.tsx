import type { Metadata } from "next";
import { ClosingCta } from "@/components/home/ClosingCta";
import { Commitments } from "@/components/home/Commitments";
import { FaqPreview } from "@/components/home/FaqPreview";
import { HajiIntro } from "@/components/home/HajiIntro";
import { HomeHero } from "@/components/home/HomeHero";
import { JourneySteps } from "@/components/home/JourneySteps";
import { PackageDiscovery } from "@/components/home/PackageDiscovery";
import { TrustStrip } from "@/components/home/TrustStrip";
import { WorkspaceShowcase } from "@/components/home/WorkspaceShowcase";
import { packages } from "@/content/packages";
import { businessToday } from "@/lib/departures";
import { toRow } from "@/lib/katalog";

export const metadata: Metadata = {
  description:
    "Pilihan paket Umrah & Haji Khusus dengan informasi jadwal keberangkatan, fasilitas perjalanan, serta showcase sistem operasional travel. Situs demo.",
};

// Halaman statis yang dibangun ulang paling lama tiap jam (ISR); tanggal juga dicek ulang di browser.
export const revalidate = 3600;

/**
 * Homepage V2R3 (HP-03): Product-first Sacred Journey composition.
 * Hero -> TrustStrip -> PackageDiscovery -> HajiIntro -> Commitments (Facilities) ->
 * JourneySteps (4 steps) -> FaqPreview -> ClosingCta -> WorkspaceShowcase.
 */
export default function HomePage() {
  const hariIni = businessToday();
  const rows = packages.map((paket) => toRow(paket, hariIni));

  return (
    <main>
      <HomeHero rows={rows} serverToday={hariIni} />
      <TrustStrip />
      <PackageDiscovery rows={rows} serverToday={hariIni} />
      <HajiIntro />
      <Commitments />
      <JourneySteps />
      <FaqPreview />
      <ClosingCta />
      <WorkspaceShowcase />
    </main>
  );
}
