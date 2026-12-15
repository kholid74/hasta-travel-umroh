import type { DemoState, ProductType } from "@/content/admin/types";
import { productLabels } from "@/content/admin/types";
import { agentCommissionSummary, derivedCommissionStatus } from "./commissions";
import { dateLabel, financialBalance, members, packageForBooking } from "./model";
export { renderFinancialPDF } from "./financial-pdf";

export type DocumentKind = "invoice" | "receipt" | "statement";
export const documentTitles = {
  invoice: "Invoice",
  receipt: "Kuitansi Pembayaran",
  statement: "Statement of Account",
  payout_slip: "Slip Pencairan Komisi",
  commission_statement: "Laporan Komisi Mitra",
  package_brochure: "Brosur Paket Demo",
};
export const documentMoney = (n: bigint) => `Rp ${n.toLocaleString("id-ID")}`;
export function financialDocument(state: DemoState, bookingId: string, kind: DocumentKind, paymentId?: string, generated = new Date().toISOString()) {
  const b = state.bookings.find(b => b.id === bookingId);
  if (!b || b.status !== "Aktif") throw new Error("Dokumen tersedia hanya untuk booking aktif.");
  const j = state.jamaah.find(j => j.id === b.jamaahId), product = packageForBooking(state, b);
  if (!j || !product) throw new Error("Identitas atau asosiasi paket tidak lengkap.");
  const balance = financialBalance(state, b, true);
  const payment = state.payments.find(p => p.id === paymentId && p.bookingId === b.id);
  if (kind === "receipt" && (!payment || payment.status !== "Terverifikasi")) throw new Error("Kuitansi hanya tersedia untuk pembayaran terverifikasi yang belum dikembalikan.");
  const id = `DEMO-${{ invoice: "INV", receipt: "RCT", statement: "SOA" }[kind]}-${kind === "receipt" ? payment!.id : b.id}`;
  const identity = ["Hasta Travel | Penerbit demo fiktif", `Nomor: ${id}`, `Dibuat: ${dateLabel(generated)}`, `Jamaah: ${j.name}`, `Kontak: ${j.phone}`, `Booking: ${b.id}`, `Produk: ${productLabels[b.productType]}`, `Paket: ${b.contractDescription || product.name}`];
  if (!b.contractDescription) identity.push("Nama paket: metadata saat ini; arsip nama kontrak lama tidak tersedia.");
  const assumptions = b.priceAssumption ? [`Asumsi kontrak: ${b.priceAssumption.currency} ${b.priceAssumption.amount}; kurs IDR ${b.priceAssumption.exchangeRate} per ${dateLabel(b.priceAssumption.date)}. Nilai IDR mengikuti snapshot booking.`] : ["Mata uang kontrak: IDR. Tidak ada asumsi valuta asing tercatat."];
  const payments = balance.payments;
  const paymentLines = (p: typeof payments[number]) => [`${p.id} | ${documentMoney(BigInt(p.amount))} | ${p.method}`, `Tanggal transaksi: ${dateLabel(p.date)} | Verifikasi: ${p.verifiedAt ? dateLabel(p.verifiedAt) : "tanggal tidak tercatat"} | ${p.status}`, ...(p.reference ? [`Referensi pembayaran: ${p.reference}`] : [])];
  const historyLines = ["Riwayat Pembayaran", ...(balance.history.length ? balance.history.flatMap(paymentLines) : ["Belum ada pembayaran tercatat."])];
  const summary = [`Total Harga Paket: ${documentMoney(balance.contract)}`, `Total Pembayaran Terverifikasi: ${documentMoney(balance.collected)}`, `Sisa Tagihan: ${documentMoney(balance.balance)}`];
  const templates: Record<DocumentKind, string[]> = {
    invoice: [`Tanggal invoice: ${dateLabel(b.date)}`, ...(b.due ? [`Jatuh tempo: ${dateLabel(b.due)}`] : []), "RINCIAN TAGIHAN", `1 paket / 1 jamaah: ${documentMoney(balance.contract)}`],
    receipt: payment ? ["PEMBAYARAN DITERIMA - SIMULASI", ...paymentLines(payment), `Booking terkait: ${b.id}`, ...assumptions] : [],
    statement: [`Tanggal laporan: ${dateLabel(generated)}`, ...assumptions],
  };
  return { id, kind, title: documentTitles[kind], presentation: {
    customer: j.name, phone: j.phone, bookingId: b.id, product: productLabels[b.productType],
    description: b.contractDescription || product.name, legacyDescription: !b.contractDescription,
    issued: dateLabel(b.date), generated: dateLabel(generated), due: b.due ? dateLabel(b.due) : "",
    contract: balance.contract, collected: balance.collected, outstanding: balance.balance,
    status: balance.balance === BigInt(0) ? "Lunas" : balance.collected > BigInt(0) ? "Dibayar sebagian" : "Belum dibayar",
    payments: (kind === "receipt" ? [payment!] : payments).map(p => ({ id: p.id, amount: BigInt(p.amount), date: dateLabel(p.date), method: p.method, verified: p.verifiedAt ? dateLabel(p.verifiedAt) : "Tanggal tidak tercatat", reference: p.reference || "" })),
    history: balance.history.map(p => ({ id: p.id, amount: BigInt(p.amount), date: dateLabel(p.date), method: p.method, status: p.status, verified: p.verifiedAt ? dateLabel(p.verifiedAt) : "", reference: p.reference || "" })),
    assumptions: assumptions.join(" "),
    instructions: state.settings.bank && state.settings.account ? state.settings.bank + " / " + state.settings.account : "",
    bank: { name: state.settings.bank?.trim() || "", account: state.settings.account?.trim() || "", holder: state.settings.accountHolder?.trim() || "" },
  }, lines: [...identity, ...templates[kind], ...historyLines, ...summary, "DEMO - bukan faktur pajak atau bukti pembayaran riil. Tidak menyatakan kepatuhan pajak.", "Hanya pembayaran Terverifikasi mengurangi tagihan. Menunggu dan Dikembalikan tidak dihitung. Riwayat adalah snapshot saat penerbitan; periksa status terbaru di workspace."] };
}

