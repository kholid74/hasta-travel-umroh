"use client";
import Link from "next/link";
import { CalendarClock, Info, LogOut, Repeat2, UserRound } from "lucide-react";
import { logout } from "@/app/admin/actions";
import { roles, type UserRole } from "@/content/admin/roles";
import { useDemo } from "@/components/admin/Store";
import { Badge, Fields, SimulationDate } from "@/components/admin/ui";
import { AgentHome, AgentJamaah, AgentKarier, AgentLeads, AgentTim } from "./AgentPortal";
import {
  PilgrimDokumen,
  PilgrimHome,
  PilgrimPembayaran,
  PilgrimPerjalanan,
  PilgrimPerlengkapan,
  PilgrimProfil,
} from "./PilgrimPortal";

/** Planned portal features delivered in subsequent waves (Wave 2 Tour Leader, Wave 3 Commissions). */
const upcoming: Record<UserRole, Record<string, { title: string; text: string; milestone: string }>> = {
  AGENT: {
    komisi: { title: "Komisi & payout", text: "Riwayat komisi per booking, persetujuan, dan bukti payout simulasi.", milestone: "M3.3" },
  },
  TOUR_LEADER: {
    rombongan: { title: "Rombongan", text: "Manifest ringkas, kamar, dan bus untuk keberangkatan yang ditugaskan kepada Anda.", milestone: "M4.2" },
    presensi: { title: "Presensi", text: "Presensi bandara, bus, dan kegiatan langsung dari ponsel.", milestone: "M4.2" },
    insiden: { title: "Laporan insiden", text: "Catat dan pantau kejadian di lapangan bersama tim operasional.", milestone: "M4.2" },
  },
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
      <p className="muted">Fitur ini dijadwalkan pada milestone {milestone}. Belum ada data yang ditampilkan agar demo tidak menampilkan angka buatan.</p>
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
            <Link className="text-button" href="/portal/agen/leads">Pengajuan prospek & konversi →</Link>
            <Link className="text-button" href="/portal/agen/komisi">Status komisi & pencairan →</Link>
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

function TourLeaderHome() {
  const { actor } = useDemo();
  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL TOUR LEADER</span>
        <h1>Assalamu&apos;alaikum, {actor.name.replace(/^Ust\.\s+/, "").split(" ")[0]}</h1>
        <p>{actor.id}</p>
        <SimulationDate className="on-dark" />
      </section>
      <section className="portal-card">
        <h2>Belum ada penugasan keberangkatan</h2>
        <p className="muted">
          Penugasan tour leader ke rombongan dibuat oleh tim Operasional mulai milestone M4.2. Saat ini nama tour leader di modul Keberangkatan masih berupa teks dan belum terhubung ke akun ini.
        </p>
      </section>
      <section className="portal-card">
        <h2>Yang sedang disiapkan</h2>
        <ul className="portal-list">
          {Object.values(upcoming.TOUR_LEADER).map(f => (
            <li key={f.title}>
              <b>{f.title}</b>
              <span>{f.text}</span>
              <Badge>{`Segera · ${f.milestone}`}</Badge>
            </li>
          ))}
        </ul>
      </section>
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
    if (section === "karier") return <AgentKarier />;
    if (section === "leads") return <AgentLeads />;
    if (section === "komisi") return <ComingSoon {...upcoming.AGENT.komisi} />;
    return <AgentHome />;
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
  return <TourLeaderHome />;
}
