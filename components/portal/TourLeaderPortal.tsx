"use client";
import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bus,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  History,
  Luggage,
  Megaphone,
  PhoneCall,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { useDemo } from "@/components/admin/Store";
import { Badge, Confirm, Fields, Modal, SimulationDate } from "@/components/admin/ui";
import { dateLabel, documentPercent, members, validPassport } from "@/lib/admin/model";
import {
  createAttendanceSession,
  departureJourneyDay,
  departureVehicles,
  recordParticipantAttendance,
  reportIncident,
  tourLeaderDepartures,
  updateIncident,
  updateItineraryProgress,
  vehicleForJamaah,
  visibleAnnouncementsForTourLeader,
} from "@/lib/admin/field-operations";
import { delivered, remaining } from "@/lib/admin/inventory";
import { DEMO_TODAY } from "@/content/admin/seed";
import type {
  AttendanceKind,
  AttendanceSession,
  AttendanceStatus,
  Departure,
  Incident,
  ItineraryProgress,
  Jamaah,
} from "@/content/admin/types";

const categoryLabel: Record<Incident["category"], string> = {
  HEALTH: "Kesehatan",
  LOST_ITEM: "Barang hilang",
  DOCUMENT: "Dokumen",
  DELAY: "Keterlambatan",
  ACCOMMODATION: "Akomodasi",
  OTHER: "Lainnya",
};

const severityLabel: Record<Incident["severity"], string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
};

const incidentStatusLabel: Record<Incident["status"], string> = {
  OPEN: "Terbuka",
  IN_PROGRESS: "Diproses",
  RESOLVED: "Selesai",
};

const attendanceKindLabel: Record<AttendanceKind, string> = {
  AIRPORT_CHECKIN: "Check-in bandara",
  BUS_BOARDING: "Naik bus",
  HOTEL_CHECKIN: "Check-in hotel",
  ITINERARY: "Kegiatan harian",
  MANASIK: "Manasik",
};

function maskPassportLast4(passport: string) {
  const clean = passport.trim();
  if (!clean) return "Belum ada";
  if (clean.length <= 4) return clean;
  return `••••${clean.slice(-4)}`;
}

function useTourLeaderData(selectedDepId: string) {
  const { state, access, actor } = useDemo();
  const assigned = tourLeaderDepartures(state, actor.id).sort((a, b) => {
    const rank = (s: Departure["status"]) => (s === "Berangkat" ? 0 : s === "Persiapan" ? 1 : 2);
    return rank(a.status) - rank(b.status) || a.date.localeCompare(b.date);
  });
  const departure = assigned.find(d => d.id === selectedDepId) ?? assigned[0];
  const pkg = departure ? state.packages.find(p => p.id === departure.packageId) : undefined;
  const depMembers = departure ? members(state, departure.id) : [];
  return { state, access, actor, assigned, departure, pkg, depMembers };
}

function DepartureSelector({
  assigned,
  selectedId,
  onSelect,
  statePackages,
}: {
  assigned: Departure[];
  selectedId: string;
  onSelect: (id: string) => void;
  statePackages: { id: string; name: string }[];
}) {
  if (assigned.length <= 1) return null;
  return (
    <section className="portal-card">
      <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 600 }}>
        Pilih keberangkatan ditugaskan
        <select aria-label="Pilih keberangkatan ditugaskan" value={selectedId} onChange={e => onSelect(e.target.value)}>
          {assigned.map(d => {
            const pName = statePackages.find(p => p.id === d.packageId)?.name ?? d.packageId;
            return (
              <option key={d.id} value={d.id}>
                {d.id} · {pName} ({d.status})
              </option>
            );
          })}
        </select>
      </label>
    </section>
  );
}

function EmptyAssignment() {
  return (
    <section className="portal-card portal-soon">
      <h2>Belum ada keberangkatan ditugaskan</h2>
      <p>
        Anda belum memiliki penugasan rombongan aktif dari tim Operasional. Setelah penugasan dibuat, manifest jamaah, sesi presensi, itinerary, dan pelaporan insiden akan muncul di sini.
      </p>
      <Link className="admin-button" href="/portal/tour-leader/lainnya">Buka menu lainnya</Link>
    </section>
  );
}

