"use client";
import Link from "next/link";
import { useState } from "react";
import { Plus, Columns3, List, ArrowRight, CalendarDays } from "lucide-react";
import { DEMO_TODAY } from "@/content/admin/seed";
import { leadStages, type Lead } from "@/content/admin/types";
import { convertHajjLead, convertLead, dateLabel, paid } from "@/lib/admin/model";
import { rupiah } from "@/lib/format";
import { useDemo, useModuleAccess } from "./Store";
import { Badge, DataTable, Fields, Modal, PageHeader, SelectFilter, Stat } from "./ui";
import { CreateForm } from "./CreateForm";

export default function CRM({ website = false }: { website?: boolean }) {
  const { state, transact, notify } = useDemo();
  const { writable, can } = useModuleAccess();
  const [view, setView] = useState("Kanban");
  const [create, setCreate] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [source, setSource] = useState(website ? "Website" : "");
  const [stage, setStage] = useState("");
  const [queueFilter, setQueueFilter] = useState("");
  const [query, setQuery] = useState("");
  const lead = state.leads.find(l => l.id === detail);
  const salesUsers = state.users.filter(u => u.active && ["SALES_CS", "SUPERADMIN"].includes(u.role));
  const isOverdue = (l: Lead) => !["Booking", "Won", "Lost"].includes(l.stage) && Boolean(l.followUp) && l.followUp <= DEMO_TODAY;
  const rows = state.leads.filter(l => {
    if (source && l.source !== source) return false;
    if (stage && l.stage !== stage) return false;
    if (queueFilter === "due" && !isOverdue(l)) return false;
    if (queueFilter === "unconverted" && (Boolean(l.bookingId) || l.stage === "Lost")) return false;
    if (queueFilter === "agent" && !l.agentId) return false;
    return `${l.name} ${l.phone} ${l.sales}`.toLowerCase().includes(query.toLowerCase());
  });
  const overdueCount = state.leads.filter(isOverdue).length;
  const move = (lead: Lead, stage: Lead["stage"]) => transact(s => { const l = s.leads.find(l => l.id === lead.id)!; if (["Booking", "Won"].includes(stage) && !l.bookingId) throw new Error("Gunakan Konversi ke booking terlebih dahulu agar jamaah dan invoice ikut dibuat."); l.stage = stage; }, `Lead ${lead.name} dipindahkan ke ${stage}`, "CRM");
  return <><PageHeader title={website ? "Leads website" : "CRM / Leads"} description={website ? "Dari pengunjung website menjadi perjalanan ibadah yang terencana." : "Bangun hubungan yang baik, dari percakapan pertama hingga booking."} actions={can("lead.create") ? <button className="admin-button primary" onClick={() => setCreate(true)}><Plus size={15} />Tambah lead</button> : undefined} /><div className="admin-stats"><Stat label="Total lead" value={state.leads.length} detail="Seluruh sumber akuisisi" /><Stat label="Follow-up aktif" value={state.leads.filter(l => ["Dihubungi", "Follow Up", "Qualified"].includes(l.stage)).length} detail={`${overdueCount} jatuh tempo <= ${dateLabel(DEMO_TODAY)}`} /><Stat label="Menjadi booking" value={state.leads.filter(l => l.bookingId).length} detail="Terhubung dengan invoice" /><Stat label="Konversi lead" value={`${Math.round(state.leads.filter(l => l.bookingId).length / Math.max(1, state.leads.length) * 100)}%`} detail="Lead yang menghasilkan booking" /></div>
    {website && <p className="admin-notice" style={{ marginBottom: 20 }}>Website → Lead → CRM → Booking → Jamaah → Operasional. Inquiry di sini adalah contoh simulasi; formulir website belum terhubung ke backend.</p>}
    <div className="flex-between" style={{ marginBottom: 20, flexWrap: "wrap" }}><div className="admin-actions"><input aria-label="Cari lead" value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari nama, telepon, sales…" />{!website && <SelectFilter label="Semua sumber" value={source} onChange={setSource} options={["Website", "WhatsApp", "Instagram", "Referral", "Agen", "Walk-in", "Meta Ads"].map(v => ({ value: v, label: v }))} />}<SelectFilter label="Semua tahap" value={stage} onChange={setStage} options={leadStages.map(v => ({ value: v, label: v }))} /><SelectFilter label="Semua antrean" value={queueFilter} onChange={setQueueFilter} options={[{ value: "due", label: "Follow-up jatuh tempo" }, { value: "unconverted", label: "Belum dikonversi (aktif)" }, { value: "agent", label: "Dari Mitra / Agen" }]} /></div><div className="admin-actions"><button className="admin-button" aria-pressed={view === "Kanban"} onClick={() => setView("Kanban")}><Columns3 size={14} />Kanban</button><button className="admin-button" aria-pressed={view === "Tabel"} onClick={() => setView("Tabel")}><List size={14} />Tabel</button></div></div>
    {view === "Kanban" ? <div className="kanban">{leadStages.map(stage => <section className="kanban-column" key={stage} onDragOver={writable ? e => e.preventDefault() : undefined} onDrop={e => { e.preventDefault(); if (!writable) return; const lead = state.leads.find(l => l.id === e.dataTransfer.getData("text/plain")); if (lead) move(lead, stage); }}><div className="kanban-heading"><span>{stage}</span><span>{rows.filter(l => l.stage === stage).length}</span></div>{rows.filter(l => l.stage === stage).map(l => <button className="lead-card" key={l.id} draggable={writable} onDragStart={e => e.dataTransfer.setData("text/plain", l.id)} onClick={() => setDetail(l.id)}><div className="flex-between"><b>{l.name}</b><ArrowRight size={12} /></div><p>{state.packages.find(p => p.id === l.packageId)?.name ?? state.hajjPackages.find(p => p.id === l.packageId)?.name}</p><div className="flex-between"><Badge>{l.source}</Badge><small>{l.sales.split(" ")[0]}</small></div><small style={{ display: "block", marginTop: 12 }}><CalendarDays size={11} style={{ display: "inline" }} /> Follow-up {dateLabel(l.followUp)}{isOverdue(l) ? " · Jatuh tempo" : ""}</small></button>)}{!rows.some(l => l.stage === stage) && <p className="muted" style={{ fontSize: 10, padding: 12 }}>Belum ada lead di tahap ini.</p>}</section>)}</div> : <DataTable title="lead" rows={rows} columns={[{ label: "Nama lead", value: l => l.name, render: l => <button className="text-button" onClick={() => setDetail(l.id)}>{l.name}<small>{l.phone}</small></button> }, { label: "Paket diminati", value: l => state.packages.find(p => p.id === l.packageId)?.name ?? state.hajjPackages.find(p => p.id === l.packageId)?.name ?? "" }, { label: "Sumber", value: l => l.source }, { label: "Sales", value: l => l.sales }, { label: "Tahap", value: l => l.stage, render: l => <Badge>{l.stage}</Badge> }, { label: "Kontak terakhir", value: l => l.lastContact, render: l => dateLabel(l.lastContact) }, { label: "Follow-up", value: l => l.followUp, render: l => <span>{dateLabel(l.followUp)}{isOverdue(l) ? <Badge>Jatuh tempo</Badge> : null}</span> }]} />}
    {create && <CreateForm kind="Lead" onClose={() => setCreate(false)} />}
    {lead && (() => {
      const linkedBooking = lead.bookingId ? state.bookings.find(b => b.id === lead.bookingId) : undefined;
      const isHajjLead = state.hajjPackages.some(p => p.id === lead.packageId);
      const selectedPicId = lead.ownerUserId ?? (salesUsers.find(u => u.name === lead.sales)?.id ?? salesUsers[0]?.id ?? "");
      return (
        <Modal title={lead.name} onClose={() => setDetail(null)} wide>
          <div className="two-columns">
            <div>
              <Fields data={{ Telepon: lead.phone, Sumber: lead.source, Mitra: lead.agentId ? `${state.agents.find(a => a.id === lead.agentId)?.name ?? lead.agentId} (${lead.referralCode || "Kode"})` : "Langsung", "Sales PIC": lead.sales, "Paket diminati": state.packages.find(p => p.id === lead.packageId)?.name ?? state.hajjPackages.find(p => p.id === lead.packageId)?.name, "Kontak terakhir": dateLabel(lead.lastContact), ...(lead.lostReason ? { "Alasan batal": lead.lostReason } : {}) }} />
              <div className="admin-form">
                <fieldset className="readonly-fieldset" disabled={!writable}>
                  <label>Sales PIC
                    <select
                      aria-label="Sales PIC"
                      value={selectedPicId}
                      onChange={e => {
                        const user = state.users.find(u => u.id === e.target.value);
                        if (user) {
                          transact(s => {
                            const item = s.leads.find(l => l.id === lead.id)!;
                            item.ownerUserId = user.id;
                            item.sales = user.name;
                          }, `PIC lead ${lead.name} dialihkan ke ${user.name}`, "CRM");
                        }
                      }}
                    >
                      {salesUsers.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                  </label>
                  <label>Tahap lead
                    <select value={lead.stage} onChange={e => move(lead, e.target.value as Lead["stage"])}>
                      {leadStages.map(v => <option key={v}>{v}</option>)}
                    </select>
                  </label>
                  <label>Jadwal follow-up
                    <input type="date" value={lead.followUp} onChange={e => { if (e.target.value) transact(s => { s.leads.find(l => l.id === lead.id)!.followUp = e.target.value; }, `Follow-up ${lead.name} dijadwalkan`, "CRM"); }} />
                  </label>
                </fieldset>
                <button type="button" className="admin-button" onClick={() => notify(`Pratinjau WhatsApp: Assalamu'alaikum ${lead.name}, kami siap membantu rencana ibadah Anda. Simulasi, tidak dikirim.`)}>Pratinjau pesan WhatsApp</button>
              </div>
              {writable && !lead.bookingId && lead.stage !== "Lost" && (
                <form
                  className="admin-form section-gap"
                  onSubmit={e => {
                    e.preventDefault();
                    const reason = String(new FormData(e.currentTarget).get("lostReason") ?? "").trim();
                    if (!reason) return;
                    transact(s => {
                      const item = s.leads.find(l => l.id === lead.id)!;
                      item.stage = "Lost";
                      item.lostReason = reason;
                      item.lostAt = DEMO_TODAY;
                      item.notes.push(`[${DEMO_TODAY}] Ditandai Lost: ${reason}`);
                    }, `Lead ${lead.name} ditandai Lost`, "CRM");
                  }}
                >
                  <label>Tandai Lost dengan alasan terstruktur
                    <select name="lostReason" defaultValue="Menunda ibadah">
                      <option value="Harga melebihi anggaran">Harga melebihi anggaran</option>
                      <option value="Menunda ibadah">Menunda rencana ibadah</option>
                      <option value="Memilih jadwal/tanggal lain">Memilih jadwal/tanggal lain</option>
                      <option value="Tidak merespons follow-up">Tidak merespons follow-up</option>
                    </select>
                  </label>
                  <button className="admin-button">Tandai sebagai Lost</button>
                </form>
              )}
            </div>
            <div>
              <h3>Catatan &amp; riwayat follow-up</h3>
              <div className="stack section-gap">{lead.notes.map((n, i) => <p className="admin-notice" key={`${i}-${n}`}>{n}</p>)}</div>
              {writable && (
                <form className="admin-form section-gap" onSubmit={e => { e.preventDefault(); const form = e.currentTarget; const note = String(new FormData(form).get("note")).trim(); if (!note) return; if (transact(s => { const l = s.leads.find(l => l.id === lead.id)!; l.notes.push(`[${DEMO_TODAY}] ${note}`); l.lastContact = DEMO_TODAY; }, `Catatan follow-up ${lead.name} ditambahkan`, "CRM")) form.reset(); }}>
                  <label>Catatan baru<textarea name="note" rows={3} required maxLength={1000} /></label>
                  <button className="admin-button">Simpan catatan</button>
                </form>
              )}
            </div>
          </div>
          <div className="section-gap">
            {lead.bookingId ? (
              <div className="stack">
                {linkedBooking && (
                  <p className="admin-notice">
                    Terhubung ke {linkedBooking.id} ({linkedBooking.status}) · terbayar {rupiah(paid(state, linkedBooking.id))} dari {rupiah(linkedBooking.total)}.
                  </p>
                )}
                <div><Link className="admin-button primary" href={`/admin/booking/${lead.bookingId}`} onClick={() => setDetail(null)}>Buka booking {lead.bookingId} →</Link></div>
              </div>
            ) : !writable ? (
              <p className="admin-notice">Konversi lead menjadi booking dilakukan oleh tim Sales.</p>
            ) : isHajjLead ? (
              <div className="stack">
                <form
                  className="admin-form"
                  onSubmit={e => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (transact(
                      s => { convertHajjLead(s, lead.id, String(f.get("gender")) as "Laki-laki" | "Perempuan"); },
                      `${lead.name} dikonversi menjadi pendaftaran Haji Khusus`,
                      "CRM",
                    )) setDetail(null);
                  }}
                >
                  <h3>Konversi ke booking Haji Khusus</h3>
                  <p className="muted">Pendaftaran langsung ke program Haji Khusus tetap mengunci atribusi agen dan kode referral tanpa menggandakan komisi.</p>
                  <div className="form-grid">
                    <label>Jenis kelamin<select name="gender"><option>Laki-laki</option><option>Perempuan</option></select></label>
                  </div>
                  <div className="admin-actions">
                    <button className="admin-button primary">Konversi ke booking Haji Khusus <ArrowRight size={14} /></button>
                    <Link className="admin-button" href="/admin/haji" onClick={() => setDetail(null)}>Buka modul Haji Khusus →</Link>
                  </div>
                </form>
              </div>
            ) : (
              <form className="admin-form" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); if (transact(s => { const b = convertLead(s, lead.id, String(f.get("departure"))); s.jamaah.find(j => j.id === b.jamaahId)!.gender = String(f.get("gender")) as "Laki-laki" | "Perempuan"; }, `${lead.name} dikonversi menjadi booking dan jamaah`, "CRM")) setDetail(null); }}>
                <h3>Konversi ke booking</h3>
                <div className="form-grid">
                  <label>Keberangkatan
                    <select name="departure" required defaultValue="">
                      <option value="" disabled>Pilih keberangkatan paket</option>
                      {state.departures.filter(d => d.packageId === lead.packageId && d.status === "Persiapan").map(d => <option key={d.id} value={d.id}>{dateLabel(d.date)} · {d.id}</option>)}
                    </select>
                  </label>
                  <label>Jenis kelamin<select name="gender"><option>Laki-laki</option><option>Perempuan</option></select></label>
                </div>
                {!state.departures.some(d => d.packageId === lead.packageId) && <p className="admin-notice">Paket belum memiliki batch operasional. Buat jadwal di modul Keberangkatan terlebih dahulu.</p>}
                <button className="admin-button primary">Konversi ke booking <ArrowRight size={14} /></button>
              </form>
            )}
          </div>
        </Modal>
      );
    })()}
  </>;
}
