import { DEMO_TODAY } from "@/content/admin/seed";
import type { Departure, DemoState, Jamaah, Lead } from "@/content/admin/types";
import { leadStages } from "@/content/admin/types";
import { agentCommissionSummary, summarizeLedgerEntries } from "./commissions";
import { calculateCosting, costingTargets, latestCosting } from "./costing";
import { assignedTourLeaderUser, departureVehicles } from "./field-operations";
import { kitReady } from "./inventory";
import {
  bookingFor,
  documentPercent,
  isBookingAttributedToAgent,
  members,
  outstanding,
  passportRequirementStatus,
  readiness,
  validPassport,
  type PassportStatusLabel,
} from "./model";

export type DepartureBlocker = {
  id: string;
  category: "Pembayaran" | "Paspor" | "Visa" | "Dokumen" | "Kamar" | "Transportasi" | "Perlengkapan" | "Manasik" | "Tim & Checklist" | "Insiden";
  severity: "TINGGI" | "SEDANG";
  count: number;
  message: string;
  href: string;
};

export function daysDeltaFrom(targetIso: string, baseIso = DEMO_TODAY): number {
  const a = new Date(`${targetIso.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${baseIso.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((a - b) / 86400000);
}

export function departureLifecycleLabel(d: Departure, today = DEMO_TODAY): string {
  if (d.status === "Selesai") return "Selesai";
  if (d.status === "Berangkat") return "Sedang berjalan";
  const days = daysDeltaFrom(d.date, today);
  return days >= 0 ? `Persiapan (H-${days})` : "Persiapan (Lewat jadwal)";
}

/** Build integrated Departure Command Center summary directly from shared DemoState. */
export function departureCommandSummary(state: DemoState, departureId: string, today = DEMO_TODAY) {
  const d = state.departures.find(item => item.id === departureId);
  if (!d) return null;
  const pkg = state.packages.find(p => p.id === d.packageId);
  const people = members(state, d.id);
  const ready = readiness(state, d.id);
  const tl = assignedTourLeaderUser(state, d.id);
  const vehicles = departureVehicles(state, d.id);
  const sessions = (state.attendanceSessions ?? []).filter(a => a.departureId === d.id);
  const openIncidents = (state.incidents ?? []).filter(i => i.departureId === d.id && i.status !== "RESOLVED");
  const highIncidents = openIncidents.filter(i => i.severity === "HIGH");
  const absentCount = sessions.reduce((n, s) => n + s.records.filter(r => r.status === "ABSENT").length, 0);

  const paidFullCount = people.filter(j => { const b = bookingFor(state, j.id); return Boolean(b && outstanding(state, b) === 0); }).length;
  const passportValidCount = people.filter(j => j.documents.Paspor === "Terverifikasi" && validPassport(j, d.date)).length;
  const docCompleteCount = people.filter(j => documentPercent(j) === 100).length;
  const docVerifyPendingCount = people.filter(j => Object.values(j.documents).includes("Diunggah") || Object.values(j.documents).includes("Ditolak")).length;
  const visaApprovedCount = people.filter(j => j.visa === "Disetujui").length;
  const roomAssignedCount = people.filter(j =>
    ["Makkah", "Madinah"].every(h => state.rooms.some(r => r.departureId === d.id && r.hotel === h && r.jamaahIds.includes(j.id))),
  ).length;
  const busAssignedCount = people.filter(j => vehicles.some(v => v.jamaahIds.includes(j.id))).length;
  const kitReadyCount = people.filter(j => { const b = bookingFor(state, j.id); return Boolean(b && kitReady(state, b.id)); }).length;
  const manasikAttendedCount = people.filter(j => state.manasik.some(e => e.departureId === d.id && e.attendees.includes(j.id))).length;
  const openChecks = Object.entries(d.checks).filter(([, ok]) => !ok).map(([name]) => name);

  const blockers: DepartureBlocker[] = [];
  if (d.status !== "Selesai") {
    if (people.length === 0) {
      blockers.push({ id: `${d.id}-empty`, category: "Tim & Checklist", severity: "SEDANG", count: 1, message: "Belum ada jamaah terdaftar", href: "/admin/booking" });
    }
    if (!tl) {
      blockers.push({ id: `${d.id}-tl`, category: "Tim & Checklist", severity: "TINGGI", count: 1, message: "Tour Leader belum ditetapkan", href: `/admin/keberangkatan/${d.id}` });
    }
    if (highIncidents.length > 0 || openIncidents.length > 0) {
      blockers.push({ id: `${d.id}-inc`, category: "Insiden", severity: highIncidents.length ? "TINGGI" : "SEDANG", count: openIncidents.length, message: `${openIncidents.length} insiden aktif (${highIncidents.length} tinggi)`, href: `/admin/insiden?departure=${d.id}` });
    }
    if (people.length > passportValidCount) {
      const gap = people.length - passportValidCount;
      blockers.push({ id: `${d.id}-psp`, category: "Paspor", severity: "TINGGI", count: gap, message: `${gap} jamaah paspor belum terverifikasi / < 180 hari`, href: `/admin/kepatuhan?departure=${d.id}` });
    }
    if (people.length > visaApprovedCount) {
      const gap = people.length - visaApprovedCount;
      blockers.push({ id: `${d.id}-visa`, category: "Visa", severity: "TINGGI", count: gap, message: `${gap} jamaah visa belum Disetujui`, href: `/admin/dokumen?departure=${d.id}` });
    }
    if (people.length > paidFullCount) {
      const gap = people.length - paidFullCount;
      blockers.push({ id: `${d.id}-pay`, category: "Pembayaran", severity: "SEDANG", count: gap, message: `${gap} jamaah masih memiliki sisa tagihan`, href: "/admin/pembayaran" });
    }
    if (docVerifyPendingCount > 0 || people.length > docCompleteCount) {
      const gap = Math.max(docVerifyPendingCount, people.length - docCompleteCount);
      blockers.push({ id: `${d.id}-doc`, category: "Dokumen", severity: "SEDANG", count: gap, message: `${gap} jamaah dokumen belum lengkap / menunggu review`, href: `/admin/dokumen?departure=${d.id}` });
    }
    if (people.length > roomAssignedCount) {
      const gap = people.length - roomAssignedCount;
      blockers.push({ id: `${d.id}-room`, category: "Kamar", severity: "SEDANG", count: gap, message: `${gap} jamaah belum lengkap kamar Makkah/Madinah`, href: `/admin/rooming?departure=${d.id}` });
    }
    if (people.length > busAssignedCount || vehicles.length === 0) {
      const gap = Math.max(1, people.length - busAssignedCount);
      blockers.push({ id: `${d.id}-bus`, category: "Transportasi", severity: "SEDANG", count: gap, message: vehicles.length === 0 ? "Belum ada armada terdaftar" : `${gap} jamaah belum dialokasikan ke armada bus`, href: `/admin/transportasi?departure=${d.id}` });
    }
    if (people.length > kitReadyCount) {
      const gap = people.length - kitReadyCount;
      blockers.push({ id: `${d.id}-kit`, category: "Perlengkapan", severity: "SEDANG", count: gap, message: `${gap} jamaah perlengkapan belum diserahkan lengkap`, href: "/admin/perlengkapan" });
    }
    if (openChecks.length > 0) {
      blockers.push({ id: `${d.id}-chk`, category: "Tim & Checklist", severity: "SEDANG", count: openChecks.length, message: `${openChecks.length} checklist tim belum ditandai (${openChecks.join(", ")})`, href: `/admin/keberangkatan/${d.id}` });
    }
  }

  const daysDelta = daysDeltaFrom(d.date, today);
  const priority: "PRIORITAS" | "PERHATIAN" | "SIAP" | "SELESAI" = d.status === "Selesai"
    ? "SELESAI"
    : blockers.some(b => b.severity === "TINGGI") || (daysDelta <= 7 && ready.percent < 100)
      ? "PRIORITAS"
      : blockers.length > 0
        ? "PERHATIAN"
        : "SIAP";

  return {
    id: d.id,
    departure: d,
    pkg,
    peopleCount: people.length,
    daysDelta,
    lifecycleLabel: departureLifecycleLabel(d, today),
    readiness: ready,
    tourLeader: tl,
    vehicles,
    busCapacity: vehicles.reduce((n, v) => n + v.capacity, 0),
    paidFullCount,
    passportValidCount,
    docCompleteCount,
    visaApprovedCount,
    roomAssignedCount,
    busAssignedCount,
    kitReadyCount,
    manasikAttendedCount,
    openChecks,
    sessionsCount: sessions.length,
    absentCount,
    openIncidentsCount: openIncidents.length,
    highIncidentsCount: highIncidents.length,
    blockers: blockers.sort((a, b) => (a.severity === b.severity ? b.count - a.count : a.severity === "TINGGI" ? -1 : 1)),
    priority,
  };
}

export function isSessionDueForAttendance(s: { scheduledAt: string; records: unknown[] }, today = DEMO_TODAY): boolean {
  return s.scheduledAt.slice(0, 10) <= today.slice(0, 10) || s.records.length > 0;
}

export function attendanceMonitorSummary(state: DemoState, today = DEMO_TODAY) {
  const sessions = state.attendanceSessions ?? [];
  let dueSessions = 0;
  let futureSessions = 0;
  let completedSessions = 0;
  let presentRecords = 0;
  let absentRecords = 0;
  let excusedRecords = 0;
  let unrecordedSlots = 0;
  let futureScheduledSlots = 0;
  let dueTotalSlots = 0;
  const uniqueJamaahPresent = new Set<string>();
  const uniqueJamaahAbsent = new Set<string>();
  const uniqueJamaahExcused = new Set<string>();
  const uniqueJamaahWithRecords = new Set<string>();

  for (const s of sessions) {
    const depMembers = members(state, s.departureId);
    const due = isSessionDueForAttendance(s, today);
    const seenInSession = new Set<string>();
    for (const r of s.records) {
      seenInSession.add(r.jamaahId);
      uniqueJamaahWithRecords.add(r.jamaahId);
      if (r.status === "PRESENT") {
        presentRecords += 1;
        uniqueJamaahPresent.add(r.jamaahId);
      } else if (r.status === "ABSENT") {
        absentRecords += 1;
        uniqueJamaahAbsent.add(r.jamaahId);
      } else if (r.status === "EXCUSED") {
        excusedRecords += 1;
        uniqueJamaahExcused.add(r.jamaahId);
      }
    }
    const missingInSession = depMembers.filter(j => !seenInSession.has(j.id)).length;
    if (due) {
      dueSessions += 1;
      dueTotalSlots += depMembers.length;
      unrecordedSlots += missingInSession;
      if (depMembers.length > 0 && missingInSession === 0) completedSessions += 1;
    } else {
      futureSessions += 1;
      futureScheduledSlots += missingInSession;
    }
  }

  return {
    totalSessions: sessions.length,
    dueSessions,
    futureSessions,
    completedSessions,
    totalRecords: presentRecords + absentRecords + excusedRecords,
    dueTotalSlots,
    presentRecords,
    absentRecords,
    excusedRecords,
    unrecordedSlots,
    futureScheduledSlots,
    uniqueJamaahCount: uniqueJamaahWithRecords.size,
    uniqueJamaahPresentCount: uniqueJamaahPresent.size,
    uniqueJamaahAbsentCount: uniqueJamaahAbsent.size,
    uniqueJamaahExcusedCount: uniqueJamaahExcused.size,
  };
}

export type ComplianceIssueKind = "PASPOR" | "DITOLAK" | "MENUNGGU_VERIFIKASI" | "DOKUMEN_KURANG" | "VISA" | "LENGKAP";

export type ComplianceRecord = {
  id: string;
  jamaah: Jamaah;
  bookingId: string;
  productType: "UMRAH" | "HAJJ_SPECIAL";
  departureId: string;
  departureDate: string;
  packageName: string;
  docPercent: number;
  verifiedCount: number;
  totalDocs: number;
  uploadedDocs: string[];
  rejectedDocs: string[];
  missingDocs: string[];
  passportValid: boolean;
  passportStatus: PassportStatusLabel;
  visaStatus: Jamaah["visa"];
  issueKind: ComplianceIssueKind;
  ownerHint: string;
  actionHref: string;
};

export function complianceAudit(state: DemoState, today = DEMO_TODAY) {
  const activeBookings = state.bookings.filter(b => b.status === "Aktif");
  const records: ComplianceRecord[] = [];

  for (const b of activeBookings) {
    const j = state.jamaah.find(item => item.id === b.jamaahId);
    if (!j) continue;
    const dep = b.departureId ? state.departures.find(d => d.id === b.departureId) : undefined;
    const pkg = b.productType === "HAJJ_SPECIAL"
      ? state.hajjPackages.find(p => p.id === b.hajjPackageId)
      : state.packages.find(p => p.id === dep?.packageId);

    const docEntries = Object.entries(j.documents);
    const uploadedDocs = docEntries.filter(([, st]) => st === "Diunggah").map(([k]) => k);
    const rejectedDocs = docEntries.filter(([, st]) => st === "Ditolak").map(([k]) => k);
    const missingDocs = docEntries.filter(([, st]) => st === "Belum ada").map(([k]) => k);
    const verifiedCount = docEntries.filter(([, st]) => st === "Terverifikasi").length;
    const refDate = dep?.date ?? today;
    const passportValid = validPassport(j, refDate);
    const passportStatus = passportRequirementStatus(j, refDate, today);

    let issueKind: ComplianceIssueKind = "LENGKAP";
    if (passportStatus === "Kedaluwarsa" || passportStatus === "Perlu perpanjangan") issueKind = "PASPOR";
    else if (rejectedDocs.length > 0) issueKind = "DITOLAK";
    else if (uploadedDocs.length > 0) issueKind = "MENUNGGU_VERIFIKASI";
    else if (missingDocs.length > 0) issueKind = "DOKUMEN_KURANG";
    else if (b.productType === "UMRAH" && j.visa !== "Disetujui") issueKind = "VISA";

    const ownerHint = issueKind === "MENUNGGU_VERIFIKASI" || issueKind === "VISA"
      ? "Tim Operasional (Verifikasi / Visa)"
      : issueKind === "LENGKAP"
        ? "Terpenuhi"
        : "Sales & Operasional (Tindak lanjut jamaah)";

    records.push({
      id: b.id,
      jamaah: j,
      bookingId: b.id,
      productType: b.productType,
      departureId: b.departureId,
      departureDate: dep?.date ?? "",
      packageName: pkg?.name ?? b.contractDescription ?? b.id,
      docPercent: documentPercent(j),
      verifiedCount,
      totalDocs: docEntries.length,
      uploadedDocs,
      rejectedDocs,
      missingDocs,
      passportValid,
      passportStatus,
      visaStatus: j.visa,
      issueKind,
      ownerHint,
      actionHref: `/admin/jamaah/${j.id}`,
    });
  }

  return {
    records,
    completeCount: records.filter(r => r.issueKind === "LENGKAP").length,
    passportIssueCount: records.filter(r => !r.passportValid).length,
    rejectedCount: records.filter(r => r.rejectedDocs.length > 0).length,
    pendingVerifyCount: records.filter(r => r.uploadedDocs.length > 0).length,
    missingDocsCount: records.filter(r => r.missingDocs.length > 0).length,
    visaPendingCount: records.filter(r => r.productType === "UMRAH" && r.visaStatus !== "Disetujui").length,
  };
}

export function executiveInsightsSummary(state: DemoState, from: string, to: string, today = DEMO_TODAY) {
  const inPeriod = (iso: string) => (!from || iso >= from) && (!to || iso <= to);
  const bookings = state.bookings.filter(b => b.status === "Aktif" && inPeriod(b.date));
  const verifiedPayments = state.payments.filter(p => p.status === "Terverifikasi" && inPeriod(p.date));
  const expenses = state.expenses.filter(e => inPeriod(e.date));
  const periodLedger = (state.commissionLedger ?? []).filter(e => inPeriod(e.earnedOn));

  const bookingValue = bookings.reduce((s, b) => s + b.total, 0);
  const verifiedCash = verifiedPayments.reduce((s, p) => s + p.amount, 0);
  const bookingOutstanding = bookings.reduce((s, b) => s + outstanding(state, b), 0);
  const actualExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  const ledgerSummary = summarizeLedgerEntries(periodLedger, state, today);
  const allLedgerSummary = summarizeLedgerEntries(state.commissionLedger ?? [], state, today);
  const approvedUnpaidPayouts = (state.payouts ?? [])
    .filter(p => p.status === "APPROVED" && inPeriod(p.approvedAt.slice(0, 10)))
    .reduce((s, p) => s + p.net, 0);
  const paidPayouts = (state.payouts ?? [])
    .filter(p => p.status === "PAID" && inPeriod(p.paidAt.slice(0, 10)))
    .reduce((s, p) => s + p.net, 0);
  const allActiveOutstanding = state.bookings
    .filter(b => b.status === "Aktif")
    .reduce((s, b) => s + outstanding(state, b), 0);

  const targets = costingTargets(state);
  const umrahTargetIds = new Set(state.departures.map(d => d.id));
  const departureRows = state.departures.map(d => {
    const depBookings = bookings.filter(b => b.departureId === d.id);
    const allDepActiveBookings = state.bookings.filter(b => b.departureId === d.id && b.status === "Aktif");
    const allDepBookingIds = new Set(state.bookings.filter(b => b.departureId === d.id).map(b => b.id));
    const revenue = depBookings.reduce((s, b) => s + b.total, 0);
    // Strict period receipt date basis: aggregate verified payments verified within [from, to] for this departure.
    const collected = verifiedPayments
      .filter(p => allDepBookingIds.has(p.bookingId))
      .reduce((s, p) => s + p.amount, 0);
    const depExp = expenses.filter(e => e.departureId === d.id).reduce((s, e) => s + e.amount, 0);
    const depCommNet = periodLedger.filter(e => allDepBookingIds.has(e.bookingId)).reduce((s, e) => s + e.amount, 0);

    const costing = latestCosting(state, d.id);
    let plannedCost = 0;
    let costingStatus = "Belum disusun";
    if (costing) {
      try {
        const calc = calculateCosting(costing);
        plannedCost = Number(calc.total / BigInt(100));
        costingStatus = costing.status === "Final" ? `Final v${costing.revision}` : `Draf v${costing.revision}`;
      } catch {
        costingStatus = "Belum lengkap";
      }
    }

    const ready = readiness(state, d.id);
    const openInc = (state.incidents ?? []).filter(i => i.departureId === d.id && i.status !== "RESOLVED").length;

    return {
      id: d.id,
      date: d.date,
      status: d.status,
      packageName: state.packages.find(p => p.id === d.packageId)?.name ?? d.packageId,
      booked: allDepActiveBookings.length,
      capacity: d.capacity,
      occupancyPct: Math.round((allDepActiveBookings.length / Math.max(1, d.capacity)) * 100),
      periodBookings: depBookings.length,
      revenue,
      collected,
      plannedCost,
      costingStatus,
      actualExpenses: depExp,
      accruedCommission: depCommNet,
      contractAfterRecordedCosts: revenue - depExp - Math.max(0, depCommNet),
      readinessPct: ready.percent,
      openIncidents: openInc,
    };
  });

  const plannedHppUmrah = targets
    .filter(t => umrahTargetIds.has(t.id))
    .reduce((s, t) => {
      const c = latestCosting(state, t.id);
      if (!c) return s;
      try { return s + Number(calculateCosting(c).total / BigInt(100)); } catch { return s; }
    }, 0);
  const totalPlannedHpp = targets.reduce((s, t) => {
    const c = latestCosting(state, t.id);
    if (!c) return s;
    try { return s + Number(calculateCosting(c).total / BigInt(100)); } catch { return s; }
  }, 0);

  const agentRows = state.agents.map(a => {
    const agBookings = bookings.filter(b => isBookingAttributedToAgent(state, b, a.id));
    const salesTotal = agBookings.reduce((s, b) => s + b.total, 0);
    const periodCommission = summarizeLedgerEntries(
      periodLedger.filter(e => e.agentId === a.id),
      state,
      today,
    ).netEarned;
    const summary = agentCommissionSummary(state, a.id, today);
    return {
      id: a.id,
      agent: a,
      bookingCount: agBookings.length,
      salesTotal,
      periodCommission,
      netCommission: summary.netEarned,
      paidCommission: summary.paid,
      payableCommission: summary.payable,
    };
  });

  const leadBreakdown = leadStages.map((stage: Lead["stage"]) => {
    const list = state.leads.filter(l => l.stage === stage);
    return { stage, count: list.length, converted: list.filter(l => Boolean(l.bookingId)).length };
  });

  const attendance = attendanceMonitorSummary(state, today);
  const comp = complianceAudit(state, today);
  const openIncidents = (state.incidents ?? []).filter(i => i.status !== "RESOLVED");
  const unassignedTlCount = state.departures.filter(d => d.status === "Persiapan" && !assignedTourLeaderUser(state, d.id)).length;
  const hajjVerifiedCash = verifiedPayments
    .filter(p => state.bookings.find(b => b.id === p.bookingId)?.productType === "HAJJ_SPECIAL")
    .reduce((s, p) => s + p.amount, 0);

  return {
    bookingCount: bookings.length,
    bookingValue,
    verifiedCash,
    hajjVerifiedCash,
    bookingOutstanding,
    allActiveOutstanding,
    actualExpenses,
    plannedHppUmrah,
    totalPlannedHpp,
    grossCommission: ledgerSummary.personalGross + ledgerSummary.overrideGross + ledgerSummary.bonusTotal,
    netCommission: ledgerSummary.netEarned,
    approvedUnpaidPayouts,
    paidPayouts,
    allLedgerReconciled: allLedgerSummary.reconciled,
    allLedgerNetEarned: allLedgerSummary.netEarned,
    contractAfterRecordedCosts: bookingValue - actualExpenses - Math.max(0, ledgerSummary.netEarned),
    departureRows,
    agentRows,
    leadBreakdown,
    leadTotal: state.leads.length,
    leadConverted: state.leads.filter(l => Boolean(l.bookingId)).length,
    dueFollowUps: state.leads.filter(l => !["Booking", "Won", "Lost"].includes(l.stage) && l.followUp <= today).length,
    openIncidentsCount: openIncidents.length,
    highIncidentsCount: openIncidents.filter(i => i.severity === "HIGH").length,
    attendanceAbsentCount: attendance.absentRecords,
    unassignedTlCount,
    complianceIssueCount: comp.records.length - comp.completeCount,
  };
}