export function TourLeaderHome() {
  const [selectedId, setSelectedId] = useState("");
  const { state, actor, assigned, departure, pkg, depMembers } = useTourLeaderData(selectedId);

  const shortName = actor.name.replace(/^Ust\.\s+/, "").split(" ")[0];
  if (!departure || !pkg) {
    return (
      <>
        <section className="portal-hero">
          <span className="eyebrow">PORTAL TOUR LEADER</span>
          <h1>Assalamu&apos;alaikum, {shortName}</h1>
          <p>{actor.name} · 0 rombongan ditugaskan</p>
          <SimulationDate className="on-dark" />
        </section>
        <EmptyAssignment />
      </>
    );
  }

  const dayIndex = departureJourneyDay(departure, pkg.itinerary.length, DEMO_TODAY);
  const currentActivity = dayIndex > 0 ? pkg.itinerary[dayIndex - 1] : pkg.itinerary[0];
  const sessions = (state.attendanceSessions ?? []).filter(a => a.departureId === departure.id);
  const latestSession = sessions[0];
  const latestPresent = latestSession ? latestSession.records.filter(r => r.status === "PRESENT").length : 0;
  const openIncidents = (state.incidents ?? []).filter(i => i.departureId === departure.id && i.status !== "RESOLVED");
  const announcements = visibleAnnouncementsForTourLeader(state, actor.id);
  const docMissing = depMembers.filter(j => documentPercent(j) < 100 || !validPassport(j, departure.date)).length;
  const unroomed = depMembers.filter(
    j => !["Makkah", "Madinah"].every(h => state.rooms.some(r => r.departureId === departure.id && r.hotel === h && r.jamaahIds.includes(j.id))),
  ).length;

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL TOUR LEADER</span>
        <h1>Assalamu&apos;alaikum, {shortName}</h1>
        <p>{actor.name} · {assigned.length} rombongan ditugaskan</p>
        <SimulationDate className="on-dark" />
      </section>

      <DepartureSelector
        assigned={assigned}
        selectedId={departure.id}
        onSelect={setSelectedId}
        statePackages={state.packages}
      />

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
          <div>
            <small style={{ color: "var(--a-muted)", fontSize: 11 }}>{departure.id} · {dateLabel(departure.date)}</small>
            <h2 style={{ fontSize: 18, marginTop: 2 }}>{pkg.name}</h2>
          </div>
          <Badge>{departure.status}</Badge>
        </div>
        <Fields
          data={{
            "Hari & posisi": departure.status === "Berangkat"
              ? `Hari ${dayIndex} dari ${pkg.duration} · ${currentActivity?.title ?? "Dalam perjalanan"}`
              : departure.status === "Selesai"
                ? `Perjalanan selesai (${pkg.duration} hari)`
                : `Persiapan keberangkatan · ${departure.origin}`,
            Penerbangan: `${departure.airline} ${departure.flight} (PNR ${departure.pnr})`,
            "Jadwal & terminal": `${departure.departureTime || "09:20 WIB"} / ${departure.arrivalTime || "15:40 AST"} · ${departure.terminal || "Terminal 3, Soekarno-Hatta"}`,
            "Hotel Makkah / Madinah": `${pkg.makkahHotel.name} · ${pkg.madinahHotel.name}`,
          }}
        />
      </section>

      <div className="portal-stats">
        <div>
          <strong>{depMembers.length}</strong>
          <small>Jamaah rombongan</small>
        </div>
        <div>
          <strong>{latestSession ? `${latestPresent}/${depMembers.length}` : "—"}</strong>
          <small>{latestSession ? `Presensi: ${latestSession.title}` : "Belum ada sesi presensi"}</small>
        </div>
        <div>
          <strong>{openIncidents.length}</strong>
          <small>Insiden terbuka / diproses</small>
        </div>
        <div>
          <strong>{docMissing + unroomed}</strong>
          <small>Perlu cek dokumen / kamar</small>
        </div>
      </div>

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h2>Agenda Perjalanan Terkini</h2>
          <CalendarClock size={16} aria-hidden="true" className="muted" />
        </div>
        {currentActivity && (
          <div className="portal-step">
            <b>Hari {currentActivity.day} · {currentActivity.title}</b>
            <span style={{ fontSize: 12, color: "var(--a-muted)", lineHeight: 1.6 }}>{currentActivity.description}</span>
          </div>
        )}
        <div className="admin-actions">
          <Link className="admin-button primary" href="/portal/tour-leader/presensi">
            <ClipboardCheck size={14} /> Catat presensi
          </Link>
          <Link className="admin-button" href="/portal/tour-leader/insiden">
            <AlertTriangle size={14} /> Laporkan insiden
          </Link>
        </div>
      </section>

      {announcements.length > 0 && (
        <section className="portal-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h2>Pengumuman Operasional</h2>
            <Megaphone size={16} aria-hidden="true" className="muted" />
          </div>
          {announcements.slice(0, 2).map(a => (
            <div key={a.id} className="portal-step">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <b>{a.title}</b>
                <Badge>{dateLabel(a.date)}</Badge>
              </div>
              <span style={{ fontSize: 12, color: "var(--a-muted)", lineHeight: 1.6 }}>{a.body}</span>
            </div>
          ))}
          <Link className="text-button" href="/portal/tour-leader/pengumuman">Semua pengumuman →</Link>
        </section>
      )}

      <section className="portal-card">
        <h2>Navigasi Lapangan</h2>
        <div className="portal-quick-grid">
          <Link className="admin-button" href="/portal/tour-leader/rombongan"><Users size={14} /> Rombongan</Link>
          <Link className="admin-button" href="/portal/tour-leader/itinerary"><ArrowRight size={14} /> Itinerary</Link>
          <Link className="admin-button" href="/portal/tour-leader/perlengkapan"><Luggage size={14} /> Kit & Kontak</Link>
          <Link className="admin-button" href="/portal/tour-leader/riwayat"><History size={14} /> Riwayat grup</Link>
        </div>
      </section>
    </>
  );
}

