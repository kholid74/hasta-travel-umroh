import type { Booking, DemoState, Jamaah, Room } from "@/content/admin/types";
import type { BookingAttribution } from "@/content/admin/career";
import { ancestorsOf } from "@/content/admin/career";
import { kitReady } from "./inventory";
import { validDate } from "./hajj";
import { DEMO_TODAY, newJamaah } from "@/content/admin/seed";
import { cancelBooking, reconcileCommissions } from "./commissions";
import { registerHajj } from "./hajj";
export { cancelBooking };

export const uid = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
export const dateLabel = (iso: string) => iso ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso.slice(0, 10) + "T00:00:00Z")) : "Belum diisi";
export const members = (s: DemoState, departureId: string) => s.bookings.filter(b => b.departureId === departureId && b.status === "Aktif").map(b => s.jamaah.find(j => j.id === b.jamaahId)!);
export const bookingFor = (s: DemoState, jamaahId: string) => s.bookings.find(b => b.jamaahId === jamaahId && b.status === "Aktif");
export const packageForBooking = (s: DemoState, b: Booking) => b.productType === "HAJJ_SPECIAL" ? s.hajjPackages.find(p => p.id === b.hajjPackageId) : s.packages.find(p => p.id === s.departures.find(d => d.id === b.departureId)?.packageId);
export const bookingHref = (b: Booking) => b.productType === "HAJJ_SPECIAL" ? `/admin/haji-khusus/${b.hajjPackageId}` : `/admin/keberangkatan/${b.departureId}`;
export function financialBalance(s: DemoState, b: Booking, strict = false) {
  const exact = (n: number) => { if (!Number.isSafeInteger(n) || n < 0) throw new Error("Nominal keuangan tidak valid."); return BigInt(n); };
  const contract = exact(b.total);
  const history = s.payments.filter(p => p.bookingId === b.id).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  history.forEach(p => exact(p.amount));
  const payments = history.filter(p => p.status === "Terverifikasi");
  const collected = payments.reduce((n, p) => n + exact(p.amount), BigInt(0));
  if (strict && (collected > contract || (b.status === "Batal" && collected > BigInt(0)))) throw new Error("Pembayaran tidak konsisten dengan kontrak. Tinjau transaksi sebelum menerbitkan dokumen.");
  return { contract, collected, balance: b.status === "Batal" ? BigInt(0) : contract - collected, payments, history };
}
export const paid = (s: DemoState, id: string) => { const b = s.bookings.find(b => b.id === id); return b ? Number(financialBalance(s, b).collected) : 0; };
export const outstanding = (s: DemoState, b: Booking) => Number(financialBalance(s, b).balance);
export function paymentStatus(s: DemoState, b: Booking) {
  if (b.status === "Batal") return "Batal";
  const amount = paid(s, b.id);
  if (amount >= b.total) return "Lunas";
  if (b.due && b.due < DEMO_TODAY) return "Jatuh tempo";
  if (b.productType === "HAJJ_SPECIAL") return amount === 0 ? "Belum bayar" : "Cicilan";
  return amount === 0 ? "Belum bayar" : amount <= 10000000 ? "DP" : "Cicilan";
}
export const documentPercent = (j: Jamaah) => Math.round(Object.values(j.documents).filter(s => s === "Terverifikasi").length / Object.keys(j.documents).length * 100);
export const validPassport = (j: Jamaah, departureDate: string) => Boolean(j.passport && j.passportExpiry && new Date(j.passportExpiry).getTime() - new Date(departureDate).getTime() > 180 * 86400000);

export type PassportStatusLabel = "Memenuhi persyaratan" | "Menunggu verifikasi" | "Perlu perpanjangan" | "Kedaluwarsa";

/** Distinguish missing/expired passports from valid passports that fail the 180-day departure margin. */
export function passportRequirementStatus(j: Jamaah, referenceDate: string, today = DEMO_TODAY): PassportStatusLabel {
  const ref = (referenceDate || today).slice(0, 10);
  const exp = j.passportExpiry ? j.passportExpiry.slice(0, 10) : "";
  if (!j.passport || !exp) return "Kedaluwarsa";
  if (exp <= today.slice(0, 10) || exp <= ref) return "Kedaluwarsa";
  if (new Date(`${exp}T00:00:00Z`).getTime() - new Date(`${ref}T00:00:00Z`).getTime() <= 180 * 86400000) {
    return "Perlu perpanjangan";
  }
  if (j.documents.Paspor !== "Terverifikasi") return "Menunggu verifikasi";
  return "Memenuhi persyaratan";
}