function pdfAscii(value: string): string {
  return value.replaceAll("→", "->").replaceAll("—", "-").replaceAll("–", "-").replaceAll("·", "-").replaceAll("✓", "OK");
}

const payoutStatusText: Record<string, string> = {
  DRAFT: "Draf (Menunggu Owner)",
  APPROVED: "Disetujui (Siap Dibayar)",
  PAID: "Dibayar (Simulasi)",
  VOID: "Dibatalkan",
};

const ledgerStatusText: Record<string, string> = {
  PENDING_HOLD: "Masa tunggu",
  PAYABLE: "Siap bayar",
  IN_PAYOUT: "Dalam pencairan",
  PAID: "Dibayar",
  REVERSED: "Dibatalkan",
};

const ledgerTypeText: Record<string, string> = {
  PERSONAL: "Komisi Langsung",
  OVERRIDE: "Komisi Jaringan",
  BONUS: "Bonus Reward",
  REVERSAL: "Pembalikan",
  ADJUSTMENT: "Penyesuaian",
};

export function payoutSlipDocument(state: DemoState, payoutId: string, generated = new Date().toISOString()) {
  const payout = (state.payouts ?? []).find(p => p.id === payoutId);
  if (!payout || payout.status === "VOID") throw new Error("Slip pencairan hanya tersedia untuk pencairan aktif atau dibayar.");
  const agent = state.agents.find(a => a.id === payout.agentId);
  if (!agent) throw new Error("Identitas mitra pada payout tidak ditemukan.");
  const entries = (state.commissionLedger ?? []).filter(e => payout.entryIds.includes(e.id));
  const items = entries.map(e => ({
    id: e.id,
    bookingId: e.bookingId || "-",
    typeLabel: e.type === "OVERRIDE" ? `${ledgerTypeText[e.type]} T${e.tierDepth}` : (ledgerTypeText[e.type] ?? e.type),
    policyRef: e.policyId ? `${e.policyId} v${e.policyVersion}` : "Manual",
    earnedOn: dateLabel(e.earnedOn),
    amount: BigInt(e.amount),
    reason: pdfAscii(e.reason),
  }));
  const directTotal = entries.filter(e => e.type === "PERSONAL").reduce((n, e) => n + BigInt(e.amount), BigInt(0));
  const overrideTotal = entries.filter(e => e.type === "OVERRIDE").reduce((n, e) => n + BigInt(e.amount), BigInt(0));
  const adjustmentTotal = entries.filter(e => ["BONUS", "REVERSAL", "ADJUSTMENT"].includes(e.type)).reduce((n, e) => n + BigInt(e.amount), BigInt(0));

  return {
    id: `DEMO-PAY-${payout.id}`,
    kind: "payout_slip" as const,
    title: "Slip Pencairan Komisi",
    presentation: {
      customer: agent.name,
      phone: `${agent.code} - ${agent.phone}`,
      bookingId: payout.id,
      product: "Komisi Mitra",
      description: pdfAscii(`Pencairan Komisi Periode ${payout.periodLabel} (${agent.level})`),
      legacyDescription: false,
      issued: dateLabel(payout.preparedAt),
      generated: dateLabel(generated),
      due: payout.paidAt ? dateLabel(payout.paidAt) : "",
      status: payoutStatusText[payout.status] ?? payout.status,
      assumptions: pdfAscii(`Pencairan ${payout.id} - Periode ${payout.periodLabel}. Referensi simulasi: ${payout.reference || "Belum dicatat"}.`),
      instructions: "",
      payoutId: payout.id,
      agentId: agent.id,
      agentCode: agent.code,
      periodLabel: payout.periodLabel,
      reference: pdfAscii(payout.reference || "-"),
      paidAt: payout.paidAt ? dateLabel(payout.paidAt) : "Belum dibayar",
      gross: BigInt(payout.gross),
      deductions: BigInt(payout.deductions),
      net: BigInt(payout.net),
      directTotal,
      overrideTotal,
      adjustmentTotal,
      items,
    },
  };
}

