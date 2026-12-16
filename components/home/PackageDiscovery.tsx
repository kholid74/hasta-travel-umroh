"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { LABEL_TIPE, StatusKursi, fotoPaket, tagLayanan, tanggalPendek } from "@/components/public/ui";
import { useBusinessToday } from "@/components/useBusinessToday";
import { fotoHaram, fotoKaabaDekat, fotoPayungNabawi, type Foto } from "@/content/photos";
import type { Departure, PackageType } from "@/content/types";
import { openDepartures } from "@/lib/departures";
import { bulanTahun, hargaKeberangkatan, rupiahSingkat } from "@/lib/format";
import {
  bulanTersedia,
  kotaTersedia,
  queryDariFilter,
  type KatalogRow,
} from "@/lib/katalog";

type HomeSort = "featured" | "nearest" | "price-asc";

const JENIS: { value: PackageType; label: string }[] = [
  { value: "umroh-reguler", label: "Umrah Reguler" },
  { value: "umroh-ramadhan", label: "Umrah Ramadhan" },
  { value: "umroh-plus", label: "Umrah Plus" },
];

const BUDGET_OPTIONS: { value: string; label: string; maks?: number }[] = [
  { value: "all", label: "Semua anggaran" },
  { value: "30", label: "Maks Rp 30 jt", maks: 30_000_000 },
  { value: "40", label: "Maks Rp 40 jt", maks: 40_000_000 },
  { value: "50", label: "Maks Rp 50 jt", maks: 50_000_000 },
];

const INITIAL_SLUGS = ["umroh-hemat-9-hari", "umroh-reguler-12-hari", "umroh-ramah-lansia-12-hari"];

const CARD_PHOTO_BY_SLUG: Record<string, Foto> = {
  "umroh-hemat-9-hari": fotoHaram,
  "umroh-reguler-12-hari": fotoPayungNabawi,
  "umroh-ramah-lansia-12-hari": fotoKaabaDekat,
};

type CardItem = {
  row: KatalogRow;
  dep: Departure;
  priceQuad: number;
};

function packageDifferentiator(row: KatalogRow): string {
  if (row.makkahHotel.stepFree && row.makkahHotel.distanceMeters <= 180) {
    return `Rute bebas tangga · Hotel ${row.makkahHotel.distanceMeters} m`;
  }
  const tag = tagLayanan(row.tags, 1)[0];
  if (tag) return tag;
  const cities = [...new Set(row.departures.map((d) => d.departureCity))];
  return cities.length > 1 ? `Jadwal ${cities.slice(0, 3).join(", ")}` : `${row.duration} hari perjalanan`;
}

/**
 * Integrated homepage package discovery & product-first cards (HP-02R3 / HP-03).
 * Uses canonical catalog data and Asia/Jakarta simulation clock via `useBusinessToday`.
 */
