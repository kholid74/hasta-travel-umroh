import { packages as catalog } from "../packages";
import { company } from "../company";
import type {
  Agent,
  AttendanceSession,
  Booking,
  BroadcastMessage,
  DemoState,
  Incident,
  ItineraryProgress,
  Jamaah,
  Lead,
  TourLeaderAssignment,
} from "./types";
import { buildManasikAttendanceSessions, buildVehiclesFromState } from "@/lib/admin/field-operations";
import { initializeInventory, type InventoryState } from "./inventory";
import { createCostingSeed } from "./costing";
import { createHajjSeed, hajjCostItems } from "./hajj";
import { personaUsers } from "./roles";
import { createDefaultCareerRuleSet } from "./career";
import {
  approvePayout,
  cancelBooking,
  createDefaultCommissionPolicies,
  createDefaultRewardPrograms,
  derivedCommissionStatus,
  markPayoutPaid,
  preparePayout,
  reconcileCommissions,
} from "@/lib/admin/commissions";

export const DEMO_TODAY = "2026-10-02";
export const documentNames = ["KTP", "KK", "Paspor", "Foto", "Vaksin", "Buku nikah", "Akta kelahiran", "Asuransi"];
const names = ["Ahmad Fauzi", "Siti Rahmawati", "Budi Santoso", "Rina Amelia", "Hendra Wijaya", "Dewi Lestari", "Muhammad Ridwan", "Nur Aisyah", "Agus Setiawan", "Sri Wahyuni", "Hasan Basri", "Fitri Handayani", "Dedi Kurniawan", "Yuni Astuti", "Abdul Rahman", "Lina Marlina", "Bambang Sutrisno", "Ratna Puspita", "Fajar Hidayat", "Nadia Putri", "Eko Prasetyo", "Reni Wulandari", "Arif Maulana", "Maya Sari", "Yusuf Iskandar", "Anisa Fadilah", "Taufik Hidayat", "Endah Permatasari", "Imam Susanto", "Lilis Suryani", "Rizky Ramadhan", "Farida Hanum", "Wahyu Saputra", "Sulastri Ningsih", "Joko Wibowo", "Nuri Safitri", "Darmawan Hakim", "Indah Pertiwi", "Dimas Pratama", "Aminah Zahra", "Rudi Hartono", "Hesti Utami", "Fahmi Abdullah", "Siska Damayanti", "Haris Nugroho", "Nurlaila Hasanah", "Ilham Akbar", "Novi Kurniasih"];
const cities = ["Jakarta", "Bandung", "Bekasi", "Surabaya", "Depok", "Tangerang"];

