"use client";
import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Plane, Plus, ShieldAlert, UserCheck } from "lucide-react";
import { useDemo, useModuleAccess } from "./Store";
import { Badge, Confirm, DataTable, Empty, Fields, Modal, PageHeader, Panel, Person, Progress, SelectFilter, Stat, Tabs } from "./ui";
import { dateLabel, members, readiness, uid } from "@/lib/admin/model";
import { DEMO_TODAY } from "@/content/admin/seed";
import {
  activeTourLeaderAssignment,
  assignTourLeader,
  buildVehiclesFromState,
  unassignTourLeader,
  updateIncident,
} from "@/lib/admin/field-operations";
import { departureCommandSummary } from "@/lib/admin/wave4-selectors";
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

const PRIORITY_BADGE = {
  PRIORITAS: { label: "Perlu tindakan", tone: "red" },
  PERHATIAN: { label: "Perhatian", tone: "amber" },
  SIAP: { label: "Siap", tone: "green" },
  SELESAI: { label: "Selesai", tone: "neutral" },
} as const;

export default function Departures({ id }: { id?: string }) {
  const { state, actor, access, transact, can } = useDemo();
  const { writable, canOpen } = useModuleAccess();
  const [create, setCreate] = useState(false);
  const [advance, setAdvance] = useState(false);
  const [tab, setTab] = useState("Ringkasan & Tim");
  const [tlModal, setTlModal] = useState(false);
  const [staffEditModal, setStaffEditModal] = useState(false);
  const [sessionModal, setSessionModal] = useState<AttendanceSession | null>(null);
  const [incidentModal, setIncidentModal] = useState<Incident | null>(null);
  const [lifecycleFilter, setLifecycleFilter] = useState<"SEMUA" | "PRIORITAS" | "Persiapan" | "Berangkat" | "Selesai">("SEMUA");

  const d = state.departures.find(item => item.id === id);
  if (id && !d) return <Empty title="Keberangkatan tidak ditemukan" />;

  // --- DETAIL VIEW: /admin/keberangkatan/<id> (Departure Command Center) ---
  if (d) {
    const cmd = departureCommandSummary(state, d.id, DEMO_TODAY)!;
    const ready = cmd.readiness;
    const people = members(state, d.id);
    const pkg = cmd.pkg;
    const assignedTl = cmd.tourLeader;
    const activeAssign = activeTourLeaderAssignment(state, d.id, "TOUR_LEADER");
    const activeMuthawwif = activeTourLeaderAssignment(state, d.id, "MUTHAWWIF");
    const tlHistory = (state.tourLeaderAssignments ?? []).filter(a => a.departureId === d.id);
    const eligibleTls = state.users.filter(u => u.roleId === "TOUR_LEADER" && u.active);
    const depSessions = (state.attendanceSessions ?? []).filter(a => a.departureId === d.id);
    const depIncidents = (state.incidents ?? []).filter(i => i.departureId === d.id);
    const depProgress = (state.itineraryProgress ?? []).filter(p => p.departureId === d.id);
    const userName = (uidStr: string) => state.users.find(u => u.id === uidStr)?.name ?? uidStr;

    const flightTimes = `${d.departureTime || "09:20 WIB"} / ${d.arrivalTime || "15:40 AST"}`;
    const muthawwifLabel = activeMuthawwif
      ? userName(activeMuthawwif.userId)
      : (d.muthawwif !== undefined ? (d.muthawwif || "Belum ditetapkan") : (d.checks.Muthawwif ? "Ust. Abdullah Karim" : "Belum ditetapkan"));

    return (
      <>
        <Link href="/admin/keberangkatan" className="text-button">← Pusat Kendali Keberangkatan</Link>
        <PageHeader
          title={d.id}
          description={`${pkg?.name ?? ""} · ${dateLabel(d.date)} · ${cmd.lifecycleLabel}`}
          actions={
            <>
              <Badge>{d.status}</Badge>
              {canOpen("monitoring-presensi") && <Link className="admin-button" href={`/admin/monitoring-presensi?departure=${d.id}`}>Monitoring Presensi</Link>}
              {canOpen("insiden") && <Link className="admin-button" href={`/admin/insiden?departure=${d.id}`}>Laporan Insiden</Link>}
              {canOpen("hpp") && <Link className="admin-button" href={`/admin/hpp/${d.id}`}>HPP &amp; Kalkulasi</Link>}
              {canOpen("manifest") && <Link className="admin-button primary" href={`/admin/manifest?departure=${d.id}`}>Lihat manifest</Link>}
            </>
          }
        />

        <Tabs
          items={["Ringkasan & Tim", `Kendala (${cmd.blockers.length})`, "Presensi & Itinerary", `Insiden (${depIncidents.length})`]}
          value={tab.startsWith("Kendala") ? `Kendala (${cmd.blockers.length})` : tab.startsWith("Insiden") ? `Insiden (${depIncidents.length})` : tab}
          onChange={v => {
            if (v.startsWith("Kendala")) setTab("Kendala");
            else if (v.startsWith("Insiden")) setTab("Insiden");
            else setTab(v);
          }}
        />

        {tab === "Ringkasan & Tim" && (
          <>
            <div className="dashboard-grid">
              <Panel
                title={d.status === "Berangkat" ? "Eksekusi perjalanan aktif" : d.status === "Selesai" ? "Ringkasan pasca-perjalanan" : "Kesiapan keberangkatan"}
                subtitle={d.status === "Persiapan" ? "Dihitung dari data jamaah, alokasi, dan checklist operasional" : "Status pelaksanaan rombongan saat ini"}
              >
                <div className="panel-body">
                  {d.status === "Persiapan" ? (
                    <>
                      <strong style={{ fontSize: 52, fontWeight: 650 }}>{ready.percent}<span style={{ fontSize: 22 }}>%</span></strong>
                      <p className="muted">kesiapan pra-keberangkatan · {cmd.blockers.length} hal perlu perhatian</p>
                    </>
                  ) : (
                    <div className="stack" style={{ marginBottom: 12 }}>
                      <strong style={{ fontSize: 24, fontWeight: 650 }}>{d.status === "Berangkat" ? "Rombongan sedang dalam perjalanan" : "Perjalanan selesai"}</strong>
                      <p className="muted">{cmd.sessionsCount} sesi presensi · {cmd.absentCount} catatan tidak hadir · {cmd.openIncidentsCount} insiden aktif</p>
                    </div>
                  )}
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
                    Penerbangan: `${d.airline} · ${d.flight} (${d.terminal || "Terminal 3, Soekarno-Hatta"})`,
                    "Jam lokal": flightTimes,
                    PNR: d.pnr,
                    "Armada bus": cmd.vehicles.length ? `${cmd.vehicles.length} armada (${cmd.busAssignedCount}/${people.length} teralokasi)` : "Belum ada armada",
                    "Tour leader": assignedTl ? `${assignedTl.name} (Aktif)` : "Belum ditetapkan",
                    Muthawwif: muthawwifLabel,
                  }}
                />
                <div className="panel-body admin-actions">
                  {can("departure.assign_tl") && (
                    <button className="admin-button" onClick={() => setTlModal(true)}>
                      <UserCheck size={14} /> {assignedTl ? "Ubah Tour Leader" : "Tetapkan Tour Leader"}
                    </button>
                  )}
                  {writable && (
                    <button className="admin-button" onClick={() => setStaffEditModal(true)}>
                      Atur muthawwif &amp; terminal
                    </button>
                  )}
                  {canOpen("rooming") && <Link className="admin-button" href={`/admin/rooming?departure=${d.id}`}>{writable ? "Atur kamar" : "Lihat kamar"}</Link>}
                  {canOpen("transportasi") && <Link className="admin-button" href={`/admin/transportasi?departure=${d.id}`}>{writable ? "Atur bus" : "Lihat bus"}</Link>}
                  {writable && d.status !== "Selesai" && (
                    <button className="admin-button primary" onClick={() => setAdvance(true)}>
                      {d.status === "Persiapan" ? "Tandai berangkat" : "Selesaikan perjalanan"}
                    </button>
                  )}
                </div>
              </Panel>
            </div>

            {cmd.blockers.length > 0 && (
              <Panel title={`Prioritas tindak lanjut (${cmd.blockers.length})`} subtitle="Klik item untuk langsung membuka modul sumber">
                <div className="alert-list">
                  {cmd.blockers.slice(0, 5).map(b => (
                    <Link key={b.id} href={b.href}>
                      <span className="alert-icon"><AlertTriangle size={16} /></span>
                      <span style={{ flex: 1 }}>
                        <b>{b.category} · {b.severity === "TINGGI" ? "Prioritas Tinggi" : "Perhatian"}</b>
                        <small>{b.message}</small>
                      </span>
                      <Badge>{b.count} item →</Badge>
                    </Link>
                  ))}
                </div>
              </Panel>
            )}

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

        {tab === "Kendala" && (
          <div className="stack">
            <div className="admin-stats">
              <Stat label="Pembayaran lunas" value={`${cmd.paidFullCount} / ${people.length}`} detail="Jamaah lunas terverifikasi" />
              <Stat label="Paspor valid" value={`${cmd.passportValidCount} / ${people.length}`} detail="Terverifikasi & > 180 hari" />
              <Stat label="Visa disetujui" value={`${cmd.visaApprovedCount} / ${people.length}`} detail={`${cmd.docCompleteCount} dokumen 100%`} />
              <Stat label="Kamar, Bus & Kit" value={`${cmd.roomAssignedCount}/${cmd.busAssignedCount}/${cmd.kitReadyCount}`} detail={`Dari ${people.length} jamaah rombongan`} />
            </div>

            <Panel title="Daftar kendala keberangkatan" subtitle="Urutan berdasarkan tingkat prioritas operasional">
              {cmd.blockers.length === 0 ? (
                <div className="panel-body">
                  <p className="admin-notice">Tidak ada kendala aktif. Seluruh aspek dokumen, alokasi, dan checklist telah siap.</p>
                </div>
              ) : (
                <div className="alert-list">
                  {cmd.blockers.map(b => (
                    <Link key={b.id} href={b.href}>
                      <span className="alert-icon"><ShieldAlert size={16} /></span>
                      <span style={{ flex: 1 }}>
                        <b>{b.category}</b>
                        <small>{b.message}</small>
                      </span>
                      <Badge>{b.severity}</Badge>
                    </Link>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        )}

        {tab === "Presensi & Itinerary" && (
          <div className="stack">
            <Panel
              title="Pemantauan presensi lapangan"
              subtitle="Rekap sesi presensi yang dicatat Tour Leader atau Operasional"
              action={canOpen("monitoring-presensi") ? <Link className="text-button" href={`/admin/monitoring-presensi?departure=${d.id}`}>Buka Monitoring Presensi →</Link> : undefined}
            >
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
          <Panel
            title="Pemantauan & tindak lanjut insiden"
            subtitle="Laporan lapangan dari Tour Leader dan penyelesaian Operasional"
            action={canOpen("insiden") ? <Link className="text-button" href={`/admin/insiden?departure=${d.id}`}>Buka Laporan Insiden →</Link> : undefined}
          >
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

        {staffEditModal && (
          <Modal title={`Muthawwif & Jadwal Bandara · ${d.id}`} onClose={() => setStaffEditModal(false)}>
            <form
              className="admin-form"
              onSubmit={e => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const muthawwif = String(f.get("muthawwif") ?? "").trim();
                const terminal = String(f.get("terminal") ?? "").trim();
                const departureTime = String(f.get("departureTime") ?? "").trim();
                const arrivalTime = String(f.get("arrivalTime") ?? "").trim();
                if (transact(s => {
                  const target = s.departures.find(item => item.id === d.id)!;
                  target.muthawwif = muthawwif;
                  target.checks.Muthawwif = Boolean(muthawwif.trim());
                  target.terminal = terminal;
                  target.departureTime = departureTime;
                  target.arrivalTime = arrivalTime;
                }, `Informasi pendamping & bandara ${d.id} diperbarui`, "Keberangkatan")) setStaffEditModal(false);
              }}
            >
              <label>Nama Muthawwif<input name="muthawwif" defaultValue={d.muthawwif ?? "Ust. Abdullah Karim"} maxLength={80} required /></label>
              <label>Terminal Bandara<input name="terminal" defaultValue={d.terminal ?? "Terminal 3, Soekarno-Hatta"} maxLength={80} /></label>
              <div className="form-grid">
                <label>Waktu Berangkat<input name="departureTime" defaultValue={d.departureTime ?? "09:20 WIB"} maxLength={30} /></label>
                <label>Waktu Tiba (AST)<input name="arrivalTime" defaultValue={d.arrivalTime ?? "15:40 AST"} maxLength={30} /></label>
              </div>
              <div className="modal-actions">
                <button type="button" className="admin-button" onClick={() => setStaffEditModal(false)}>Batal</button>
                <button className="admin-button primary">Simpan perubahan</button>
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

  // --- OVERVIEW: /admin/keberangkatan (Pusat Kendali Keberangkatan) ---
  const summaries = state.departures
    .map(dep => departureCommandSummary(state, dep.id, DEMO_TODAY)!)
    .sort((a, b) => {
      const rank = { PRIORITAS: 0, PERHATIAN: 1, SIAP: 2, SELESAI: 3 };
      return rank[a.priority] - rank[b.priority] || a.departure.date.localeCompare(b.departure.date);
    });

  const filteredSummaries = summaries.filter(s => {
    if (lifecycleFilter === "PRIORITAS") return s.priority === "PRIORITAS";
    if (lifecycleFilter !== "SEMUA") return s.departure.status === lifecycleFilter;
    return true;
  });

  const prepCount = summaries.filter(s => s.departure.status === "Persiapan").length;
  const activeCount = summaries.filter(s => s.departure.status === "Berangkat").length;
  const completedCount = summaries.filter(s => s.departure.status === "Selesai").length;
  const priorityCount = summaries.filter(s => s.priority === "PRIORITAS").length;
  const hajjActive = state.bookings.filter(b => b.productType === "HAJJ_SPECIAL" && b.status === "Aktif");

  return (
    <>
      <PageHeader
        title="Pusat Kendali Keberangkatan"
        description="Pemantauan lintas rombongan: pra-keberangkatan, perjalanan berjalan, blocker prioritas, tim lapangan, dan transportasi."
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {canOpen("monitoring-presensi") && <Link className="admin-button" href="/admin/monitoring-presensi"><ClipboardCheck size={14} /> Monitoring Presensi</Link>}
            {canOpen("insiden") && <Link className="admin-button" href="/admin/insiden"><AlertTriangle size={14} /> Laporan Insiden</Link>}
            {writable && <button className="admin-button primary" onClick={() => setCreate(true)}><Plus size={15} />Buat keberangkatan</button>}
          </div>
        }
      />

      <div className="admin-stats">
        <Stat label="Perlu perhatian segera" value={priorityCount} detail={`${prepCount} persiapan · ${activeCount} berjalan`} icon={<AlertTriangle />} />
        <Stat label="Dalam persiapan" value={prepCount} detail="Pra-keberangkatan" icon={<Plane />} />
        <Stat label="Sedang berjalan" value={activeCount} detail="Eksekusi lapangan aktif" icon={<CheckCircle2 />} />
        <Stat label="Selesai" value={completedCount} detail={`${summaries.length} total keberangkatan`} />
      </div>

      <div className="admin-actions" style={{ marginBottom: 16, flexWrap: "wrap" }}>
        <SelectFilter
          label="Filter siklus keberangkatan"
          value={lifecycleFilter}
          onChange={v => setLifecycleFilter((v || "SEMUA") as typeof lifecycleFilter)}
          options={[
            { value: "SEMUA", label: `Semua (${summaries.length})` },
            { value: "PRIORITAS", label: `Perlu perhatian (${priorityCount})` },
            { value: "Persiapan", label: `Persiapan (${prepCount})` },
            { value: "Berangkat", label: `Sedang berjalan (${activeCount})` },
            { value: "Selesai", label: `Selesai (${completedCount})` },
          ]}
        />
      </div>

      <DataTable
        title="pusat kendali keberangkatan"
        rows={filteredSummaries}
        columns={[
          {
            label: "Keberangkatan",
            value: s => `${s.departure.id} ${s.pkg?.name ?? ""}`,
            render: s => (
              <Link className="text-button" href={`/admin/keberangkatan/${s.departure.id}`}>
                <b>{s.departure.id}</b>
                <small>{dateLabel(s.departure.date)} · {s.lifecycleLabel}</small>
              </Link>
            ),
          },
          { label: "Paket", value: s => s.pkg?.name ?? "" },
          {
            label: "Tour Leader",
            value: s => s.tourLeader?.name ?? "Belum ditetapkan",
            render: s => s.tourLeader ? s.tourLeader.name : <Badge>Belum ada TL</Badge>,
          },
          {
            label: "Jamaah & Armada",
            value: s => `${s.peopleCount} / ${s.departure.capacity}`,
            render: s => (
              <>
                <b>{s.peopleCount} / {s.departure.capacity}</b>
                <small>{s.vehicles.length} bus ({s.busAssignedCount} terpasang)</small>
              </>
            ),
          },
          {
            label: "Kesiapan / Eksekusi",
            value: s => s.departure.status === "Persiapan" ? s.readiness.percent : 100,
            render: s => s.departure.status === "Persiapan"
              ? (
                <>
                  <Progress value={s.readiness.percent} label={`${s.readiness.percent}%`} />
                  <small>Lunas {s.paidFullCount}/{s.peopleCount} · Paspor {s.passportValidCount}/{s.peopleCount} · Visa {s.visaApprovedCount}/{s.peopleCount}</small>
                </>
              )
              : (
                <>
                  <Badge>{s.departure.status === "Berangkat" ? "Dalam perjalanan" : "Selesai"}</Badge>
                  <small>{s.sessionsCount} sesi presensi · {s.absentCount} eksepsi</small>
                </>
              ),
          },
          {
            label: "Prioritas & Kendala",
            value: s => `${s.priority} ${s.blockers.length}`,
            render: s => (
              <>
                <span className={`admin-badge ${PRIORITY_BADGE[s.priority].tone}`}>
                  <span className="badge-dot" />
                  {PRIORITY_BADGE[s.priority].label}
                </span>
                <small>{s.openIncidentsCount} insiden aktif · {s.blockers.length} kendala</small>
              </>
            ),
          },
          {
            label: "Aksi",
            value: s => s.departure.id,
            render: s => (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link className="text-button" href={`/admin/keberangkatan/${s.departure.id}`}>Kendali →</Link>
                {canOpen("manifest") && <Link className="text-button" href={`/admin/manifest?departure=${s.departure.id}`}>Manifest</Link>}
              </div>
            ),
          },
        ]}
      />

      <div className="section-gap">
        <Panel
          title="Ringkasan Program Haji Khusus (Non-Batch Tanggal)"
          subtitle="Pendaftaran Haji Khusus dikelola per porsi & tahapan investasi, terpisah dari jadwal Umrah"
          action={canOpen("haji-khusus") ? <Link className="text-button" href="/admin/haji-khusus">Kelola Haji Khusus →</Link> : undefined}
        >
          <div className="panel-body two-columns">
            {state.hajjPackages.map(h => {
              const count = hajjActive.filter(b => b.hajjPackageId === h.id).length;
              return (
                <div key={h.id} className="checklist-row" style={{ alignItems: "center" }}>
                  <span>
                    <b>{h.name}</b>
                    <small>Target tahun {h.departureYear} · {count} / {h.capacity} jamaah terdaftar</small>
                  </span>
                  <Badge>{h.status}</Badge>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      {create && (
        <Modal title="Buat keberangkatan" onClose={() => setCreate(false)}>
          <form
            className="admin-form"
            onSubmit={e => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (transact(s => {
                const newDep: Departure = {
                  id: uid("UMR"),
                  packageId: String(f.get("package")),
                  date: String(f.get("date")),
                  capacity: Number(f.get("capacity")),
                  airline: String(f.get("airline")),
                  flight: String(f.get("flight")),
                  origin: "CGK",
                  pnr: "Belum diterbitkan",
                  status: "Persiapan",
                  checks: { "Tiket pesawat": false, Hotel: false, Bus: false, "Tour leader": false, Muthawwif: false, Asuransi: false },
                };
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