export function PackageDiscovery({ rows: semua, serverToday }: { rows: KatalogRow[]; serverToday: string }) {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const today = useBusinessToday(serverToday);

  const openRows = useMemo(
    () =>
      semua
        .map((r) => ({ ...r, departures: openDepartures(r.departures, today) }))
        .filter((r) => r.departures.length > 0),
    [semua, today],
  );

  const [bulan, setBulan] = useState("all");
  const [kota, setKota] = useState("all");
  const [tipe, setTipe] = useState<PackageType | "all">("all");
  const [budget, setBudget] = useState("all");
  const [sort, setSort] = useState<HomeSort>("featured");

  const activeBudget = BUDGET_OPTIONS.find((b) => b.value === budget)?.maks;
  const hasFilter = bulan !== "all" || kota !== "all" || tipe !== "all" || budget !== "all";

  const cards = useMemo<CardItem[]>(() => {
    const filtered: CardItem[] = [];
    for (const row of openRows) {
      if (tipe !== "all" && row.type !== tipe) continue;
      const matchingDeps = row.departures.filter((d) => {
        if (bulan !== "all" && !d.date.startsWith(bulan)) return false;
        if (kota !== "all" && d.departureCity !== kota) return false;
        if (activeBudget && hargaKeberangkatan(row, d).quad > activeBudget) return false;
        return true;
      });
      if (matchingDeps.length === 0) continue;
      const chosen = matchingDeps.find((d) => d.seatsAvailable > 0) ?? matchingDeps[0];
      filtered.push({
        row,
        dep: chosen,
        priceQuad: hargaKeberangkatan(row, chosen).quad,
      });
    }

    if (!hasFilter && sort === "featured") {
      const picked: CardItem[] = [];
      const usedIds = new Set<string>();
      for (const slug of INITIAL_SLUGS) {
        const match = filtered.find((item) => item.row.slug === slug);
        if (match) {
          picked.push(match);
          usedIds.add(match.row.id);
        }
      }
      if (picked.length < 3) {
        for (const item of filtered) {
          if (usedIds.has(item.row.id)) continue;
          picked.push(item);
          usedIds.add(item.row.id);
          if (picked.length === 3) break;
        }
      }
      return picked;
    }

    const sorted = [...filtered];
    if (sort === "nearest") {
      sorted.sort((a, b) => a.dep.date.localeCompare(b.dep.date));
    } else if (sort === "price-asc") {
      sorted.sort((a, b) => a.priceQuad - b.priceQuad);
    }
    return hasFilter ? sorted : sorted.slice(0, 6);
  }, [openRows, tipe, bulan, kota, activeBudget, hasFilter, sort]);

  const catalogueQuery = queryDariFilter({
    bulan: bulan !== "all" ? bulan : undefined,
    kota: kota !== "all" ? kota : undefined,
    tipe: tipe !== "all" ? tipe : undefined,
    maks: activeBudget,
    sort: sort === "price-asc" ? "harga-naik" : "tanggal",
  });
  const catalogueHref = catalogueQuery ? `/paket-umroh?${catalogueQuery}` : "/paket-umroh";

  function resetAll() {
    setBulan("all");
    setKota("all");
    setTipe("all");
    setBudget("all");
    setSort("featured");
  }

  return (
    <section
      id="paket-umrah"
      aria-labelledby="cari-judul"
      className="band-light border-b border-hairline/70 py-12 sm:py-16"
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-ink">Katalog Umrah</p>
            <h2 id="cari-judul" className="mt-1 text-3xl text-forest sm:text-[2.5rem] sm:leading-[1.1]">
              Temukan Paket Umrah
            </h2>
          </div>
          <Link
            href={catalogueHref}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-card border border-forest/30 px-4 text-sm font-semibold text-forest transition-colors hover:border-forest hover:bg-forest/5"
          >
            Lihat Semua Paket
            <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
          </Link>
        </div>

        <div
          className="mb-6 rounded-[18px] border border-champagne bg-surface p-4 shadow-[0_4px_16px_rgba(17,49,38,0.04)] sm:p-5"
          data-quick-finder
          data-hydrated={hydrated}
          role="region"
          aria-label="Filter paket umrah"
        >
          <div className="grid items-end gap-2.5 md:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
            <label className="block text-xs font-semibold text-muted">
              Bulan keberangkatan
              <select
                value={bulan}
                onChange={(e) => setBulan(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-card border border-control bg-ivory px-3 text-sm font-medium text-ink"
              >
                <option value="all">Semua bulan</option>
                {bulanTersedia(openRows).map((b) => (
                  <option key={b} value={b}>
                    {bulanTahun(`${b}-01`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-muted">
              Kota keberangkatan
              <select
                value={kota}
                onChange={(e) => setKota(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-card border border-control bg-ivory px-3 text-sm font-medium text-ink"
              >
                <option value="all">Semua kota</option>
                {kotaTersedia(openRows).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-muted">
              Jenis paket
              <select
                value={tipe}
                onChange={(e) => setTipe(e.target.value as PackageType | "all")}
                className="mt-1.5 min-h-11 w-full rounded-card border border-control bg-ivory px-3 text-sm font-medium text-ink"
              >
                <option value="all">Semua jenis</option>
                {JENIS.map((j) => (
                  <option key={j.value} value={j.value}>
                    {j.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-muted">
              Anggaran per jamaah
              <select
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-card border border-control bg-ivory px-3 text-sm font-medium text-ink"
              >
                {BUDGET_OPTIONS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-muted">
              Urutkan
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as HomeSort)}
                className="mt-1.5 min-h-11 w-full rounded-card border border-control bg-ivory px-3 text-sm font-medium text-ink"
              >
                <option value="featured">Pilihan utama</option>
                <option value="nearest">Keberangkatan terdekat</option>
                <option value="price-asc">Harga terendah</option>
              </select>
            </label>

            <button
              type="button"
              onClick={resetAll}
              className="inline-flex min-h-11 items-center justify-center rounded-card border border-forest/30 px-4 text-sm font-semibold text-forest transition-colors hover:border-forest hover:bg-forest/5"
            >
              Atur ulang
            </button>
          </div>

          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline/70 pt-3 text-xs text-muted"
            aria-live="polite"
          >
            <span className="tabular-nums" data-finder-count>
              {!hasFilter && sort === "featured"
                ? `Menampilkan ${cards.length} paket pilihan dari ${openRows.length} paket terbuka`
                : `Menampilkan ${cards.length} paket yang sesuai`}
            </span>
            <span>Situs demonstrasi · jadwal dan ketersediaan simulasi</span>
          </div>
        </div>

        {cards.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {cards.map(({ row, dep, priceQuad }) => {
              const photo = CARD_PHOTO_BY_SLUG[row.slug] ?? fotoPaket(row.id);
              const href = `/paket-umroh/${row.slug}?d=${dep.date}`;
              const shortType = LABEL_TIPE[row.type].replace("Umrah ", "");
              const differentiator = packageDifferentiator(row);

              return (
                <article
                  key={row.id}
                  data-departure-card
                  data-package-card={row.slug}
                  className="group relative flex flex-col overflow-hidden rounded-[18px] border border-champagne bg-surface transition-all hover:-translate-y-0.5 hover:border-emerald hover:shadow-[0_12px_28px_rgba(17,49,38,0.08)]"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-sand">
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      fill
                      sizes="(min-width: 1024px) 380px, (min-width: 768px) 50vw, 100vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute left-3 top-3 rounded-full border border-champagne/80 bg-surface/95 px-2.5 py-1 text-xs font-bold text-forest">
                      {row.duration} Hari · {row.slug === "umroh-ramah-lansia-12-hari" ? "Ramah Lansia" : shortType}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-[25px] leading-[1.15] text-forest md:min-h-[58px]">
                      <Link href={href} className="after:absolute after:inset-0 hover:text-emerald">
                        {row.name}
                      </Link>
                    </h3>

                    <div className="mt-3 grid gap-1.5 border-y border-hairline/70 py-3 text-[13.5px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong className="tabular-nums">{tanggalPendek(dep.date)}</strong> · {dep.departureCity}
                        </span>
                        <StatusKursi seats={dep.seatsAvailable} className="text-xs" />
                      </div>
                      <p className="text-muted">{dep.airline}</p>
                    </div>

                    <p className="mt-3 text-[13px] font-semibold text-gold-ink">{differentiator}</p>

                    <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                      <div>
                        <p className="text-xs text-muted">Mulai · kamar ber-4</p>
                        <p className="font-display text-[32px] leading-[1.05] text-forest tabular-nums">
                          {rupiahSingkat(priceQuad)}
                        </p>
                      </div>
                      <span className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-card border border-forest/30 px-3.5 text-sm font-semibold text-forest transition-colors group-hover:border-emerald group-hover:bg-emerald group-hover:text-paper">
                        Lihat detail
                        <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div
            data-finder-empty
            className="rounded-[18px] border border-champagne bg-surface p-7 text-center"
          >
            <p className="font-semibold text-forest">Belum ada paket yang cocok dengan kombinasi filter tersebut.</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex min-h-11 items-center rounded-card bg-emerald px-5 text-sm font-semibold text-paper transition-colors hover:bg-forest"
              >
                Atur ulang filter
              </button>
              <Link
                href="/jadwal-keberangkatan"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald underline underline-offset-4 hover:text-forest"
              >
                Lihat semua jadwal
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
