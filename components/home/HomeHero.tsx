"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { OperatorWaLink } from "@/components/PublicReferral";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { tanggalPendek } from "@/components/public/ui";
import { useBusinessToday } from "@/components/useBusinessToday";
import { fotoKaabaHaji } from "@/content/photos";
import { openDepartures } from "@/lib/departures";
import { hargaKeberangkatan, rupiahSingkat } from "@/lib/format";
import type { KatalogRow } from "@/lib/katalog";

const BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function bulanTahunSingkat(iso: string): string {
  const [y, m] = iso.split("-");
  return `${BULAN_SINGKAT[Number(m) - 1]} ${y}`;
}

/**
 * Product-first Editorial Hero (HP-02R3 / HP-03): shallow symmetrical arch with double gold hairline,
 * full-resolution Ka'bah photography, canonical lowest eligible package price, and eligible period callout.
 */
export function HomeHero({ rows, serverToday }: { rows: KatalogRow[]; serverToday: string }) {
  const today = useBusinessToday(serverToday);

  const { lowestPriceLabel, periodLabel } = useMemo(() => {
    const allOpen = rows
      .flatMap((row) =>
        openDepartures(row.departures, today).map((d) => ({
          date: d.date,
          quad: hargaKeberangkatan(row, d).quad,
        })),
      )
      .sort((a, b) => a.date.localeCompare(b.date));

    const minQuad = allOpen.length > 0 ? Math.min(...allOpen.map((item) => item.quad)) : 0;
    const period =
      allOpen.length > 1
        ? `${bulanTahunSingkat(allOpen[0].date)} – ${bulanTahunSingkat(allOpen[allOpen.length - 1].date)}`
        : allOpen.length === 1
          ? tanggalPendek(allOpen[0].date)
          : "Menunggu jadwal baru";

    return {
      lowestPriceLabel: minQuad > 0 ? rupiahSingkat(minQuad) : "sesuai jadwal aktif",
      periodLabel: period,
    };
  }, [rows, today]);

  return (
    <section aria-labelledby="hero-judul" className="relative overflow-hidden bg-background text-ink">
      <div className="relative h-[270px] overflow-hidden md:absolute md:inset-0 md:h-full">
        <Image
          src={fotoKaabaHaji.src}
          alt={fotoKaabaHaji.alt}
          fill
          priority
          sizes="100vw"
          className="object-cover object-[50%_42%] md:object-[50%_45%]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(17,49,38,0.12)_0%,rgba(17,49,38,0.72)_74%,#113126_100%)] md:bg-[linear-gradient(90deg,rgba(17,49,38,0.90)_0%,rgba(17,49,38,0.68)_46%,rgba(17,49,38,0.22)_100%)]"
        />
      </div>

      <div className="relative z-10 mx-auto -mt-12 w-full max-w-[1200px] px-4 pb-8 sm:px-6 md:mt-0 md:pb-12 md:pt-14 lg:pb-12 lg:pt-16">
        <div className="grid items-end gap-5 md:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
          <div className="relative rounded-b-[16px] rounded-t-[50%_42px] border border-primary/35 bg-[#113126]/95 px-[22px] pb-[26px] pt-[52px] text-center shadow-[0_24px_56px_rgba(8,25,19,0.34)] md:rounded-t-[50%_62px] md:px-9 md:pb-8 md:pt-[76px] md:text-left">
            <span
              aria-hidden
              className="pointer-events-none absolute inset-[9px] rounded-b-[10px] rounded-t-[50%_34px] border border-primary/25 md:inset-[11px] md:rounded-t-[50%_52px]"
            />

            <div className="relative mb-2.5 inline-flex items-center gap-2.5 text-primary">
              <svg viewBox="0 0 32 32" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <polygon points="16,2 19,11 28,7 24,16 30,19 21,21 25,29 16,24 7,29 11,21 2,19 8,16 4,7 13,11" />
              </svg>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Hasta Travel</span>
              <svg viewBox="0 0 32 32" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <polygon points="16,2 19,11 28,7 24,16 30,19 21,21 25,29 16,24 7,29 11,21 2,19 8,16 4,7 13,11" />
              </svg>
            </div>

            <h1 id="hero-judul" className="relative font-display text-[clamp(2.25rem,6.4vw,3.8rem)] leading-[1.04] text-ink">
              Paket Umrah &amp; Haji Khusus.
            </h1>
            <p className="relative mx-auto mt-3 max-w-[40ch] text-base leading-normal text-ink/90 md:mx-0 md:text-[17px]">
              Pilihan paket umrah mulai <strong className="tabular-nums">{lowestPriceLabel}</strong>.
            </p>

            <div className="relative mt-5 flex flex-col items-stretch gap-2.5 md:flex-row md:flex-wrap md:gap-3" data-sticky-hide>
              <Link
                href="/paket-umroh"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-card bg-primary px-5 text-sm font-semibold text-onprimary transition-colors hover:bg-primary-hover"
              >
                Lihat Paket Umrah
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              <OperatorWaLink
                context={{ kind: "umum" }}
                target="_blank"
                rel="noopener noreferrer"
                data-wa-source="hero"
                data-wa-audience="operator"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-card border border-ink/35 bg-[#113126]/40 px-5 text-sm font-semibold text-ink transition-colors hover:border-ink/70 hover:bg-surface/75"
              >
                <WhatsAppIcon className="size-4" />
                Konsultasi via WhatsApp
              </OperatorWaLink>
            </div>

            <p className="relative mt-4 text-xs text-muted" data-demo-note="umum">
              Situs demonstrasi: data travel fiktif, WhatsApp ke nomor contoh.{" "}
              <a href="#tentang-demo" className="whitespace-nowrap underline underline-offset-4 hover:text-ink">Tentang demo ini</a>
            </p>
          </div>

          <aside
            aria-label="Jadwal keberangkatan tersedia"
            className="hidden max-w-[290px] justify-self-end rounded-card border border-ink/15 bg-[#113126]/90 px-5 py-4 text-ink backdrop-blur-sm lg:block"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Jadwal Tersedia</p>
            <p className="mt-1.5 font-display text-[23px] leading-[1.15] tabular-nums">
              Keberangkatan {periodLabel}
            </p>
            <Link
              href="/jadwal-keberangkatan"
              className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline"
            >
              Lihat jadwal keberangkatan
              <ArrowRight aria-hidden className="size-3.5" strokeWidth={2} />
            </Link>
          </aside>
        </div>
      </div>
    </section>
  );
}
