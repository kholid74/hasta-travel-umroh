"use client";
import Link from "next/link";
import { useState } from "react";
import { Bell, CheckCheck, Eye, Send } from "lucide-react";
import { useDemo, useModuleAccess } from "./Store";
import { Badge, DataTable, Modal, PageHeader, Panel, SelectFilter, Tabs } from "./ui";
import { bookingFor, dateLabel, documentPercent, outstanding, paymentStatus } from "@/lib/admin/model";
import { publishBroadcastMessage, resolveBroadcastRecipients, saveBroadcastMessage } from "@/lib/admin/field-operations";
import { rupiah } from "@/lib/format";
import type { BroadcastAudience } from "@/content/admin/types";

const templates: Record<string, string> = {
  "Pengingat pembayaran": "Assalamu'alaikum Bapak/Ibu {nama}, mengingatkan bahwa sisa pembayaran paket {paket} sebesar {sisa} jatuh tempo pada {jatuhTempo}. Silakan hubungi tim Hasta Travel untuk konfirmasi.",
  "Kelengkapan dokumen": "Assalamu'alaikum Bapak/Ibu {nama}, mohon melengkapi dokumen perjalanan untuk paket {paket}. Tim kami siap membantu proses persiapannya.",
  "Jadwal manasik": "Assalamu'alaikum Bapak/Ibu {nama}, jadwal manasik paket {paket} telah tersedia. Silakan konfirmasi kehadiran kepada tim Hasta Travel.",
  "Informasi keberangkatan": "Assalamu'alaikum Bapak/Ibu {nama}, keberangkatan {paket} semakin dekat. Pastikan dokumen dan perlengkapan telah disiapkan. Sampai bertemu di titik kumpul.",
  "Visa disetujui": "Assalamu'alaikum Bapak/Ibu {nama}, visa perjalanan {paket} telah disetujui. Rincian dokumen dapat dikonfirmasi kepada tim kami.",
  "Konfirmasi booking": "Assalamu'alaikum Bapak/Ibu {nama}, pendaftaran paket {paket} telah kami catat. Terima kasih telah mempercayakan perjalanan ibadah kepada Hasta Travel.",
};

const audienceLabels: Record<BroadcastAudience, string> = {
  ALL_JAMAAH: "Seluruh jamaah aktif",
  DEPARTURE: "Rombongan keberangkatan",
  TOUR_LEADER: "Tour Leader ditugaskan",
  AGENT: "Agen / Mitra aktif",
};

