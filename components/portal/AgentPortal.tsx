"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Copy, ExternalLink, FileDown, Info, Plus, Share2 } from "lucide-react";
import { useDemo } from "@/components/admin/Store";
import { PdfPreviewModal } from "@/components/admin/PdfDocumentButton";
import { Badge, Fields, Modal, Progress, SimulationDate } from "@/components/admin/ui";
import {
  agentBookings,
  agentPilgrims,
  dateLabel,
  isBookingAttributedToAgent,
  members,
  outstanding,
  packageForBooking,
  paymentStatus,
  submitAgentLead,
} from "@/lib/admin/model";
import {
  agentCommissionSummary,
  derivedCommissionStatus,
  isEntryReversed,
  liveRewardProgress,
} from "@/lib/admin/commissions";
import {
  commissionStatementDocument,
  packageBrochureDocument,
  payoutSlipDocument,
} from "@/lib/admin/financial-documents";
import { DEMO_TODAY } from "@/content/admin/seed";
import type { CommissionLedgerEntry, CommissionTrigger, ProductType } from "@/content/admin/types";
import { rupiah, rupiahSingkat } from "@/lib/format";
import {
  allDescendantsOf,
  CAREER_METRIC_LABELS,
  computeCareerProgress,
  DEFAULT_CAREER_LEVELS,
  downlinesOf,
  levelLabelFromId,
  maskPhone,
} from "@/content/admin/career";

