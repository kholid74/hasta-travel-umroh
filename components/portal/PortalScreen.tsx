"use client";
import Link from "next/link";
import { CalendarClock, Info, LogOut, Repeat2, UserRound } from "lucide-react";
import { logout } from "@/app/admin/actions";
import { roles, type UserRole } from "@/content/admin/roles";
import { useDemo } from "@/components/admin/Store";
import { Fields } from "@/components/admin/ui";
import {
  AgentHome,
  AgentJamaah,
  AgentKarier,
  AgentKomisi,
  AgentLeads,
  AgentPaketCatalog,
  AgentPromosi,
  AgentTim,
} from "./AgentPortal";
import {
  PilgrimDokumen,
  PilgrimHome,
  PilgrimPembayaran,
  PilgrimPerjalanan,
  PilgrimPerlengkapan,
  PilgrimProfil,
} from "./PilgrimPortal";
import {
  TourLeaderHome,
  TourLeaderInsiden,
  TourLeaderItinerary,
  TourLeaderPengumuman,
  TourLeaderPerlengkapan,
  TourLeaderPresensi,
  TourLeaderRiwayat,
  TourLeaderRombongan,
} from "./TourLeaderPortal";

/** Optional future-section registry (currently all planned Wave 1–3 portal modules are live). */
const upcoming: Record<UserRole, Record<string, { title: string; text: string; milestone: string }>> = {
  AGENT: {},
  TOUR_LEADER: {},
  PILGRIM: {},
  SUPERADMIN: {}, OWNER: {}, SALES_CS: {}, FINANCE: {}, OPERATIONS: {},
};

function ComingSoon({ title, text, milestone }: { title: string; text: string; milestone: string }) {
  return (
    <section className="portal-card portal-soon" aria-labelledby="soon-title">
      <span className="portal-soon-icon"><CalendarClock size={22} aria-hidden="true" /></span>
      <span className="admin-badge neutral"><span className="badge-dot" />Segera hadir · {milestone}</span>
      <h1 id="soon-title">{title}</h1>
      <p>{text}</p>
      <p className="muted">Fitur ini dijadwalkan pada fase lanjutan. Belum ada data yang ditampilkan agar demo tidak menampilkan angka buatan.</p>
    </section>
  );
}

function More() {
  const { access, actor } = useDemo();
  const role = roles[access.role];
  return (
    <>
      <section className="portal-card">
        <h1>Akun demo</h1>
        <Fields data={{ Peran: role.label, Persona: actor.name }} />
      </section>
      {access.role === "AGENT" && (
        <section className="portal-card">
          <h2>Menu mitra lainnya</h2>
          <div style={{ display: "grid", gap: 8, justifyItems: "start" }}>
            <Link className="text-button" href="/portal/agen/paket">Katalog paket & link referral →</Link>
            <Link className="text-button" href="/portal/agen/promosi">Materi promosi & brosur PDF →</Link>
            <Link className="text-button" href="/portal/agen/leads">Pengajuan prospek & konversi →</Link>
            <Link className="text-button" href="/portal/agen/karier">Jenjang karier & kualifikasi →</Link>
            <Link className="text-button" href="/portal/agen/payout">Riwayat pencairan &amp; slip pencairan →</Link>
          </div>
        </section>
      )}
      {access.role === "TOUR_LEADER" && (
        <section className="portal-card">
          <h2>Menu lapangan lainnya</h2>
          <div style={{ display: "grid", gap: 8, justifyItems: "start" }}>
            <Link className="text-button" href="/portal/tour-leader/itinerary">Pelaksanaan itinerary harian →</Link>
            <Link className="text-button" href="/portal/tour-leader/perlengkapan">Perlengkapan & kontak operasional →</Link>
            <Link className="text-button" href="/portal/tour-leader/pengumuman">Pengumuman rombongan →</Link>
            <Link className="text-button" href="/portal/tour-leader/riwayat">Riwayat penugasan keberangkatan →</Link>
          </div>
        </section>
      )}
      {access.role === "PILGRIM" && (
        <section className="portal-card">
          <h2>Layanan jamaah lainnya</h2>
          <div style={{ display: "grid", gap: 8, justifyItems: "start" }}>
            <Link className="text-button" href="/portal/jamaah/perlengkapan">Perlengkapan & bukti serah terima →</Link>
            <Link className="text-button" href="/portal/jamaah/profil">Profil jamaah, keluarga & bantuan CS →</Link>
          </div>
        </section>
      )}
      <section className="portal-card portal-actions">
        <Link className="admin-button primary" href="/admin/login?switch=1"><Repeat2 size={16} aria-hidden="true" />Ganti akses demo</Link>
        <form action={logout}><button className="admin-button"><LogOut size={16} aria-hidden="true" />Keluar</button></form>
      </section>
      <p className="admin-notice">
        <Info size={13} aria-hidden="true" style={{ display: "inline", marginRight: 6 }} />
        Akses demo tanpa kata sandi, bukan keamanan produksi. Data fiktif tersimpan di browser ini.
      </p>
    </>
  );
}

export function PortalScreen({ section }: { section: string }) {
  const { access, actor } = useDemo();
  if (section === "lainnya") return <More />;
  if (!actor.found) {
    return (
      <section className="portal-card portal-soon">
        <span className="portal-soon-icon"><UserRound size={22} aria-hidden="true" /></span>
        <h1>Persona demo tidak ditemukan</h1>
        <p>Data {actor.id} tidak ada di browser ini, misalnya karena data demo direset atau diubah. Pilih ulang persona di halaman akses demo.</p>
        <Link className="admin-button primary" href="/admin/login?switch=1">Pilih ulang persona</Link>
      </section>
    );
  }
  if (access.role === "AGENT") {
    if (section === "jamaah") return <AgentJamaah />;
    if (section === "tim") return <AgentTim />;
    if (section === "komisi") return <AgentKomisi />;
    if (section === "payout") return <AgentKomisi initialTab="pencairan" />;
    if (section === "karier") return <AgentKarier />;
    if (section === "leads") return <AgentLeads />;
    if (section === "paket") return <AgentPaketCatalog />;
    if (section === "promosi") return <AgentPromosi />;
    return <AgentHome />;
  }
  if (access.role === "TOUR_LEADER") {
    if (section === "rombongan") return <TourLeaderRombongan />;
    if (section === "presensi") return <TourLeaderPresensi />;
    if (section === "insiden") return <TourLeaderInsiden />;
    if (section === "itinerary") return <TourLeaderItinerary />;
    if (section === "perlengkapan") return <TourLeaderPerlengkapan />;
    if (section === "pengumuman") return <TourLeaderPengumuman />;
    if (section === "riwayat") return <TourLeaderRiwayat />;
    return <TourLeaderHome />;
  }
  if (access.role === "PILGRIM") {
    if (section === "pembayaran") return <PilgrimPembayaran />;
    if (section === "dokumen") return <PilgrimDokumen />;
    if (section === "perjalanan") return <PilgrimPerjalanan />;
    if (section === "perlengkapan") return <PilgrimPerlengkapan />;
    if (section === "profil") return <PilgrimProfil />;
    return <PilgrimHome />;
  }
  if (section) {
    const f = upcoming[access.role]?.[section];
    return f ? <ComingSoon {...f} /> : null;
  }
  return null;
}
