"use client";
import Link from "next/link";
import { useState } from "react";
import { Plus, Plane, UserCheck } from "lucide-react";
import { useDemo, useModuleAccess } from "./Store";
import { Badge, DataTable, Empty, Fields, Modal, PageHeader, Panel, Person, Progress, Stat, Confirm, Tabs } from "./ui";
import { dateLabel, members, readiness, uid } from "@/lib/admin/model";
import {
  activeTourLeaderAssignment,
  assignTourLeader,
  assignedTourLeaderUser,
  buildVehiclesFromState,
  unassignTourLeader,
  updateIncident,
} from "@/lib/admin/field-operations";
import type { AttendanceSession, Departure, Incident } from "@/content/admin/types";

const incidentStatusLabel: Record<Incident["status"], string> = {
  OPEN: "Terbuka",
  IN_PROGRESS: "Diproses",
  RESOLVED: "Selesai",
};

const severityLabel: Record<Incident["severity"], string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
};

export default function Departures({ id }: { id?: string }) {
  const { state, actor, access, transact, can } = useDemo();
  const { writable, canOpen } = useModuleAccess();
  const [create, setCreate] = useState(false);
  const [advance, setAdvance] = useState(false);
  const [tab, setTab] = useState("Ringkasan & Tim");
  const [tlModal, setTlModal] = useState(false);
  const [sessionModal, setSessionModal] = useState<AttendanceSession | null>(null);
  const [incidentModal, setIncidentModal] = useState<Incident | null>(null);

  const d = state.departures.find(d => d.id === id);
  if (id && !d) return <Empty title="Keberangkatan tidak ditemukan" />;

  if (d) {
    const ready = readiness(state, d.id);
    const people = members(state, d.id);
    const pkg = state.packages.find(p => p.id === d.packageId);
    const assignedTl = assignedTourLeaderUser(state, d.id);
    const activeAssign = activeTourLeaderAssignment(state, d.id, "TOUR_LEADER");
    const tlHistory = (state.tourLeaderAssignments ?? []).filter(a => a.departureId === d.id);
    const eligibleTls = state.users.filter(u => u.roleId === "TOUR_LEADER" && u.active);
    const depSessions = (state.attendanceSessions ?? []).filter(a => a.departureId === d.id);
    const depIncidents = (state.incidents ?? []).filter(i => i.departureId === d.id);
    const depProgress = (state.itineraryProgress ?? []).filter(p => p.departureId === d.id);
    const userName = (uidStr: string) => state.users.find(u => u.id === uidStr)?.name ?? uidStr;

    return (
      <>
        <Link href="/admin/keberangkatan" className="text-button">← Semua keberangkatan</Link>
        <PageHeader
          title={d.id}
          description={`${pkg?.name ?? ""} · ${dateLabel(d.date)}`}
          actions={
            <>
              <Badge>{d.status}</Badge>
              {canOpen("hpp") && <Link className="admin-button" href={`/admin/hpp/${d.id}`}>HPP & Kalkulasi</Link>}
              {canOpen("manifest") && <Link className="admin-button primary" href={`/admin/manifest?departure=${d.id}`}>Lihat manifest</Link>}
            </>
          }
        />

        <Tabs
          items={["Ringkasan & Tim", "Presensi & Itinerary", `Insiden (${depIncidents.length})`]}
          value={tab.startsWith("Insiden") ? `Insiden (${depIncidents.length})` : tab}
          onChange={v => setTab(v.startsWith("Insiden") ? "Insiden" : v)}
        />

        {tab === "Ringkasan & Tim" && (
          <>
            <div className="dashboard-grid">
              <Panel title="Kesiapan keberangkatan" subtitle="Dihitung dari data jamaah dan checklist tim">
                <div className="panel-body">
                  <strong style={{ fontSize: 56, fontWeight: 650 }}>{ready.percent}<span style={{ fontSize: 22 }}>%</span></strong>
                  <p className="muted">kesiapan operasional</p>
                  <div className="two-columns section-gap">
                    {Object.entries(ready.checks).map(([k, v]) => <Progress key={k} value={v} label={k} />)}
                  </div>
                </div>
              </Panel>
              <Panel title="Informasi rombongan & tim">
                <Fields
                  data={{
                    "Tanggal berangkat": dateLabel(d.date),
                    "Jamaah / kapasitas": `${people.length} / ${d.capacity}`,
                    Penerbangan: `${d.airline} · ${d.flight}`,
                    PNR: d.pnr,
                    "Tour leader": assignedTl ? `${assignedTl.name} (Aktif)` : "Belum ditetapkan",
                    Muthawwif: "Ust. Abdullah Karim",
                  }}
                />
                <div className="panel-body admin-actions">
                  {can("departure.assign_tl") && (
                    <button className="admin-button" onClick={() => setTlModal(true)}>
                      <UserCheck size={14} /> {assignedTl ? "Ubah Tour Leader" : "Tetapkan Tour Leader"}
                    </button>
                  )}
                  {canOpen("rooming") && <Link className="admin-button" href={`/admin/rooming?departure=${d.id}`}>{writable ? "Atur kamar" : "Lihat kamar"}</Link>}
                  {writable && d.status !== "Selesai" && (
                    <button className="admin-button primary" onClick={() => setAdvance(true)}>
                      {d.status === "Persiapan" ? "Tandai berangkat" : "Selesaikan perjalanan"}
                    </button>
                  )}
                </div>
              </Panel>
            </div>

            {tlHistory.length > 0 && (
              <Panel title="Riwayat penugasan Tour Leader" subtitle="Audit penugasan petugas lapangan">
                <div className="panel-body stack">
                  {tlHistory.map(item => (
                    <div key={item.id} className="checklist-row">
                      <span>
                        <b>{userName(item.userId)}</b> ({item.role})
                        <small>Ditugaskan oleh {userName(item.assignedBy)} · {dateLabel(item.assignedAt)}</small>
                      </span>
                      <Badge>{item.status === "ACTIVE" ? "Aktif" : "Diganti"}</Badge>
                    </div>
                  ))}
                </div>
              </Panel>
            )}

            <Panel title="Checklist tim operasional" subtitle={writable ? "Item ini dikonfirmasi manual oleh tim" : "Dikonfirmasi oleh tim Operasional"}>
              <div className="panel-body two-columns">
                {Object.entries(d.checks).map(([k, v]) => (
                  <label className="checklist-row" key={k}>
                    {writable && (
                      <input
                        type="checkbox"
                        checked={v}
                        onChange={e => transact(s => { s.departures.find(p => p.id === d.id)!.checks[k] = e.target.checked; }, `${k} ${d.id} diperbarui`, "Keberangkatan")}
                      />
                    )}
                    <span>{k}</span>
                    <Badge>{v ? "Siap" : "Menunggu"}</Badge>
                  </label>
                ))}
              </div>
            </Panel>

            <div className="section-gap">
              <DataTable
                title="jamaah rombongan"
                rows={people}
                columns={[
                  { label: "Jamaah", value: j => j.name, render: j => <Person name={j.name} sub={j.id} href={`/admin/jamaah/${j.id}`} /> },
                  { label: "Paspor", value: j => j.passport || "Belum diisi" },
                  { label: "Visa", value: j => j.visa, render: j => <Badge>{j.visa}</Badge> },
                  { label: "Bus", value: j => j.bus || "Belum dialokasikan" },
                ]}
              />
            </div>
          </>
        )}

        {tab === "Presensi & Itinerary" && (
          <div className="stack">
            <Panel title="Pemantauan presensi lapangan" subtitle="Rekap sesi presensi yang dicatat Tour Leader atau Operasional">
              {depSessions.length === 0 ? (
                <div className="panel-body"><p className="muted">Belum ada sesi presensi tercatat untuk keberangkatan ini.</p></div>
              ) : (
                <DataTable
                  title="sesi presensi"
                  rows={depSessions}
                  columns={[
                    { label: "Kegiatan / Sesi", value: a => a.title, render: a => <><b>{a.title}</b><small>{a.kind}</small></> },
                    { label: "Jadwal", value: a => a.scheduledAt, render: a => dateLabel(a.scheduledAt) },
                    { label: "Hadir", value: a => a.records.filter(r => r.status === "PRESENT").length, render: a => `${a.records.filter(r => r.status === "PRESENT").length} / ${people.length}` },
                    { label: "Tidak hadir", value: a => a.records.filter(r => r.status === "ABSENT").length, render: a => <Badge>{a.records.filter(r => r.status === "ABSENT").length} tidak hadir</Badge> },
                    { label: "Diperbarui", value: a => a.takenAt, render: a => a.takenAt ? `${userName(a.takenBy)} · ${dateLabel(a.takenAt)}` : "Belum diambil" },
                    { label: "Detail", value: a => a.id, render: a => <button className="admin-button" onClick={() => setSessionModal(a)}>Rincian</button> },
                  ]}
                />
              )}
            </Panel>

            <Panel title="Progres pelaksanaan itinerary" subtitle="Catatan lapangan dari Tour Leader dan tim Operasional">
              <div className="panel-body stack">
                {(pkg?.itinerary ?? []).map(day => {
                  const prog = depProgress.find(p => p.day === day.day);
                  return (
                    <div key={day.day} className="checklist-row" style={{ alignItems: "flex-start" }}>
                      <span>
                        <b>Hari {day.day} · {day.title}</b>
                        <small>{day.description}</small>
                        {prog?.jamaahUpdate && <small style={{ color: "#245b45" }}>Info jamaah: {prog.jamaahUpdate}</small>}
                        {prog?.internalNote && <small style={{ color: "#977427" }}>Catatan internal: {prog.internalNote}</small>}
                      </span>
                      <Badge>{prog ? prog.status : "TERJADWAL"}</Badge>
                    </div>
                  );
                })}
              </div>
            </Panel>
          </div>
        )}

        {tab.startsWith("Insiden") && (
          <Panel title="Pemantauan & tindak lanjut insiden" subtitle="Laporan lapangan dari Tour Leader dan penyelesaian Operasional">
            {depIncidents.length === 0 ? (
              <div className="panel-body"><p className="muted">Belum ada insiden tercatat untuk keberangkatan ini.</p></div>
            ) : (
              <DataTable
                title="insiden rombongan"
                rows={depIncidents}
                columns={[
                  { label: "Insiden", value: i => i.title, render: i => <><b>{i.title}</b><small>{i.category} · Pelapor {userName(i.reportedBy)}</small></> },
                  { label: "Prioritas", value: i => i.severity, render: i => <Badge>{severityLabel[i.severity]}</Badge> },
                  { label: "Tanggal", value: i => i.reportedAt, render: i => dateLabel(i.reportedAt) },
                  { label: "Status", value: i => i.status, render: i => <Badge>{incidentStatusLabel[i.status]}</Badge> },
                  { label: "Aksi", value: i => i.id, render: i => <button className="admin-button" onClick={() => setIncidentModal(i)}>{can("incident.resolve") ? "Tindak lanjuti" : "Lihat rincian"}</button> },
                ]}
              />
            )}
          </Panel>
        )}

        {advance && (
          <Confirm
            title="Perbarui status perjalanan?"
            text={d.status === "Persiapan" ? `Kesiapan saat ini ${ready.percent}%. Status berangkat hanya bisa dicatat setelah kesiapan 100%.` : "Rombongan akan ditandai selesai. Seluruh riwayat tetap tersedia."}
            onClose={() => setAdvance(false)}
            onConfirm={() => transact(s => {
              const batch = s.departures.find(p => p.id === d.id)!;
              if (batch.status === "Persiapan" && readiness(s, d.id).percent < 100) throw new Error("Lengkapi seluruh persiapan sebelum menandai berangkat.");
              batch.status = batch.status === "Persiapan" ? "Berangkat" : "Selesai";
            }, `Status perjalanan ${d.id} diperbarui`, "Keberangkatan")}
          />
        )}

        {tlModal && (
          <Modal title={`Penugasan Tour Leader · ${d.id}`} onClose={() => setTlModal(false)}>
            <form
              className="admin-form"
              onSubmit={e => {
                e.preventDefault();
                const userId = String(new FormData(e.currentTarget).get("userId") ?? "");
                if (!userId) {
                  if (transact(s => unassignTourLeader(s, d.id, "TOUR_LEADER"), `Penugasan Tour Leader ${d.id} dilepas`, "Keberangkatan", "departure.assign_tl")) setTlModal(false);
                } else {
                  if (transact(s => assignTourLeader(s, d.id, userId, actor.id, "TOUR_LEADER"), `Tour Leader ${userName(userId)} ditugaskan ke ${d.id}`, "Keberangkatan", "departure.assign_tl")) setTlModal(false);
                }
              }}
            >
              <label>
                Pilih Tour Leader aktif
                <select name="userId" defaultValue={activeAssign?.userId ?? eligibleTls[0]?.id ?? ""}>
                  {activeAssign && <option value="">Lepas penugasan saat ini (Kosongkan)</option>}
                  {eligibleTls.map(u => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
                </select>
              </label>
              <p className="admin-notice">Riwayat penugasan sebelumnya disimpan otomatis tanpa menghapus catatan aktivitas.</p>
              <div className="modal-actions">
                <button type="button" className="admin-button" onClick={() => setTlModal(false)}>Batal</button>
                <button className="admin-button primary">Simpan penugasan</button>
              </div>
            </form>
          </Modal>
        )}

        {sessionModal && (
          <Modal title={`Detail Presensi · ${sessionModal.title}`} onClose={() => setSessionModal(null)} wide>
            <DataTable
              title="catatan presensi"
              rows={people.map(j => {
                const rec = sessionModal.records.find(r => r.jamaahId === j.id);
                return { id: j.id, name: j.name, status: rec?.status ?? "UNRECORDED", note: rec?.note ?? "", actor: rec?.actorId ? userName(rec.actorId) : "—" };
              })}
              columns={[
                { label: "Jamaah", value: r => r.name },
                { label: "Status", value: r => r.status, render: r => <Badge>{r.status === "PRESENT" ? "Hadir" : r.status === "ABSENT" ? "Tidak hadir" : r.status === "EXCUSED" ? "Izin" : "Belum dicatat"}</Badge> },
                { label: "Catatan", value: r => r.note || "—" },
                { label: "Dicatat oleh", value: r => r.actor },
              ]}
            />
          </Modal>
        )}

        {incidentModal && (
          <Modal title={`Insiden · ${incidentModal.title}`} onClose={() => setIncidentModal(null)}>
            <div className="stack">
              <Fields
                data={{
                  Status: <Badge>{incidentStatusLabel[incidentModal.status]}</Badge>,
                  Prioritas: <Badge>{severityLabel[incidentModal.severity]}</Badge>,
                  Kategori: incidentModal.category,
                  "Jamaah terkait": incidentModal.jamaahIds.map(id => state.jamaah.find(j => j.id === id)?.name ?? id).join(", ") || "Umum rombongan",
                }}
              />
              <p style={{ fontSize: 13 }}>{incidentModal.description}</p>
              <div className="stack">
                <b style={{ fontSize: 12 }}>Riwayat tindak lanjut</b>
                {incidentModal.updates.map((u, idx) => (
                  <p key={`${u.at}-${idx}`} className="admin-notice" style={{ margin: 0 }}>
                    <b>{incidentStatusLabel[u.status]}</b> · {userName(u.actorId)} ({dateLabel(u.at)}): {u.note}
                  </p>
                ))}
              </div>
              {can("incident.resolve") && (
                <form
                  className="admin-form"
                  onSubmit={e => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const nextStatus = String(f.get("status")) as Incident["status"];
                    const note = String(f.get("note") ?? "").trim();
                    if (transact(
                      s => updateIncident(s, access.role, actor.id, incidentModal.id, { status: nextStatus, note }),
                      `Insiden ${incidentModal.id} diperbarui ke ${incidentStatusLabel[nextStatus]}`,
                      "Insiden",
                      "incident.resolve",
                    )) setIncidentModal(null);
                  }}
                >
                  <label>
                    Status tindak lanjut
                    <select name="status" defaultValue={incidentModal.status === "OPEN" ? "IN_PROGRESS" : "RESOLVED"}>
                      <option value="OPEN">Terbuka</option>
                      <option value="IN_PROGRESS">Diproses</option>
                      <option value="RESOLVED">Selesai</option>
                    </select>
                  </label>
                  <label>
                    Catatan tindak lanjut Operasional
                    <textarea name="note" rows={3} required minLength={3} placeholder="Contoh: Koordinasi dengan petugas bandara/hotel selesai." />
                  </label>
                  <div className="modal-actions">
                    <button type="button" className="admin-button" onClick={() => setIncidentModal(null)}>Tutup</button>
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

  return (
    <>
      <PageHeader
        title="Keberangkatan"
        description="Dari produk perjalanan menjadi rombongan yang siap berangkat."
        actions={writable ? <button className="admin-button primary" onClick={() => setCreate(true)}><Plus size={15} />Buat keberangkatan</button> : undefined}
      />
      <div className="admin-stats">
        <Stat label="Total keberangkatan" value={state.departures.length} detail="Batch operasional" icon={<Plane />} />
        <Stat label="Dalam persiapan" value={state.departures.filter(d => d.status === "Persiapan").length} detail="Pantau checklist persiapan" />
        <Stat label="Sedang berjalan" value={state.departures.filter(d => d.status === "Berangkat").length} detail="Rombongan di perjalanan" />
        <Stat label="Selesai" value={state.departures.filter(d => d.status === "Selesai").length} detail="Perjalanan ditutup" />
      </div>
      <DataTable
        title="keberangkatan"
        rows={state.departures}
        columns={[
          { label: "Kode keberangkatan", value: d => d.id, render: d => <Link className="text-button" href={`/admin/keberangkatan/${d.id}`}>{d.id}<small>{dateLabel(d.date)}</small></Link> },
          { label: "Paket", value: d => state.packages.find(p => p.id === d.packageId)?.name ?? "" },
          {
            label: "Tour Leader",
            value: d => assignedTourLeaderUser(state, d.id)?.name ?? "Belum ditetapkan",
            render: d => {
              const tl = assignedTourLeaderUser(state, d.id);
              return tl ? tl.name : <span className="muted">Belum ditetapkan</span>;
            },
          },
          { label: "Kapasitas", value: d => `${members(state, d.id).length} / ${d.capacity}` },
          { label: "Kesiapan", value: d => readiness(state, d.id).percent, render: d => <Progress value={readiness(state, d.id).percent} label={`${readiness(state, d.id).percent}%`} /> },
          {
            label: "Insiden aktif",
            value: d => (state.incidents ?? []).filter(i => i.departureId === d.id && i.status !== "RESOLVED").length,
            render: d => {
              const open = (state.incidents ?? []).filter(i => i.departureId === d.id && i.status !== "RESOLVED").length;
              return open > 0 ? <Badge>{`${open} terbuka`}</Badge> : <span className="muted">0</span>;
            },
          },
          { label: "Status", value: d => d.status, render: d => <Badge>{d.status}</Badge> },
          ...(canOpen("manifest") ? [{ label: "Manifest", value: (d: Departure) => d.id, render: (d: Departure) => <Link className="text-button" href={`/admin/manifest?departure=${d.id}`}>Buka →</Link> }] : []),
        ]}
      />
      {create && (
        <Modal title="Buat keberangkatan" onClose={() => setCreate(false)}>
          <form
            className="admin-form"
            onSubmit={e => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (transact(s => {
                const newDep: Departure = { id: uid("UMR"), packageId: String(f.get("package")), date: String(f.get("date")), capacity: Number(f.get("capacity")), airline: String(f.get("airline")), flight: String(f.get("flight")), origin: "CGK", pnr: "Belum diterbitkan", status: "Persiapan", checks: { "Tiket pesawat": false, Hotel: false, Bus: false, "Tour leader": false, Muthawwif: false, Asuransi: false } };
                s.departures.unshift(newDep);
                s.vehicles.push(...buildVehiclesFromState({ departures: [newDep], bookings: [], jamaah: [] }));
              }, "Keberangkatan baru dibuat", "Keberangkatan")) setCreate(false);
            }}
          >
            <label>Paket<select name="package">{state.packages.filter(p => p.status === "Terbit").map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <div className="form-grid"><label>Tanggal<input name="date" type="date" required min="2026-10-02" /></label><label>Kapasitas<input name="capacity" type="number" min={1} max={500} defaultValue={45} required /></label></div>
            <label>Maskapai<input name="airline" defaultValue="Saudia" required /></label>
            <label>Nomor penerbangan<input name="flight" required placeholder="SV 817" /></label>
            <button className="admin-button primary">Simpan keberangkatan</button>
          </form>
        </Modal>
      )}
    </>
  );
}
