import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { faq } from "@/content/faq";

const RINGKAS_HOMEPAGE = [
  {
    q: "Apa dasar harga yang tampil di katalog?",
    a: "Harga awal pada kartu menggunakan basis kamar ber-4 (quad). Opsi kamar ber-3 dan ber-2 tersedia di halaman detail paket.",
  },
  {
    q: "Apa saja fasilitas yang termasuk dalam paket?",
    a: "Paket mencakup tiket PP, visa, akomodasi hotel, makan 3x sehari, transportasi bus, pembimbing ibadah, manasik, perlengkapan, air zamzam, dan asuransi perjalanan.",
  },
  {
    q: "Berapa uang muka untuk mengunci kursi?",
    a: faq[0]?.a ?? "Contoh ketentuan: uang muka Rp 5.000.000 per jamaah ke rekening resmi perusahaan.",
  },
  {
    q: "Berapa lama paspor harus berlaku?",
    a: faq[5]?.a ?? "Contoh ketentuan: paspor berlaku minimal 7 bulan dari tanggal keberangkatan.",
  },
  {
    q: "Bagaimana dengan jamaah lansia atau pengguna kursi roda?",
    a: faq[7]?.a ?? "Tersedia paket ramah lansia dengan akses bebas tangga dan jarak hotel dekat ke masjid.",
  },
  {
    q: "Bagaimana memeriksa izin penyelenggara perjalanan?",
    a: "Situs ini adalah simulasi demo dengan nomor izin contoh DEMO-000 TAHUN 2026. Pada penyelenggara nyata, nomor PPIU/PIHK dicocokkan melalui kanal kementerian terkait.",
  },
] as const;

/** Concise homepage FAQ preview (6 collapsed questions + link to `/faq`). */
export function FaqPreview() {
  return (
    <section id="faq" aria-labelledby="faq-judul" className="band-light py-12 sm:py-16">
      <div className="mx-auto grid w-full max-w-[1200px] items-start gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-10">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-ink">Informasi</p>
          <h2 id="faq-judul" className="mt-1 text-3xl text-forest sm:text-[2.5rem] sm:leading-[1.1]">
            Pertanyaan Umum
          </h2>
          <Link
            href="/faq"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-card border border-forest/30 px-4 text-sm font-semibold text-forest transition-colors hover:border-forest hover:bg-forest/5"
          >
            Lihat semua FAQ
            <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
          </Link>
        </div>

        <div className="grid gap-2">
          {RINGKAS_HOMEPAGE.map((item) => (
            <details key={item.q} className="disclosure rounded-card border border-champagne bg-surface">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-4 px-4 py-3.5 text-[15px] font-semibold text-forest [&::-webkit-details-marker]:hidden">
                {item.q}
              </summary>
              <p className="px-4 pb-4 text-sm leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
