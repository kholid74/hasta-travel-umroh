import Image from "next/image";
import Link from "next/link";
import { company } from "@/content/company";
import { labelIzin } from "@/components/TrustSection";
import { WaDemoNote } from "@/components/WaDemoNote";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { linkWa } from "@/lib/whatsapp";
import { OperatorWaLink } from "@/components/PublicReferral";

/**
 * Two audiences, two areas (PUBLIC-01): the upper footer belongs to the (fictional) travel
 * operator; the "Tentang demo ini" panel below is for business owners and holds Kalsara's
 * studio CTA and the demo workspace entry, visually separated so it is not mistaken for the
 * operator's contact.
 */
export function Footer() {
  return (
    <footer className="border-t border-hairline bg-surface" data-sticky-hide>
      <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <Image src="/logo-lockup.png" alt={company.name} width={636} height={263} className="h-16 w-auto" />
          <p className="mt-2 text-sm text-muted">
            {company.address.street}
            <br />
            {company.address.city} {company.address.postalCode}
          </p>
          <p className="mt-3 text-sm text-muted">
            {labelIzin("PPIU")}
            <br />
            <Link href="/tentang#legalitas" className="underline underline-offset-4 hover:text-primary">
              Cara memeriksa izin travel
            </Link>
          </p>
        </div>

        <nav aria-label="Navigasi footer">
          <ul className="space-y-1 text-sm">
            {[
              ["/paket-umroh", "Paket Umrah"],
              ["/haji-khusus", "Haji Khusus"],
              ["/jadwal-keberangkatan", "Jadwal Keberangkatan"],
              ["/faq", "FAQ"],
              ["/tentang", "Tentang Kami"],
              ["/kontak", "Kontak"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="inline-flex min-h-9 items-center hover:text-primary">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="text-sm font-semibold">Konsultasi dengan {company.name}</p>
          <OperatorWaLink
            context={{ kind: "umum" }}
            target="_blank"
            rel="noopener noreferrer"
            data-wa-source="footer-operator"
            data-wa-audience="operator"
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-onprimary"
          >
            <WhatsAppIcon />
            Konsultasi via WhatsApp
          </OperatorWaLink>
          <WaDemoNote className="mt-2" />
        </div>
      </div>

      <div
        id="tentang-demo"
        className="border-t border-hairline"
        data-area="demo-showcase"
      >
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 py-5 text-xs text-muted sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <p className="max-w-3xl leading-relaxed">
            <span className="font-semibold text-ink/90">DATA DEMO · Showcase {company.studio.name}, bukan biro perjalanan.</span>{" "}
            Seluruh data perusahaan, nomor izin, harga, dan testimoni di situs ini fiktif (tidak ada pengiriman ke penyelenggara nyata).
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link
              href="/admin/login"
              className="font-medium text-ink underline underline-offset-4 hover:text-primary"
            >
              Workspace Demo
            </Link>
            <a
              href={linkWa({ kind: "studio" })}
              target="_blank"
              rel="noopener noreferrer"
              data-wa-source="footer-studio"
              data-wa-audience="studio"
              className="inline-flex items-center gap-1.5 text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              <WhatsAppIcon />
              Buat website travel seperti ini
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
