import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { hajiPackages } from "@/content/haji";
import { fotoTendaMina } from "@/content/photos";
import { dolar } from "@/lib/format";

/**
 * Concise Haji Khusus section (HP-02R3 / HP-03): preserves Mina arched photography
 * while presenting only eligible program cards and a link to `/haji-khusus`.
 */
export function HajiIntro() {
  const khusus = hajiPackages.filter((p) => p.kategori === "khusus").slice(0, 2);

  return (
    <section id="haji-khusus" aria-labelledby="haji-judul" className="band-sand border-b border-hairline/70">
      <div className="mx-auto grid w-full max-w-[1200px] items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <figure className="mx-auto w-full max-w-[340px] sm:max-w-[400px] lg:max-w-[420px]">
          <div className="bingkai-lengkung relative aspect-[4/5] border border-gold-ink/30 bg-forest shadow-[0_18px_40px_rgba(17,49,38,0.12)]">
            <Image
              src={fotoTendaMina.src}
              alt={fotoTendaMina.alt}
              fill
              sizes="(min-width: 1024px) 420px, 90vw"
              className="object-cover object-center"
            />
          </div>
        </figure>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-ink">Program Haji</p>
          <h2 id="haji-judul" className="mt-1 text-3xl text-forest sm:text-[2.5rem] sm:leading-[1.1]">
            Haji Khusus
          </h2>
          <p className="mt-2 max-w-[52ch] text-[15px] text-muted">
            Pilihan program haji dengan pendampingan pendaftaran dan persiapan keberangkatan.
          </p>

          <ul className="mt-5 grid gap-3 sm:grid-cols-2" data-haji-khusus-list>
            {khusus.map((p) => (
              <li key={p.id}>
                <Link
                  href="/haji-khusus"
                  className="flex flex-col gap-1 rounded-card border border-champagne bg-paper px-4 py-4 transition-colors hover:border-emerald"
                >
                  <span className="text-base font-bold text-forest">{p.name}</span>
                  <span className="font-display text-[28px] leading-tight text-forest tabular-nums">
                    Mulai {dolar(p.priceUSD)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <p className="mt-3.5 text-[13.5px] text-muted">
            Keberangkatan mengikuti antrean dan kuota yang berlaku.
          </p>

          <div className="mt-5">
            <Link
              href="/haji-khusus"
              className="inline-flex min-h-11 items-center gap-2 rounded-card bg-emerald px-5 text-sm font-semibold text-paper transition-colors hover:bg-forest"
            >
              Lihat Program Haji
              <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
