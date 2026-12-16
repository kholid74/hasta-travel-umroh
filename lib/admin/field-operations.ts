import type { UserRole } from "@/content/admin/roles";
import type {
  AttendanceKind,
  AttendanceSession,
  AttendanceStatus,
  BroadcastAudience,
  BroadcastMessage,
  DemoState,
  Departure,
  Incident,
  ItineraryProgress,
  Staff,
  TourLeaderAssignment,
  Vehicle,
} from "@/content/admin/types";
import { can } from "./access";
import { validDate } from "./hajj";
import { bookingFor, members, uid } from "./model";

export const FIELD_DEMO_TODAY = "2026-10-02";

export function demoTimestamp(date = FIELD_DEMO_TODAY) {
  return `${date.slice(0, 10)}T${new Date().toISOString().slice(11, 19)}Z`;
}

export function activeTourLeaderAssignment(
  s: Pick<DemoState, "tourLeaderAssignments">,
  departureId: string,
  role: TourLeaderAssignment["role"] = "TOUR_LEADER",
) {
  return (s.tourLeaderAssignments ?? []).find(
    a => a.departureId === departureId && a.role === role && a.status === "ACTIVE",
  );
}

export function assignedTourLeaderUser(
  s: Pick<DemoState, "tourLeaderAssignments" | "users">,
  departureId: string,
): Staff | undefined {
  const assignment = activeTourLeaderAssignment(s, departureId, "TOUR_LEADER");
  if (!assignment) return undefined;
  return s.users.find(u => u.id === assignment.userId && u.roleId === "TOUR_LEADER" && u.active);
}

export function tourLeaderDepartures(
  s: Pick<DemoState, "tourLeaderAssignments" | "departures">,
  tlUserId: string,
): Departure[] {
  if (!tlUserId) return [];
  const ids = new Set(
    (s.tourLeaderAssignments ?? [])
      .filter(a => a.userId === tlUserId && a.status === "ACTIVE")
      .map(a => a.departureId),
  );
  return s.departures.filter(d => ids.has(d.id));
}

export function isTourLeaderAssigned(
  s: Pick<DemoState, "tourLeaderAssignments">,
  tlUserId: string,
  departureId: string,
) {
  return Boolean(
    tlUserId &&
      departureId &&
      (s.tourLeaderAssignments ?? []).some(
        a => a.userId === tlUserId && a.departureId === departureId && a.status === "ACTIVE",
      ),
  );
}

function assertDepartureScope(s: DemoState, role: UserRole, actorId: string, departureId: string) {
  const d = s.departures.find(item => item.id === departureId);
  if (!d) throw new Error("Keberangkatan tidak ditemukan.");
  if (role === "TOUR_LEADER" && !isTourLeaderAssigned(s, actorId, departureId)) {
    throw new Error("Akses ditolak: Anda tidak ditugaskan pada keberangkatan ini.");
  }
  return d;
}

export function assignTourLeader(
  s: DemoState,
  departureId: string,
  userId: string,
  actorUserId: string,
  role: TourLeaderAssignment["role"] = "TOUR_LEADER",
) {
  const d = s.departures.find(item => item.id === departureId);
  if (!d) throw new Error("Keberangkatan tidak ditemukan.");
  const staff = s.users.find(u => u.id === userId && u.roleId === "TOUR_LEADER" && u.active);
  if (!staff) throw new Error("Pilih Tour Leader aktif yang valid.");

  s.tourLeaderAssignments ??= [];
  const current = activeTourLeaderAssignment(s, departureId, role);
  if (current && current.userId === userId) {
    throw new Error(`${staff.name} sudah aktif bertugas sebagai ${role === "TOUR_LEADER" ? "Tour Leader" : role} pada rombongan ini.`);
  }
  if (current) current.status = "REPLACED";

  const next: TourLeaderAssignment = {
    id: uid("TLA"),
    departureId,
    userId,
    role,
    assignedAt: demoTimestamp(),
    assignedBy: actorUserId,
    status: "ACTIVE",
  };
  s.tourLeaderAssignments.unshift(next);
  if (role === "TOUR_LEADER") d.checks["Tour leader"] = true;
  return next;
}