export function readiness(s: DemoState, departureId: string) {
  const d = s.departures.find(d => d.id === departureId)!;
  const people = members(s, departureId);
  const ratio = (fn: (j: Jamaah) => boolean) => people.length ? Math.round(people.filter(fn).length / people.length * 100) : 0;
  const depVehicles = (s.vehicles ?? []).filter(v => v.departureId === departureId);
  const busAllocatedPct = people.length
    ? ratio(j => depVehicles.length ? depVehicles.some(v => v.jamaahIds.includes(j.id)) : Boolean(j.bus))
    : (d.checks.Bus ? 100 : 0);
  const tlAssigned = (s.tourLeaderAssignments ?? []).some(a => a.departureId === departureId && a.status === "ACTIVE")
    || (!((s.tourLeaderAssignments ?? []).length) && Boolean(d.checks["Tour leader"]));
  const muthawwifAssigned = d.muthawwif !== undefined ? Boolean(d.muthawwif.trim()) : Boolean(d.checks.Muthawwif);

  const checks: Record<string, number> = {
    "Jamaah terkonfirmasi": people.length ? 100 : 0,
    Pembayaran: ratio(j => { const b = bookingFor(s, j.id); return Boolean(b && outstanding(s, b) === 0); }),
    Paspor: ratio(j => j.documents.Paspor === "Terverifikasi" && validPassport(j, d.date)),
    Visa: ratio(j => j.visa === "Disetujui"),
    Kamar: ratio(j => ["Makkah", "Madinah"].every(h => s.rooms.some(r => r.departureId === departureId && r.hotel === h && r.jamaahIds.includes(j.id)))),
    Manasik: ratio(j => s.manasik.some(e => e.departureId === departureId && e.attendees.includes(j.id))),
    Perlengkapan: ratio(j => { const b = bookingFor(s, j.id); return !!b && kitReady(s, b.id); }),
    "Tiket pesawat": d.checks["Tiket pesawat"] ? 100 : 0,
    Hotel: d.checks.Hotel ? 100 : 0,
    "Armada bus tersedia": d.checks.Bus ? 100 : 0,
    "Alokasi bus jamaah": busAllocatedPct,
    "Tour leader": tlAssigned ? 100 : 0,
    Muthawwif: muthawwifAssigned ? 100 : 0,
    Asuransi: d.checks.Asuransi ? 100 : 0,
  };
  return { checks, percent: Math.round(Object.values(checks).reduce((a, b) => a + b, 0) / Object.keys(checks).length) };
}
export function manifestReady(s: DemoState, j: Jamaah, departureId: string) {
  const d = s.departures.find(d => d.id === departureId)!;
  const b = bookingFor(s, j.id);
  return Boolean(j.nik && j.birthDate && documentPercent(j) === 100 && validPassport(j, d.date) && j.visa === "Disetujui" && b && outstanding(s, b) === 0 && d.checks["Tiket pesawat"]);
}
export function addBooking(
  s: DemoState,
  jamaahId: string,
  departureId: string,
  roomType: Booking["roomType"] = "Quad",
  attributionOverride?: Partial<BookingAttribution>,
) {
  const d = s.departures.find(d => d.id === departureId);
  const p = s.packages.find(p => p.id === d?.packageId);
  const j = s.jamaah.find(j => j.id === jamaahId);
  if (!d || !p || !j) throw new Error("Pilih jamaah dan keberangkatan yang valid.");
  if (p.status !== "Terbit" || d.status !== "Persiapan") throw new Error("Pendaftaran keberangkatan ini sudah ditutup.");
  if (bookingFor(s, jamaahId)) throw new Error("Jamaah sudah memiliki booking aktif.");
  if (members(s, departureId).length >= d.capacity) throw new Error("Kapasitas keberangkatan sudah penuh.");

  const agentId = attributionOverride?.agentId ?? j.agentId ?? "";
  const agent = agentId ? s.agents.find(a => a.id === agentId) : undefined;
  const attribution: BookingAttribution = {
    agentId,
    source: attributionOverride?.source ?? (agent ? "MANUAL" : "MANUAL"),
    code: attributionOverride?.code ?? agent?.code ?? "",
    attributedAt: attributionOverride?.attributedAt ?? DEMO_TODAY,
    attributedBy: attributionOverride?.attributedBy ?? "USR-2",
    lockedAt: "",
    uplineSnapshot: [],
    levelSnapshot: "",
  };

  const booking: Booking = {
    id: uid("BK"),
    contractDescription: p.name,
    productType: "UMRAH",
    jamaahId,
    departureId,
    roomType,
    total: p.price[roomType.toLowerCase() as "quad" | "triple" | "double"],
    date: DEMO_TODAY,
    due: d.date,
    status: "Aktif",
    attribution,
  };
  s.bookings.unshift(booking);
  return booking;
}
export function convertLead(s: DemoState, leadId: string, departureId: string) {
  const lead = s.leads.find(l => l.id === leadId);
  if (!lead || lead.bookingId) throw new Error("Lead tidak tersedia atau sudah menjadi booking.");
  const d = s.departures.find(d => d.id === departureId);
  if (!d || d.packageId !== lead.packageId) throw new Error("Pilih keberangkatan dari paket yang diminati.");
  const j = newJamaah(uid("JMH"), lead.name, lead.phone);
  if (lead.agentId) j.agentId = lead.agentId;
  s.jamaah.unshift(j);
  const b = addBooking(s, j.id, departureId, "Quad", lead.agentId ? {
    agentId: lead.agentId,
    source: lead.referralCode ? "REFERRAL_CODE" : "LEAD",
    code: lead.referralCode ?? "",
    attributedAt: DEMO_TODAY,
    attributedBy: s.users.find(u => u.name === lead.sales)?.id ?? "USR-2",
  } : undefined);
  lead.stage = "Booking";
  lead.bookingId = b.id;
  return b;
}
export function convertHajjLead(s: DemoState, leadId: string, gender: "Laki-laki" | "Perempuan" = "Laki-laki") {
  const lead = s.leads.find(l => l.id === leadId);
  if (!lead || lead.bookingId) throw new Error("Lead tidak tersedia atau sudah menjadi booking.");
  if (!s.hajjPackages.some(p => p.id === lead.packageId)) throw new Error("Lead bukan paket Haji Khusus.");
  const j = newJamaah(uid("JMH"), lead.name, lead.phone);
  j.gender = gender;
  if (lead.agentId) j.agentId = lead.agentId;
  s.jamaah.unshift(j);
  const b = registerHajj(s, lead.packageId, j.id);
  if (lead.agentId) {
    const agent = s.agents.find(a => a.id === lead.agentId);
    b.attribution = {
      agentId: lead.agentId,
      source: lead.referralCode ? "REFERRAL_CODE" : "LEAD",
      code: lead.referralCode ?? agent?.code ?? "",
      attributedAt: DEMO_TODAY,
      attributedBy: s.users.find(u => u.name === lead.sales)?.id ?? "USR-2",
      lockedAt: "",
      uplineSnapshot: [],
      levelSnapshot: "",
    };
  }
  lead.stage = "Booking";
  lead.bookingId = b.id;
  return b;
}
export function recordPayment(s: DemoState, bookingId: string, amount: number, method: string, date = DEMO_TODAY, reference = "") {
  const b = s.bookings.find(b => b.id === bookingId);
  if (!b || b.status !== "Aktif") throw new Error("Booking tidak aktif.");
  if (!validDate(date) || !method.trim() || method.length > 80 || reference.trim().length > 120) throw new Error("Tanggal, metode, atau referensi pembayaran tidak valid.");
  const balance = financialBalance(s, b);
  const pending = balance.history.filter(p => p.status === "Menunggu").reduce((n, p) => n + BigInt(p.amount), BigInt(0));
  if (!Number.isSafeInteger(amount) || amount <= 0 || BigInt(amount) > balance.balance - pending) throw new Error("Nominal harus lebih dari nol dan tidak melebihi sisa tagihan setelah pembayaran tertunda.");
  s.payments.unshift({ id: uid("PAY"), bookingId, amount, date, method, reference: reference.trim(), status: "Menunggu" });
}
export function verifyPayment(s: DemoState, id: string) {
  const p = s.payments.find(p => p.id === id);
  if (!p || p.status !== "Menunggu") throw new Error("Pembayaran sudah diproses.");
  const b = s.bookings.find(b => b.id === p.bookingId)!;
  if (b.status !== "Aktif" || p.amount > outstanding(s, b)) throw new Error("Pembayaran melebihi sisa tagihan atau booking dibatalkan.");
  p.status = "Terverifikasi";
  p.verifiedAt = new Date().toISOString();
  if (b.attribution?.agentId && !b.attribution.lockedAt) {
    const agent = s.agents.find(a => a.id === b.attribution!.agentId);
    b.attribution.lockedAt = p.date;
    b.attribution.levelSnapshot = agent?.levelId ?? "";
    b.attribution.uplineSnapshot = ancestorsOf(s, agent?.id ?? "");
  }
  if (Array.isArray(s.commissionPolicies) && s.commissionPolicies.length) {
    reconcileCommissions(s, "USR-3");
  }
  const lead = s.leads.find(l => l.bookingId === b.id);
  if (lead && outstanding(s, b) === 0) lead.stage = "Won";
}
export function assignRoom(s: DemoState, jamaahId: string, roomId: string) {
  const room = s.rooms.find(r => r.id === roomId);
  const j = s.jamaah.find(j => j.id === jamaahId);
  if (!room || !j || !members(s, room.departureId).some(p => p.id === j.id)) throw new Error("Jamaah bukan anggota keberangkatan ini.");
  if (room.jamaahIds.includes(j.id)) return;
  if (room.gender !== j.gender) throw new Error("Jenis kelamin jamaah tidak sesuai kamar.");
  if (room.jamaahIds.length >= room.capacity) throw new Error("Kamar sudah penuh.");
  s.rooms.filter(r => r.departureId === room.departureId && r.hotel === room.hotel).forEach(r => { r.jamaahIds = r.jamaahIds.filter(id => id !== j.id); });
  room.jamaahIds.push(j.id);
}
export function autoAssign(s: DemoState, departureId: string, hotel: Room["hotel"]) {
  for (const j of members(s, departureId)) {
    if (s.rooms.some(r => r.departureId === departureId && r.hotel === hotel && r.jamaahIds.includes(j.id))) continue;
    const room = s.rooms.find(r => r.departureId === departureId && r.hotel === hotel && r.gender === j.gender && r.jamaahIds.length < r.capacity);
    if (room) assignRoom(s, j.id, room.id);
  }
}
function addDaysIso(iso: string, days: number) {
  const base = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}
