"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Users } from "lucide-react";
import { useDemo } from "./Store";
import { Badge, DataTable, Modal, PageHeader, SelectFilter, Stat, Tabs } from "./ui";
import { dateLabel, members } from "@/lib/admin/model";
import { assignedTourLeaderUser, recordParticipantAttendance } from "@/lib/admin/field-operations";
import { attendanceMonitorSummary, isSessionDueForAttendance } from "@/lib/admin/wave4-selectors";
import type { AttendanceKind, AttendanceSession, AttendanceStatus } from "@/content/admin/types";

const KIND_LABELS: Record<AttendanceKind, string> = {
  MANASIK: "Manasik",
  AIRPORT_CHECKIN: "Check-in Bandara",
  BUS_BOARDING: "Naik Bus",
  HOTEL_CHECKIN: "Check-in Hotel",
  ITINERARY: "Kegiatan Harian",
};

const STATUS_LABELS: Record<AttendanceStatus | "UNRECORDED", string> = {
  PRESENT: "Hadir",
  ABSENT: "Tidak hadir",
  EXCUSED: "Izin",
  UNRECORDED: "Belum dicatat",
};

export default function MonitoringPresensi() {
  const params = useSearchParams();
  const { state, actor, transact, can } = useDemo();
  const [departureFilter, setDepartureFilter] = useState(params.get("departure") ?? "");
  const [kindFilter, setKindFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [tab, setTab] = useState("Sesi presensi");
  const [detailSessionId, setDetailSessionId] = useState<string | null>(null);

  const summary = attendanceMonitorSummary(state);
  const canRecord = can("attendance.record");
  const sessions = state.attendanceSessions ?? [];

  const filteredSessions = sessions.filter(s => {
    if (departureFilter && s.departureId !== departureFilter) return false;
    if (kindFilter && s.kind !== kindFilter) return false;
    if (dateFilter && !s.scheduledAt.startsWith(dateFilter)) return false;
    if (statusFilter) {
      const depMembers = members(state, s.departureId);
      if (statusFilter === "UNRECORDED") {
        const hasUnrecorded = depMembers.some(j => !s.records.some(r => r.jamaahId === j.id));
        if (!hasUnrecorded) return false;
      } else if (!s.records.some(r => r.status === statusFilter)) {
        return false;
      }
    }
    return true;
  });

  // Exception rows only for due/active/recorded sessions (never future unstarted schedules)
  const exceptionRows = filteredSessions.filter(s => isSessionDueForAttendance(s)).flatMap(s => {
    const depMembers = members(state, s.departureId);
    const tl = assignedTourLeaderUser(state, s.departureId);
    return depMembers.flatMap(j => {
      const rec = s.records.find(r => r.jamaahId === j.id);
      const effStatus: AttendanceStatus | "UNRECORDED" = rec?.status ?? "UNRECORDED";
      if (effStatus === "PRESENT") return [];
      if (statusFilter && effStatus !== statusFilter) return [];
      return [{
        id: `${s.id}-${j.id}`,
        sessionId: s.id,
        sessionTitle: s.title,
        kind: s.kind,
        scheduledAt: s.scheduledAt,
        departureId: s.departureId,
        tourLeader: tl?.name ?? "Belum ditetapkan",
        jamaahId: j.id,
        jamaahName: j.name,
        status: effStatus,
        note: rec?.note || "—",
      }];
    });
  });

  const detailSession: AttendanceSession | undefined = detailSessionId
    ? sessions.find(s => s.id === detailSessionId)
    : undefined;
  const detailMembers = detailSession ? members(state, detailSession.departureId) : [];

  const userName = (id: string) => state.users.find(u => u.id === id)?.name ?? id;

  return (
    <>
      <PageHeader
        title="Monitoring Presensi"
        description="Pemantauan lintas rombongan dari catatan sesi lapangan Tour Leader dan Manasik tanpa duplikasi data."
      />

      <div className="admin-stats">
        <Stat label="Sesi presensi" value={summary.totalSessions} detail={`${summary.dueSessions} berjalan/selesai · ${summary.futureSessions} terjadwal`} icon={<ClipboardCheck />} />
        <Stat label="Rekaman Hadir" value={summary.presentRecords} detail={`${summary.uniqueJamaahPresentCount} jamaah unik pernah hadir`} icon={<CheckCircle2 />} />
        <Stat label="Catatan Tidak Hadir" value={summary.absentRecords} detail={`${summary.uniqueJamaahAbsentCount} jamaah unik · ${summary.excusedRecords} catatan izin`} icon={<AlertTriangle />} />
        <Stat label="Belum dicatat (sesi aktif)" value={summary.unrecordedSlots} detail={`${summary.futureScheduledSlots} slot sesi terjadwal mendatang`} icon={<Users />} />
      </div>

      <p className="admin-notice" style={{ marginBottom: 16 }}>
        Rekap menghitung setiap sesi berjalan atau tercatat tanpa menggandakan peserta. Sesi terjadwal mendatang ({summary.futureSessions} sesi) tidak dihitung sebagai kelalaian pencatatan, dan status Izin (Excused) dipisahkan dari Belum dicatat.
      </p>

      <Tabs items={[`Sesi presensi (${filteredSessions.length})`, `Eksepsi & Belum dicatat (${exceptionRows.length})`]} value={tab.startsWith("Sesi") ? `Sesi presensi (${filteredSessions.length})` : `Eksepsi & Belum dicatat (${exceptionRows.length})`} onChange={v => setTab(v.startsWith("Sesi") ? "Sesi presensi" : "Eksepsi")} />

      <div className="admin-actions" style={{ marginBottom: 16, flexWrap: "wrap" }}>
        <SelectFilter
          label="Semua keberangkatan"
          value={departureFilter}
          onChange={setDepartureFilter}
          options={state.departures.map(d => ({ value: d.id, label: `${d.id} · ${dateLabel(d.date)}` }))}
        />
        <SelectFilter
          label="Semua jenis sesi"
          value={kindFilter}
          onChange={setKindFilter}
          options={Object.entries(KIND_LABELS).map(([k, v]) => ({ value: k, label: v }))}
        />
        <SelectFilter
          label="Semua status kehadiran"
          value={statusFilter}
          onChange={setStatusFilter}
          options={Object.entries(STATUS_LABELS).map(([k, v]) => ({ value: k, label: v }))}
        />
        <input aria-label="Filter tanggal sesi" type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} />
      </div>

      {tab === "Sesi presensi" ? (
        <DataTable
          title="monitoring presensi"
          rows={filteredSessions}
          columns={[
            {
              label: "Sesi & Jenis",
              value: s => `${s.title} ${KIND_LABELS[s.kind]}`,
              render: s => <><b>{s.title}</b><small>{KIND_LABELS[s.kind]} · {dateLabel(s.scheduledAt)}</small></>,
            },
            {
              label: "Keberangkatan",
              value: s => s.departureId,
              render: s => (
                <>
                  <Link className="text-button" href={`/admin/keberangkatan/${s.departureId}`}>{s.departureId}</Link>
                  <small>TL: {assignedTourLeaderUser(state, s.departureId)?.name ?? "Belum ditetapkan"}</small>
                </>
              ),
            },
            {
              label: "Hadir",
              value: s => s.records.filter(r => r.status === "PRESENT").length,
              render: s => `${s.records.filter(r => r.status === "PRESENT").length} / ${members(state, s.departureId).length}`,
            },
            {
              label: "Izin / Tidak hadir",
              value: s => s.records.filter(r => r.status === "ABSENT").length,
              render: s => (
                <>
                  <Badge>{s.records.filter(r => r.status === "ABSENT").length} tidak hadir</Badge>
                  <small>{s.records.filter(r => r.status === "EXCUSED").length} izin</small>
                </>
              ),
            },
            {
              label: "Belum dicatat",
              value: s => isSessionDueForAttendance(s) ? Math.max(0, members(state, s.departureId).length - new Set(s.records.map(r => r.jamaahId)).size) : -1,
              render: s => {
                if (!isSessionDueForAttendance(s)) return <Badge>Terjadwal (mendatang)</Badge>;
                const missing = Math.max(0, members(state, s.departureId).length - new Set(s.records.map(r => r.jamaahId)).size);
                return missing > 0 ? <Badge>{missing} belum dicatat</Badge> : <span className="muted">Lengkap (Selesai)</span>;
              },
            },
            {
              label: "Diperbarui",
              value: s => s.takenAt || s.scheduledAt,
              render: s => s.takenAt ? `${userName(s.takenBy)} · ${dateLabel(s.takenAt)}` : isSessionDueForAttendance(s) ? "Menunggu catatan" : "Terjadwal",
            },
            {
              label: "Aksi",
              value: s => s.id,
              render: s => (
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="text-button" onClick={() => setDetailSessionId(s.id)}>{canRecord ? "Kelola / Koreksi" : "Rincian"}</button>
                  <Link className="text-button" href={`/admin/manifest?departure=${s.departureId}`}>Manifest</Link>
                </div>
              ),
            },
          ]}
        />
      ) : (
        <DataTable
          title="eksepsi presensi"
          rows={exceptionRows}
          columns={[
            { label: "Jamaah", value: r => r.jamaahName, render: r => <Link className="text-button" href={`/admin/jamaah/${r.jamaahId}`}>{r.jamaahName}</Link> },
            { label: "Sesi", value: r => r.sessionTitle, render: r => <><b>{r.sessionTitle}</b><small>{KIND_LABELS[r.kind]} · {dateLabel(r.scheduledAt)}</small></> },
            { label: "Keberangkatan", value: r => r.departureId, render: r => <><Link className="text-button" href={`/admin/keberangkatan/${r.departureId}`}>{r.departureId}</Link><small>{r.tourLeader}</small></> },
            { label: "Status", value: r => STATUS_LABELS[r.status], render: r => <Badge>{STATUS_LABELS[r.status]}</Badge> },
            { label: "Catatan", value: r => r.note },
            {
              label: "Aksi",
              value: r => r.id,
              render: r => <button className="text-button" onClick={() => setDetailSessionId(r.sessionId)}>Buka sesi</button>,
            },
          ]}
        />
      )}

      {detailSession && (
        <Modal title={`Sesi Presensi · ${detailSession.title}`} onClose={() => setDetailSessionId(null)} wide>
          <div className="stack">
            <p className="admin-notice">
              Keberangkatan <b>{detailSession.departureId}</b> · Jadwal {dateLabel(detailSession.scheduledAt)} · Total peserta {detailMembers.length}.
              {!canRecord && " Anda melihat mode baca saja; pembaruan presensi dilakukan oleh Tour Leader atau tim Operasional."}
            </p>
            <DataTable
              title="peserta sesi presensi"
              rows={detailMembers.map(j => {
                const rec = detailSession.records.find(r => r.jamaahId === j.id);
                return { id: j.id, name: j.name, phone: j.phone, status: (rec?.status ?? "UNRECORDED") as AttendanceStatus | "UNRECORDED", note: rec?.note ?? "", actor: rec?.actorId ? userName(rec.actorId) : "—" };
              })}
              columns={[
                { label: "Jamaah", value: r => r.name, render: r => <><b>{r.name}</b><small>{r.id} · {r.phone}</small></> },
                { label: "Status", value: r => STATUS_LABELS[r.status], render: r => <Badge>{STATUS_LABELS[r.status]}</Badge> },
                { label: "Catatan", value: r => r.note || "—" },
                { label: "Diperbarui oleh", value: r => r.actor },
                ...(canRecord ? [{
                  label: "Koreksi Operasional",
                  value: (r: { id: string }) => r.id,
                  render: (r: { id: string; name: string; status: AttendanceStatus | "UNRECORDED" }) => (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {(["PRESENT", "EXCUSED", "ABSENT"] as const).map(st => (
                        <button
                          key={st}
                          className={`admin-button ${r.status === st ? "primary" : ""}`}
                          style={{ minHeight: 30, padding: "4px 8px", fontSize: 10 }}
                          onClick={() => transact(
                            s => recordParticipantAttendance(s, "OPERATIONS", actor.id, detailSession.id, [{ jamaahId: r.id, status: st, note: `Pembaruan kantor (${STATUS_LABELS[st]})` }]),
                            `Presensi ${r.name} diperbarui ke ${STATUS_LABELS[st]}`,
                            "Presensi",
                            "attendance.record",
                          )}
                        >
                          {STATUS_LABELS[st]}
                        </button>
                      ))}
                    </div>
                  ),
                }] : []),
              ]}
            />
          </div>
        </Modal>
      )}
    </>
  );
}