export function unassignTourLeader(
  s: DemoState,
  departureId: string,
  role: TourLeaderAssignment["role"] = "TOUR_LEADER",
) {
  const d = s.departures.find(item => item.id === departureId);
  if (!d) throw new Error("Keberangkatan tidak ditemukan.");
  const current = activeTourLeaderAssignment(s, departureId, role);
  if (!current) throw new Error("Tidak ada penugasan aktif yang dapat dilepas.");
  current.status = "REPLACED";
  if (role === "TOUR_LEADER") d.checks["Tour leader"] = false;
}

export function departureVehicles(s: Pick<DemoState, "vehicles">, departureId: string): Vehicle[] {
  return (s.vehicles ?? []).filter(v => v.departureId === departureId);
}

export function vehicleForJamaah(s: Pick<DemoState, "vehicles">, departureId: string, jamaahId: string): Vehicle | undefined {
  return (s.vehicles ?? []).find(v => v.departureId === departureId && v.jamaahIds.includes(jamaahId));
}

export function upsertVehicle(
  s: DemoState,
  input: {
    id?: string;
    departureId: string;
    label: string;
    capacity: number;
    segment: string;
    driverName: string;
    driverPhone: string;
    status?: Vehicle["status"];
  },
) {
  if (!s.departures.some(d => d.id === input.departureId)) throw new Error("Keberangkatan tidak ditemukan.");
  const label = input.label.trim();
  const segment = input.segment.trim();
  const driverName = input.driverName.trim();
  const driverPhone = input.driverPhone.trim();
  if (!label || label.length > 40 || !segment || !driverName || !driverPhone) {
    throw new Error("Lengkapi nama armada, rute segmen, nama pengemudi, dan nomor kontak.");
  }
  if (!Number.isSafeInteger(input.capacity) || input.capacity < 1 || input.capacity > 100) {
    throw new Error("Kapasitas kendaraan harus bilangan bulat antara 1 dan 100 kursi.");
  }
  s.vehicles ??= [];
  const duplicate = s.vehicles.some(
    v => v.departureId === input.departureId && v.id !== input.id && v.label.toLowerCase() === label.toLowerCase(),
  );
  if (duplicate) throw new Error(`Armada ${label} sudah terdaftar pada keberangkatan ini.`);

  if (input.id) {
    const existing = s.vehicles.find(v => v.id === input.id && v.departureId === input.departureId);
    if (!existing) throw new Error("Armada tidak ditemukan.");
    if (input.capacity < existing.jamaahIds.length) {
      throw new Error(`Kapasitas (${input.capacity}) tidak boleh lebih kecil dari jumlah penumpang terpasang (${existing.jamaahIds.length}).`);
    }
    const oldLabel = existing.label;
    existing.label = label;
    existing.capacity = input.capacity;
    existing.segment = segment;
    existing.driverName = driverName;
    existing.driverPhone = driverPhone;
    if (input.status) existing.status = input.status;
    if (oldLabel !== label) {
      s.jamaah.filter(j => existing.jamaahIds.includes(j.id)).forEach(j => { j.bus = label; });
    }
    return existing;
  }

  const created: Vehicle = {
    id: uid("VEH"),
    departureId: input.departureId,
    label,
    capacity: input.capacity,
    segment,
    driverName,
    driverPhone,
    jamaahIds: [],
    ...(input.status ? { status: input.status } : {}),
  };
  s.vehicles.push(created);
  return created;
}

export function assignPassengersToVehicle(s: DemoState, departureId: string, vehicleId: string, jamaahIds: string[]) {
  const depMembers = members(s, departureId);
  const memberSet = new Set(depMembers.map(j => j.id));
  const vehicle = (s.vehicles ?? []).find(v => v.id === vehicleId && v.departureId === departureId);
  if (!vehicle) throw new Error("Armada tidak ditemukan pada keberangkatan ini.");
  if (!jamaahIds.length) throw new Error("Pilih minimal satu jamaah untuk dialokasikan.");
  for (const id of jamaahIds) {
    if (!memberSet.has(id)) throw new Error("Jamaah bukan anggota keberangkatan aktif ini.");
  }

  const uniqueNew = jamaahIds.filter(id => !vehicle.jamaahIds.includes(id));
  if (vehicle.jamaahIds.length + uniqueNew.length > vehicle.capacity) {
    throw new Error(`Kapasitas ${vehicle.label} (${vehicle.capacity} kursi) tidak mencukupi.`);
  }

  const moving = new Set(jamaahIds);
  for (const v of s.vehicles) {
    if (v.departureId === departureId && v.id !== vehicle.id) {
      v.jamaahIds = v.jamaahIds.filter(id => !moving.has(id));
    }
  }
  for (const id of uniqueNew) vehicle.jamaahIds.push(id);
  for (const j of s.jamaah) {
    if (moving.has(j.id)) j.bus = vehicle.label;
  }
}