export default function Communication({ module }: { module: string }) {
  const { state, actor, transact, notify, can } = useDemo();
  const { writable } = useModuleAccess();
  const [category, setCategory] = useState("");
  const [read, setRead] = useState("Semua");
  const [template, setTemplate] = useState("Pengingat pembayaran");
  const [title, setTitle] = useState("Pengingat pembayaran");
  const [message, setMessage] = useState(templates["Pengingat pembayaran"]);
  const [channel, setChannel] = useState("WhatsApp");
  const [audienceType, setAudienceType] = useState<BroadcastAudience>("ALL_JAMAAH");
  const [targetDepartureId, setTargetDepartureId] = useState(state.departures[0]?.id ?? "");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState(false);

  if (module === "notifikasi") {
    const rows = state.notifications.filter(n => (!category || n.category === category) && (read === "Semua" || (read === "Belum dibaca" ? !n.read : n.read)));
    return (
      <>
        <PageHeader
          title="Pusat notifikasi"
          description="Jaga tim tetap mengetahui hal-hal yang membutuhkan perhatian."
          actions={<button className="admin-button" onClick={() => transact(s => { s.notifications.forEach(n => { n.read = true; }); }, "Semua notifikasi ditandai dibaca", "Notifikasi", "notification.read")}><CheckCheck size={15} />Tandai semua dibaca</button>}
        />
        <Tabs items={["Semua", "Belum dibaca", "Dibaca"]} value={read} onChange={setRead} />
        <div className="admin-actions" style={{ marginBottom: 20 }}>
          <SelectFilter label="Semua kategori" value={category} onChange={setCategory} options={["Pembayaran", "Dokumen", "Visa", "Keberangkatan", "Inventory", "Sistem"].map(v => ({ value: v, label: v }))} />
        </div>
        <Panel>
          {rows.map(n => (
            <article className={`notification-row ${n.read ? "" : "unread"}`} key={n.id}>
              <span className="alert-icon"><Bell size={18} /></span>
              <div><b>{n.title}</b><p>{n.text}</p><Badge>{n.category}</Badge></div>
              <Link className="text-button" href={n.href}>Tinjau →</Link>
              <button className="icon-button" disabled={n.read} title="Tandai dibaca" aria-label={`Tandai ${n.title} dibaca`} onClick={() => transact(s => { s.notifications.find(p => p.id === n.id)!.read = true; }, "Notifikasi ditandai dibaca", "Notifikasi", "notification.read")}><CheckCheck size={18} /></button>
            </article>
          ))}
          {!rows.length && <p className="admin-empty">Tidak ada notifikasi pada pilihan ini.</p>}
        </Panel>
      </>
    );
  }

  const effectiveDepartureId = audienceType === "DEPARTURE"
    ? (targetDepartureId || filters.departure || state.departures[0]?.id || "")
    : (audienceType === "TOUR_LEADER" ? (filters.departure || "") : "");

  const audience = state.jamaah.filter(j => {
    const b = bookingFor(state, j.id);
    const d = state.departures.find(d => d.id === b?.departureId);
    return b
      && (!filters.package || d?.packageId === filters.package)
      && (!filters.departure || b.departureId === filters.departure)
      && (!filters.payment || paymentStatus(state, b) === filters.payment)
      && (!filters.documents || (filters.documents === "Lengkap" ? documentPercent(j) === 100 : documentPercent(j) < 100))
      && (!filters.agent || j.agentId === filters.agent);
  });

  const targetCount = audienceType === "ALL_JAMAAH" && Object.values(filters).some(Boolean)
    ? audience.length
    : resolveBroadcastRecipients(state, audienceType, effectiveDepartureId);

  const sampleJamaah = audience[0];
  const sampleBooking = sampleJamaah ? bookingFor(state, sampleJamaah.id) : undefined;
  const previewText = message
    .replaceAll("{nama}", sampleJamaah?.name ?? "Nama jamaah")
    .replaceAll("{paket}", state.packages.find(p => p.id === state.departures.find(d => d.id === sampleBooking?.departureId)?.packageId)?.name ?? "paket umrah")
    .replaceAll("{sisa}", sampleBooking ? rupiah(outstanding(state, sampleBooking)) : "Rp 0")
    .replaceAll("{jatuhTempo}", sampleBooking ? dateLabel(sampleBooking.due) : "tanggal pada invoice");

  const saveAnnouncement = (status: "DRAFT" | "PUBLISHED") => {
    const ok = transact(
      s => {
        const msg = saveBroadcastMessage(s, actor.id, {
          title: title.trim() || template,
          body: status === "PUBLISHED" && audienceType === "ALL_JAMAAH" ? message : previewText,
          channel,
          audience: audienceType,
          departureId: effectiveDepartureId,
          status,
          targetJamaahIds: audienceType === "ALL_JAMAAH" && Object.values(filters).some(Boolean) ? audience.map(a => a.id) : [],
        });
        if (audienceType === "ALL_JAMAAH" && Object.values(filters).some(Boolean)) {
          msg.recipients = audience.length;
        }
      },
      status === "PUBLISHED"
        ? `Simulasi broadcast ${channel} untuk ${targetCount} penerima dicatat dan diterbitkan ke portal terkait. Tidak ada pesan dikirim.`
        : `Draft pengumuman "${title || template}" disimpan.`,
      "Broadcast",
      "broadcast.publish",
    );
    if (ok) setPreview(false);
    else notify("Simulasi belum berhasil dicatat.", true);
  };

  return (
    <>
      <PageHeader
        title="Broadcast & Pengumuman"
        description="Komunikasi yang tepat, dengan target audiens dan status terbit ke portal."
        actions={<span className="admin-badge amber">Simulasi pengiriman</span>}
      />
      <div className="dashboard-grid">
        <Panel title="Susun pengumuman">
          <div className="panel-body admin-form">
            <div className="form-grid">
              <label>
                Channel
                <select value={channel} onChange={e => setChannel(e.target.value)}>
                  <option>WhatsApp</option>
                  <option>Email</option>
                  <option>Portal</option>
                </select>
              </label>
              <label>
                Template
                <select
                  value={template}
                  onChange={e => {
                    setTemplate(e.target.value);
                    setTitle(e.target.value);
                    setMessage(templates[e.target.value]);
                  }}
                >
                  {Object.keys(templates).map(k => <option key={k}>{k}</option>)}
                </select>
              </label>
            </div>
            <div className="form-grid">
              <label>
                Target audiens
                <select value={audienceType} onChange={e => setAudienceType(e.target.value as BroadcastAudience)}>
                  <option value="ALL_JAMAAH">Seluruh jamaah aktif</option>
                  <option value="DEPARTURE">Rombongan keberangkatan</option>
                  <option value="TOUR_LEADER">Tour Leader</option>
                  <option value="AGENT">Agen / Mitra</option>
                </select>
              </label>
              {(audienceType === "DEPARTURE" || audienceType === "TOUR_LEADER") && (
                <label>
                  Keberangkatan target
                  <select value={targetDepartureId} onChange={e => setTargetDepartureId(e.target.value)}>
                    {audienceType === "TOUR_LEADER" && <option value="">Semua Tour Leader aktif</option>}
                    {state.departures.map(d => (
                      <option key={d.id} value={d.id}>{d.id} · {dateLabel(d.date)}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <label>
              Judul pengumuman
              <input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} required />
            </label>
            <label>
              Isi pesan
              <textarea value={message} onChange={e => setMessage(e.target.value)} rows={6} maxLength={3000} />
            </label>
            <p className="muted" style={{ fontSize: 10 }}>
              Personalisasi: {"{nama}"}, {"{paket}"}, {"{sisa}"}, {"{jatuhTempo}"}
            </p>
            {writable && can("broadcast.publish") ? (
              <div className="admin-actions">
                <button
                  type="button"
                  className="admin-button primary"
                  disabled={!targetCount || !message.trim()}
                  onClick={() => setPreview(true)}
                >
                  <Eye size={15} />Pratinjau broadcast
                </button>
                <button
                  type="button"
                  className="admin-button"
                  disabled={!message.trim() || !title.trim()}
                  onClick={() => saveAnnouncement("DRAFT")}
                >
                  Simpan draft
                </button>
              </div>
            ) : (
              <p className="admin-notice">Template dapat dilihat; pengumuman dikirim oleh tim Sales atau Operasional.</p>
            )}
          </div>
        </Panel>

        <Panel title="Penerima pesan" subtitle="Target audiens menentukan penerima di workspace & portal">
          <div className="panel-body admin-form">
            {audienceType === "ALL_JAMAAH" && [
              { key: "package", label: "Semua paket", options: state.packages.map(p => ({ value: p.id, label: p.name })) },
              { key: "departure", label: "Semua keberangkatan", options: state.departures.map(d => ({ value: d.id, label: d.id })) },
              { key: "payment", label: "Status pembayaran", options: ["Lunas", "DP", "Cicilan", "Belum bayar"].map(v => ({ value: v, label: v })) },
              { key: "documents", label: "Status dokumen", options: ["Lengkap", "Belum lengkap"].map(v => ({ value: v, label: v })) },
              { key: "agent", label: "Semua agen", options: state.agents.map(a => ({ value: a.id, label: a.name })) },
            ].map(f => (
              <SelectFilter
                key={f.key}
                label={f.label}
                value={filters[f.key] ?? ""}
                onChange={v => setFilters(old => ({ ...old, [f.key]: v }))}
                options={f.options}
              />
            ))}
            <div className="admin-notice">
              <strong style={{ fontSize: 30 }}>{targetCount}</strong>
              <br />
              penerima target · {audienceLabels[audienceType]}
              {effectiveDepartureId ? ` (${effectiveDepartureId})` : ""}
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Daftar & riwayat pengumuman">
        <DataTable
          title="broadcast"
          rows={state.broadcasts}
          columns={[
            { label: "Pengumuman", value: b => `${b.title} ${b.body}`, render: b => <><b>{b.title}</b><small>{b.departureId ? `${audienceLabels[b.audience]} · ${b.departureId}` : audienceLabels[b.audience]}</small></> },
            { label: "Channel", value: b => b.channel },
            { label: "Penerima", value: b => b.recipients },
            { label: "Tanggal", value: b => b.date, render: b => dateLabel(b.date) },
            { label: "Status", value: b => b.status, render: b => <Badge>{b.status === "PUBLISHED" ? "Terbit" : "Draft"}</Badge> },
            ...(writable && can("broadcast.publish") ? [{
              label: "Aksi",
              value: (b: (typeof state.broadcasts)[number]) => b.status,
              render: (b: (typeof state.broadcasts)[number]) => b.status === "DRAFT"
                ? <button className="admin-button" onClick={() => transact(s => publishBroadcastMessage(s, actor.id, b.id), `Pengumuman "${b.title}" diterbitkan ke portal`, "Broadcast", "broadcast.publish")}>Terbitkan</button>
                : <span className="muted">Tampil di portal terkait</span>,
            }] : []),
          ]}
        />
      </Panel>

      {preview && (
        <Modal title="Pratinjau broadcast" onClose={() => setPreview(false)}>
          <Badge>{channel} · {audienceLabels[audienceType]} · Simulasi</Badge>
          <h3 style={{ marginTop: 12 }}>{title || template}</h3>
          <p className="admin-notice section-gap" style={{ whiteSpace: "pre-wrap" }}>{previewText}</p>
          <p className="muted section-gap">
            {targetCount} penerima target. Pesan berstatus <b>Terbit</b> tampil pada portal audiens yang dituju; pengiriman WhatsApp/email tetap simulasi.
          </p>
          <div className="modal-actions">
            <button type="button" className="admin-button" onClick={() => saveAnnouncement("DRAFT")}>Simpan draft</button>
            <button type="button" className="admin-button primary" onClick={() => saveAnnouncement("PUBLISHED")}>
              <Send size={14} />Simulasikan pengiriman
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