export function commissionStatementDocument(state: DemoState, agentId: string, generated = new Date().toISOString()) {
  const agent = state.agents.find(a => a.id === agentId);
  if (!agent) throw new Error("Mitra tidak ditemukan.");
  const summary = agentCommissionSummary(state, agent.id);
  const items = summary.entries.map(e => ({
    id: e.id,
    bookingId: e.bookingId || "-",
    typeLabel: e.type === "OVERRIDE" ? `${ledgerTypeText[e.type]} T${e.tierDepth}` : (ledgerTypeText[e.type] ?? e.type),
    policyRef: e.policyId ? `${e.policyId} v${e.policyVersion}` : "Manual",
    earnedOn: dateLabel(e.earnedOn),
    statusLabel: ledgerStatusText[derivedCommissionStatus(e, state)] ?? derivedCommissionStatus(e, state),
    amount: BigInt(e.amount),
    reason: pdfAscii(e.reason),
  }));

  return {
    id: `DEMO-COM-${agent.id}`,
    kind: "commission_statement" as const,
    title: "Laporan Komisi Mitra",
    presentation: {
      customer: agent.name,
      phone: `${agent.code} - ${agent.phone}`,
      bookingId: agent.id,
      product: "Ringkasan Ledger Komisi",
      description: pdfAscii(`Laporan Akumulasi Komisi ${agent.name} (${agent.code} - ${agent.level})`),
      legacyDescription: false,
      issued: dateLabel(generated),
      generated: dateLabel(generated),
      due: "",
      status: `${items.length} entri tercatat`,
      assumptions: pdfAscii(`Total dihitung dari ledger komisi terverifikasi. Potensi booking belum lunas tidak dihitung sebagai komisi final.`),
      instructions: "",
      agentCode: agent.code,
      directTotal: BigInt(summary.personalGross),
      overrideTotal: BigInt(summary.overrideGross),
      bonusTotal: BigInt(summary.bonusTotal),
      adjustmentTotal: BigInt(summary.reversalsAndAdjustments),
      paidTotal: BigInt(summary.paid),
      payableTotal: BigInt(summary.payable + summary.inPayout),
      netTotal: BigInt(summary.netEarned),
      items,
    },
  };
}