export function unassignPassengerFromVehicle(s: DemoState, departureId: string, jamaahId: string) {
  for (const v of s.vehicles ?? []) {
    if (v.departureId === departureId) {
      v.jamaahIds = v.jamaahIds.filter(id => id !== jamaahId);
    }
  }
  const person = s.jamaah.find(j => j.id === jamaahId);
  if (person) person.bus = "";
}

export function buildVehiclesFromState(
  s: Pick<DemoState, "departures" | "bookings" | "jamaah">,
): Vehicle[] {
  const result: Vehicle[] = [];
  for (const d of s.departures) {
    const depMembers = s.bookings
      .filter(b => b.departureId === d.id && b.status === "Aktif")
      .map(b => s.jamaah.find(j => j.id === b.jamaahId))
      .filter((j): j is NonNullable<typeof j> => Boolean(j));
    const labels = Array.from(new Set(["Bus 01", "Bus 02", ...depMembers.map(j => j.bus).filter(Boolean)]));
    labels.forEach((label, idx) => {
      result.push({
        id: `${d.id}-VEH-${idx + 1}`,
        departureId: d.id,
        label,
        capacity: 45,
        segment: idx === 0 ? "JED Airport → Hotel Madinah" : "Madinah → Makkah",
        driverName: idx === 0 ? "Khalid Al Harbi" : "Tariq Al Otaibi",
        driverPhone: idx === 0 ? "+966 50 000 0101" : "+966 50 000 0202",
        jamaahIds: depMembers.filter(j => j.bus === label).map(j => j.id).slice(0, 45),
      });
    });
  }
  return result;
}

export function buildManasikAttendanceSessions(
  s: Pick<DemoState, "manasik" | "departures" | "tourLeaderAssignments">,
): AttendanceSession[] {
  return s.manasik.map(m => {
    const tl = activeTourLeaderAssignment(s, m.departureId)?.userId ?? "USR-5";
    return {
      id: `ATT-${m.id}`,
      departureId: m.departureId,
      kind: "MANASIK" as const,
      refId: m.id,
      title: m.name,
      scheduledAt: m.date,
      takenBy: tl,
      takenAt: m.attendees.length ? `${m.date}T09:15:00Z` : "",
      records: m.attendees.map(jamaahId => ({
        jamaahId,
        status: "PRESENT" as const,
        note: "Sinkronisasi check-in manasik",
        at: `${m.date}T09:15:00Z`,
        actorId: tl,
      })),
    };
  });
}

export function createAttendanceSession(
  s: DemoState,
  role: UserRole,
  actorId: string,
  input: { departureId: string; kind: AttendanceKind; title: string; scheduledAt: string; refId?: string },
) {
  assertDepartureScope(s, role, actorId, input.departureId);
  const title = input.title.trim();
  if (title.length < 3 || title.length > 100) throw new Error("Judul sesi presensi harus 3–100 karakter.");
  if (!validDate(input.scheduledAt.slice(0, 10))) throw new Error("Tanggal sesi presensi tidak valid.");

  s.attendanceSessions ??= [];
  const refId = input.refId?.trim() ?? "";
  if (input.kind === "MANASIK" && refId) {
    const existing = s.attendanceSessions.find(a => a.departureId === input.departureId && a.kind === "MANASIK" && a.refId === refId);
    if (existing) throw new Error("Sesi presensi untuk kegiatan manasik ini sudah ada.");
  }

  const manasikMatch = input.kind === "MANASIK" && refId ? s.manasik.find(m => m.id === refId && m.departureId === input.departureId) : undefined;
  const session: AttendanceSession = {
    id: uid("ATT"),
    departureId: input.departureId,
    kind: input.kind,
    refId,
    title,
    scheduledAt: input.scheduledAt,
    takenBy: actorId,
    takenAt: "",
    records: manasikMatch
      ? manasikMatch.attendees.map(jamaahId => ({
          jamaahId,
          status: "PRESENT",
          note: "Dari daftar hadir manasik",
          at: demoTimestamp(),
          actorId,
        }))
      : [],
  };
  s.attendanceSessions.unshift(session);
  return session;
}

