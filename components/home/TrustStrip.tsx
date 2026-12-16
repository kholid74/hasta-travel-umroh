import { FileText, Lock, ShieldCheck } from "lucide-react";
import { company } from "@/content/company";

/** Compact disclosure strip: legal demo disclosure, official account rule, and catalog note. */
export function TrustStrip() {
  return (
    <section aria-label="Informasi penyelenggara dan demo" className="band-sand border-y border-hairline">
      <ul className="mx-auto grid w-full max-w-[1200px] gap-x-6 gap-y-3 px-4 py-4 text-sm sm:px-6 lg:grid-cols-3">
        <li className="flex items-start gap-2.5">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald" strokeWidth={2} />
          <div>
            <strong className="block text-[13px] font-bold text-forest">Informasi Legalitas</strong>
            <span className="text-xs leading-relaxed text-muted">
              Izin contoh fiktif: PPIU {company.licensePPIU} (situs demonstrasi).
            </span>
          </div>
        </li>

        <li className="flex items-start gap-2.5">
          <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald" strokeWidth={2} />
          <div>
            <strong className="block text-[13px] font-bold text-forest">Pembayaran Resmi</strong>
            <span className="text-xs leading-relaxed text-muted">
              Simulasi rekening perusahaan {company.bank.name}, bukan rekening pribadi.
            </span>
          </div>
        </li>

        <li className="flex items-start gap-2.5">
          <FileText aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald" strokeWidth={2} />
          <div>
            <strong className="block text-[13px] font-bold text-forest">Rincian Paket</strong>
            <span className="text-xs leading-relaxed text-muted">
              Jadwal, maskapai, harga, dan dokumen adalah data contoh katalog.
            </span>
          </div>
        </li>
      </ul>
    </section>
  );
}
