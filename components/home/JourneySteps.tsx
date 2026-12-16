import { CheckCircle2, FileText, Search, UserPlus } from "lucide-react";

const LANGKAH = [
  { ikon: Search, label: "Pilih paket" },
  { ikon: UserPlus, label: "Daftar" },
  { ikon: FileText, label: "Pembayaran & dokumen" },
  { ikon: CheckCircle2, label: "Manasik & berangkat" },
] as const;

/** Four concise registration steps (2x2 on mobile, 4 columns on desktop; HP-02R3 / HP-03). */
export function JourneySteps() {
  return (
    <section
      id="cara-mendaftar"
      aria-labelledby="alur-judul"
      className="band-sand border-y border-hairline/70 py-12 sm:py-16"
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        <div className="mb-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-ink">Alur Pendaftaran</p>
          <h2 id="alur-judul" className="mt-1 text-3xl text-forest sm:text-[2.5rem] sm:leading-[1.1]">
            Cara Mendaftar Umrah
          </h2>
        </div>

        <ol className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3.5">
          {LANGKAH.map(({ ikon: Ikon, label }, i) => (
            <li
              key={label}
              className="flex flex-col gap-2.5 rounded-card border border-champagne bg-paper p-4 sm:p-5"
            >
              <div className="flex items-center justify-between text-emerald">
                <span className="text-xs font-bold tracking-[0.08em] tabular-nums">
                  0{i + 1}
                </span>
                <Ikon aria-hidden className="size-[18px]" strokeWidth={1.9} />
              </div>
              <h3 className="font-sans text-[15px] font-bold leading-snug text-forest">{label}</h3>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