export function recordParticipantAttendance(
  s: DemoState,
  role: UserRole,
  actorId: string,
  sessionId: string,
  entries: { jamaahId: string; status: AttendanceStatus; note?: string }[],
  options: { rejectIfAlreadyRecorded?: boolean } = {},
) {
  const session = (s.attendanceSessions ?? []).find(a => a.id === sessionId);
  if (!session) throw new Error("Sesi presensi tidak ditemukan.");
  assertDepartureScope(s, role, actorId, session.departureId);

  if (!entries.length) throw new Error("Tidak ada data presensi yang dikirim.");
  const seenBatch = new Set<string>();
  const validMembers = new Set(members(s, session.departureId).map(j => j.id));

  for (const entry of entries) {
    if (seenBatch.has(entry.jamaahId)) {
      throw new Error("Duplikasi peserta pada pengisian presensi tidak diizinkan.");
    }
    seenBatch.add(entry.jamaahId);
    if (!validMembers.has(entry.jamaahId)) {
      throw new Error("Jamaah bukan anggota keberangkatan ini.");
    }
    if (!["PRESENT", "ABSENT", "EXCUSED"].includes(entry.status)) {
      throw new Error("Status presensi tidak valid.");
    }
  }

  const now = demoTimestamp();
  for (const entry of entries) {
    const existing = session.records.find(r => r.jamaahId === entry.jamaahId);
    if (existing) {
      if (options.rejectIfAlreadyRecorded) {
        throw new Error("Presensi peserta pada sesi ini sudah tercatat; gunakan koreksi bila ingin mengubah.");
      }
      existing.status = entry.status;
      existing.note = (entry.note ?? "").trim().slice(0, 200);
      existing.at = now;
      existing.actorId = actorId;
    } else {
      session.records.push({
        jamaahId: entry.jamaahId,
        status: entry.status,
        note: (entry.note ?? "").trim().slice(0, 200),
        at: now,
        actorId,
      });
    }
  }
  session.takenAt = now;
  session.takenBy = actorId;

  if (session.kind === "MANASIK" && session.refId) {
    const ev = s.manasik.find(m => m.id === session.refId);
    if (ev) {
      ev.attendees = session.records.filter(r => r.status === "PRESENT").map(r => r.jamaahId);
    }
  }
  return session;
}

export function toggleManasikWithAttendance(s: DemoState, actorId: string, manasikId: string, jamaahId: string) {
  const ev = s.manasik.find(e => e.id === manasikId);
  if (!ev) throw new Error("Kegiatan manasik tidak ditemukan.");
  const present = ev.attendees.includes(jamaahId);
  ev.attendees = present ? ev.attendees.filter(id => id !== jamaahId) : [...ev.attendees, jamaahId];

  s.attendanceSessions ??= [];
  let session = s.attendanceSessions.find(a => a.kind === "MANASIK" && a.refId === ev.id);
  if (!session) {
    session = {
      id: `ATT-${ev.id}`,
      departureId: ev.departureId,
      kind: "MANASIK",
      refId: ev.id,
      title: ev.name,
      scheduledAt: ev.date,
      takenBy: actorId,
      takenAt: demoTimestamp(),
      records: [],
    };
    s.attendanceSessions.unshift(session);
  }
  const existing = session.records.find(r => r.jamaahId === jamaahId);
  const nextStatus: AttendanceStatus = present ? "ABSENT" : "PRESENT";
  if (existing) {
    existing.status = nextStatus;
    existing.at = demoTimestamp();
    existing.actorId = actorId;
  } else {
    session.records.push({
      jamaahId,
      status: nextStatus,
      note: "Diperbarui dari modul Manasik",
      at: demoTimestamp(),
      actorId,
    });
  }
  session.takenAt = demoTimestamp();
}

