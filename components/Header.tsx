import Image from "next/image";
import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { company } from "@/content/company";
import { DesktopNav, HeaderConsultButton, MobileMenu } from "@/components/SiteNav";

export function Header() {
  return (
    <header className="border-b border-hairline bg-surface">
      <div className="mx-auto flex w-full max-w-[1200px] items-center gap-x-4 px-4 py-3 sm:px-6 xl:gap-x-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <Image src="/logo-mark.png" alt="" aria-hidden width={173} height={263} className="h-10 w-auto" />
          <span className="font-display text-lg text-ink whitespace-nowrap">{company.name}</span>
        </Link>
        <DesktopNav />
        <div className="ml-auto flex shrink-0 items-center gap-2 xl:gap-3">
          <Link
            href="/admin/login"
            title="Pilih peran tanpa akun. Akses demo, bukan login sungguhan."
            className="hidden min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-card border border-primary/55 bg-transparent px-3 text-[13.5px] font-semibold text-primary transition-colors hover:border-primary hover:bg-primary/10 lg:inline-flex xl:px-4 xl:text-sm"
          >
            <LayoutDashboard aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
            Workspace Demo
          </Link>
          <HeaderConsultButton />
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
