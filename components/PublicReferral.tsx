"use client";

import { createContext, useContext, useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { findActiveAgentByReferral, readStoredReferral, writeStoredReferral, type ActiveReferral } from "@/lib/referral";
import { linkWa, type WaContext } from "@/lib/whatsapp";

const ReferralContext = createContext<ActiveReferral | null>(null);

export function ReferralProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [referral, setReferral] = useState<ActiveReferral | null>(null);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("ref");
    if (param !== null) {
      const resolved = findActiveAgentByReferral(param);
      writeStoredReferral(resolved);
      // Sync after hydration so SSR HTML matches first client render cleanly.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReferral(resolved);
      return;
    }
    setReferral(readStoredReferral());
  }, [pathname]);

  return <ReferralContext.Provider value={referral}>{children}</ReferralContext.Provider>;
}

export function usePublicReferral() {
  return useContext(ReferralContext);
}

type OperatorWaLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  context: WaContext;
};

/** Attaches any validated session referral code to operator WhatsApp consultation links after hydration. */
export function OperatorWaLink({ context, ...props }: OperatorWaLinkProps) {
  const referral = usePublicReferral();
  const contextual: WaContext = context.kind === "studio" || !referral
    ? context
    : { ...context, referralCode: referral.code };
  return <a href={linkWa(contextual)} {...props} />;
}

export function ReferralSessionNotice({ className = "" }: { className?: string }) {
  const referral = usePublicReferral();
  if (!referral) return null;
  return (
    <p
      data-referral-badge={referral.code}
      className={`rounded-card border border-hairline bg-surface px-3.5 py-2.5 text-xs text-muted ${className}`}
    >
      Tautan mitra aktif: <strong className="text-ink">{referral.name}</strong> ({referral.code}). Kode referensi
      otomatis disertakan pada pesan konsultasi WhatsApp; tidak membuat pendaftaran atau booking otomatis.
    </p>
  );
}