export function reportIncident(
  s: DemoState,
  role: UserRole,
  actorId: string,
  input: {
    departureId: string;
    category: Incident["category"];
    severity: Incident["severity"];
    jamaahIds: string[];
    title: string;
    description: string;
  },
) {
  assertDepartureScope(s, role, actorId, input.departureId);
  const title = input.title.trim();
  const description = input.description.trim();
  if (title.length < 3 || title.length > 120 || description.length < 5 || description.length > 1000) {
    throw new Error("Isi judul insiden (min 3 karakter) dan deskripsi kronologi (min 5 karakter).");
  }
  const memberSet = new Set(members(s, input.departureId).map(j => j.id));
  const uniqueJamaah = Array.from(new Set(input.jamaahIds));
  for (const id of uniqueJamaah) {
    if (!memberSet.has(id)) throw new Error("Jamaah terkait bukan anggota keberangkatan ini.");
  }

  const now = demoTimestamp();
  const inc: Incident = {
    id: uid("INC"),
    departureId: input.departureId,
    reportedBy: actorId,
    reportedAt: now,
    category: input.category,
    severity: input.severity,
    jamaahIds: uniqueJamaah,
    title,
    description,
    status: "OPEN",
    updates: [{ at: now, actorId, note: "Laporan insiden dikirim.", status: "OPEN" }],
  };
  s.incidents ??= [];
  s.incidents.unshift(inc);
  return inc;
}

export function updateIncident(
  s: DemoState,
  role: UserRole,
  actorId: string,
  incidentId: string,
  input: { status?: Incident["status"]; note: string },
) {
  const inc = (s.incidents ?? []).find(i => i.id === incidentId);
  if (!inc) throw new Error("Laporan insiden tidak ditemukan.");
  assertDepartureScope(s, role, actorId, inc.departureId);

  const note = input.note.trim();
  if (note.length < 3 || note.length > 500) throw new Error("Isi catatan tindak lanjut minimal 3 karakter.");

  const nextStatus = input.status ?? inc.status;
  if (nextStatus !== inc.status && !can(role, "incident.resolve")) {
    throw new Error("Perubahan status dan penyelesaian insiden hanya dilakukan oleh tim Operasional.");
  }

  inc.status = nextStatus;
  inc.updates.push({
    at: demoTimestamp(),
    actorId,
    note,
    status: nextStatus,
  });
  return inc;
}

export function departureJourneyDay(d: Departure, totalDays: number, today = FIELD_DEMO_TODAY): number {
  if (d.status === "Selesai") return totalDays;
  if (d.status === "Persiapan") return 0;
  const start = new Date(`${d.date.slice(0, 10)}T00:00:00Z`).getTime();
  const now = new Date(`${today.slice(0, 10)}T00:00:00Z`).getTime();
  const day = Math.floor((now - start) / 86400000) + 1;
  return Math.max(1, Math.min(totalDays, day));
}

export function updateItineraryProgress(
  s: DemoState,
  role: UserRole,
  actorId: string,
  input: {
    departureId: string;
    day: number;
    status: ItineraryProgress["status"];
    jamaahUpdate?: string;
    internalNote?: string;
  },
) {
  const d = assertDepartureScope(s, role, actorId, input.departureId);
  const pkg = s.packages.find(p => p.id === d.packageId);
  if (!pkg || !pkg.itinerary.some(i => i.day === input.day)) {
    throw new Error("Hari itinerary tidak ditemukan pada paket keberangkatan ini.");
  }
  const jamaahUpdate = (input.jamaahUpdate ?? "").trim().slice(0, 300);
  const internalNote = (input.internalNote ?? "").trim().slice(0, 300);
  const id = `${d.id}-D${input.day}`;
  s.itineraryProgress ??= [];
  const existing = s.itineraryProgress.find(p => p.departureId === d.id && p.day === input.day);
  const now = demoTimestamp();
  if (existing) {
    existing.status = input.status;
    existing.updatedAt = now;
    existing.updatedBy = actorId;
    existing.jamaahUpdate = jamaahUpdate;
    existing.internalNote = internalNote;
    return existing;
  }
  const created: ItineraryProgress = {
    id,
    departureId: d.id,
    day: input.day,
    status: input.status,
    updatedAt: now,
    updatedBy: actorId,
    jamaahUpdate,
    internalNote,
  };
  s.itineraryProgress.push(created);
  return created;
}

