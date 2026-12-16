"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";

const CAPABILITIES = [
  "Dashboard manajemen",
  "Operasional keberangkatan",
  "Agen & komisi",
  "Portal jamaah & tim",
] as const;

type PreviewState = {
  src: string;
  title: string;
  alt: string;
  width: number;
  height: number;
} | null;

/**
 * Compact unified Workspace Demo showcase (HP-02R3 / HP-03):
 * one desktop monitor showing Dashboard Owner (`workspace-preview.png`) paired with an overlapping
 * foreground smartphone showing Portal Jamaah (`portal-jamaah-preview.png`).
 */
export function WorkspaceShowcase() {
  const [preview, setPreview] = useState<PreviewState>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  function openPreview(item: NonNullable<PreviewState>) {
    setPreview(item);
    dialogRef.current?.showModal();
  }

  function closePreview() {
    dialogRef.current?.close();
    setPreview(null);
  }

  return (
    <section
      id="workspace-demo"
      aria-labelledby="workspace-showcase-judul"
      className="band-light border-t border-champagne/70 py-9 sm:py-11"
      data-area="workspace-section"
      data-sticky-hide
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        <div className="rounded-[18px] border border-champagne border-t-[3px] border-t-primary bg-paper px-4.5 py-5 shadow-[0_12px_32px_rgba(17,49,38,0.06)] sm:px-8 sm:py-6.5">
          <div className="grid items-center gap-4 lg:grid-cols-[5fr_7fr] lg:grid-rows-[auto_auto] lg:gap-x-9 lg:gap-y-3.5">
            {/* Heading & description */}
            <div className="lg:col-start-1 lg:row-start-1 lg:self-end">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-ink">
                Untuk Pengelola Travel
              </p>
              <h2
                id="workspace-showcase-judul"
                className="mt-1 text-3xl text-forest sm:text-[2.35rem] sm:leading-[1.1]"
              >
                Sistem Manajemen Travel Umrah &amp; Haji
              </h2>
              <p className="mt-1.5 max-w-[46ch] text-[15px] text-muted">
                Eksplorasi sistem pengelolaan jamaah, keuangan, keberangkatan, dan agen.
              </p>
            </div>

            {/* Unified Monitor + Overlapping Smartphone Composition */}
            <div
              className="relative mx-auto w-full max-w-[580px] pb-2.5 pr-4 sm:pb-3.5 sm:pr-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center"
              aria-label="Pratinjau terpadu Dashboard Owner di desktop dan Portal Jamaah di ponsel"
            >
              <div className="flex w-[92%] flex-col items-center">
                <button
                  type="button"
                  onClick={() =>
                    openPreview({
                      src: "/workspace-preview.png",
                      title: "Backoffice · Dashboard Owner",
                      alt: "Tangkapan layar Dashboard Owner Hasta menampilkan ringkasan booking, pembayaran, dan kesiapan keberangkatan.",
                      width: 1440,
                      height: 900,
                    })
                  }
                  aria-label="Perbesar pratinjau Dashboard Owner"
                  className="block w-full cursor-zoom-in rounded-[12px] border border-primary/30 bg-[#14251e] px-1.5 pt-1.5 text-left shadow-[0_14px_30px_rgba(13,33,25,0.16)] transition-colors hover:border-primary sm:rounded-[14px] sm:px-2 sm:pt-2"
                >
                  <div className="aspect-[16/10] overflow-hidden rounded-[7px] bg-ivory">
                    <Image
                      src="/workspace-preview.png"
                      alt="Pratinjau Dashboard Owner Hasta Workspace yang menampilkan nilai booking aktif, dana terverifikasi, kesiapan keberangkatan, dan antrean keputusan."
                      width={1440}
                      height={900}
                      sizes="(min-width: 1024px) 540px, 84vw"
                      data-showcase-asset
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <div aria-hidden className="flex h-3.5 items-center justify-center sm:h-4">
                    <span className="size-1.5 rounded-full bg-primary/55" />
                  </div>
                </button>
                <div
                  aria-hidden
                  className="h-3 w-11 border-x border-champagne/20 bg-gradient-to-b from-[#1b3128] to-[#243e33] sm:h-3.5 sm:w-13"
                />
                <div
                  aria-hidden
                  className="h-[5px] w-27 rounded-full bg-[#1a3027] shadow-[0_3px_8px_rgba(13,33,25,0.16)] sm:h-1.5 sm:w-32"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  openPreview({
                    src: "/portal-jamaah-preview.png",
                    title: "Portal Jamaah · Rencana Perjalanan",
                    alt: "Tangkapan layar Portal Jamaah menampilkan jadwal keberangkatan Saudia dan akomodasi hotel.",
                    width: 390,
                    height: 844,
                  })
                }
                aria-label="Perbesar pratinjau Portal Jamaah"
                className="absolute bottom-0 right-0 z-10 w-[clamp(92px,27%,148px)] cursor-zoom-in rounded-[16px] border-[1.5px] border-primary/45 bg-[#11221b] p-1 shadow-[0_16px_32px_rgba(8,22,16,0.28)] transition-all hover:-translate-y-0.5 hover:border-primary sm:rounded-[20px] sm:p-1.5"
              >
                <div aria-hidden className="mx-auto mb-1 mt-0.5 h-[3px] w-1/4 rounded-full bg-ink/20" />
                <div className="aspect-[390/660] overflow-hidden rounded-[11px] bg-ivory sm:rounded-[14px]">
                  <Image
                    src="/portal-jamaah-preview.png"
                    alt="Pratinjau Portal Jamaah menampilkan jadwal penerbangan dan akomodasi hotel."
                    width={390}
                    height={844}
                    sizes="150px"
                    data-showcase-asset
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </button>
            </div>

            {/* Capabilities, CTA & Attribution */}
            <div className="lg:col-start-1 lg:row-start-2 lg:self-start">
              <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13.5px] text-ink">
                {CAPABILITIES.map((item) => (
                  <li key={item} className="flex min-w-0 items-center gap-1.5">
                    <Check aria-hidden className="size-4 shrink-0 text-emerald" strokeWidth={2.2} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-3.5 grid gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-x-3.5 sm:gap-y-2.5">
                <Link
                  href="/admin/login"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-card bg-emerald px-5 text-sm font-semibold text-paper transition-colors hover:bg-forest sm:w-auto"
                >
                  Jelajahi Workspace Demo
                  <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
                </Link>
                <span className="text-xs text-muted">
                  8 peran pengguna · Data simulasi · Tanpa registrasi
                </span>
              </div>

              <p className="mt-2.5 text-xs text-muted">
                Dikembangkan oleh <strong className="text-forest">Kalsara Digital Studio</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        onClick={(e) => {
          if (e.target === dialogRef.current) closePreview();
        }}
        aria-labelledby="workspace-preview-title"
        className="m-auto max-h-[90vh] w-[min(92vw,960px)] rounded-[18px] border border-champagne bg-paper p-0 text-ink shadow-2xl backdrop:bg-forest/70 backdrop:backdrop-blur-xs"
      >
        <div className="flex items-center justify-between gap-3 border-b border-champagne bg-sand px-4 py-3 text-sm font-bold text-forest">
          <span id="workspace-preview-title">{preview?.title ?? "Pratinjau Sistem"}</span>
          <button
            type="button"
            onClick={closePreview}
            className="inline-flex min-h-9 items-center rounded-card border border-forest/30 px-3 text-xs font-semibold text-forest hover:border-forest"
          >
            Tutup
          </button>
        </div>
        {preview && (
          <div className="max-h-[calc(90vh-54px)] overflow-auto p-3">
            <Image
              src={preview.src}
              alt={preview.alt}
              width={preview.width}
              height={preview.height}
              data-showcase-asset
              className="mx-auto max-h-[76vh] w-auto rounded-card border border-champagne"
            />
          </div>
        )}
      </dialog>
    </section>
  );
}
