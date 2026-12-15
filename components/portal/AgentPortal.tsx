"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Copy, Info, Plus } from "lucide-react";
import { useDemo } from "@/components/admin/Store";
import { Badge, Modal, Progress, SimulationDate } from "@/components/admin/ui";
import {
  agentBookings,
  agentPilgrims,
  dateLabel,
  isBookingAttributedToAgent,
  outstanding,
  packageForBooking,
  paymentStatus,
  submitAgentLead,
} from "@/lib/admin/model";
import { rupiah, rupiahSingkat } from "@/lib/format";
import {
  allDescendantsOf,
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
  const [origin, setOrigin] = useState(state.settings.website || "https://hasta-travel.demo.kalsara.id");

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
          <Link className="admin-button" href={referralPath}>
            Pratinjau katalog →
          </Link>
        </div>
        <Link className="text-button" href="/portal/agen/leads" style={{ marginTop: 2 }}>
          Lihat daftar pengajuan prospek ({agentLeads.length}) →
        </Link>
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
            const pkg = state.packages.find(p => p.id === lead.packageId);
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

function SubmitLeadModal({ agent, onClose }: { agent: { id: string; code: string; name: string }; onClose: () => void }) {
  const { state, access, transact } = useDemo();
  const [error, setError] = useState("");
  const publishedPackages = state.packages.filter(p => p.status === "Terbit");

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
          <select name="packageId" defaultValue={publishedPackages[0]?.id} required>
            {publishedPackages.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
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