export function isBookingAttributedToAgent(s: DemoState, b: Booking, agentId: string) {
  if (!agentId) return false;
  if (b.attribution) return b.attribution.agentId === agentId;
  return s.jamaah.find(j => j.id === b.jamaahId)?.agentId === agentId;
}
export function agentBookings(s: DemoState, agentId: string) {
  return s.bookings.filter(b => b.status === "Aktif" && isBookingAttributedToAgent(s, b, agentId));
}
export function agentPilgrims(s: DemoState, agentId: string) {
  if (!agentId) return [];
  return s.jamaah.filter(j => {
    const bs = s.bookings.filter(b => b.jamaahId === j.id);
    if (bs.some(b => isBookingAttributedToAgent(s, b, agentId))) return true;
    if (bs.some(b => Boolean(b.attribution?.agentId))) return false;
    return j.agentId === agentId;
  });
}
export function submitAgentLead(
  s: DemoState,
  actorAgentId: string,
  targetAgentId: string,
  input: { name: string; phone: string; packageId: string; notes?: string },
) {
  if (!actorAgentId || actorAgentId !== targetAgentId) throw new Error("Mitra hanya dapat mendaftarkan prospek atas akun sendiri.");
  const agent = s.agents.find(a => a.id === targetAgentId);
  if (!agent || agent.accountStatus !== "ACTIVE") throw new Error("Akun mitra tidak aktif.");
  const name = input.name.trim();
  const phone = input.phone.trim();
  if (name.length < 3 || name.length > 100 || !/^[+\d\s-]{8,18}$/.test(phone)) {
    throw new Error("Isi nama minimal 3 karakter dan nomor telepon yang valid.");
  }
  const pkg = s.packages.find(p => p.id === input.packageId && p.status === "Terbit");
  const hajjPkg = !pkg ? s.hajjPackages.find(p => p.id === input.packageId && p.status === "Open") : undefined;
  const targetPkgId = pkg?.id ?? hajjPkg?.id ?? "";
  if (!targetPkgId) throw new Error("Pilih paket umrah atau haji khusus yang aktif.");
  const normalizedPhone = phone.replace(/\D/g, "");
  const duplicate = s.leads.some(
    l => l.agentId === agent.id && l.packageId === targetPkgId && l.phone.replace(/\D/g, "") === normalizedPhone && l.stage !== "Lost",
  );
  if (duplicate) throw new Error("Prospek dengan nomor dan paket yang sama sudah terdaftar dalam daftar Anda.");
  const assignee = s.users.find(u => u.roleId === "SALES_CS" && u.active)?.name
    ?? s.users.find(u => u.active)?.name
    ?? "Tim Sales & CS";
  const note = input.notes?.trim() ?? "";
  if (note.length > 400) throw new Error("Catatan maksimal 400 karakter.");
  const lead = {
    id: uid("LD"),
    name,
    phone,
    packageId: targetPkgId,
    source: "Agen",
    sales: assignee,
    stage: "Lead Baru" as const,
    lastContact: DEMO_TODAY,
    followUp: addDaysIso(DEMO_TODAY, 2),
    notes: note ? [note] : ["Didaftarkan melalui Portal Agen"],
    agentId: agent.id,
    referralCode: agent.code,
  };
  s.leads.unshift(lead);
  return lead;
}
export const PILGRIM_PAYMENT_METHODS = ["Transfer bank", "Virtual Account", "Setoran tunai"] as const;
export function submitPilgrimPaymentConfirmation(
  s: DemoState,
  actorPilgrimId: string,
  bookingId: string,
  input: { amount: number; method: string; date?: string; reference?: string; proofName?: string },
) {
  const b = s.bookings.find(item => item.id === bookingId);
  if (!b) throw new Error("Booking tidak ditemukan.");
  if (!actorPilgrimId || b.jamaahId !== actorPilgrimId) throw new Error("Anda hanya dapat mengirim konfirmasi untuk booking milik sendiri.");
  if (b.status !== "Aktif") throw new Error("Booking dibatalkan sehingga tidak dapat menerima pembayaran baru.");
  const method = input.method.trim();
  if (!PILGRIM_PAYMENT_METHODS.includes(method as (typeof PILGRIM_PAYMENT_METHODS)[number])) {
    throw new Error("Pilih metode pembayaran simulasi yang tersedia.");
  }
  const cleanRef = (input.reference ?? "").trim();
  const cleanProof = (input.proofName ?? "Bukti_Transfer_Simulasi.pdf").trim();
  if (cleanRef.length > 60 || cleanProof.length > 60) throw new Error("Referensi atau nama berkas simulasi terlalu panjang.");
  const duplicatePending = s.payments.some(
    p => p.bookingId === b.id && p.status === "Menunggu" && p.amount === input.amount && p.method === method,
  );
  if (duplicatePending) throw new Error("Konfirmasi dengan nominal dan metode yang sama sedang menunggu verifikasi.");
  if (cleanRef && s.payments.some(p => p.bookingId === b.id && p.status !== "Dikembalikan" && (p.reference ?? "").includes(cleanRef))) {
    throw new Error("Nomor referensi tersebut sudah pernah dikirimkan pada booking ini.");
  }
  const reference = cleanRef ? `Bukti simulasi (${cleanProof}) · ${cleanRef}` : `Bukti simulasi (${cleanProof})`;
  recordPayment(s, b.id, input.amount, method, input.date || DEMO_TODAY, reference.slice(0, 120));
  return s.payments[0];
}
export function submitPilgrimDocument(
  s: DemoState,
  actorPilgrimId: string,
  targetJamaahId: string,
  docName: string,
  sampleLabel: string,
) {
  if (!actorPilgrimId || actorPilgrimId !== targetJamaahId) throw new Error("Anda hanya dapat mengunggah dokumen milik sendiri.");
  const j = s.jamaah.find(item => item.id === targetJamaahId);
  if (!j || !(docName in j.documents)) throw new Error("Jenis dokumen tidak ditemukan.");
  if (j.documents[docName] === "Terverifikasi") throw new Error("Dokumen sudah terverifikasi dan tidak perlu diunggah ulang.");
  const cleanSample = sampleLabel.trim();
  if (!cleanSample || cleanSample.length > 120) throw new Error("Pilih contoh dokumen simulasi yang valid.");
  j.documents[docName] = "Diunggah";
}