export function packageBrochureDocument(
  state: DemoState,
  productType: ProductType,
  packageId: string,
  agentCode = "",
  generated = new Date().toISOString(),
) {
  const agent = agentCode ? state.agents.find(a => a.code === agentCode) : undefined;
  const agentNote = agent ? `Kontak Mitra Referensi: ${agent.name} (${agent.code})` : "Hubungi mitra resmi Hasta Travel untuk pendaftaran.";
  if (productType === "HAJJ_SPECIAL") {
    const h = state.hajjPackages.find(p => p.id === packageId);
    if (!h) throw new Error("Paket Haji Khusus tidak ditemukan.");
    return {
      id: `DEMO-BR-${h.id}`,
      kind: "package_brochure" as const,
      title: "Brosur Paket Demo",
      presentation: {
        customer: agent ? agent.name : "Calon Jamaah Hasta",
        phone: agent ? `${agent.code} - ${agent.phone}` : state.settings.phone || "08000000000",
        bookingId: h.id,
        product: "Haji Khusus",
        description: pdfAscii(h.name),
        legacyDescription: false,
        issued: dateLabel(generated),
        generated: dateLabel(generated),
        due: "",
        status: `Tahun ${h.departureYear} - Demo`,
        assumptions: pdfAscii(`${agentNote} Paket simulasi showcase: jadwal dan biaya mengikuti asumsi demonstrasi.`),
        instructions: "",
        pricingRows: [
          ["Harga indikatif", `${h.currency} ${Number(h.sellingPrice).toLocaleString("id-ID")}`, `Estimasi IDR ${Number(h.sellingPrice) * Number(h.exchangeRate) > 0 ? documentMoney(BigInt(Math.round(Number(h.sellingPrice) * Number(h.exchangeRate)))) : "-"}`],
          ["Kapasitas rencana", `${h.capacity} kursi`, h.status],
        ],
        scheduleRows: h.milestones.map(m => [pdfAscii(m.name), `${m.percent}%`, "Sesuai rencana"]),
        hotelSummary: pdfAscii(`Layanan mencakup: ${h.inclusions.join(", ")}.`),
      },
    };
  }
  const pkg = state.packages.find(p => p.id === packageId);
  if (!pkg) throw new Error("Paket Umrah tidak ditemukan.");
  const deps = state.departures.filter(d => d.packageId === pkg.id && d.status === "Persiapan");
  return {
    id: `DEMO-BR-${pkg.id}`,
    kind: "package_brochure" as const,
    title: "Brosur Paket Demo",
    presentation: {
      customer: agent ? agent.name : "Calon Jamaah Hasta",
      phone: agent ? `${agent.code} - ${agent.phone}` : state.settings.phone || "08000000000",
      bookingId: pkg.id,
      product: `Umrah ${pkg.duration} Hari`,
      description: pdfAscii(pkg.name),
      legacyDescription: false,
      issued: dateLabel(generated),
      generated: dateLabel(generated),
      due: "",
      status: pkg.status,
      assumptions: pdfAscii(`${agentNote} Brosur demonstrasi — harga, hotel, dan ketersediaan kursi mengikuti data simulasi showcase.`),
      instructions: "",
      pricingRows: [
        ["Kamar Quad (ber-4)", documentMoney(BigInt(pkg.price.quad)), "Per jamaah"],
        ["Kamar Triple (ber-3)", documentMoney(BigInt(pkg.price.triple)), "Per jamaah"],
        ["Kamar Double (ber-2)", documentMoney(BigInt(pkg.price.double)), "Per jamaah"],
      ],
      scheduleRows: deps.length
        ? deps.map(d => [dateLabel(d.date), `${d.airline} (${d.flight})`, `${Math.max(0, d.capacity - members(state, d.id).length)} / ${d.capacity} kursi`])
        : [["Jadwal berikutnya", "Konfirmasi tim Sales", "Terbuka"]],
      hotelSummary: pdfAscii(`Makkah: ${pkg.makkahHotel.name} (${pkg.makkahHotel.distanceMeters} m). Madinah: ${pkg.madinahHotel.name} (${pkg.madinahHotel.distanceMeters} m).`),
    },
  };
}
