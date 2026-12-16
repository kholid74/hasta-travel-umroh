import Image from "next/image";
import { OperatorWaLink } from "@/components/PublicReferral";
import { WaDemoNote } from "@/components/WaDemoNote";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import {
  fotoHaram,
  fotoJendelaNabawi,
  fotoKaabaDekat,
  fotoKaabaHaji,
  fotoKubahHijau,
  fotoPayungNabawi,
  fotoTendaMina,
} from "@/content/photos";
import { Kredit } from "./Motif";

/**
 * Concise public jamaah consultation CTA on dark forest frame (HP-02R3 / HP-03),
 * retaining required Wikimedia Commons photography attributions at the base.
 */
export function ClosingCta() {
  return (
    <section
      aria-labelledby="penutup-judul"
      className="motif-bintang-gelap overflow-hidden bg-background text-ink"
      data-sticky-hide
    >
      <div className="mx-auto grid w-full max-w-[1200px] items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:gap-12">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Konsultasi Jamaah</p>
          <h2 id="penutup-judul" className="mt-1.5 text-3xl text-ink sm:text-[2.5rem] sm:leading-[1.12]">
            Butuh bantuan memilih paket umrah?
          </h2>
          <p className="mt-2.5 max-w-[46ch] text-[15px] text-ink/85">
            Konsultasikan jadwal, anggaran, dan kebutuhan perjalanan Anda.
          </p>

          <div className="mt-6">
            <OperatorWaLink
              context={{ kind: "umum" }}
              target="_blank"
              rel="noopener noreferrer"
              data-wa-source="cta-akhir"
              data-wa-audience="operator"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-card bg-primary px-6 text-sm font-semibold text-onprimary transition-colors hover:bg-primary-hover"
            >
              <WhatsAppIcon className="size-4" />
              Konsultasi via WhatsApp
            </OperatorWaLink>
          </div>
          <WaDemoNote className="mt-3" />
        </div>

        <figure className="relative mx-auto hidden w-full max-w-[260px] lg:block">
          <div className="bingkai-lengkung relative aspect-[3/4] border border-primary/35">
            <Image
              src={fotoJendelaNabawi.src}
              alt={fotoJendelaNabawi.alt}
              fill
              sizes="260px"
              className="object-cover object-[50%_45%]"
            />
          </div>
        </figure>
      </div>

      <div className="mx-auto w-full max-w-[1200px] border-t border-hairline px-4 py-4 sm:px-6">
        <p className="text-xs leading-relaxed text-muted" data-photo-credits>
          Kredit foto (Wikimedia Commons): <Kredit label="Ka'bah saat haji" foto={fotoKaabaHaji} /> ·{" "}
          <Kredit label="Masjidil Haram" foto={fotoHaram} /> ·{" "}
          <Kredit label="Pintu Ka'bah" foto={fotoKaabaDekat} /> ·{" "}
          <Kredit label="Pelataran Nabawi" foto={fotoPayungNabawi} /> ·{" "}
          <Kredit label="Kubah Hijau" foto={fotoKubahHijau} /> ·{" "}
          <Kredit label="Tenda Mina" foto={fotoTendaMina} /> ·{" "}
          <Kredit label="Nabawi dari jendela bintang" foto={fotoJendelaNabawi} />
        </p>
      </div>
    </section>
  );
}
