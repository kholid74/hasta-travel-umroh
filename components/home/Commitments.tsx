import {
  BookOpen,
  Building2,
  Bus,
  FileCheck2,
  Luggage,
  Plane,
  ShieldCheck,
  UsersRound,
  UtensilsCrossed,
} from "lucide-react";

const FASILITAS = [
  { ikon: Plane, label: "Penerbangan" },
  { ikon: Building2, label: "Akomodasi Hotel" },
  { ikon: FileCheck2, label: "Pengurusan Visa" },
  { ikon: UtensilsCrossed, label: "Konsumsi" },
  { ikon: Bus, label: "Transportasi" },
  { ikon: UsersRound, label: "Pembimbing Ibadah" },
  { ikon: BookOpen, label: "Manasik" },
  { ikon: Luggage, label: "Perlengkapan" },
  { ikon: ShieldCheck, label: "Asuransi" },
] as const;

/** Compact nine-item facilities icon grid aligned with `content/packages.ts` (`FASILITAS`). */
export function Commitments() {
  return (
    <section id="fasilitas" aria-labelledby="fasilitas-judul" className="band-light py-12 sm:py-16">
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        <div className="mb-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-ink">Layanan Paket</p>
          <h2 id="fasilitas-judul" className="mt-1 text-3xl text-forest sm:text-[2.5rem] sm:leading-[1.1]">
            Fasilitas Perjalanan Umrah
          </h2>
        </div>

        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
          {FASILITAS.map(({ ikon: Ikon, label }) => (
            <li
              key={label}
              className="flex items-center gap-2.5 rounded-card border border-champagne bg-surface px-3.5 py-3 text-sm font-semibold text-forest"
            >
              <span
                aria-hidden
                className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-[9px] bg-sand text-forest"
              >
                <Ikon className="size-[18px]" strokeWidth={1.85} />
              </span>
              <span>{label}</span>
            </li>
          ))}
        </ul>

        <p className="mt-3.5 text-[13.5px] text-muted">
          Fasilitas mengikuti paket yang dipilih.
        </p>
      </div>
    </section>
  );
}