export function newJamaah(id: string, name: string, phone: string, gender: Jamaah["gender"] = "Laki-laki"): Jamaah {
  return { id, name, phone, gender, email: "", city: "Jakarta", address: "", nik: "", birthPlace: "", birthDate: "", marital: "Menikah", blood: "Belum diketahui", emergency: "", passport: "", passportOffice: "", passportIssue: "", passportExpiry: "", documents: Object.fromEntries(documentNames.map(n => [n, "Belum ada"])), visa: "Belum diajukan", visaNumber: "", visaSubmitted: "", visaApproved: "", visaExpiry: "", visaNotes: "", agentId: "", family: "", equipment: [], bus: "" };
}
export function createSeed(): DemoState {
  const packages = catalog.map(p => {
    const { departures, ...product } = p;
    return { ...product, productType: "UMRAH" as const, status: departures.length ? "Terbit" as const : "Draft" as const };
  });
  const selected = [1, 10, 0, 2, 6, 4, 3, 5];
  const departures = selected.map((index, i) => {
    const p = catalog[index], d = p.departures[0];
    const date = i === 6 ? "2026-09-29" : i === 7 ? "2026-09-10" : d.date;
    const status = i === 6 ? ("Berangkat" as const) : i === 7 ? ("Selesai" as const) : ("Persiapan" as const);
    return {
      id: `UMR-${date.slice(2).replaceAll("-", "")}-${String.fromCharCode(65 + i)}`,
      packageId: p.id,
      date,
      capacity: i === 4 ? 25 : 45,
      airline: d.airline,
      flight: ["SV 817", "TK 57", "JT 110", "SV 823", "GA 980", "SV 819", "QR 957", "GA 982"][i],
      origin: "CGK",
      pnr: `HT${1026 + i}`,
      status,
      checks: {
        "Tiket pesawat": true,
        Hotel: true,
        Bus: i < 5 || i >= 6,
        "Tour leader": i === 0 || i >= 6,
        Muthawwif: true,
        Asuransi: true,
      },
    };
  });
  const agentTree = [
    { name: "Ahmad Hidayat", parentId: "", code: "HASTA-AH01", level: "Coordinator", levelId: "CL-3", joinedAt: "2026-01-15" },
    { name: "Fitria Ramadhani", parentId: "AGT-001", code: "HASTA-FR02", level: "Senior Agent", levelId: "CL-2", joinedAt: "2026-02-01" },
    { name: "H. Mansur Ali", parentId: "", code: "HASTA-MA03", level: "Agent", levelId: "CL-1", joinedAt: "2026-01-20" },
    { name: "Nina Herlina", parentId: "AGT-002", code: "HASTA-NH04", level: "Senior Agent", levelId: "CL-2", joinedAt: "2026-03-10" },
    { name: "Rizal Firmansyah", parentId: "AGT-002", code: "HASTA-RF05", level: "Agent", levelId: "CL-1", joinedAt: "2026-04-12" },
    { name: "Siti Khadijah", parentId: "AGT-003", code: "HASTA-SK06", level: "Coordinator", levelId: "CL-3", joinedAt: "2026-03-01" },
    { name: "Umar Faruq", parentId: "AGT-001", code: "HASTA-UF07", level: "Coordinator", levelId: "CL-3", joinedAt: "2026-02-20" },
    { name: "Yuliana Dewi", parentId: "AGT-003", code: "HASTA-YD08", level: "Senior Agent", levelId: "CL-2", joinedAt: "2026-03-15" },
    { name: "Samsul Arifin", parentId: "AGT-007", code: "HASTA-SA09", level: "Coordinator", levelId: "CL-3", joinedAt: "2026-05-05" },
    { name: "Laila Fitria", parentId: "AGT-008", code: "HASTA-LF10", level: "Senior Agent", levelId: "CL-2", joinedAt: "2026-04-25" },
  ];
  const agents: Agent[] = agentTree.map((item, i) => ({
    id: `AGT-${String(i + 1).padStart(3, "0")}`,
    name: item.name,
    phone: `08000000${String(i + 11).padStart(3, "0")}`,
    city: cities[i % 6],
    level: item.level,
    levelId: item.levelId,
    code: item.code,
    parentId: item.parentId,
    joinedAt: item.joinedAt,
    accountStatus: "ACTIVE" as const,
    commission: 1000000,
    status: i < 3 ? "Dibayar" as const : i < 6 ? "Disetujui" as const : "Menunggu" as const,
    email: `${item.name.toLowerCase().replace(/[^a-z]/g, "")}@mitra.example`,
  }));
  const uplinesFor = (agentId: string) => {
    const list: string[] = [];
    let cur = agents.find(a => a.id === agentId);
    while (cur && cur.parentId) {
      list.push(cur.parentId);
      cur = agents.find(a => a.id === cur?.parentId);
    }
    return list;
  };
  const jamaah: Jamaah[] = names.map((name, i) => ({ ...newJamaah(`JMH-${10281 + i}`, name, `08000000${100 + i}`, i % 2 ? "Perempuan" : "Laki-laki"), email: `${name.toLowerCase().replaceAll(" ", ".")}@example.com`, city: cities[i % 6], birthPlace: cities[(i + 1) % 6], passportOffice: cities[i % 6], visaSubmitted: "2026-09-20", visaApproved: i % 8 && i % 5 ? "2026-09-25" : "", visaExpiry: i % 8 && i % 5 ? "2026-12-25" : "", address: `Jl. Melati No. ${i + 12}, ${cities[i % 6]}`, nik: `DEMO-${10281 + i}`, birthDate: `${1968 + i % 28}-0${1 + i % 9}-${String(10 + i % 18)}`, emergency: `Keluarga ${name.split(" ")[0]} · 08000000000`, passport: i % 9 === 0 ? "" : `DEMO-A${1000000 + i}`, passportIssue: "2022-06-15", passportExpiry: i % 11 === 0 ? "2027-01-10" : "2032-06-15", documents: Object.fromEntries(documentNames.map((n, k) => [n, i % 9 === 0 && n === "Paspor" ? "Belum ada" : (i + k) % 13 === 0 ? "Diunggah" : (i + k) % 17 === 0 ? "Belum ada" : "Terverifikasi"])) as Jamaah["documents"], visa: i % 8 === 0 ? "Belum diajukan" as const : i % 5 === 0 ? "Diproses" as const : "Disetujui" as const, visaNumber: i % 8 && i % 5 ? `DEMO-V${24001 + i}` : "", agentId: agents[i % agents.length].id, family: i < 4 ? "Keluarga Fauzi" : "", equipment: i % 4 === 0 ? [] : ["Koper Besar", "Tas Paspor", "Seragam Batik"], bus: i < 12 || (i >= 16 && (i % 7) + 1 >= 6) ? "Bus 01" : "" }));
  const bookings: Booking[] = jamaah.map((j, i) => {
    const d = departures[i < 16 ? 0 : (i % 7) + 1];
    const p = packages.find(p => p.id === d.packageId)!;
    const agent = agents.find(a => a.id === j.agentId);
    const date = `2026-09-${String(1 + i % 28).padStart(2, "0")}`;
    return {
      id: `BK-${2026001 + i}`,
      productType: "UMRAH",
      jamaahId: j.id,
      departureId: d.id,
      roomType: "Quad" as const,
      total: p.price.quad,
      date,
      due: "2026-10-05",
      status: "Aktif" as const,
      attribution: {
        agentId: agent ? agent.id : "",
        source: "MIGRATED" as const,
        code: agent ? agent.code : "",
        attributedAt: date,
        attributedBy: "USR-2",
        lockedAt: date,
        uplineSnapshot: agent ? uplinesFor(agent.id) : [],
        levelSnapshot: agent ? agent.levelId : "",
      },
    };
  });
  const payments = bookings.flatMap((b, i) => [
    { id: `PAY-${i + 1}-DP`, bookingId: b.id, amount: 10000000, date: b.date, method: "Transfer bank", status: "Terverifikasi" as const },
    ...(i % 4 === 0 ? [] : [{ id: `PAY-${i + 1}-02`, bookingId: b.id, amount: b.total - 10000000, date: i % 2 ? "2026-10-01" : "2026-09-28", method: "Transfer bank", status: i % 7 === 0 ? "Menunggu" as const : "Terverifikasi" as const }]),
  ]);
  const leads: Lead[] = ["Salman Al Farisi", "Zahra Aulia", "Hana Syafira", "Rizwan Hakim", "Putri Maharani", "Fikri Ramadhan", "Raisa Annisa", "Naufal Irfan", "Dian Kartika", "Iqbal Maulana", "Suci Ramadhani", "Faisal Akbar", "Dina Oktaviani", "Rafi Abdullah", "Nabila Azmi", "Benny Saputra", "Husna Karim", "Asep Saefullah", "Intan Safira", "Teguh Santoso", "Winda Apriliyani", "Farhan Zaki", "Meutia Azzahra", "Lukman Hakim"].map((name, i) => {
    const source = ["Website", "WhatsApp", "Instagram", "Referral", "Agen", "Walk-in", "Meta Ads"][i % 7];
    const isAgent = source === "Agen" || source === "Referral";
    return {
      id: `LD-${301 + i}`,
      name,
      phone: `08000000${200 + i}`,
      packageId: departures[i % 8].packageId,
      source,
      sales: ["Rina Amelia", "Dimas Pratama", "Nadia Putri"][i % 3],
      stage: (["Lead Baru", "Dihubungi", "Follow Up", "Qualified", "Lost"] as const)[i % 5],
      lastContact: "2026-10-01",
      followUp: "2026-10-03",
      notes: ["Tertarik keberangkatan bersama keluarga. Meminta rincian hotel dan jadwal manasik."],
      agentId: isAgent ? "AGT-001" : "",
      referralCode: isAgent ? "HASTA-AH01" : "",
    };
  });
  const hajjPackages = createHajjSeed();
  const costingSeed = createCostingSeed(packages, departures);
  for (const p of hajjPackages) {
    const items = hajjCostItems(p.id);
    costingSeed.costTemplates.push({ packageId: p.id, assumptionDate: p.assumptionDate, items: structuredClone(items) });
    costingSeed.costings.push({ id: "HPP-" + p.id + "-1", productType: "HAJJ_SPECIAL", packageId: p.id, packageName: p.name, departureId: "", departureYear: p.departureYear, departureDate: p.departureDate, assumptionDate: p.assumptionDate, revision: 1, status: "Draft", payingCount: p.capacity, focCount: 0, sellingPrice: String(Number(p.sellingPrice) * Number(p.exchangeRate)), discountPerPerson: "0", notes: p.planningNotes, items });
  }
  for (const [i, name] of ["Salman Hakim Demo", "Aulia Safira Demo", "Rasyid Fikri Demo"].entries()) {
    const j = newJamaah("JMH-HAJ-" + (i + 1), name, "0800000090" + i);
    j.documents.KTP = "Terverifikasi";
    j.documents.KK = "Terverifikasi";
    if (i === 0) { j.documents.Paspor = "Terverifikasi"; j.documents.Foto = "Terverifikasi"; }
    jamaah.push(j);
    const agent = agents[i % agents.length];
    const b: Booking = {
      id: "BK-HAJ-" + (i + 1), productType: "HAJJ_SPECIAL", hajjPackageId: hajjPackages[0].id, jamaahId: j.id, departureId: "", roomType: "Quad", total: Number(hajjPackages[0].sellingPrice) * Number(hajjPackages[0].exchangeRate), date: DEMO_TODAY, due: "", status: "Aktif", hajjRegistration: i === 0 ? "Dikonfirmasi" : "Terdaftar", hajjPlanning: "Persiapan", priceAssumption: { currency: hajjPackages[0].currency, amount: hajjPackages[0].sellingPrice, exchangeRate: hajjPackages[0].exchangeRate, date: hajjPackages[0].assumptionDate },
      attribution: {
        agentId: agent.id,
        source: "MIGRATED",
        code: agent.code,
        attributedAt: DEMO_TODAY,
        attributedBy: "USR-2",
        lockedAt: DEMO_TODAY,
        uplineSnapshot: uplinesFor(agent.id),
        levelSnapshot: agent.levelId,
      },
    };
    bookings.push(b);
    payments.push({ id: "PAY-HAJ-" + (i + 1), bookingId: b.id, amount: 40000000, date: DEMO_TODAY, method: "Transfer bank", status: "Terverifikasi" });
  }
  const tourLeaderAssignments: TourLeaderAssignment[] = [
    { id: "TLA-1", departureId: departures[0].id, userId: "USR-6", role: "TOUR_LEADER", assignedAt: "2026-09-20T09:00:00Z", assignedBy: "USR-5", status: "ACTIVE" },
    { id: "TLA-2", departureId: departures[6].id, userId: "USR-6", role: "TOUR_LEADER", assignedAt: "2026-09-18T10:00:00Z", assignedBy: "USR-5", status: "ACTIVE" },
    { id: "TLA-3", departureId: departures[7].id, userId: "USR-6", role: "TOUR_LEADER", assignedAt: "2026-09-01T08:00:00Z", assignedBy: "USR-5", status: "ACTIVE" },
  ];
  const manasik = ["Manasik #1", "Manasik #2", "Technical Meeting", "Verifikasi Dokumen", "Airport Briefing"].map((name, i) => ({ id: `EVT-${i + 1}`, name, date: i === 0 ? "2026-09-26" : `2026-10-0${3 + i}`, time: "09:00", location: i === 4 ? "Terminal 3 Soekarno-Hatta" : "Aula Hasta Travel, Jakarta", speaker: "Ust. Abdullah Karim", departureId: departures[0].id, attendees: i === 0 ? jamaah.slice(0, 12).map(j => j.id) : [] }));
  const activeMembers = (depId: string) => bookings.filter(b => b.departureId === depId && b.status === "Aktif").map(b => jamaah.find(j => j.id === b.jamaahId)!);
  const dep6Members = activeMembers(departures[6].id);
  const dep7Members = activeMembers(departures[7].id);
  const vehicles = buildVehiclesFromState({ departures, bookings, jamaah });
  const attendanceSessions: AttendanceSession[] = [
    ...buildManasikAttendanceSessions({ manasik, departures, tourLeaderAssignments }),
    {
      id: "ATT-INPROG-BUS",
      departureId: departures[6].id,
      kind: "BUS_BOARDING",
      refId: "",
      title: "Keberangkatan Bus Madinah → Makkah",
      scheduledAt: "2026-10-02",
      takenBy: "USR-6",
      takenAt: "2026-10-02T07:30:00Z",
      records: dep6Members.map((j, idx) => ({
        jamaahId: j.id,
        status: idx === dep6Members.length - 1 ? "ABSENT" : idx === dep6Members.length - 2 ? "EXCUSED" : "PRESENT",
        note: idx === dep6Members.length - 1 ? "Menunggu di lobi hotel bersama pendamping" : idx === dep6Members.length - 2 ? "Izin ke klinik hotel" : "",
        at: "2026-10-02T07:30:00Z",
        actorId: "USR-6",
      })),
    },
    {
      id: "ATT-INPROG-AIR",
      departureId: departures[6].id,
      kind: "AIRPORT_CHECKIN",
      refId: "",
      title: "Check-in Bandara CGK Terminal 3",
      scheduledAt: "2026-09-29",
      takenBy: "USR-6",
      takenAt: "2026-09-29T06:00:00Z",
      records: dep6Members.map(j => ({ jamaahId: j.id, status: "PRESENT", note: "Lengkap di gate", at: "2026-09-29T06:00:00Z", actorId: "USR-6" })),
    },
    {
      id: "ATT-DONE-HOTEL",
      departureId: departures[7].id,
      kind: "HOTEL_CHECKIN",
      refId: "",
      title: "Check-in Hotel Makkah",
      scheduledAt: "2026-09-14",
      takenBy: "USR-6",
      takenAt: "2026-09-14T16:00:00Z",
      records: dep7Members.map(j => ({ jamaahId: j.id, status: "PRESENT", note: "", at: "2026-09-14T16:00:00Z", actorId: "USR-6" })),
    },
  ];
  const incidents: Incident[] = [
    {
      id: "INC-101",
      departureId: departures[6].id,
      reportedBy: "USR-6",
      reportedAt: "2026-10-01T14:20:00Z",
      category: "HEALTH",
      severity: "HIGH",
      jamaahIds: dep6Members[0] ? [dep6Members[0].id] : [],
      title: "Jamaah kelelahan setelah thawaf",
      description: "Membutuhkan kursi roda tambahan dan istirahat di kamar hotel sebelum agenda ziarah berikutnya.",
      status: "IN_PROGRESS",
      updates: [
        { at: "2026-10-01T14:20:00Z", actorId: "USR-6", note: "Laporan awal dikirim dari Masjidil Haram.", status: "OPEN" },
        { at: "2026-10-01T15:05:00Z", actorId: "USR-5", note: "Tim Operasional berkoordinasi dengan petugas hotel untuk kursi roda cadangan.", status: "IN_PROGRESS" },
      ],
    },
    {
      id: "INC-102",
      departureId: departures[0].id,
      reportedBy: "USR-6",
      reportedAt: "2026-10-02T08:10:00Z",
      category: "DOCUMENT",
      severity: "MEDIUM",
      jamaahIds: jamaah[9] ? [jamaah[9].id] : [],
      title: "Konfirmasi kecocokan nama tiket dan paspor",
      description: "Satu jamaah memiliki pembaruan ejaan dua suku kata paspor sebelum penerbitan boarding group.",
      status: "OPEN",
      updates: [
        { at: "2026-10-02T08:10:00Z", actorId: "USR-6", note: "Diteruskan ke Operasional untuk pengecekan PNR maskapai.", status: "OPEN" },
      ],
    },
    {
      id: "INC-103",
      departureId: departures[7].id,
      reportedBy: "USR-6",
      reportedAt: "2026-09-12T19:00:00Z",
      category: "LOST_ITEM",
      severity: "LOW",
      jamaahIds: dep7Members[0] ? [dep7Members[0].id] : [],
      title: "Tas paspor tertinggal di lobi hotel Madinah",
      description: "Tas tertinggal saat check-out menuju stasiun kereta.",
      status: "RESOLVED",
      updates: [
        { at: "2026-09-12T19:00:00Z", actorId: "USR-6", note: "Dilaporkan ke resepsionis hotel.", status: "OPEN" },
        { at: "2026-09-12T19:45:00Z", actorId: "USR-5", note: "Ditemukan oleh concierge hotel dan dikembalikan langsung kepada jamaah.", status: "RESOLVED" },
      ],
    },
  ];
  const itineraryProgress: ItineraryProgress[] = [
    { id: `${departures[6].id}-D1`, departureId: departures[6].id, day: 1, status: "SELESAI", updatedAt: "2026-09-29T21:00:00Z", updatedBy: "USR-6", jamaahUpdate: "Rombongan tiba dengan selamat.", internalNote: "Semua koper terdistribusi." },
    { id: `${departures[6].id}-D2`, departureId: departures[6].id, day: 2, status: "SELESAI", updatedAt: "2026-09-30T20:00:00Z", updatedBy: "USR-6", jamaahUpdate: "Ziarah dalam Masjid Nabawi terlaksana sesuai jadwal.", internalNote: "" },
    { id: `${departures[6].id}-D3`, departureId: departures[6].id, day: 3, status: "SELESAI", updatedAt: "2026-10-01T18:30:00Z", updatedBy: "USR-6", jamaahUpdate: "Persiapan ihram untuk bergeser ke Makkah.", internalNote: "1 jamaah memakai kursi roda pendampingan." },
    { id: `${departures[6].id}-D4`, departureId: departures[6].id, day: 4, status: "BERJALAN", updatedAt: "2026-10-02T08:00:00Z", updatedBy: "USR-6", jamaahUpdate: "Check-out menuju stasiun/bus sesuai titik kumpul lobi pukul 08:30.", internalNote: "Pantau presensi bus sebelum berangkat." },
    { id: `${departures[0].id}-D1`, departureId: departures[0].id, day: 1, status: "TERJADWAL", updatedAt: "2026-10-02T09:00:00Z", updatedBy: "USR-6", jamaahUpdate: "Titik kumpul Terminal 3 Soekarno-Hatta 4 jam sebelum keberangkatan.", internalNote: "Konfirmasi ulang pembagian ID Card." },
  ];
  const broadcasts: BroadcastMessage[] = [
    {
      id: "BC-101",
      title: "Titik kumpul & pemeriksaan paspor keberangkatan 7 Okt",
      body: "Assalamu'alaikum jamaah rombongan Oktober. Mohon hadir di Aula Terminal 3 CGK 4 jam sebelum terbang sambil membawa paspor asli, kartu vaksin, dan mengenakan seragam batik Hasta.",
      channel: "WhatsApp",
      audience: "DEPARTURE",
      departureId: departures[0].id,
      status: "PUBLISHED",
      date: DEMO_TODAY,
      createdBy: "USR-5",
      recipients: activeMembers(departures[0].id).length,
      targetJamaahIds: [],
    },
    {
      id: "BC-102",
      title: "Briefing operasional Tour Leader periode Oktober",
      body: "Pastikan seluruh sesi presensi bandara dan naik bus dicatat maksimal 30 menit setelah jadwal kumpul, serta laporkan setiap insiden kesehatan atau bagasi melalui portal lapangan.",
      channel: "WhatsApp",
      audience: "TOUR_LEADER",
      departureId: "",
      status: "PUBLISHED",
      date: DEMO_TODAY,
      createdBy: "USR-5",
      recipients: 1,
      targetJamaahIds: [],
    },
    {
      id: "BC-103",
      title: "Draft pengingat pelunasan internal",
      body: "Pesan konsep internal tim Finance dan Operasional — belum dipublikasikan ke portal.",
      channel: "WhatsApp",
      audience: "ALL_JAMAAH",
      departureId: "",
      status: "DRAFT",
      date: DEMO_TODAY,
      createdBy: "USR-5",
      recipients: bookings.filter(b => b.status === "Aktif").length,
      targetJamaahIds: [],
    },
  ];
  const state: Omit<DemoState, keyof InventoryState> & Pick<Parameters<typeof initializeInventory>[0], "inventory"> = {
    ...costingSeed, hajjPackages,
    packages, departures, jamaah, bookings, payments, leads, agents,
    careerRuleSets: [createDefaultCareerRuleSet()],
    careerSnapshots: [],
    agentHierarchyEvents: [],
    tourLeaderAssignments,
    vehicles,
    attendanceSessions,
    incidents,
    itineraryProgress,
    commissionPolicies: createDefaultCommissionPolicies(),
    commissionLedger: [],
    rewardPrograms: createDefaultRewardPrograms(),
    rewardAchievements: [],
    payouts: [],
    rooms: departures.flatMap(d => ["Makkah", "Madinah"].flatMap(hotel => Array.from({ length: 4 }, (_, i) => ({ id: `${d.id}-${hotel}-${i}`, departureId: d.id, hotel: hotel as "Makkah" | "Madinah", number: String(1201 + i), capacity: i < 2 ? 4 : i === 2 ? 3 : 2, gender: i % 2 ? "Perempuan" as const : "Laki-laki" as const, jamaahIds: bookings.filter(b => b.departureId === d.id).map(b => jamaah.find(j => j.id === b.jamaahId)!).filter(j => j.gender === (i % 2 ? "Perempuan" : "Laki-laki")).slice(i < 2 ? 0 : 3, i < 2 ? 3 : 4).map(j => j.id) })))),
    expenses: departures.flatMap((d, i) => ["Tiket pesawat", "Hotel", "Visa", "Transportasi", "Katering", "Pembimbing", "Handling", "Perlengkapan", "Marketing", "Lainnya"].map((category, k) => ({ id: `EXP-${i}-${k}`, departureId: d.id, category, vendor: [d.airline, "Al Haramain Hospitality", "Nusantara Visa Services", "Al Noor Transport"][k % 4], amount: [90000000, 45000000, 12000000, 8000000, 6500000, 4000000, 2000000, 4000000, 1500000, 1000000][k] * (i === 0 ? 1 : 0.25), date: "2026-09-28", status: k % 3 === 0 ? "Menunggu" as const : "Dibayar" as const }))),
    inventory: ["Koper Besar", "Koper Kabin", "Tas Paspor", "Kain Ihram", "Mukena", "Seragam Batik", "Buku Manasik", "ID Card", "Luggage Tag"].map((name, i) => ({ id: `ITM-${i + 1}`, name, stock: i === 6 ? 42 : 80 + i * 5, minimum: 25 })),
    manasik,
    activities: [{ id: "ACT-1", date: "2026-10-02T09:42:00+07:00", user: "Rina Amelia", module: "Dokumen", action: "Mengunggah paspor Rina Amelia" }, { id: "ACT-2", date: "2026-10-02T09:15:00+07:00", user: "Finance", module: "Pembayaran", action: "Memverifikasi pelunasan Siti Rahmawati" }, { id: "ACT-3", date: "2026-10-01T16:30:00+07:00", user: "Operations", module: "Keberangkatan", action: "Mengonfirmasi alokasi hotel rombongan Oktober" }],
    notifications: [{ id: "N-1", category: "Dokumen", title: "Paspor membutuhkan perhatian", text: "Periksa kelengkapan dan masa berlaku sebelum keberangkatan.", href: "/admin/dokumen", read: false }, { id: "N-2", category: "Pembayaran", title: "Pembayaran menunggu verifikasi", text: "Cocokkan bukti transfer dengan invoice jamaah.", href: "/admin/pembayaran", read: false }, { id: "N-3", category: "Keberangkatan", title: "Persiapan rombongan Oktober", text: "Tinjau kesiapan manifest, kamar, dan manasik.", href: "/admin/keberangkatan", read: false }, { id: "N-4", category: "Inventory", title: "Periksa stok buku manasik", text: "Pastikan perlengkapan cukup untuk seluruh jamaah aktif.", href: "/admin/perlengkapan", read: true }, { id: "N-5", category: "Visa", title: "Status visa diperbarui", text: "Visa yang disetujui tersedia di pusat dokumen.", href: "/admin/dokumen", read: true }, { id: "N-6", category: "Sistem", title: "Selamat datang di Hasta Workspace", text: "Jelajahi alur operasional melalui akun demo.", href: "/admin/dashboard", read: true }],
    cms: [
      { id: "CMS-1", kind: "artikel", title: "Persiapan Umrah Pertama: Panduan untuk Keluarga", category: "Panduan", body: "Mulai persiapan dengan memeriksa masa berlaku paspor, memilih tanggal keberangkatan, dan mengikuti manasik. Tim Hasta membantu Anda melengkapi setiap kebutuhan sebelum berangkat.", status: "Terbit", date: "2026-09-25" },
      { id: "CMS-2", kind: "artikel", title: "Memilih Hotel yang Nyaman untuk Jamaah Lansia", category: "Tips Umrah", body: "Perhatikan jarak berjalan kaki dan akses tanpa tangga saat memilih hotel.", status: "Draft", date: "2026-10-01" },
      { id: "CMS-3", kind: "testimoni", title: "Siti Rahmawati · Bekasi", category: "Umrah Reguler", body: "Persiapannya jelas dan pembimbing sangat membantu. Kami sekeluarga bisa fokus beribadah.", status: "Terbit", date: "2026-09-20" },
      { id: "CMS-4", kind: "testimoni", title: "Hendra Wijaya · Jakarta", category: "Umrah Keluarga", body: "Informasi hotel dan jadwal disampaikan dengan rinci sejak awal.", status: "Draft", date: "2026-09-28" },
      { id: "CMS-5", kind: "galeri", title: "Masjidil Haram", category: "Perjalanan Umrah", body: "King Eliot · CC BY-SA 4.0; kredit lengkap di content/photos.ts.", status: "Terbit", date: "2026-09-20", image: "/foto/masjidil-haram.jpg" },
      { id: "CMS-6", kind: "galeri", title: "Masjid Nabawi", category: "Madinah", body: "Meshari Alawfi · CC BY 4.0; kredit lengkap di content/photos.ts.", status: "Terbit", date: "2026-09-20", image: "/foto/masjid-nabawi.jpg" },
    ],
    users: [{ id: "USR-1", name: "Ahmad", email: "demo@hasta.example", role: "Super Admin", roleId: "SUPERADMIN", active: true }, { id: "USR-2", name: "Rina Amelia", email: "rina@hasta.example", role: "Sales", roleId: "SALES_CS", active: true }, { id: "USR-3", name: "Fajar Hidayat", email: "fajar@hasta.example", role: "Finance", roleId: "FINANCE", active: true }, ...personaUsers.map(u => ({ ...u }))],
    permissions: { Owner: ["Dashboard", "Jamaah", "Pembayaran", "Pengeluaran", "Laporan", "Edit Paket", "Kelola User"], "Super Admin": ["Dashboard", "Jamaah", "Pembayaran", "Pengeluaran", "Laporan", "Edit Paket", "Kelola User"], Operations: ["Dashboard", "Jamaah", "Edit Paket"], Finance: ["Dashboard", "Jamaah", "Pembayaran", "Pengeluaran", "Laporan"], Sales: ["Dashboard", "Jamaah"], "Document Officer": ["Dashboard", "Jamaah"], "Tour Leader": ["Dashboard", "Jamaah"] },
    settings: { name: company.name, license: company.licensePPIU, address: company.address.street, phone: "08000000000", email: "info@hasta.example", website: "https://hasta-travel-umroh.vercel.app", branches: "Jakarta, Bandung, Surabaya", bank: company.bank.name, account: company.bank.accountNumber, accountHolder: company.bank.accountHolder, color: "#f0a62b", notifications: "Aktif", documents: documentNames.join(", "), room: "Quad", duration: "9", session: "8 jam" }, broadcasts,
  };
  const SEED_TS = "2026-10-02T09:00:00.000Z";
  const demo: DemoState = { ...state, ...initializeInventory(state) };
  // Historical cancelled booking scenario on JMH-10327 (keeps all 51 active pilgrims/bookings intact)
  const histPkg = demo.packages.find(p => p.id === demo.departures[1].packageId)!;
  demo.bookings.push({
    id: "BK-2026049",
    productType: "UMRAH",
    jamaahId: "JMH-10327",
    departureId: demo.departures[1].id,
    roomType: "Quad",
    total: histPkg.price.quad,
    date: "2026-09-05",
    due: "2026-09-25",
    status: "Aktif",
    attribution: {
      agentId: "AGT-007",
      source: "MIGRATED",
      code: "HASTA-UF07",
      attributedAt: "2026-09-05",
      attributedBy: "USR-2",
      lockedAt: "2026-09-25",
      uplineSnapshot: uplinesFor("AGT-007"),
      levelSnapshot: "CL-3",
    },
  });
  demo.payments.push({
    id: "PAY-49-REV",
    bookingId: "BK-2026049",
    amount: histPkg.price.quad,
    date: "2026-09-25",
    method: "Transfer bank",
    status: "Terverifikasi",
  });
  reconcileCommissions(demo, "USR-1", SEED_TS);
  cancelBooking(demo, "BK-2026049", "USR-3", SEED_TS);
  const payableFor = (agentId: string) =>
    demo.commissionLedger.filter(
      e => e.agentId === agentId && e.amount > 0 && derivedCommissionStatus(e, demo, DEMO_TODAY) === "PAYABLE",
    );
  const agt1Payable = payableFor("AGT-001").slice(0, 2);
  if (agt1Payable.length > 0) {
    const po1 = preparePayout(demo, "AGT-001", agt1Payable.map(e => e.id), "September 2026", "USR-3", DEMO_TODAY, { id: "PO-SEED-1", timestamp: SEED_TS });
    approvePayout(demo, po1.id, "USR-4", DEMO_TODAY, SEED_TS);
    markPayoutPaid(demo, po1.id, "TRF-SIM-20260930-01", "USR-3", DEMO_TODAY, SEED_TS);
  }
  const agt3Payable = payableFor("AGT-003").slice(0, 1);
  if (agt3Payable.length > 0) {
    const po2 = preparePayout(demo, "AGT-003", agt3Payable.map(e => e.id), "Oktober 2026", "USR-3", DEMO_TODAY, { id: "PO-SEED-2", timestamp: SEED_TS });
    approvePayout(demo, po2.id, "USR-4", DEMO_TODAY, SEED_TS);
  }
  const agt2Payable = payableFor("AGT-002").slice(0, 1);
  if (agt2Payable.length > 0) {
    preparePayout(demo, "AGT-002", agt2Payable.map(e => e.id), "Oktober 2026", "USR-3", DEMO_TODAY, { id: "PO-SEED-3", timestamp: SEED_TS });
  }
  return demo;
}