export function resolveBroadcastRecipients(
  s: DemoState,
  audience: BroadcastAudience,
  departureId: string,
  targetJamaahIds: string[] = [],
) {
  if (audience === "DEPARTURE") {
    const depMembers = departureId ? members(s, departureId) : [];
    const targeted = targetJamaahIds.length ? depMembers.filter(j => targetJamaahIds.includes(j.id)) : depMembers;
    return targeted.length;
  }
  if (audience === "TOUR_LEADER") {
    if (departureId) {
      return activeTourLeaderAssignment(s, departureId) ? 1 : 0;
    }
    return s.users.filter(u => u.roleId === "TOUR_LEADER" && u.active).length;
  }
  if (audience === "AGENT") {
    return s.agents.filter(a => a.accountStatus === "ACTIVE").length;
  }
  return s.bookings.filter(b => b.status === "Aktif").length;
}

export function saveBroadcastMessage(
  s: DemoState,
  actorId: string,
  input: {
    title: string;
    body: string;
    channel: string;
    audience: BroadcastAudience;
    departureId?: string;
    status: "DRAFT" | "PUBLISHED";
    targetJamaahIds?: string[];
  },
) {
  const title = input.title.trim();
  const body = input.body.trim();
  const departureId = (input.departureId ?? "").trim();
  if (title.length < 2 || body.length < 5) throw new Error("Judul dan isi pengumuman wajib diisi.");
  if (input.audience === "DEPARTURE" && !s.departures.some(d => d.id === departureId)) {
    throw new Error("Pilih keberangkatan yang valid untuk target rombongan.");
  }
  const targetJamaahIds = Array.from(new Set(input.targetJamaahIds ?? []));
  const recipients = resolveBroadcastRecipients(s, input.audience, departureId, targetJamaahIds);
  const item: BroadcastMessage = {
    id: uid("BC"),
    title: title.slice(0, 120),
    body: body.slice(0, 3000),
    channel: input.channel,
    audience: input.audience,
    departureId,
    status: input.status,
    date: FIELD_DEMO_TODAY,
    createdBy: actorId,
    recipients,
    targetJamaahIds,
  };
  s.broadcasts.unshift(item);
  return item;
}

export function publishBroadcastMessage(s: DemoState, actorId: string, broadcastId: string) {
  const msg = s.broadcasts.find(b => b.id === broadcastId);
  if (!msg) throw new Error("Pengumuman tidak ditemukan.");
  msg.status = "PUBLISHED";
  msg.date = FIELD_DEMO_TODAY;
  msg.createdBy = actorId;
  msg.recipients = resolveBroadcastRecipients(s, msg.audience, msg.departureId, msg.targetJamaahIds);
  return msg;
}

export function visibleAnnouncementsForTourLeader(s: DemoState, tlUserId: string): BroadcastMessage[] {
  const assignedIds = new Set(tourLeaderDepartures(s, tlUserId).map(d => d.id));
  return s.broadcasts.filter(b => {
    if (b.status !== "PUBLISHED") return false;
    if (b.audience === "TOUR_LEADER") {
      return !b.departureId || assignedIds.has(b.departureId);
    }
    if (b.audience === "DEPARTURE") {
      return Boolean(b.departureId && assignedIds.has(b.departureId));
    }
    return false;
  });
}

export function visibleAnnouncementsForPilgrim(s: DemoState, pilgrimId: string): BroadcastMessage[] {
  const activeBooking = bookingFor(s, pilgrimId);
  if (!activeBooking) return [];
  const departureId = activeBooking.departureId;
  return s.broadcasts.filter(b => {
    if (b.status !== "PUBLISHED") return false;
    if (b.targetJamaahIds.length > 0 && !b.targetJamaahIds.includes(pilgrimId)) return false;
    if (b.audience === "ALL_JAMAAH") return true;
    if (b.audience === "DEPARTURE") {
      return Boolean(departureId && b.departureId === departureId);
    }
    return false;
  });
}