export function AgentHome() {
  const { state, access } = useDemo();
  const [copied, setCopied] = useState<string | null>(null);
  const [showLeadModal, setShowLeadModal] = useState(false);
  const [origin, setOrigin] = useState(state.settings.website || "https://travel-umroh.demo.kalsara.id");

  useEffect(() => {
    if (typeof window !== "undefined") {
      // Match the current deployment origin for copyable referral links after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOrigin(window.location.origin);
    }
  }, []);

  const agent = state.agents.find(a => a.id === access.personaId)!;
  const pilgrims = agentPilgrims(state, agent.id);
  const bookings = agentBookings(state, agent.id);
  const agentLeads = state.leads.filter(l => l.agentId === agent.id);
  const activeLeads = agentLeads.filter(l => !["Lost", "Won"].includes(l.stage));
  const progress = computeCareerProgress(state, agent.id, "2026-Q4");
  const commissionSummary = agentCommissionSummary(state, agent.id, DEMO_TODAY);
  const latestEntries = [...commissionSummary.entries].sort((a, b) => b.earnedOn.localeCompare(a.earnedOn)).slice(0, 2);

  const referralPath = `/paket-umroh?ref=${encodeURIComponent(agent.code)}`;
  const referralLink = `${origin.replace(/\/$/, "")}${referralPath}`;

  const copyToClipboard = (text: string, key: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL MITRA</span>
        <h1>Assalamu&apos;alaikum, {agent.name.split(" ")[0]}</h1>
        <p>{agent.code} · {agent.level} · {agent.city}</p>
        <SimulationDate className="on-dark" />
      </section>

      <section className="portal-card">
        <h2>Kode Referral & Tautan Berbagi</h2>
        <p className="muted" style={{ fontSize: 13 }}>
          Bagikan tautan katalog ke calon jamaah. Kode Anda disertakan otomatis saat pengunjung berkonsultasi via WhatsApp.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#f5f6f4", padding: "10px 14px", borderRadius: 8, gap: 8, minWidth: 0 }}>
            <div style={{ minWidth: 0 }}>
              <small style={{ color: "var(--a-muted)", display: "block", fontSize: 11 }}>Kode Referral Pribadi</small>
              <strong style={{ fontSize: 16, color: "#16291e" }}>{agent.code}</strong>
            </div>
            <button
              type="button"
              className="text-button"
              onClick={() => copyToClipboard(agent.code, "code")}
              style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}
            >
              {copied === "code" ? <Check size={14} /> : <Copy size={14} />}
              {copied === "code" ? "Tersalin" : "Salin kode"}
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#f5f6f4", padding: "10px 14px", borderRadius: 8, gap: 8, minWidth: 0 }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <small style={{ color: "var(--a-muted)", display: "block", fontSize: 11 }}>Tautan Katalog Publik</small>
              <span style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", display: "block", whiteSpace: "nowrap" }}>
                {referralLink}
              </span>
            </div>
            <button
              type="button"
              className="text-button"
              onClick={() => copyToClipboard(referralLink, "link")}
              style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}
            >
              {copied === "link" ? <Check size={14} /> : <Copy size={14} />}
              {copied === "link" ? "Tersalin" : "Salin link"}
            </button>
          </div>
        </div>
        <div className="admin-actions" style={{ marginTop: 4 }}>
          <button
            type="button"
            className="admin-button primary"
            onClick={() => setShowLeadModal(true)}
            style={{ flex: "1 1 200px" }}
          >
            <Plus size={14} /> Ajukan calon jamaah baru
          </button>
          <Link className="admin-button" href="/portal/agen/paket">
            Katalog paket →
          </Link>
          <Link className="admin-button" href="/portal/agen/promosi">
            Materi promosi →
          </Link>
        </div>
        <Link className="text-button" href="/portal/agen/leads" style={{ marginTop: 2 }}>
          Lihat daftar pengajuan prospek ({agentLeads.length}) →
        </Link>
      </section>

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <h2>Ringkasan Komisi & Pencairan</h2>
          <Link className="text-button" href="/portal/agen/komisi">Buka komisi →</Link>
        </div>
        <div className="portal-quick-grid">
          <div style={{ background: "#f9faf8", padding: 12, borderRadius: 8 }}>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>Siap Pencairan</small>
            <strong style={{ fontSize: 16, display: "block", color: "#16291e" }}>{rupiah(commissionSummary.payable)}</strong>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>Total tercatat {rupiahSingkat(commissionSummary.netEarned)}</small>
          </div>
          <div style={{ background: "#f9faf8", padding: 12, borderRadius: 8 }}>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>Sudah Dibayar</small>
            <strong style={{ fontSize: 16, display: "block", color: "#16291e" }}>{rupiah(commissionSummary.paid)}</strong>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>
              {commissionSummary.pendingQualificationBookings.length} booking menunggu syarat komisi
            </small>
          </div>
        </div>
        {latestEntries.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, marginTop: 4 }}>
            {latestEntries.map(entry => (
              <div key={entry.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, fontSize: 12, borderTop: "1px solid var(--a-line)", paddingTop: 6, minWidth: 0 }}>
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{entry.reason}</span>
                <strong style={{ flexShrink: 0, color: entry.amount < 0 ? "#b3261e" : "#16291e" }}>{rupiah(entry.amount)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="portal-stats">
        <div>
          <strong>{pilgrims.length}</strong>
          <small>Jamaah terhubung</small>
        </div>
        <div>
          <strong>{bookings.length}</strong>
          <small>Booking aktif</small>
        </div>
        <div>
          <strong>{activeLeads.length}</strong>
          <small>Prospek diproses</small>
        </div>
        <div>
          <strong>{agentLeads.filter(l => Boolean(l.bookingId)).length}</strong>
          <small>Prospek jadi booking</small>
        </div>
      </div>

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <h2>Progres Karier Kuartal Ini (2026-Q4)</h2>
          <Badge>{agent.level}</Badge>
        </div>
        <div className="portal-quick-grid">
          <div style={{ background: "#f9faf8", padding: 12, borderRadius: 8 }}>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>Jamaah Pribadi</small>
            <strong style={{ fontSize: 18, display: "block", color: "#16291e" }}>{progress.metrics.personalPilgrims}</strong>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>{rupiahSingkat(progress.metrics.personalValue)}</small>
          </div>
          <div style={{ background: "#f9faf8", padding: 12, borderRadius: 8 }}>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>Jamaah Tim</small>
            <strong style={{ fontSize: 18, display: "block", color: "#16291e" }}>{progress.metrics.teamPilgrims}</strong>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>{rupiahSingkat(progress.metrics.teamValue)}</small>
          </div>
        </div>

        {progress.nextLevel && (
          <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>Syarat Level: {progress.nextLevel.levelName}</div>
            {progress.nextLevel.gaps.map(g => (
              <div key={g.metric} style={{ display: "grid", gap: 4 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                  <span>{g.label}</span>
                  <b>{g.current} / {g.required} {g.met ? "✓" : ""}</b>
                </div>
                <Progress value={Math.min(100, Math.round((g.current / g.required) * 100))} />
              </div>
            ))}
          </div>
        )}

        <Link className="text-button" href="/portal/agen/karier" style={{ marginTop: 6 }}>
          Buka rincian jenjang karier →
        </Link>
      </section>

      {showLeadModal && <SubmitLeadModal agent={agent} onClose={() => setShowLeadModal(false)} />}
    </>
  );
}

export function AgentLeads() {
  const { state, access } = useDemo();
  const [filter, setFilter] = useState<"Semua" | "Proses" | "Booking" | "Lost">("Semua");
  const [showLeadModal, setShowLeadModal] = useState(false);

  const agent = state.agents.find(a => a.id === access.personaId)!;
  const scopedLeads = state.leads.filter(l => l.agentId === agent.id);
  const visibleLeads = scopedLeads.filter(l => {
    if (filter === "Proses") return !["Booking", "Won", "Lost"].includes(l.stage);
    if (filter === "Booking") return Boolean(l.bookingId) || ["Booking", "Won"].includes(l.stage);
    if (filter === "Lost") return l.stage === "Lost";
    return true;
  });

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL MITRA</span>
        <h1>Pengajuan Prospek</h1>
        <p>{scopedLeads.length} prospek terdaftar atas kode {agent.code}</p>
        <SimulationDate className="on-dark" />
      </section>

      <div className="admin-actions" style={{ justifyContent: "space-between" }}>
        <Link className="admin-button" href="/portal/agen">
          <ArrowLeft size={14} /> Beranda mitra
        </Link>
        <button type="button" className="admin-button primary" onClick={() => setShowLeadModal(true)}>
          <Plus size={14} /> Ajukan prospek
        </button>
      </div>

      <div className="portal-chip-row" role="group" aria-label="Filter status prospek">
        {(["Semua", "Proses", "Booking", "Lost"] as const).map(item => (
          <button
            key={item}
            type="button"
            className="portal-chip"
            aria-pressed={filter === item}
            onClick={() => setFilter(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {visibleLeads.length === 0 ? (
        <section className="portal-card">
          <h2>Belum ada prospek pada filter ini</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Ajukan calon jamaah baru agar tim Sales dapat menindaklanjuti dengan atribusi mitra {agent.code}.
          </p>
        </section>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {visibleLeads.map(lead => {
            const pkg = state.packages.find(p => p.id === lead.packageId) ?? state.hajjPackages.find(p => p.id === lead.packageId);
            const linkedBooking = lead.bookingId ? state.bookings.find(b => b.id === lead.bookingId) : undefined;
            const departure = linkedBooking ? state.departures.find(d => d.id === linkedBooking.departureId) : undefined;
            return (
              <section key={lead.id} className="portal-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <h2 style={{ fontSize: 16, overflowWrap: "anywhere" }}>{lead.name}</h2>
                    <p style={{ fontSize: 12, color: "var(--a-muted)" }}>{lead.phone}</p>
                  </div>
                  <Badge>{lead.stage}</Badge>
                </div>

                <div style={{ fontSize: 13, display: "grid", gap: 4, background: "#f8f9f7", padding: 12, borderRadius: 8 }}>
                  <div><b>Paket diminati:</b> {pkg?.name ?? lead.packageId}</div>
                  <div><b>Tanggal pengajuan / kontak:</b> {dateLabel(lead.lastContact)}</div>
                  <div><b>PIC Sales:</b> {lead.sales} · Follow-up {dateLabel(lead.followUp)}</div>
                  <div><b>Konversi:</b> {linkedBooking ? `${linkedBooking.id} · ${linkedBooking.status === "Batal" ? "Dibatalkan" : paymentStatus(state, linkedBooking)}` : "Belum dikonversi ke booking"}</div>
                  {departure && <div><b>Keberangkatan:</b> {departure.id} · {dateLabel(departure.date)}</div>}
                  {linkedBooking && <div><b>Nilai booking:</b> {rupiah(linkedBooking.total)}</div>}
                </div>

                {lead.notes.length > 0 && (
                  <p className="muted" style={{ fontSize: 12 }}>
                    Catatan terbaru: {lead.notes[lead.notes.length - 1]}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}

      {showLeadModal && <SubmitLeadModal agent={agent} onClose={() => setShowLeadModal(false)} />}
    </>
  );
}

export function AgentJamaah() {
  const { state, access } = useDemo();
  const agent = state.agents.find(a => a.id === access.personaId)!;
  const pilgrims = agentPilgrims(state, agent.id);

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL MITRA</span>
        <h1>Jamaah Binaan</h1>
        <p>{pilgrims.length} jamaah terhubung dengan akun Anda</p>
      </section>

      <p className="admin-notice" style={{ fontSize: 12 }}>
        <Info size={13} aria-hidden="true" style={{ display: "inline", marginRight: 6 }} />
        Nomor telepon disamarkan untuk perlindungan data pribadi jamaah. Hubungi tim biro bila perlu kontak langsung.
      </p>

      {pilgrims.length === 0 ? (
        <section className="portal-card">
          <p className="muted">Belum ada jamaah yang terhubung ke kode referral Anda.</p>
          <Link className="admin-button primary" href="/portal/agen">Bagikan kode referral</Link>
        </section>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {pilgrims.map(j => {
            const b = state.bookings.find(
              item => item.status === "Aktif" && item.jamaahId === j.id && isBookingAttributedToAgent(state, item, agent.id),
            );
            const d = state.departures.find(dep => dep.id === b?.departureId);
            const pkg = b ? packageForBooking(state, b) : undefined;
            return (
              <section key={j.id} className="portal-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <h2 style={{ fontSize: 16 }}>{j.name}</h2>
                    <p style={{ fontSize: 12, color: "var(--a-muted)" }}>
                      {maskPhone(j.phone)} · {j.city}
                    </p>
                  </div>
                  {b && <Badge>{paymentStatus(state, b)}</Badge>}
                </div>

                {b ? (
                  <div style={{ fontSize: 13, display: "grid", gap: 4, background: "#f8f9f7", padding: 12, borderRadius: 8 }}>
                    <div><b>Paket:</b> {pkg?.name ?? "Umrah"}</div>
                    <div><b>Keberangkatan:</b> {b.productType === "HAJJ_SPECIAL" ? "Haji Khusus (Menunggu Kuota)" : d ? dateLabel(d.date) : "Belum dijadwalkan"}</div>
                    <div><b>Tagihan:</b> {rupiah(b.total)}</div>
                    <div><b>Sisa Tagihan:</b> {rupiah(outstanding(state, b))}</div>
                  </div>
                ) : (
                  <p className="muted" style={{ fontSize: 12 }}>Belum memiliki booking aktif dengan atribusi mitra Anda.</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

export function AgentTim() {
  const { state, access } = useDemo();
  const agent = state.agents.find(a => a.id === access.personaId)!;
  const upline = agent.parentId ? state.agents.find(a => a.id === agent.parentId) : undefined;
  const directDownlines = downlinesOf(state, agent.id);
  const totalNetwork = allDescendantsOf(state, agent.id);

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL MITRA</span>
        <h1>Jaringan Tim</h1>
        <p>Struktur pembinaan mitra dan performa jaringan</p>
      </section>

      <section className="portal-card">
        <h2>Pembina Anda (Upline)</h2>
        {upline ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div>
              <strong style={{ fontSize: 15 }}>{upline.name}</strong>
              <p style={{ fontSize: 12, color: "var(--a-muted)" }}>{upline.code} · {upline.city}</p>
            </div>
            <Badge>{upline.level}</Badge>
          </div>
        ) : (
          <p className="muted" style={{ fontSize: 13 }}>Top level · Anda terhubung langsung ke pusat (Hasta Travel HQ).</p>
        )}
      </section>

      <div className="portal-stats">
        <div>
          <strong>{directDownlines.length}</strong>
          <small>Mitra langsung</small>
        </div>
        <div>
          <strong>{totalNetwork.length}</strong>
          <small>Total anggota tim</small>
        </div>
      </div>

      <section className="portal-card">
        <h2>Mitra Binaan Langsung</h2>
        {directDownlines.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>Belum memiliki anggota mitra langsung di bawah koordinasi Anda.</p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {directDownlines.map(d => {
              const pCount = agentPilgrims(state, d.id).length;
              return (
                <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--a-line)", paddingBottom: 10, gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 14 }}>{d.name}</strong>
                    <div style={{ fontSize: 12, color: "var(--a-muted)" }}>{d.code} · {d.city} · {pCount} jamaah</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <Badge>{d.level}</Badge>
                    <div style={{ fontSize: 11, color: "var(--a-muted)", marginTop: 2 }}>
                      {d.accountStatus === "ACTIVE" ? "Aktif" : d.accountStatus === "SUSPENDED" ? "Ditangguhkan" : "Nonaktif"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div style={{ marginTop: 8 }}>
          <Link className="text-button" href="/portal/agen/karier">Buka jenjang karier & kualifikasi →</Link>
        </div>
      </section>
    </>
  );
}

export function AgentKarier() {
  const { state, access } = useDemo();
  const agent = state.agents.find(a => a.id === access.personaId)!;
  const progress = computeCareerProgress(state, agent.id, "2026-Q4");
  const snapshots = (state.careerSnapshots ?? []).filter(s => s.agentId === agent.id);

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL MITRA</span>
        <h1>Jenjang Karier</h1>
        <p>Tingkatan level dan evaluasi capaian kuartalan</p>
      </section>

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>Level Karier Anda</small>
            <h2 style={{ fontSize: 20 }}>{agent.level}</h2>
          </div>
          <Badge>{`Kualifikasi: ${levelLabelFromId(progress.qualifiesForLevelId)}`}</Badge>
        </div>

        <div className="portal-quick-grid" style={{ marginTop: 10 }}>
          <div style={{ background: "#f9faf8", padding: 12, borderRadius: 8 }}>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>Jamaah Pribadi</small>
            <strong style={{ fontSize: 18, display: "block" }}>{progress.metrics.personalPilgrims}</strong>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>{rupiahSingkat(progress.metrics.personalValue)}</small>
          </div>
          <div style={{ background: "#f9faf8", padding: 12, borderRadius: 8 }}>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>Jamaah Tim</small>
            <strong style={{ fontSize: 18, display: "block" }}>{progress.metrics.teamPilgrims}</strong>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>{rupiahSingkat(progress.metrics.teamValue)}</small>
          </div>
        </div>

        {progress.nextLevel && (
          <div style={{ marginTop: 14, display: "grid", gap: 10, borderTop: "1px solid var(--a-line)", paddingTop: 14 }}>
            <h3 style={{ fontSize: 14 }}>Target Level Berikutnya: {progress.nextLevel.levelName}</h3>
            {progress.nextLevel.gaps.map(g => (
              <div key={g.metric} style={{ display: "grid", gap: 4 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <span>{g.label}</span>
                  <b>{g.current} / {g.required} {g.met ? "✓ Memenuhi" : ""}</b>
                </div>
                <Progress value={Math.min(100, Math.round((g.current / g.required) * 100))} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="portal-card">
        <h2>Tingkatan Level Hasta Travel</h2>
        <div style={{ display: "grid", gap: 10 }}>
          {DEFAULT_CAREER_LEVELS.map(lvl => (
            <div key={lvl.id} style={{ padding: 12, background: lvl.id === agent.levelId ? "#f3f8f1" : "#fafbfc", border: "1px solid var(--a-line)", borderRadius: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <b>{lvl.name}</b>
                {lvl.id === agent.levelId && <Badge>Posisi Anda</Badge>}
              </div>
              <p style={{ fontSize: 12, color: "var(--a-muted)", margin: "4px 0 8px" }}>{lvl.description}</p>
              <div style={{ fontSize: 11 }}>
                <b>Syarat:</b> {lvl.requirements.length === 0 ? "Level awal" : lvl.requirements.map(r => `${r.min} ${r.metric === "PERSONAL_PILGRIMS" ? "jamaah pribadi" : r.metric === "TEAM_PILGRIMS" ? "jamaah tim" : "mitra aktif"}`).join(" · ")}
              </div>
            </div>
          ))}
        </div>
      </section>

      {snapshots.length > 0 && (
        <section className="portal-card">
          <h2>Riwayat Evaluasi Terkunci</h2>
          <div style={{ display: "grid", gap: 8 }}>
            {snapshots.map(s => (
              <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f8f9f7", padding: "10px 12px", borderRadius: 8, fontSize: 12 }}>
                <div>
                  <strong>{s.periodId}</strong>
                  <div style={{ color: "var(--a-muted)" }}>
                    {s.metrics.personalPilgrims} jamaah pribadi · {s.metrics.teamPilgrims} tim
                  </div>
                </div>
                <Badge>{levelLabelFromId(s.levelAfterId)}</Badge>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const ENTRY_TYPE_TEXT: Record<CommissionLedgerEntry["type"], string> = {
  PERSONAL: "Komisi Langsung",
  OVERRIDE: "Komisi Jaringan",
  BONUS: "Bonus Penghargaan",
  REVERSAL: "Pembalikan",
  ADJUSTMENT: "Penyesuaian",
};

const STATUS_BADGE_TEXT = {
  PENDING_HOLD: "Masa tunggu",
  PAYABLE: "Siap cair",
  IN_PAYOUT: "Diproses",
  PAID: "Dibayar",
  REVERSED: "Dibatalkan",
} as const;

const PAYOUT_STATE_TEXT = {
  DRAFT: "Draf · Menunggu persetujuan Owner",
  APPROVED: "Disetujui · Siap dibayar Finance",
  PAID: "Dibayar (Simulasi)",
  VOID: "Dibatalkan",
} as const;

const AGENT_TRIGGER_LABELS: Record<CommissionTrigger, string> = {
  FULLY_PAID: "Pembayaran lunas",
  FIRST_PAYMENT_VERIFIED: "Pembayaran pertama terverifikasi",
  DEPARTED: "Sudah berangkat",
};

const REWARD_BADGE_LABELS: Record<string, string> = {
  ELIGIBLE: "Memenuhi syarat",
  APPROVED: "Disetujui",
  FULFILLED: "Diserahkan",
  VOID: "Dibatalkan",
};

export function AgentKomisi({ initialTab = "komisi" }: { initialTab?: "komisi" | "pencairan" | "reward" }) {
  const { state, access } = useDemo();
  const [tab, setTab] = useState<"komisi" | "pencairan" | "reward">(initialTab);
  const [typeFilter, setTypeFilter] = useState<"ALL" | CommissionLedgerEntry["type"]>("ALL");
  const [selectedEntry, setSelectedEntry] = useState<CommissionLedgerEntry | null>(null);
  const [slipPayoutId, setSlipPayoutId] = useState<string | null>(null);
  const [showStatementPdf, setShowStatementPdf] = useState(false);

  const agent = state.agents.find(a => a.id === access.personaId)!;
  const summary = agentCommissionSummary(state, agent.id, DEMO_TODAY);
  const ownPayouts = (state.payouts ?? []).filter(p => p.agentId === agent.id);
  const ownAchievements = (state.rewardAchievements ?? []).filter(a => a.agentId === agent.id);
  const programs = state.rewardPrograms ?? [];

  const filteredEntries = summary.entries.filter(e => typeFilter === "ALL" || e.type === typeFilter);

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL MITRA</span>
        <h1>Komisi & Pencairan</h1>
        <p>{agent.code} · {agent.level}</p>
        <SimulationDate className="on-dark" />
      </section>

      <div className="portal-quick-grid">
        <section className="portal-card" style={{ gap: 4 }}>
          <small className="muted">Komisi Langsung</small>
          <strong style={{ fontSize: 18, color: "#16291e" }}>{rupiah(summary.personalGross)}</strong>
          <small className="muted">Dari jamaah pribadi</small>
        </section>
        <section className="portal-card" style={{ gap: 4 }}>
          <small className="muted">Komisi Jaringan</small>
          <strong style={{ fontSize: 18, color: "#16291e" }}>{rupiah(summary.overrideGross)}</strong>
          <small className="muted">Komisi dari jaringan agen</small>
        </section>
        <section className="portal-card" style={{ gap: 4 }}>
          <small className="muted">Siap Pencairan</small>
          <strong style={{ fontSize: 18, color: "#16291e" }}>{rupiah(summary.payable)}</strong>
          <small className="muted">Masa tunggu: {rupiahSingkat(summary.pendingHold)} · Diproses: {rupiahSingkat(summary.inPayout)}</small>
        </section>
        <section className="portal-card" style={{ gap: 4 }}>
          <small className="muted">Sudah Dibayar</small>
          <strong style={{ fontSize: 18, color: "#16291e" }}>{rupiah(summary.paid)}</strong>
          <small className="muted">Penghargaan &amp; koreksi: {rupiahSingkat(summary.bonusTotal + summary.reversalsAndAdjustments)}</small>
        </section>
      </div>

      <section className="portal-card" style={{ padding: 14, gap: 6, fontSize: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
          <span className="muted">Rekonsiliasi total tercatat (neto):</span>
          <strong>{rupiah(summary.netEarned)}</strong>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", color: "var(--a-muted)", fontSize: 11 }}>
          <span>Siap cair {rupiah(summary.payable)}</span>
          <span>· Masa tunggu {rupiah(summary.pendingHold)}</span>
          <span>· Diproses {rupiah(summary.inPayout)}</span>
          <span>· Sudah dibayar {rupiah(summary.paid)}</span>
        </div>
      </section>

      {summary.pendingQualificationDetails.length > 0 && (
        <div className="admin-notice" style={{ fontSize: 12, display: "grid", gap: 4 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Info size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
            <b>{summary.pendingQualificationDetails.length} booking terhubung belum memenuhi syarat pencatatan komisi:</b>
          </div>
          {summary.pendingQualificationDetails.map(item => (
            <div key={item.booking.id} style={{ paddingLeft: 19 }}>
              {item.booking.id} · Syarat <b>{AGENT_TRIGGER_LABELS[item.trigger]}</b> ({item.summary})
            </div>
          ))}
        </div>
      )}

      <div className="portal-chip-row" role="tablist" aria-label="Bagian komisi mitra">
        {([
          ["komisi", `Riwayat Komisi (${summary.entries.length})`],
          ["pencairan", `Pencairan (${ownPayouts.length})`],
          ["reward", `Penghargaan (${programs.length})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className="portal-chip"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "komisi" && (
        <>
          <div className="admin-actions" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <div className="portal-chip-row" role="group" aria-label="Filter jenis komisi">
              {(["ALL", "PERSONAL", "OVERRIDE", "BONUS", "REVERSAL"] as const).map(k => (
                <button
                  key={k}
                  type="button"
                  className="portal-chip"
                  aria-pressed={typeFilter === k}
                  onClick={() => setTypeFilter(k)}
                >
                  {k === "ALL" ? "Semua" : ENTRY_TYPE_TEXT[k]}
                </button>
              ))}
            </div>
            <button type="button" className="admin-button" onClick={() => setShowStatementPdf(true)}>
              <FileDown size={14} /> Laporan Komisi (PDF)
            </button>
          </div>

          {filteredEntries.length === 0 ? (
            <section className="portal-card">
              <p className="muted" style={{ fontSize: 13 }}>Belum ada entri komisi pada filter ini.</p>
            </section>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {filteredEntries.map(entry => {
                const status = derivedCommissionStatus(entry, state, DEMO_TODAY);
                const revBadge = status === "PAID" && entry.type !== "REVERSAL" && isEntryReversed(entry, state);
                return (
                  <section key={entry.id} className="portal-card" data-commission-entry={entry.id}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ fontSize: 14, display: "block" }}>{ENTRY_TYPE_TEXT[entry.type]}{entry.tierDepth ? ` · Tingkat ${entry.tierDepth}` : ""}</strong>
                        <small style={{ color: "var(--a-muted)" }}>{entry.bookingId || entry.id}</small>
                      </div>
                      <Badge>{revBadge ? "Dibayar · Booking batal" : STATUS_BADGE_TEXT[status]}</Badge>
                    </div>
                    <p style={{ fontSize: 13 }}>{entry.reason}</p>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, borderTop: "1px solid var(--a-line)", paddingTop: 8 }}>
                      <div>
                        <strong style={{ fontSize: 15, color: entry.amount < 0 ? "#b3261e" : "#16291e" }}>{rupiah(entry.amount)}</strong>
                        <div style={{ fontSize: 11, color: "var(--a-muted)" }}>Tanggal {dateLabel(entry.earnedOn)}</div>
                      </div>
                      <button type="button" className="text-button" onClick={() => setSelectedEntry(entry)}>Rincian perhitungan</button>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "pencairan" && (
        ownPayouts.length === 0 ? (
          <section className="portal-card">
            <p className="muted" style={{ fontSize: 13 }}>Belum ada riwayat pencairan yang disiapkan oleh Finance untuk akun Anda.</p>
          </section>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {ownPayouts.map(po => (
              <section key={po.id} className="portal-card" data-payout-card={po.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <h2 style={{ fontSize: 16 }}>{po.periodLabel}</h2>
                    <small style={{ color: "var(--a-muted)" }}>{po.id} · {po.entryIds.length} entri</small>
                  </div>
                  <Badge>{PAYOUT_STATE_TEXT[po.status]}</Badge>
                </div>
                <div style={{ fontSize: 13, display: "grid", gap: 4, background: "#f8f9f7", padding: 12, borderRadius: 8 }}>
                  <div><b>Bruto:</b> {rupiah(po.gross)}</div>
                  <div><b>Potongan / Pembalikan:</b> {rupiah(po.deductions)}</div>
                  <div><b>Total Bersih:</b> <strong>{rupiah(po.net)}</strong></div>
                  {po.reference && <div><b>Referensi simulasi:</b> {po.reference} ({dateLabel(po.paidAt)})</div>}
                </div>
                {po.status !== "VOID" && (
                  <button type="button" className="admin-button" onClick={() => setSlipPayoutId(po.id)}>
                    <FileDown size={14} /> Pratinjau Slip Pencairan (PDF)
                  </button>
                )}
              </section>
            ))}
          </div>
        )
      )}

      {tab === "reward" && (
        <div style={{ display: "grid", gap: 12 }}>
          {programs.map(prog => {
            const progState = liveRewardProgress(state, agent.id, prog);
            const ach = ownAchievements.find(a => a.programId === prog.id && a.status !== "VOID");
            return (
              <section key={prog.id} className="portal-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <h2 style={{ fontSize: 16 }}>{prog.name}</h2>
                    <small style={{ color: "var(--a-muted)" }}>Target {CAREER_METRIC_LABELS[prog.metric]} ≥ {prog.threshold} · {prog.periodId}</small>
                  </div>
                  <Badge>{ach ? (REWARD_BADGE_LABELS[ach.status] ?? ach.status) : "Berjalan"}</Badge>
                </div>
                <p style={{ fontSize: 13 }}><b>Hadiah:</b> {prog.reward.kind === "CASH" ? rupiah(prog.reward.amount) : prog.reward.description}</p>
                <div style={{ display: "grid", gap: 4 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                    <span>Capaian berjalan</span>
                    <b>{progState.current} / {progState.threshold}</b>
                  </div>
                  <Progress value={progState.percent} />
                </div>
                <small className="muted">{prog.notes}</small>
              </section>
            );
          })}
        </div>
      )}

      {selectedEntry && (() => {
        const entryBooking = selectedEntry.bookingId ? state.bookings.find(b => b.id === selectedEntry.bookingId) : undefined;
        const entryPkg = entryBooking ? packageForBooking(state, entryBooking) : undefined;
        const entryPolicy = selectedEntry.policyId ? (state.commissionPolicies ?? []).find(p => p.id === selectedEntry.policyId) : undefined;
        const entryStatus = derivedCommissionStatus(selectedEntry, state, DEMO_TODAY);
        const basisText = selectedEntry.basisSnapshot.basisKind === "PERCENT_OF_CONTRACT"
          ? `${(selectedEntry.basisSnapshot.basisValue / 100).toFixed(2).replace(/\.00$/, "")}% dari kontrak ${rupiah(selectedEntry.basisSnapshot.contractAmount)}`
          : selectedEntry.basisSnapshot.basisKind === "FLAT_PER_PILGRIM"
            ? `Nominal tetap per jamaah · Nilai kontrak ${rupiah(selectedEntry.basisSnapshot.contractAmount)}`
            : "Penyesuaian manual";
        const triggerLabel = AGENT_TRIGGER_LABELS[selectedEntry.basisSnapshot.trigger as CommissionTrigger] ?? "Penyesuaian manual";
        return (
          <Modal title="Rincian Komisi" onClose={() => setSelectedEntry(null)}>
            <Fields
              data={{
                "Nominal Komisi": rupiah(selectedEntry.amount),
                "Jenis Komisi": `${ENTRY_TYPE_TEXT[selectedEntry.type]}${selectedEntry.tierDepth ? ` (Tingkat ${selectedEntry.tierDepth})` : ""}`,
                Status: entryStatus === "PAID" && selectedEntry.type !== "REVERSAL" && isEntryReversed(selectedEntry, state)
                  ? "Dibayar · Booking batal (dikompensasi pada pembalikan)"
                  : STATUS_BADGE_TEXT[entryStatus],
                "Tanggal Perolehan": dateLabel(selectedEntry.earnedOn),
                "Mulai Dapat Dicairkan": dateLabel(selectedEntry.payableFrom),
                "Booking Sumber": entryBooking ? `${entryBooking.id}${entryPkg ? ` · ${entryPkg.name}` : ""}` : "-",
                "Dasar Perhitungan": basisText,
                "Syarat Kualifikasi": triggerLabel,
                "Kebijakan Acuan": entryPolicy ? `${entryPolicy.name} (v${selectedEntry.policyVersion})` : (selectedEntry.policyId ? `${selectedEntry.policyId} (v${selectedEntry.policyVersion})` : "Manual"),
                Keterangan: selectedEntry.reason,
              }}
            />
            <p className="muted" style={{ fontSize: 11, marginTop: 12, borderTop: "1px solid var(--a-line)", paddingTop: 10 }}>
              Referensi entri: {selectedEntry.id}{selectedEntry.payoutId ? ` · Pencairan: ${selectedEntry.payoutId}` : ""}
            </p>
          </Modal>
        );
      })()}

      {slipPayoutId && (
        <PdfPreviewModal
          title={`Slip Pencairan ${slipPayoutId}`}
          buildModel={() => payoutSlipDocument(state, slipPayoutId)}
          onClose={() => setSlipPayoutId(null)}
        />
      )}

      {showStatementPdf && (
        <PdfPreviewModal
          title={`Laporan Komisi ${agent.code}`}
          buildModel={() => commissionStatementDocument(state, agent.id)}
          onClose={() => setShowStatementPdf(false)}
        />
      )}
    </>
  );
}

export function AgentPaketCatalog() {
  const { state, access } = useDemo();
  const [category, setCategory] = useState<"ALL" | ProductType>("ALL");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [leadPackageId, setLeadPackageId] = useState<string | null>(null);
  const [brochureTarget, setBrochureTarget] = useState<{ type: ProductType; id: string; name: string } | null>(null);
  const [origin, setOrigin] = useState(state.settings.website || "https://travel-umroh.demo.kalsara.id");

  useEffect(() => {
    if (typeof window !== "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOrigin(window.location.origin);
    }
  }, []);

  const agent = state.agents.find(a => a.id === access.personaId)!;
  const umrahPackages = state.packages.filter(p =>
    p.status === "Terbit" && (!search || p.name.toLowerCase().includes(search.toLowerCase())),
  );
  const hajjPackages = state.hajjPackages.filter(p =>
    p.status === "Open" && (!search || p.name.toLowerCase().includes(search.toLowerCase())),
  );

  const copyText = (text: string, key: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">KATALOG PENJUALAN MITRA</span>
        <h1>Paket Umrah & Haji</h1>
        <p>Harga, jadwal keberangkatan, sisa kursi, dan tautan referral pribadi ({agent.code})</p>
      </section>

      <div className="admin-actions" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <input
          type="search"
          aria-label="Cari paket perjalanan"
          placeholder="Cari nama paket..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: "1 1 200px", minHeight: 40, padding: "8px 12px", borderRadius: 8, border: "1px solid var(--a-line)" }}
        />
        <Link className="admin-button" href="/portal/agen/promosi">Materi Promosi →</Link>
      </div>

      <div className="portal-chip-row" role="group" aria-label="Filter kategori paket">
        {([["ALL", "Semua"], ["UMRAH", "Umrah"], ["HAJJ_SPECIAL", "Haji Khusus"]] as const).map(([key, label]) => (
          <button key={key} type="button" className="portal-chip" aria-pressed={category === key} onClick={() => setCategory(key)}>
            {label}
          </button>
        ))}
      </div>

      {(category === "ALL" || category === "UMRAH") && (
        <div style={{ display: "grid", gap: 12 }}>
          {umrahPackages.map(pkg => {
            const deps = state.departures.filter(d => d.packageId === pkg.id && d.status === "Persiapan");
            const nextDep = deps[0];
            const seatsLeft = nextDep ? Math.max(0, nextDep.capacity - members(state, nextDep.id).length) : null;
            const refPath = `/paket-umroh/${pkg.slug}?ref=${encodeURIComponent(agent.code)}`;
            const refUrl = `${origin.replace(/\/$/, "")}${refPath}`;
            const waCopy = `Assalamu'alaikum, tersedia paket ${pkg.name} (${pkg.duration} hari) mulai ${rupiah(pkg.price.quad)} kamar Quad.${nextDep ? ` Keberangkatan ${dateLabel(nextDep.date)} (${nextDep.airline}).` : ""} Info & konsultasi dengan kode mitra ${agent.code}: ${refUrl} (Simulasi demo Hasta Travel)`;

            return (
              <section key={pkg.id} className="portal-card" data-agent-package={pkg.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <h2 style={{ fontSize: 16 }}>{pkg.name}</h2>
                    <small style={{ color: "var(--a-muted)" }}>Umrah {pkg.duration} hari · {pkg.tags.join(" · ") || "Reguler"}</small>
                  </div>
                  <Badge>{nextDep ? `${seatsLeft} kursi` : "Buka jadwal"}</Badge>
                </div>

                <div style={{ fontSize: 13, display: "grid", gap: 4, background: "#f8f9f7", padding: 12, borderRadius: 8 }}>
                  <div><b>Harga Quad / Triple / Double:</b> {rupiahSingkat(pkg.price.quad)} · {rupiahSingkat(pkg.price.triple)} · {rupiahSingkat(pkg.price.double)}</div>
                  <div><b>Hotel:</b> {pkg.makkahHotel.name} / {pkg.madinahHotel.name}</div>
                  <div><b>Jadwal terdekat:</b> {nextDep ? `${dateLabel(nextDep.date)} · ${nextDep.airline} (${seatsLeft}/${nextDep.capacity} kursi)` : "Hubungi tim Sales"}</div>
                </div>

                <div className="admin-actions" style={{ flexWrap: "wrap" }}>
                  <button type="button" className="admin-button primary" onClick={() => setLeadPackageId(pkg.id)}>
                    <Plus size={14} /> Ajukan prospek
                  </button>
                  <button type="button" className="admin-button" onClick={() => copyText(refUrl, `url-${pkg.id}`)}>
                    {copiedId === `url-${pkg.id}` ? <Check size={14} /> : <Copy size={14} />}
                    {copiedId === `url-${pkg.id}` ? "Link tersalin" : "Salin link paket"}
                  </button>
                  <button type="button" className="admin-button" onClick={() => copyText(waCopy, `wa-${pkg.id}`)}>
                    {copiedId === `wa-${pkg.id}` ? <Check size={14} /> : <Copy size={14} />}
                    {copiedId === `wa-${pkg.id}` ? "Pesan tersalin" : "Salin promo WA"}
                  </button>
                  <button type="button" className="admin-button" onClick={() => setBrochureTarget({ type: "UMRAH", id: pkg.id, name: pkg.name })}>
                    <FileDown size={14} /> Brosur PDF
                  </button>
                  <Link className="text-button" href={refPath}>
                    Pratinjau publik <ExternalLink size={12} style={{ display: "inline" }} />
                  </Link>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {(category === "ALL" || category === "HAJJ_SPECIAL") && (
        <div style={{ display: "grid", gap: 12 }}>
          {hajjPackages.map(h => {
            const registered = state.bookings.filter(b => b.hajjPackageId === h.id && b.status === "Aktif").length;
            const refPath = `/haji-khusus?ref=${encodeURIComponent(agent.code)}`;
            const refUrl = `${origin.replace(/\/$/, "")}${refPath}`;
            const hajjWaCopy = `Assalamu'alaikum, tersedia program ${h.name} (rencana keberangkatan ${h.departureYear}) dengan estimasi investasi ${h.currency} ${Number(h.sellingPrice).toLocaleString("id-ID")} (~${rupiahSingkat(Math.round(Number(h.sellingPrice) * Number(h.exchangeRate)))}). Info & konsultasi dengan kode mitra ${agent.code}: ${refUrl} (Simulasi demo Hasta Travel)`;
            return (
              <section key={h.id} className="portal-card" data-agent-package={h.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <h2 style={{ fontSize: 16 }}>{h.name}</h2>
                    <small style={{ color: "var(--a-muted)" }}>Haji Khusus · Rencana {h.departureYear}</small>
                  </div>
                  <Badge>{`${Math.max(0, h.capacity - registered)} kuota`}</Badge>
                </div>
                <div style={{ fontSize: 13, display: "grid", gap: 4, background: "#f8f9f7", padding: 12, borderRadius: 8 }}>
                  <div><b>Harga indikatif:</b> {h.currency} {Number(h.sellingPrice).toLocaleString("id-ID")} (estimasi {rupiah(Math.round(Number(h.sellingPrice) * Number(h.exchangeRate)))})</div>
                  <div><b>Fasilitas:</b> {h.inclusions.join(", ")}</div>
                </div>
                <div className="admin-actions" style={{ flexWrap: "wrap" }}>
                  <button type="button" className="admin-button primary" onClick={() => setLeadPackageId(h.id)}>
                    <Plus size={14} /> Ajukan prospek
                  </button>
                  <button type="button" className="admin-button" onClick={() => copyText(refUrl, `url-${h.id}`)}>
                    {copiedId === `url-${h.id}` ? <Check size={14} /> : <Copy size={14} />}
                    {copiedId === `url-${h.id}` ? "Link tersalin" : "Salin link Haji"}
                  </button>
                  <button type="button" className="admin-button" onClick={() => copyText(hajjWaCopy, `wa-${h.id}`)}>
                    {copiedId === `wa-${h.id}` ? <Check size={14} /> : <Copy size={14} />}
                    {copiedId === `wa-${h.id}` ? "Pesan tersalin" : "Salin promo WA"}
                  </button>
                  <button type="button" className="admin-button" onClick={() => setBrochureTarget({ type: "HAJJ_SPECIAL", id: h.id, name: h.name })}>
                    <FileDown size={14} /> Brosur PDF
                  </button>
                  <Link className="text-button" href={refPath}>Pratinjau publik →</Link>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {leadPackageId && <SubmitLeadModal agent={agent} initialPackageId={leadPackageId} onClose={() => setLeadPackageId(null)} />}
      {brochureTarget && (
        <PdfPreviewModal
          title={`Brosur ${brochureTarget.name}`}
          buildModel={() => packageBrochureDocument(state, brochureTarget.type, brochureTarget.id, agent.code)}
          onClose={() => setBrochureTarget(null)}
        />
      )}
    </>
  );
}

export function AgentPromosi() {
  const { state, access } = useDemo();
  const [copied, setCopied] = useState<string | null>(null);
  const [selectedPkgId, setSelectedPkgId] = useState(() => state.packages.find(p => p.status === "Terbit")?.id ?? state.hajjPackages.find(h => h.status === "Open")?.id ?? "");
  const [brochureTarget, setBrochureTarget] = useState<{ type: ProductType; id: string; name: string } | null>(null);
  const [origin, setOrigin] = useState(state.settings.website || "https://travel-umroh.demo.kalsara.id");

  useEffect(() => {
    if (typeof window !== "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOrigin(window.location.origin);
    }
  }, []);

  const agent = state.agents.find(a => a.id === access.personaId)!;
  const published = state.packages.filter(p => p.status === "Terbit");
  const openHajj = state.hajjPackages.filter(h => h.status === "Open");
  const umrahPkg = published.find(p => p.id === selectedPkgId);
  const hajjPkg = !umrahPkg ? openHajj.find(h => h.id === selectedPkgId) : undefined;
  const activeUmrah = umrahPkg ?? (!hajjPkg ? published[0] : undefined);
  const activeHajj = !activeUmrah ? (hajjPkg ?? openHajj[0]) : undefined;
  const nextDep = activeUmrah ? state.departures.find(d => d.packageId === activeUmrah.id && d.status === "Persiapan") : undefined;

  const catalogPath = `/paket-umroh?ref=${encodeURIComponent(agent.code)}`;
  const catalogUrl = `${origin.replace(/\/$/, "")}${catalogPath}`;
  const pkgPath = activeHajj
    ? `/haji-khusus?ref=${encodeURIComponent(agent.code)}`
    : activeUmrah
      ? `/paket-umroh/${activeUmrah.slug}?ref=${encodeURIComponent(agent.code)}`
      : catalogPath;
  const pkgUrl = `${origin.replace(/\/$/, "")}${pkgPath}`;
  const waMessage = activeHajj
    ? `Assalamu'alaikum. Hasta Travel membuka pendaftaran ${activeHajj.name} (rencana ${activeHajj.departureYear}) dengan perkiraan investasi ${activeHajj.currency} ${Number(activeHajj.sellingPrice).toLocaleString("id-ID")} (~${rupiahSingkat(Math.round(Number(activeHajj.sellingPrice) * Number(activeHajj.exchangeRate)))}).\nGunakan tautan referral mitra ${agent.name} (${agent.code}): ${pkgUrl}\n[Pesan materi promosi simulasi showcase]`
    : activeUmrah
      ? `Assalamu'alaikum. Hasta Travel membuka pendaftaran ${activeUmrah.name} (${activeUmrah.duration} hari) mulai ${rupiah(activeUmrah.price.quad)} kamar Quad.${nextDep ? ` Jadwal terdekat ${dateLabel(nextDep.date)} bersama ${nextDep.airline}.` : ""}\nGunakan tautan referral mitra ${agent.name} (${agent.code}): ${pkgUrl}\n[Pesan materi promosi simulasi showcase]`
      : "";

  const copy = (text: string, key: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const sharePackage = async () => {
    const shareTitle = activeHajj?.name ?? activeUmrah?.name;
    if (!shareTitle) return;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: waMessage, url: pkgUrl });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to clipboard copy.
      }
    }
    copy(waMessage, "share");
  };

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">MATERI PROMOSI MITRA</span>
        <h1>Materi Promosi</h1>
        <p>Tautan referral terintegrasi, pesan WhatsApp siap salin, dan brosur PDF resmi Hasta ({agent.code})</p>
      </section>

      <section className="portal-card">
        <h2>Identitas & Tautan Katalog Umum</h2>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f5f6f4", padding: "10px 14px", borderRadius: 8, gap: 8, minWidth: 0 }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <small style={{ color: "var(--a-muted)", fontSize: 11, display: "block" }}>Kode Referral Mitra</small>
              <strong>{agent.code}</strong>
            </div>
            <button type="button" className="text-button" onClick={() => copy(agent.code, "code")} style={{ flexShrink: 0 }}>
              {copied === "code" ? <Check size={14} /> : <Copy size={14} />} {copied === "code" ? "Tersalin" : "Salin kode"}
            </button>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f5f6f4", padding: "10px 14px", borderRadius: 8, gap: 8, minWidth: 0 }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <small style={{ color: "var(--a-muted)", fontSize: 11, display: "block" }}>Tautan Katalog Publik</small>
              <span style={{ fontSize: 12, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{catalogUrl}</span>
            </div>
            <button type="button" className="text-button" onClick={() => copy(catalogUrl, "catalog")} style={{ flexShrink: 0 }}>
              {copied === "catalog" ? <Check size={14} /> : <Copy size={14} />} {copied === "catalog" ? "Tersalin" : "Salin link"}
            </button>
          </div>
        </div>
      </section>

      {(activeUmrah || activeHajj) && (
        <section className="portal-card">
          <h2>Promosi Paket Spesifik</h2>
          <label style={{ display: "grid", gap: 6, minWidth: 0 }}>
            Pilih Paket Umrah atau Haji Khusus Aktif
            <select value={activeHajj?.id ?? activeUmrah?.id ?? ""} onChange={e => setSelectedPkgId(e.target.value)} style={{ width: "100%", maxWidth: "100%" }}>
              {published.length > 0 && (
                <optgroup label="Paket Umrah">
                  {published.map(p => <option key={p.id} value={p.id}>{p.name} ({rupiahSingkat(p.price.quad)})</option>)}
                </optgroup>
              )}
              {openHajj.length > 0 && (
                <optgroup label="Haji Khusus">
                  {openHajj.map(h => <option key={h.id} value={h.id}>{h.name} ({h.currency} {Number(h.sellingPrice).toLocaleString("id-ID")})</option>)}
                </optgroup>
              )}
            </select>
          </label>
          <div style={{ background: "#f8f9f7", padding: 12, borderRadius: 8, fontSize: 13, whiteSpace: "pre-line", overflowWrap: "anywhere", minWidth: 0 }} data-promo-message>
            {waMessage}
          </div>
          <div className="admin-actions" style={{ flexWrap: "wrap" }}>
            <button type="button" className="admin-button primary" onClick={() => copy(waMessage, "wa")}>
              {copied === "wa" ? <Check size={14} /> : <Copy size={14} />}
              {copied === "wa" ? "Pesan WA tersalin" : "Salin pesan WhatsApp"}
            </button>
            <button type="button" className="admin-button" onClick={() => copy(pkgUrl, "pkgurl")}>
              {copied === "pkgurl" ? <Check size={14} /> : <Copy size={14} />}
              {copied === "pkgurl" ? "Link paket tersalin" : "Salin link paket"}
            </button>
            <button
              type="button"
              className="admin-button"
              onClick={() => {
                if (activeHajj) setBrochureTarget({ type: "HAJJ_SPECIAL", id: activeHajj.id, name: activeHajj.name });
                else if (activeUmrah) setBrochureTarget({ type: "UMRAH", id: activeUmrah.id, name: activeUmrah.name });
              }}
            >
              <FileDown size={14} /> Unduh Brosur PDF
            </button>
            <button type="button" className="admin-button" onClick={sharePackage}>
              <Share2 size={14} /> {copied === "share" ? "Tersalin ke papan klip" : "Bagikan"}
            </button>
            <Link className="text-button" href={pkgPath}>Pratinjau halaman paket →</Link>
          </div>
          <p className="muted" style={{ fontSize: 12 }}>
            Harga, jadwal, dan kuota berasal langsung dari data paket simulasi Hasta Travel. Tidak ada pengiriman pesan otomatis.
          </p>
        </section>
      )}

      {brochureTarget && (
        <PdfPreviewModal
          title={`Brosur ${brochureTarget.name}`}
          buildModel={() => packageBrochureDocument(state, brochureTarget.type, brochureTarget.id, agent.code)}
          onClose={() => setBrochureTarget(null)}
        />
      )}
    </>
  );
}

function SubmitLeadModal({
  agent,
  initialPackageId,
  onClose,
}: {
  agent: { id: string; code: string; name: string };
  initialPackageId?: string;
  onClose: () => void;
}) {
  const { state, access, transact } = useDemo();
  const [error, setError] = useState("");
  const publishedPackages = state.packages.filter(p => p.status === "Terbit");
  const openHajjPackages = state.hajjPackages.filter(p => p.status === "Open");

  return (
    <Modal title="Ajukan Calon Jamaah" onClose={onClose}>
      <form
        className="admin-form"
        onSubmit={e => {
          e.preventDefault();
          setError("");
          const f = new FormData(e.currentTarget);
          const name = String(f.get("name") ?? "").trim();
          const phone = String(f.get("phone") ?? "").trim();
          const packageId = String(f.get("packageId") ?? "");
          const notes = String(f.get("notes") ?? "").trim();

          const ok = transact(
            s => {
              submitAgentLead(s, access.personaId, agent.id, { name, phone, packageId, notes });
            },
            `Calon jamaah ${name} diajukan oleh mitra ${agent.name}`,
            "CRM",
            "lead.create",
          );
          if (ok) onClose();
          else setError("Pengajuan belum tersimpan. Periksa pesan pada notifikasi atau pastikan prospek belum terdaftar.");
        }}
      >
        <p className="admin-notice">
          Prospek otomatis terhubung ke kode mitra <b>{agent.code}</b> dan masuk ke antrean tim Sales.
        </p>
        <label>
          Nama Calon Jamaah
          <input name="name" required minLength={3} maxLength={100} placeholder="Nama lengkap calon jamaah" />
        </label>
        <label>
          Nomor Telepon / WhatsApp
          <input name="phone" type="tel" required pattern="[+0-9\s\-]{8,18}" placeholder="08xxxxxxxxxx" />
        </label>
        <label>
          Paket Diminati
          <select name="packageId" defaultValue={initialPackageId || publishedPackages[0]?.id || openHajjPackages[0]?.id} required>
            {publishedPackages.length > 0 && (
              <optgroup label="Paket Umrah">
                {publishedPackages.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </optgroup>
            )}
            {openHajjPackages.length > 0 && (
              <optgroup label="Haji Khusus">
                {openHajjPackages.map(h => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        <label>
          Catatan Kebutuhan
          <textarea name="notes" rows={3} maxLength={400} placeholder="Contoh: Rencana berangkat bersama 3 anggota keluarga bulan depan." />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="admin-button" onClick={onClose}>Batal</button>
          <button type="submit" className="admin-button primary">Ajukan Sekarang</button>
        </div>
      </form>
    </Modal>
  );
}
