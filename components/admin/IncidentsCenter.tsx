"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock3, ShieldAlert } from "lucide-react";
import { useDemo } from "./Store";
import { Badge, DataTable, Fields, Modal, PageHeader, SelectFilter, Stat } from "./ui";
import { dateLabel } from "@/lib/admin/model";
import { updateIncident } from "@/lib/admin/field-operations";
import type { Incident } from "@/content/admin/types";

const STATUS_LABELS: Record<Incident["status"], string> = {
  OPEN: "Terbuka",
  IN_PROGRESS: "Diproses",
  RESOLVED: "Selesai",
};

const SEVERITY_LABELS: Record<Incident["severity"], string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
};

const CATEGORY_LABELS: Record<Incident["category"], string> = {
  HEALTH: "Kesehatan",
  LOST_ITEM: "Barang / Koper",
  DOCUMENT: "Dokumen",
  DELAY: "Keterlambatan",
  ACCOMMODATION: "Akomodasi",
  OTHER: "Lainnya",
};

export default function IncidentsCenter() {
  const params = useSearchParams();
  const { state, access, actor, transact, can } = useDemo();
  const [departureFilter, setDepartureFilter] = useState(params.get("departure") ?? "");
  const [severityFilter, setSeverityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);

  const canResolve = can("incident.resolve");
  const incidents = state.incidents ?? [];
  const filtered = incidents.filter(i => {
    if (departureFilter && i.departureId !== departureFilter) return false;
    if (severityFilter && i.severity !== severityFilter) return false;
    if (categoryFilter && i.category !== categoryFilter) return false;
    if (statusFilter && i.status !== statusFilter) return false;
    return true;
  });

  const activeIncident = selectedIncidentId ? incidents.find(i => i.id === selectedIncidentId) : undefined;
  const userName = (id: string) => state.users.find(u => u.id === id)?.name ?? id;

  return (
    <>
      <PageHeader
        title="Laporan Insiden"
        description="Pemantauan laporan lapangan lintas keberangkatan dari Tour Leader serta riwayat tindak lanjut tim Operasional."
      />

      <div className="admin-stats">
        <Stat label="Insiden terbuka" value={incidents.filter(i => i.status === "OPEN").length} detail="Menunggu tindak lanjut" icon={<AlertTriangle />} />
        <Stat label="Sedang diproses" value={incidents.filter(i => i.status === "IN_PROGRESS").length} detail="Dalam penanganan tim" icon={<Clock3 />} />
        <Stat label="Selesai" value={incidents.filter(i => i.status === "RESOLVED").length} detail="Sudah ditutup" icon={<CheckCircle2 />} />
        <Stat label="Prioritas tinggi aktif" value={incidents.filter(i => i.status !== "RESOLVED" && i.severity === "HIGH").length} detail={`${incidents.length} total tercatat`} icon={<ShieldAlert />} />
      </div>

      {!canResolve && (
        <p className="admin-notice" style={{ marginBottom: 16 }}>
          Anda memantau daftar insiden dalam mode baca. Pengakuan dan penyelesaian insiden dilakukan oleh tim Operasional dan tersinkron langsung ke Portal Tour Leader.
        </p>
      )}

      <div className="admin-actions" style={{ marginBottom: 16, flexWrap: "wrap" }}>
        <SelectFilter
          label="Semua keberangkatan"
          value={departureFilter}
          onChange={setDepartureFilter}
          options={state.departures.map(d => ({ value: d.id, label: `${d.id} · ${dateLabel(d.date)}` }))}
        />
        <SelectFilter
          label="Semua status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={Object.entries(STATUS_LABELS).map(([k, v]) => ({ value: k, label: v }))}
        />
        <SelectFilter
          label="Semua prioritas"
          value={severityFilter}
          onChange={setSeverityFilter}
          options={Object.entries(SEVERITY_LABELS).map(([k, v]) => ({ value: k, label: v }))}
        />
        <SelectFilter
          label="Semua kategori"
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={Object.entries(CATEGORY_LABELS).map(([k, v]) => ({ value: k, label: v }))}
        />
      </div>

      <DataTable
        title="laporan insiden"
        rows={filtered}
        columns={[
          {
            label: "Insiden & Pelapor",
            value: i => `${i.title} ${i.description} ${userName(i.reportedBy)}`,
            render: i => (
              <>
                <b>{i.title}</b>
                <small>{CATEGORY_LABELS[i.category]} · Pelapor {userName(i.reportedBy)}</small>
              </>
            ),
          },
          {
            label: "Keberangkatan",
            value: i => i.departureId,
            render: i => <Link className="text-button" href={`/admin/keberangkatan/${i.departureId}`}>{i.departureId}</Link>,
          },
          {
            label: "Jamaah terkait",
            value: i => i.jamaahIds.map(id => state.jamaah.find(j => j.id === id)?.name ?? id).join(", ") || "Umum rombongan",
          },
          { label: "Prioritas", value: i => SEVERITY_LABELS[i.severity], render: i => <Badge>{SEVERITY_LABELS[i.severity]}</Badge> },
          { label: "Tanggal", value: i => i.reportedAt, render: i => dateLabel(i.reportedAt) },
          { label: "Status", value: i => STATUS_LABELS[i.status], render: i => <Badge>{STATUS_LABELS[i.status]}</Badge> },
          {
            label: "Aksi",
            value: i => i.id,
            render: i => (
              <button className="admin-button" onClick={() => setSelectedIncidentId(i.id)}>
                {canResolve ? "Tindak lanjuti" : "Lihat rincian"}
              </button>
            ),
          },
        ]}
      />

      {activeIncident && (
        <Modal title={`Insiden · ${activeIncident.title}`} onClose={() => setSelectedIncidentId(null)}>
          <div className="stack">
            <Fields
              data={{
                ID: activeIncident.id,
                Keberangkatan: <Link className="text-button" href={`/admin/keberangkatan/${activeIncident.departureId}`}>{activeIncident.departureId}</Link>,
                Kategori: CATEGORY_LABELS[activeIncident.category],
                Prioritas: <Badge>{SEVERITY_LABELS[activeIncident.severity]}</Badge>,
                Status: <Badge>{STATUS_LABELS[activeIncident.status]}</Badge>,
                Pelapor: `${userName(activeIncident.reportedBy)} (${dateLabel(activeIncident.reportedAt)})`,
                "Jamaah terkait": activeIncident.jamaahIds.map(id => state.jamaah.find(j => j.id === id)?.name ?? id).join(", ") || "Umum rombongan",
              }}
            />
            <p style={{ fontSize: 13 }}>{activeIncident.description}</p>
            <div className="stack">
              <b style={{ fontSize: 12 }}>Riwayat koordinasi &amp; tindak lanjut</b>
              {activeIncident.updates.map((u, idx) => (
                <p key={`${u.at}-${idx}`} className="admin-notice" style={{ margin: 0 }}>
                  <b>{STATUS_LABELS[u.status]}</b> · {userName(u.actorId)} ({dateLabel(u.at)}): {u.note}
                </p>
              ))}
            </div>
            {canResolve && (
              <form
                className="admin-form"
                onSubmit={e => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const nextStatus = String(f.get("status")) as Incident["status"];
                  const note = String(f.get("note") ?? "").trim();
                  if (transact(
                    s => updateIncident(s, access.role, actor.id, activeIncident.id, { status: nextStatus, note }),
                    `Insiden ${activeIncident.id} diperbarui ke ${STATUS_LABELS[nextStatus]}`,
                    "Insiden",
                    "incident.resolve",
                  )) setSelectedIncidentId(null);
                }}
              >
                <label>
                  Status tindak lanjut
                  <select name="status" defaultValue={activeIncident.status === "OPEN" ? "IN_PROGRESS" : "RESOLVED"}>
                    <option value="OPEN">Terbuka</option>
                    <option value="IN_PROGRESS">Diproses</option>
                    <option value="RESOLVED">Selesai</option>
                  </select>
                </label>
                <label>
                  Catatan tindak lanjut Operasional
                  <textarea name="note" rows={3} required minLength={3} placeholder="Contoh: Koordinasi dengan petugas hotel/bandara telah dituntaskan." />
                </label>
                <div className="modal-actions">
                  <button type="button" className="admin-button" onClick={() => setSelectedIncidentId(null)}>Tutup</button>
                  <button className="admin-button primary">Simpan tindak lanjut</button>
                </div>
              </form>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
