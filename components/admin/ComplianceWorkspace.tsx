"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, FileCheck2, ShieldCheck } from "lucide-react";
import { exportExcel } from "@/lib/admin/export";
import { dateLabel } from "@/lib/admin/model";
import { complianceAudit, departureCommandSummary, type ComplianceIssueKind } from "@/lib/admin/wave4-selectors";
import { useDemo } from "./Store";
import { Badge, DataTable, PageHeader, Panel, Progress, SelectFilter, SimulationDate, Stat, Tabs } from "./ui";

const issueLabel: Record<ComplianceIssueKind, string> = {
  PASPOR: "Paspor belum valid / < 180 hari",
  DITOLAK: "Dokumen ditolak (reupload)",
  MENUNGGU_VERIFIKASI: "Menunggu verifikasi",
  DOKUMEN_KURANG: "Dokumen belum lengkap",
  VISA: "Visa belum disetujui",
  LENGKAP: "Siap · Terpenuhi",
};

export default function ComplianceWorkspace() {
  const { state } = useDemo();
  const params = useSearchParams();
  const [tab, setTab] = useState("Eksepsi & Dokumen Jamaah");
  const [departureId, setDepartureId] = useState(() => params.get("departure") ?? "");
  const [issueFilter, setIssueFilter] = useState("");
  const [query, setQuery] = useState("");

  const audit = complianceAudit(state);
  const filtered = audit.records.filter(r => {
    if (departureId && r.departureId !== departureId) return false;
    if (issueFilter === "ALL_ISSUES" && r.issueKind === "LENGKAP") return false;
    if (issueFilter && issueFilter !== "ALL_ISSUES" && r.issueKind !== issueFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return `${r.jamaah.name} ${r.bookingId} ${r.packageName} ${r.jamaah.passport}`.toLowerCase().includes(q);
    }
    return true;
  });

  const departureChecklistRows = state.departures
    .filter(d => !departureId || d.id === departureId)
    .map(d => departureCommandSummary(state, d.id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const issueCount = audit.records.length - audit.completeCount;

  const handleExportSummary = () => {
    exportExcel(
      "laporan-kepatuhan-operasional",
      ["Nama Jamaah", "Booking", "Keberangkatan", "Paket", "Kelengkapan Dokumen (%)", "Paspor Valid", "Visa", "Status Audit", "Penanggung Jawab"],
      filtered.map(r => [
        r.jamaah.name,
        r.bookingId,
        r.departureId || "Haji Khusus",
        r.packageName,
        r.docPercent,
        r.passportValid ? "Ya" : "Tidak",
        r.visaStatus,
        issueLabel[r.issueKind],
        r.ownerHint,
      ]),
    );
  };

  return (
    <>
      <PageHeader
        title="Audit kepatuhan & kesiapan operasional"
        description="Pemantauan terpusat kelengkapan dokumen, masa berlaku paspor 180 hari, status visa, dan checklist keberangkatan."
        actions={
          <div className="admin-actions">
            <SimulationDate />
            <button className="admin-button" onClick={handleExportSummary}>Ekspor audit Excel</button>
          </div>
        }
      />

      <p className="admin-notice" style={{ marginBottom: 20 }}>
        Kepatuhan di sini merupakan audit kesiapan internal pada data simulasi Hasta. Verifikasi SISKOPATUH, imigrasi, atau penerbitan visa eksternal dilakukan oleh otoritas resmi di luar showcase ini.
      </p>

      <div className="admin-stats">
        <Stat label="Booking siap penuh" value={`${audit.completeCount}/${audit.records.length}`} detail="Dokumen, paspor, & visa terpenuhi (booking aktif)" icon={<CheckCircle2 size={16} />} />
        <Stat label="Butuh tindak lanjut" value={issueCount} detail={`Dari ${audit.records.length} booking aktif (${state.jamaah.length} profil jamaah)`} icon={<AlertTriangle size={16} />} />
        <Stat label="Paspor Perlu Ditinjau" value={audit.passportIssueCount} detail="Kedaluwarsa / kurang dari 180 hari" icon={<ShieldCheck size={16} />} />
        <Stat label="Menunggu verifikasi & ditolak" value={audit.rejectedCount + audit.pendingVerifyCount} detail={`${audit.pendingVerifyCount} menunggu verifikasi · ${audit.rejectedCount} ditolak`} icon={<FileCheck2 size={16} />} />
        <Stat label="Visa belum terbit" value={audit.visaPendingCount} detail="Untuk booking Umrah aktif" icon={<FileCheck2 size={16} />} />
      </div>

      <div className="admin-actions" style={{ marginBottom: 16 }}>
        <Tabs items={["Eksepsi & Dokumen Jamaah", "Checklist Rombongan & Standar"]} value={tab} onChange={setTab} />
      </div>

      <div className="admin-actions" style={{ marginBottom: 20, flexWrap: "wrap" }}>
        <SelectFilter
          label="Semua keberangkatan"
          value={departureId}
          onChange={setDepartureId}
          options={state.departures.map(d => ({ value: d.id, label: `${d.id} · ${dateLabel(d.date)}` }))}
        />
        {tab === "Eksepsi & Dokumen Jamaah" && (
          <>
            <SelectFilter
              label="Semua status audit"
              value={issueFilter}
              onChange={setIssueFilter}
              options={[
                { value: "ALL_ISSUES", label: "Hanya yang perlu tindak lanjut" },
                { value: "PASPOR", label: "Paspor belum valid / < 180 hari" },
                { value: "DITOLAK", label: "Dokumen ditolak" },
                { value: "MENUNGGU_VERIFIKASI", label: "Menunggu verifikasi" },
                { value: "DOKUMEN_KURANG", label: "Dokumen belum lengkap" },
                { value: "VISA", label: "Visa belum disetujui" },
                { value: "LENGKAP", label: "Sudah lengkap" },
              ]}
            />
            <input aria-label="Cari jamaah atau booking" value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari nama, booking, paspor…" />
          </>
        )}
      </div>

      {tab === "Eksepsi & Dokumen Jamaah" ? (
        <DataTable
          title="audit-kepatuhan"
          rows={filtered}
          columns={[
            {
              label: "Jamaah",
              value: r => r.jamaah.name,
              render: r => (
                <Link href={r.actionHref} className="table-link">
                  <b>{r.jamaah.name}</b>
                  <small>{r.bookingId} · {r.departureId || "Haji Khusus"}</small>
                </Link>
              ),
            },
            {
              label: "Kelengkapan",
              value: r => r.docPercent,
              render: r => <Progress value={r.docPercent} label={`${r.verifiedCount}/${r.totalDocs} terverifikasi`} />,
            },
            {
              label: "Paspor (≥ 180h)",
              value: r => r.passportStatus,
              render: r => (
                <div>
                  <Badge>{r.passportStatus === "Memenuhi persyaratan" ? "Siap · Memenuhi persyaratan" : r.passportStatus}</Badge>
                  <small style={{ display: "block" }} className="muted">
                    {r.jamaah.passport || "Nomor belum diisi"} · {r.jamaah.passportExpiry ? `exp ${dateLabel(r.jamaah.passportExpiry)}` : "tgl berlaku kosong"}
                    {r.passportStatus === "Perlu perpanjangan" ? " (< 180 hari pasca-berangkat)" : ""}
                  </small>
                </div>
              ),
            },
            {
              label: "Visa",
              value: r => r.visaStatus,
              render: r => r.productType === "HAJJ_SPECIAL" ? <Badge>Haji Khusus</Badge> : <Badge>{r.visaStatus}</Badge>,
            },
            {
              label: "Temuan & tindak lanjut",
              value: r => issueLabel[r.issueKind],
              render: r => (
                <div>
                  <Badge>{issueLabel[r.issueKind]}</Badge>
                  <small style={{ display: "block", marginTop: 4 }} className="muted">{r.ownerHint}</small>
                </div>
              ),
            },
            {
              label: "Aksi",
              value: r => r.bookingId,
              render: r => (
                <div className="admin-actions">
                  <Link className="admin-button" href={r.actionHref}>Profil</Link>
                  <Link className="admin-button" href={r.departureId ? `/admin/dokumen?departure=${r.departureId}` : "/admin/dokumen"}>Dokumen</Link>
                </div>
              ),
            },
          ]}
        />
      ) : (
        <div className="stack">
          <Panel title="Standar kesiapan & checklist keberangkatan" subtitle="Menampilkan progres kelengkapan operasional tanpa mencampur checklist tim dengan izin eksternal.">
            <DataTable
              title="checklist-kepatuhan"
              rows={departureChecklistRows}
              columns={[
                {
                  label: "Keberangkatan",
                  value: r => r.departure.id,
                  render: r => (
                    <Link href={`/admin/keberangkatan/${r.departure.id}`} className="table-link">
                      <b>{r.departure.id}</b>
                      <small>{dateLabel(r.departure.date)} · {r.lifecycleLabel}</small>
                    </Link>
                  ),
                },
                {
                  label: "Paspor siap",
                  value: r => r.passportValidCount,
                  render: r => `${r.passportValidCount}/${r.peopleCount}`,
                },
                {
                  label: "Visa disetujui",
                  value: r => r.visaApprovedCount,
                  render: r => `${r.visaApprovedCount}/${r.peopleCount}`,
                },
                {
                  label: "Tour Leader",
                  value: r => r.tourLeader?.name ?? "Belum ada",
                  render: r => <Badge>{r.tourLeader ? r.tourLeader.name : "Belum ada"}</Badge>,
                },
                {
                  label: "Checklist terbuka",
                  value: r => r.openChecks.length,
                  render: r => r.openChecks.length === 0 ? <Badge>Lengkap · Siap</Badge> : <Badge>{r.openChecks.join(", ")}</Badge>,
                },
                {
                  label: "Insiden aktif",
                  value: r => r.openIncidentsCount,
                  render: r => r.openIncidentsCount === 0 ? <Badge>Aktif · Aman</Badge> : <Badge>{`${r.openIncidentsCount} aktif`}</Badge>,
                },
              ]}
            />
          </Panel>
        </div>
      )}
    </>
  );
}