export function TourLeaderRombongan() {
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [busFilter, setBusFilter] = useState("");
  const [readinessFilter, setReadinessFilter] = useState<"Semua" | "Perlu cek">("Semua");
  const [detailJamaah, setDetailJamaah] = useState<Jamaah | null>(null);

  const { state, assigned, departure, pkg, depMembers } = useTourLeaderData(selectedId);
  if (!departure) {
    return (
      <>
        <section className="portal-hero"><span className="eyebrow">PORTAL TOUR LEADER</span><h1>Manifest Rombongan</h1></section>
        <EmptyAssignment />
      </>
    );
  }

  const roomLabel = (jId: string, hotel: "Makkah" | "Madinah") =>
    state.rooms.find(r => r.departureId === departure.id && r.hotel === hotel && r.jamaahIds.includes(jId))?.number ?? "Belum ada";
  const busLabel = (j: Jamaah) => vehicleForJamaah(state, departure.id, j.id)?.label ?? (j.bus || "Belum ada");
  const buses = Array.from(new Set(departureVehicles(state, departure.id).map(v => v.label)));

  const q = query.trim().toLocaleLowerCase("id");
  const filtered = depMembers.filter(j => {
    const rMakkah = roomLabel(j.id, "Makkah");
    const rMadinah = roomLabel(j.id, "Madinah");
    const bLabel = busLabel(j);
    if (busFilter && bLabel !== busFilter) return false;
    const ready = documentPercent(j) === 100 && validPassport(j, departure.date) && j.visa === "Disetujui";
    if (readinessFilter === "Perlu cek" && ready) return false;
    if (!q) return true;
    return [j.name, j.city, j.phone, rMakkah, rMadinah, bLabel].some(v => v.toLocaleLowerCase("id").includes(q));
  });

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL TOUR LEADER</span>
        <h1>Rombongan</h1>
        <p>{departure.id} · {pkg?.name} · {depMembers.length} jamaah</p>
        <SimulationDate className="on-dark" />
      </section>

      <DepartureSelector assigned={assigned} selectedId={departure.id} onSelect={id => { setSelectedId(id); setBusFilter(""); }} statePackages={state.packages} />

      <section className="portal-card">
        <label className="table-search">
          <Search size={16} aria-hidden="true" />
          <input aria-label="Cari jamaah rombongan" placeholder="Cari nama, kota, kamar, atau bus…" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <div className="portal-tx-row">
          <select aria-label="Filter bus" value={busFilter} onChange={e => setBusFilter(e.target.value)}>
            <option value="">Semua bus</option>
            {buses.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
          <div className="portal-chip-row">
            {(["Semua", "Perlu cek"] as const).map(item => (
              <button key={item} type="button" className="portal-chip" aria-pressed={readinessFilter === item} onClick={() => setReadinessFilter(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>
      </section>

      {filtered.length === 0 ? (
        <section className="portal-card"><h2>Tidak ada jamaah cocok</h2><p className="muted">Coba ubah filter bus atau kata pencarian.</p></section>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {filtered.map(j => {
            const docPct = documentPercent(j);
            const passportOk = validPassport(j, departure.date);
            return (
              <section key={j.id} className="portal-card" data-tl-member={j.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <h2 style={{ fontSize: 16, overflowWrap: "anywhere" }}>{j.name}</h2>
                    <p style={{ fontSize: 12, color: "var(--a-muted)" }}>{j.gender} · {j.city} · {j.phone}</p>
                  </div>
                  <Badge>{j.visa}</Badge>
                </div>
                <div className="portal-step" style={{ fontSize: 12 }}>
                  <div><b>Kamar Makkah:</b> {roomLabel(j.id, "Makkah")} · <b>Madinah:</b> {roomLabel(j.id, "Madinah")}</div>
                  <div><b>Bus:</b> {busLabel(j)} · <b>Kontak darurat:</b> {j.emergency || "Belum diisi"}</div>
                  <div><b>Kesiapan:</b> Dokumen {docPct}% · Paspor {maskPassportLast4(j.passport)} ({passportOk ? "Berlaku" : "Periksa"})</div>
                </div>
                <button type="button" className="admin-button" onClick={() => setDetailJamaah(j)}>Rincian operasional peserta</button>
              </section>
            );
          })}
        </div>
      )}

      {detailJamaah && (
        <Modal title={detailJamaah.name} onClose={() => setDetailJamaah(null)}>
          <Fields
            data={{
              "Jenis kelamin & kota": `${detailJamaah.gender} · ${detailJamaah.city}`,
              "Tanggal lahir": dateLabel(detailJamaah.birthDate),
              "Telepon jamaah": detailJamaah.phone,
              "Kontak darurat": detailJamaah.emergency || "Belum diisi",
              "Paspor (4 digit akhir)": `${maskPassportLast4(detailJamaah.passport)} · Berlaku ${dateLabel(detailJamaah.passportExpiry)}`,
              Visa: `${detailJamaah.visa}${detailJamaah.visaNumber ? ` (${detailJamaah.visaNumber})` : ""}`,
              "Kamar Makkah / Madinah": `${roomLabel(detailJamaah.id, "Makkah")} / ${roomLabel(detailJamaah.id, "Madinah")}`,
              Bus: busLabel(detailJamaah),
              Keluarga: detailJamaah.family || "Mandiri",
            }}
          />
          <p className="admin-notice" style={{ marginTop: 12 }}>
            NIK, alamat rumah, dan rincian tagihan tidak ditampilkan pada portal lapangan untuk perlindungan privasi jamaah.
          </p>
        </Modal>
      )}
    </>
  );
}

export function TourLeaderPresensi() {
  const [selectedDepId, setSelectedDepId] = useState("");
  const [activeSessionId, setActiveSessionId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "UNRECORDED" | AttendanceStatus>("");
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [noteTarget, setNoteTarget] = useState<{ jamaah: Jamaah; status: AttendanceStatus; currentNote: string } | null>(null);

  const { state, actor, assigned, departure, depMembers } = useTourLeaderData(selectedDepId);
  const { transact } = useDemo();

  if (!departure) {
    return (
      <>
        <section className="portal-hero"><span className="eyebrow">PORTAL TOUR LEADER</span><h1>Presensi Lapangan</h1></section>
        <EmptyAssignment />
      </>
    );
  }

  const sessions = (state.attendanceSessions ?? []).filter(s => s.departureId === departure.id);
  const currentSession: AttendanceSession | undefined = sessions.find(s => s.id === activeSessionId) ?? sessions[0];
  const unrecordedCount = currentSession ? depMembers.filter(j => !currentSession.records.some(r => r.jamaahId === j.id)).length : 0;

  const markSingle = (jamaahId: string, status: AttendanceStatus, note = "") => {
    if (!currentSession) return;
    transact(
      s => {
        recordParticipantAttendance(s, "TOUR_LEADER", actor.id, currentSession.id, [{ jamaahId, status, note }]);
      },
      `Presensi diperbarui (${status === "PRESENT" ? "Hadir" : status === "ABSENT" ? "Tidak hadir" : "Izin"})`,
      "Presensi",
      "attendance.record",
    );
  };

  const q = search.trim().toLocaleLowerCase("id");
  const visibleMembers = currentSession
    ? depMembers.filter(j => {
        const rec = currentSession.records.find(r => r.jamaahId === j.id);
        const effStatus = rec?.status ?? "UNRECORDED";
        if (statusFilter && effStatus !== statusFilter) return false;
        if (!q) return true;
        return `${j.name} ${j.city}`.toLocaleLowerCase("id").includes(q);
      })
    : [];

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL TOUR LEADER</span>
        <h1>Presensi Rombongan</h1>
        <p>{departure.id} · {sessions.length} sesi tercatat</p>
        <SimulationDate className="on-dark" />
      </section>

      <DepartureSelector assigned={assigned} selectedId={departure.id} onSelect={id => { setSelectedDepId(id); setActiveSessionId(""); }} statePackages={state.packages} />

      <div className="admin-actions" style={{ justifyContent: "space-between" }}>
        <button type="button" className="admin-button primary" onClick={() => setCreateOpen(true)}>
          <Plus size={14} /> Sesi presensi baru
        </button>
      </div>

      {sessions.length === 0 ? (
        <section className="portal-card">
          <h2>Belum ada sesi presensi</h2>
          <p className="muted" style={{ fontSize: 13 }}>Buat sesi bandara, naik bus, hotel, atau kegiatan harian untuk mulai mencatat kehadiran jamaah.</p>
        </section>
      ) : (
        <>
          <section className="portal-card" aria-label="Daftar sesi presensi">
            <h2>Pilih Sesi Presensi</h2>
            <div style={{ display: "grid", gap: 8 }}>
              {sessions.map(sess => {
                const present = sess.records.filter(r => r.status === "PRESENT").length;
                const absent = sess.records.filter(r => r.status === "ABSENT").length;
                const excused = sess.records.filter(r => r.status === "EXCUSED").length;
                const isSelected = currentSession?.id === sess.id;
                return (
                  <button
                    key={sess.id}
                    type="button"
                    data-attendance-session={sess.id}
                    onClick={() => setActiveSessionId(sess.id)}
                    style={{
                      textAlign: "left",
                      padding: 12,
                      borderRadius: 8,
                      border: isSelected ? "2px solid #245b45" : "1px solid var(--a-line)",
                      background: isSelected ? "#eef3ea" : "#fafbf8",
                      cursor: "pointer",
                      display: "grid",
                      gap: 4,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <b style={{ fontSize: 14, color: "#16291e" }}>{sess.title}</b>
                      <Badge>{attendanceKindLabel[sess.kind]}</Badge>
                    </div>
                    <span style={{ fontSize: 12, color: "var(--a-muted)" }}>
                      {dateLabel(sess.scheduledAt)} · {present} hadir · {excused} izin · {absent} tidak hadir
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {currentSession && (
            <section className="portal-card" aria-label="Pencatatan presensi peserta">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <div>
                  <h2>{currentSession.title}</h2>
                  <small className="muted">
                    {currentSession.records.filter(r => r.status === "PRESENT").length} hadir dari {depMembers.length} peserta ·{" "}
                    {currentSession.records.filter(r => r.status === "ABSENT").length} tidak hadir
                  </small>
                </div>
                {unrecordedCount > 0 && (
                  <button type="button" className="admin-button" onClick={() => setConfirmBulk(true)}>
                    <CheckCircle2 size={14} /> Tandai semua tersisa Hadir ({unrecordedCount})
                  </button>
                )}
              </div>

              <label className="table-search">
                <Search size={16} aria-hidden="true" />
                <input aria-label="Cari peserta presensi" placeholder="Cari nama peserta…" value={search} onChange={e => setSearch(e.target.value)} />
              </label>

              <div className="portal-chip-row">
                {([
                  ["", "Semua"],
                  ["UNRECORDED", "Belum dicatat"],
                  ["PRESENT", "Hadir"],
                  ["EXCUSED", "Izin"],
                  ["ABSENT", "Tidak hadir"],
                ] as const).map(([val, label]) => (
                  <button key={label} type="button" className="portal-chip" aria-pressed={statusFilter === val} onClick={() => setStatusFilter(val)}>
                    {label}
                  </button>
                ))}
              </div>

              <div style={{ display: "grid", gap: 8 }}>
                {visibleMembers.map(j => {
                  const rec = currentSession.records.find(r => r.jamaahId === j.id);
                  const statusLabel = rec?.status === "PRESENT" ? "Terverifikasi" : rec?.status === "ABSENT" ? "Ditolak" : rec?.status === "EXCUSED" ? "Diproses" : "Belum ada";
                  const statusText = rec?.status === "PRESENT" ? "Hadir" : rec?.status === "ABSENT" ? "Tidak hadir" : rec?.status === "EXCUSED" ? "Izin" : "Belum dicatat";
                  const recActor = rec?.actorId ? (state.users.find(u => u.id === rec.actorId)?.name ?? rec.actorId) : "";
                  return (
                    <div key={j.id} className="portal-step" data-attendance-participant={j.id}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <b>{j.name}</b>
                        <span className={`admin-badge ${statusLabel === "Terverifikasi" ? "green" : statusLabel === "Ditolak" ? "red" : statusLabel === "Diproses" ? "amber" : "neutral"}`}>
                          <span className="badge-dot" />{statusText}
                        </span>
                      </div>
                      {rec && (
                        <small className="muted">
                          Diperbarui {recActor} · {dateLabel(rec.at)}{rec.note ? ` · ${rec.note}` : ""}
                        </small>
                      )}
                      <div className="admin-actions">
                        <button type="button" className={`admin-button ${rec?.status === "PRESENT" ? "primary" : ""}`} onClick={() => markSingle(j.id, "PRESENT", rec?.note ?? "")}>Hadir</button>
                        <button type="button" className={`admin-button ${rec?.status === "EXCUSED" ? "primary" : ""}`} onClick={() => setNoteTarget({ jamaah: j, status: "EXCUSED", currentNote: rec?.note ?? "" })}>Izin</button>
                        <button type="button" className={`admin-button ${rec?.status === "ABSENT" ? "primary" : ""}`} onClick={() => setNoteTarget({ jamaah: j, status: "ABSENT", currentNote: rec?.note ?? "" })}>Tidak hadir</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      {confirmBulk && currentSession && (
        <Confirm
          title="Tandai semua tersisa Hadir?"
          text={`${unrecordedCount} jamaah yang belum dicatat pada sesi "${currentSession.title}" akan ditandai Hadir. Catatan peserta yang sudah Izin atau Tidak hadir tetap dipertahankan.`}
          onClose={() => setConfirmBulk(false)}
          onConfirm={() => {
            const pendingEntries = depMembers
              .filter(j => !currentSession.records.some(r => r.jamaahId === j.id))
              .map(j => ({ jamaahId: j.id, status: "PRESENT" as const, note: "Konfirmasi massal lapangan" }));
            if (pendingEntries.length) {
              transact(
                s => { recordParticipantAttendance(s, "TOUR_LEADER", actor.id, currentSession.id, pendingEntries); },
                `${pendingEntries.length} peserta ditandai hadir pada ${currentSession.title}`,
                "Presensi",
                "attendance.record",
              );
            }
          }}
        />
      )}

      {noteTarget && currentSession && (
        <Modal title={`Catatan Presensi · ${noteTarget.jamaah.name}`} onClose={() => setNoteTarget(null)}>
          <form
            className="admin-form"
            onSubmit={e => {
              e.preventDefault();
              const note = String(new FormData(e.currentTarget).get("note") ?? "").trim();
              markSingle(noteTarget.jamaah.id, noteTarget.status, note);
              setNoteTarget(null);
            }}
          >
            <label>
              Alasan / keterangan ({noteTarget.status === "EXCUSED" ? "Izin" : "Tidak hadir"})
              <input name="note" defaultValue={noteTarget.currentNote} maxLength={200} placeholder="Contoh: Istirahat di klinik hotel" required />
            </label>
            <div className="modal-actions">
              <button type="button" className="admin-button" onClick={() => setNoteTarget(null)}>Batal</button>
              <button type="submit" className="admin-button primary">Simpan status</button>
            </div>
          </form>
        </Modal>
      )}

      {createOpen && (
        <Modal title="Buat Sesi Presensi" onClose={() => setCreateOpen(false)}>
          <form
            className="admin-form"
            onSubmit={e => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const kind = String(f.get("kind")) as AttendanceKind;
              const title = String(f.get("title") ?? "").trim();
              const scheduledAt = String(f.get("scheduledAt") ?? DEMO_TODAY);
              const ok = transact(
                s => {
                  const created = createAttendanceSession(s, "TOUR_LEADER", actor.id, { departureId: departure.id, kind, title, scheduledAt });
                  setActiveSessionId(created.id);
                },
                `Sesi presensi "${title}" dibuat`,
                "Presensi",
                "attendance.record",
              );
              if (ok) setCreateOpen(false);
            }}
          >
            <label>
              Jenis kegiatan
              <select name="kind" defaultValue="BUS_BOARDING">
                <option value="AIRPORT_CHECKIN">Check-in bandara</option>
                <option value="BUS_BOARDING">Naik bus rombongan</option>
                <option value="HOTEL_CHECKIN">Check-in hotel</option>
                <option value="ITINERARY">Agenda harian / ziarah</option>
                <option value="MANASIK">Manasik</option>
              </select>
            </label>
            <label>
              Nama sesi presensi
              <input name="title" required minLength={3} maxLength={100} placeholder="Contoh: Naik Bus Bandara JED → Madinah" />
            </label>
            <label>
              Tanggal kegiatan
              <input name="scheduledAt" type="date" defaultValue={DEMO_TODAY} required />
            </label>
            <div className="modal-actions">
              <button type="button" className="admin-button" onClick={() => setCreateOpen(false)}>Batal</button>
              <button type="submit" className="admin-button primary">Buat sesi</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function TourLeaderInsiden() {
  const [selectedDepId, setSelectedDepId] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | Incident["status"]>("");
  const [createOpen, setCreateOpen] = useState(false);
  const [detailIncident, setDetailIncident] = useState<Incident | null>(null);

  const { state, actor, assigned, departure, depMembers } = useTourLeaderData(selectedDepId);
  const { transact } = useDemo();

  if (!departure) {
    return (
      <>
        <section className="portal-hero"><span className="eyebrow">PORTAL TOUR LEADER</span><h1>Laporan Insiden</h1></section>
        <EmptyAssignment />
      </>
    );
  }

  const allIncidents = (state.incidents ?? []).filter(i => i.departureId === departure.id);
  const visible = allIncidents.filter(i => !statusFilter || i.status === statusFilter);
  const userName = (id: string) => state.users.find(u => u.id === id)?.name ?? id;

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL TOUR LEADER</span>
        <h1>Laporan Insiden</h1>
        <p>{departure.id} · {allIncidents.length} laporan tercatat</p>
        <SimulationDate className="on-dark" />
      </section>

      <DepartureSelector assigned={assigned} selectedId={departure.id} onSelect={setSelectedDepId} statePackages={state.packages} />

      <div className="admin-actions" style={{ justifyContent: "space-between" }}>
        <button type="button" className="admin-button primary" onClick={() => setCreateOpen(true)}>
          <Plus size={14} /> Laporkan insiden
        </button>
      </div>

      <div className="portal-chip-row">
        {([
          ["", "Semua"],
          ["OPEN", "Terbuka"],
          ["IN_PROGRESS", "Diproses"],
          ["RESOLVED", "Selesai"],
        ] as const).map(([val, label]) => (
          <button key={label} type="button" className="portal-chip" aria-pressed={statusFilter === val} onClick={() => setStatusFilter(val)}>
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <section className="portal-card">
          <h2>Belum ada laporan insiden</h2>
          <p className="muted" style={{ fontSize: 13 }}>Catat kejadian kesehatan ringan, bagasi tertinggal, keterlambatan, atau kendala akomodasi untuk koordinasi cepat dengan Operasional.</p>
        </section>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {visible.map(inc => (
            <section key={inc.id} className="portal-card" data-incident-card={inc.id}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <h2 style={{ fontSize: 16, overflowWrap: "anywhere" }}>{inc.title}</h2>
                  <small className="muted">{categoryLabel[inc.category]} · {dateLabel(inc.reportedAt)}</small>
                </div>
                <Badge>{incidentStatusLabel[inc.status]}</Badge>
              </div>
              <p style={{ fontSize: 13, color: "#4f5c53", lineHeight: 1.6 }}>{inc.description}</p>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <Badge>{`Prioritas ${severityLabel[inc.severity]}`}</Badge>
                <button type="button" className="admin-button" onClick={() => setDetailIncident(inc)}>Lihat riwayat & catatan</button>
              </div>
            </section>
          ))}
        </div>
      )}

      {createOpen && (
        <Modal title="Laporkan Insiden Lapangan" onClose={() => setCreateOpen(false)}>
          <form
            className="admin-form"
            onSubmit={e => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const title = String(f.get("title") ?? "").trim();
              const description = String(f.get("description") ?? "").trim();
              const category = String(f.get("category")) as Incident["category"];
              const severity = String(f.get("severity")) as Incident["severity"];
              const jamaahId = String(f.get("jamaahId") ?? "");
              const ok = transact(
                s => {
                  reportIncident(s, "TOUR_LEADER", actor.id, {
                    departureId: departure.id,
                    category,
                    severity,
                    jamaahIds: jamaahId ? [jamaahId] : [],
                    title,
                    description,
                  });
                },
                `Insiden "${title}" dikirim ke tim Operasional`,
                "Insiden",
                "incident.report",
              );
              if (ok) setCreateOpen(false);
            }}
          >
            <div className="form-grid">
              <label>
                Kategori
                <select name="category" defaultValue="LOST_ITEM">
                  {Object.entries(categoryLabel).map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
                </select>
              </label>
              <label>
                Tingkat prioritas
                <select name="severity" defaultValue="MEDIUM">
                  <option value="LOW">Rendah</option>
                  <option value="MEDIUM">Sedang</option>
                  <option value="HIGH">Tinggi</option>
                </select>
              </label>
            </div>
            <label>
              Jamaah terkait (opsional)
              <select name="jamaahId" defaultValue="">
                <option value="">Umum seluruh rombongan</option>
                {depMembers.map(j => <option key={j.id} value={j.id}>{j.name}</option>)}
              </select>
            </label>
            <label>
              Judul singkat insiden
              <input name="title" required minLength={3} maxLength={120} placeholder="Contoh: Koper kabin tertukar saat transfer bus" />
            </label>
            <label>
              Deskripsi kronologi (simulasi)
              <textarea name="description" rows={3} required minLength={5} maxLength={1000} placeholder="Jelaskan kronologi singkat dan tindakan awal di lapangan." />
            </label>
            <div className="modal-actions">
              <button type="button" className="admin-button" onClick={() => setCreateOpen(false)}>Batal</button>
              <button type="submit" className="admin-button primary">Kirim laporan insiden</button>
            </div>
          </form>
        </Modal>
      )}

      {detailIncident && (
        <Modal title={detailIncident.title} onClose={() => setDetailIncident(null)}>
          <div className="stack">
            <Fields
              data={{
                Status: <Badge>{incidentStatusLabel[detailIncident.status]}</Badge>,
                Kategori: categoryLabel[detailIncident.category],
                Prioritas: severityLabel[detailIncident.severity],
                "Jamaah terkait": detailIncident.jamaahIds.map(id => state.jamaah.find(j => j.id === id)?.name ?? id).join(", ") || "Umum rombongan",
              }}
            />
            <p style={{ fontSize: 13 }}>{detailIncident.description}</p>
            <div className="stack">
              <b style={{ fontSize: 12 }}>Riwayat koordinasi & tindak lanjut</b>
              {detailIncident.updates.map((u, idx) => (
                <p key={`${u.at}-${idx}`} className="admin-notice" style={{ margin: 0 }}>
                  <b>{incidentStatusLabel[u.status]}</b> · {userName(u.actorId)} ({dateLabel(u.at)}): {u.note}
                </p>
              ))}
            </div>
            {detailIncident.status !== "RESOLVED" && (
              <form
                className="admin-form"
                onSubmit={e => {
                  e.preventDefault();
                  const note = String(new FormData(e.currentTarget).get("note") ?? "").trim();
                  if (transact(
                    s => updateIncident(s, "TOUR_LEADER", actor.id, detailIncident.id, { note }),
                    "Catatan lapangan ditambahkan ke laporan insiden",
                    "Insiden",
                    "incident.report",
                  )) setDetailIncident(null);
                }}
              >
                <label>
                  Tambahkan catatan kondisi lapangan
                  <textarea name="note" rows={2} required minLength={3} placeholder="Penyelesaian akhir dikonfirmasi oleh tim Operasional." />
                </label>
                <button type="submit" className="admin-button primary">Kirim catatan tambahan</button>
              </form>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

export function TourLeaderItinerary() {
  const [selectedDepId, setSelectedDepId] = useState("");
  const [editDay, setEditDay] = useState<number | null>(null);
  const { state, actor, assigned, departure, pkg } = useTourLeaderData(selectedDepId);
  const { transact } = useDemo();

  if (!departure || !pkg) {
    return (
      <>
        <section className="portal-hero"><span className="eyebrow">PORTAL TOUR LEADER</span><h1>Pelaksanaan Itinerary</h1></section>
        <EmptyAssignment />
      </>
    );
  }

  const currentDay = departureJourneyDay(departure, pkg.itinerary.length, DEMO_TODAY);
  const progressRows = (state.itineraryProgress ?? []).filter(p => p.departureId === departure.id);
  const editProgress = editDay ? progressRows.find(p => p.day === editDay) : undefined;

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL TOUR LEADER</span>
        <h1>Pelaksanaan Itinerary</h1>
        <p>{departure.id} · {currentDay > 0 ? `Hari ke-${currentDay} dari ${pkg.itinerary.length}` : "Tahap persiapan"}</p>
        <SimulationDate className="on-dark" />
      </section>

      <Link className="admin-button" href="/portal/tour-leader"><ArrowLeft size={14} /> Kembali ke Hari ini</Link>
      <DepartureSelector assigned={assigned} selectedId={departure.id} onSelect={setSelectedDepId} statePackages={state.packages} />

      <div style={{ display: "grid", gap: 10 }}>
        {pkg.itinerary.map(item => {
          const prog = progressRows.find(p => p.day === item.day);
          const effectiveStatus: ItineraryProgress["status"] = prog?.status ?? (currentDay > 0 && item.day < currentDay ? "SELESAI" : item.day === currentDay ? "BERJALAN" : "TERJADWAL");
          return (
            <section key={item.day} className="portal-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <h2>Hari {item.day} · {item.title}</h2>
                <Badge>{effectiveStatus === "SELESAI" ? "Selesai" : effectiveStatus === "BERJALAN" ? "Berjalan" : "Terjadwal"}</Badge>
              </div>
              <p style={{ fontSize: 13, color: "#4f5c53", lineHeight: 1.6 }}>{item.description}</p>
              {prog?.jamaahUpdate && <p className="admin-notice" style={{ margin: 0 }}>Info jamaah: {prog.jamaahUpdate}</p>}
              {prog?.internalNote && <p className="admin-notice warning" style={{ margin: 0 }}>Catatan internal: {prog.internalNote}</p>}
              <div className="admin-actions">
                <button type="button" className="admin-button" onClick={() => setEditDay(item.day)}>Perbarui status & catatan</button>
                <Link className="admin-button" href="/portal/tour-leader/presensi">Presensi sesi</Link>
              </div>
            </section>
          );
        })}
      </div>

      {editDay !== null && (
        <Modal title={`Perbarui Hari ${editDay}`} onClose={() => setEditDay(null)}>
          <form
            className="admin-form"
            onSubmit={e => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (transact(
                s => {
                  updateItineraryProgress(s, "TOUR_LEADER", actor.id, {
                    departureId: departure.id,
                    day: editDay,
                    status: String(f.get("status")) as ItineraryProgress["status"],
                    jamaahUpdate: String(f.get("jamaahUpdate") ?? ""),
                    internalNote: String(f.get("internalNote") ?? ""),
                  });
                },
                `Status itinerary Hari ${editDay} diperbarui`,
                "Itinerary",
                "itinerary.update",
              )) setEditDay(null);
            }}
          >
            <label>
              Status pelaksanaan
              <select name="status" defaultValue={editProgress?.status ?? "BERJALAN"}>
                <option value="TERJADWAL">Terjadwal</option>
                <option value="BERJALAN">Sedang berjalan</option>
                <option value="SELESAI">Selesai</option>
              </select>
            </label>
            <label>
              Pembaruan untuk jamaah (tampil di Portal Jamaah)
              <textarea name="jamaahUpdate" rows={2} maxLength={300} defaultValue={editProgress?.jamaahUpdate ?? ""} placeholder="Contoh: Berkumpul di lobi pukul 08:30 untuk ziarah." />
            </label>
            <label>
              Catatan internal Tour Leader & Operasional (khusus staf)
              <textarea name="internalNote" rows={2} maxLength={300} defaultValue={editProgress?.internalNote ?? ""} placeholder="Catatan internal koordinasi lapangan." />
            </label>
            <div className="modal-actions">
              <button type="button" className="admin-button" onClick={() => setEditDay(null)}>Batal</button>
              <button type="submit" className="admin-button primary">Simpan progres</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function TourLeaderPerlengkapan() {
  const [selectedDepId, setSelectedDepId] = useState("");
  const { state, assigned, departure, pkg, depMembers } = useTourLeaderData(selectedDepId);

  if (!departure || !pkg) {
    return (
      <>
        <section className="portal-hero"><span className="eyebrow">PORTAL TOUR LEADER</span><h1>Perlengkapan & Kontak</h1></section>
        <EmptyAssignment />
      </>
    );
  }

  const bookingIds = new Set(state.bookings.filter(b => b.departureId === departure.id && b.status === "Aktif").map(b => b.id));
  const allocations = state.kitAllocations.filter(a => bookingIds.has(a.bookingId));
  const outstandingAllocs = allocations.filter(a => a.status !== "COMPLETED");
  const totalRequired = allocations.reduce((s, a) => s + a.allocatedItems.reduce((k, i) => k + Math.max(0, i.quantity - i.releasedQuantity), 0), 0);
  const totalReceived = allocations.reduce((s, a) => s + a.allocatedItems.reduce((k, i) => k + delivered(state, a.id, i.itemId), 0), 0);
  const vehicles = departureVehicles(state, departure.id);
  const opsStaff = state.users.filter(u => u.roleId === "OPERATIONS" && u.active);

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL TOUR LEADER</span>
        <h1>Perlengkapan & Kontak</h1>
        <p>{departure.id} · Kesiapan kit & kontak operasional lapangan</p>
        <SimulationDate className="on-dark" />
      </section>

      <Link className="admin-button" href="/portal/tour-leader"><ArrowLeft size={14} /> Kembali ke Hari ini</Link>
      <DepartureSelector assigned={assigned} selectedId={departure.id} onSelect={setSelectedDepId} statePackages={state.packages} />

      <div className="portal-stats">
        <div>
          <strong>{allocations.length - outstandingAllocs.length} / {depMembers.length}</strong>
          <small>Jamaah kit lengkap</small>
        </div>
        <div>
          <strong>{totalReceived} / {totalRequired || 0}</strong>
          <small>Total item diserahkan</small>
        </div>
      </div>

      <section className="portal-card">
        <h2>Serah Terima Kit Tertunda ({outstandingAllocs.length})</h2>
        {outstandingAllocs.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>Seluruh kit yang dialokasikan pada rombongan ini sudah diterima jamaah.</p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {outstandingAllocs.map(a => {
              const rem = a.allocatedItems.reduce((s, i) => s + Math.max(0, remaining(state, a, i.itemId)), 0);
              return (
                <div key={a.id} className="portal-step">
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <b>{a.pilgrimName}</b>
                    <Badge>{a.status}</Badge>
                  </div>
                  <span style={{ fontSize: 12, color: "var(--a-muted)" }}>{a.templateName} · Sisa {rem} item belum diserahkan</span>
                </div>
              );
            })}
          </div>
        )}
        <p className="admin-notice" style={{ margin: 0 }}>Pencatatan stok dan serah terima gudang dilakukan oleh tim Operasional.</p>
      </section>

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h2>Kontak Transportasi & Hotel</h2>
          <Bus size={16} aria-hidden="true" className="muted" />
        </div>
        {vehicles.map(v => (
          <div key={v.id} className="portal-step">
            <b>{v.label} ({v.jamaahIds.length}/{v.capacity} kursi)</b>
            <span style={{ fontSize: 12, color: "var(--a-muted)" }}>{v.segment} · Pengemudi: {v.driverName} ({v.driverPhone})</span>
          </div>
        ))}
        <Fields
          data={{
            "Hotel Makkah": `${pkg.makkahHotel.name} (${pkg.makkahHotel.landmark})`,
            "Hotel Madinah": `${pkg.madinahHotel.name} (${pkg.madinahHotel.landmark})`,
          }}
        />
      </section>

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h2>Kontak Operasional Pusat</h2>
          <PhoneCall size={16} aria-hidden="true" className="muted" />
        </div>
        <Fields
          data={{
            "PIC Operasional": opsStaff.map(u => `${u.name} (${u.email})`).join(", ") || "Tim Operasional Hasta Travel",
            "Kantor & telepon": `${state.settings.name} · ${state.settings.phone}`,
            Email: state.settings.email,
          }}
        />
      </section>
    </>
  );
}

export function TourLeaderPengumuman() {
  const { state, actor } = useDemo();
  const list = visibleAnnouncementsForTourLeader(state, actor.id);
  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL TOUR LEADER</span>
        <h1>Pengumuman Lapangan</h1>
        <p>{list.length} pengumuman aktif untuk penugasan Anda</p>
        <SimulationDate className="on-dark" />
      </section>
      <Link className="admin-button" href="/portal/tour-leader"><ArrowLeft size={14} /> Kembali ke Hari ini</Link>
      {list.length === 0 ? (
        <section className="portal-card"><h2>Belum ada pengumuman aktif</h2><p className="muted">Pengumuman yang diterbitkan tim Operasional untuk rombongan Anda akan tampil di sini.</p></section>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {list.map(a => (
            <section key={a.id} className="portal-card">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <h2>{a.title}</h2>
                <Badge>{dateLabel(a.date)}</Badge>
              </div>
              <p style={{ fontSize: 13, color: "#4f5c53", lineHeight: 1.6 }}>{a.body}</p>
              <small className="muted">Channel: {a.channel}{a.departureId ? ` · Rombongan ${a.departureId}` : ""}</small>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

export function TourLeaderRiwayat() {
  const { state, assigned } = useTourLeaderData("");
  const completed = assigned.filter(d => d.status === "Selesai");
  const active = assigned.filter(d => d.status !== "Selesai");
  const list = [...active, ...completed];

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL TOUR LEADER</span>
        <h1>Riwayat Penugasan</h1>
        <p>{assigned.length} keberangkatan ({completed.length} selesai)</p>
        <SimulationDate className="on-dark" />
      </section>
      <Link className="admin-button" href="/portal/tour-leader"><ArrowLeft size={14} /> Kembali ke Hari ini</Link>
      {list.length === 0 ? (
        <EmptyAssignment />
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {list.map(d => {
            const p = state.packages.find(x => x.id === d.packageId);
            const count = members(state, d.id).length;
            const sessCount = (state.attendanceSessions ?? []).filter(a => a.departureId === d.id).length;
            const incCount = (state.incidents ?? []).filter(i => i.departureId === d.id).length;
            return (
              <section key={d.id} className="portal-card">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <div>
                    <h2>{d.id} · {p?.name}</h2>
                    <small className="muted">{dateLabel(d.date)} · {d.airline} {d.flight}</small>
                  </div>
                  <Badge>{d.status}</Badge>
                </div>
                <div style={{ fontSize: 12, color: "var(--a-muted)" }}>
                  {count} jamaah · {sessCount} sesi presensi · {incCount} laporan insiden
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
