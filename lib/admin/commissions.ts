import type {
  Agent,
  Booking,
  CommissionBasis,
  CommissionLedgerEntry,
  CommissionPolicy,
  DerivedCommissionStatus,
  DemoState,
  Payout,
  RewardAchievement,
  RewardProgram,
} from "@/content/admin/types";
import { ancestorsOf, computeCareerProgress, DEFAULT_CAREER_LEVELS } from "@/content/admin/career";

const BUSINESS_DATE = "2026-10-02";

function addDaysIso(iso: string, days: number): string {
  const base = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function nowStamp(date = BUSINESS_DATE): string {
  return `${date}T${new Date().toISOString().slice(11)}`;
}

function makeUid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export function levelRankOf(state: Pick<DemoState, "careerRuleSets">, levelId: string): number {
  const levels = state.careerRuleSets?.[0]?.levels ?? DEFAULT_CAREER_LEVELS;
  return levels.find(l => l.id === levelId)?.rank ?? 1;
}

export function bookingAttributedAgentId(s: Pick<DemoState, "jamaah">, b: Booking): string {
  if (b.attribution) return b.attribution.agentId;
  return s.jamaah.find(j => j.id === b.jamaahId)?.agentId ?? "";
}

export function bookingVerifiedPaid(s: Pick<DemoState, "payments">, bookingId: string): number {
  return s.payments
    .filter(p => p.bookingId === bookingId && p.status === "Terverifikasi")
    .reduce((sum, p) => sum + p.amount, 0);
}

export function createDefaultCommissionPolicies(): CommissionPolicy[] {
  return [
    {
      id: "POL-UMRAH-2026",
      version: 1,
      name: "Kebijakan Komisi Umrah 2026",
      status: "ACTIVE",
      effectiveFrom: "2026-01-01",
      effectiveTo: "",
      scope: { productTypes: ["UMRAH"], packageIds: [] },
      trigger: "FULLY_PAID",
      personal: { kind: "FLAT_PER_PILGRIM", amount: 1000000, basisPoints: 0, cap: 0 },
      personalByLevel: [],
      useAgentFlatOverride: true,
      overrides: [
        { depth: 1, basis: { kind: "FLAT_PER_PILGRIM", amount: 250000, basisPoints: 0, cap: 0 }, minLevelRank: 1 },
        { depth: 2, basis: { kind: "FLAT_PER_PILGRIM", amount: 100000, basisPoints: 0, cap: 0 }, minLevelRank: 3 },
      ],
      holdDays: 3,
      clawback: "NET_AGAINST_FUTURE",
      notes: "Contoh konfigurasi demo — komisi langsung & override jaringan saat booking Umrah lunas.",
    },
    {
      id: "POL-HAJJ-2026",
      version: 1,
      name: "Kebijakan Komisi Haji Khusus 2026",
      status: "ACTIVE",
      effectiveFrom: "2026-01-01",
      effectiveTo: "",
      scope: { productTypes: ["HAJJ_SPECIAL"], packageIds: [] },
      trigger: "FIRST_PAYMENT_VERIFIED",
      personal: { kind: "PERCENT_OF_CONTRACT", amount: 0, basisPoints: 100, cap: 5000000 },
      personalByLevel: [],
      useAgentFlatOverride: false,
      overrides: [],
      holdDays: 0,
      clawback: "NET_AGAINST_FUTURE",
      notes: "Contoh konfigurasi demo — 1,00% dari kontrak (batas Rp 5.000.000) saat setoran awal terverifikasi.",
    },
  ];
}

export function createDefaultRewardPrograms(): RewardProgram[] {
  return [
    {
      id: "RWD-Q4-PERSONAL",
      name: "Bonus 3 Jamaah Lunas Kuartal",
      status: "ACTIVE",
      period: "QUARTER",
      periodId: "2026-Q4",
      metric: "PERSONAL_PILGRIMS",
      threshold: 3,
      eligibleLevelIds: [],
      reward: {
        kind: "CASH",
        amount: 2500000,
        description: "Bonus tunai pencapaian 3 jamaah pribadi lunas dalam 1 kuartal",
        estimatedValue: 2500000,
      },
      oncePerAgent: true,
      basedOn: "LOCKED_SNAPSHOT",
      notes: "Contoh program reward demo — dicairkan sebagai entri BONUS setelah snapshot kuartal dikunci dan disetujui Owner.",
    },
    {
      id: "RWD-YEAR-TEAM",
      name: "Apresiasi 6 Jamaah Tim",
      status: "ACTIVE",
      period: "YEAR",
      periodId: "2026-Q4",
      metric: "TEAM_PILGRIMS",
      threshold: 6,
      eligibleLevelIds: ["CL-2", "CL-3", "CL-4"],
      reward: {
        kind: "NON_CASH",
        amount: 0,
        description: "1 Kursi Umrah Apresiasi Mitra (simulasi)",
        estimatedValue: 29900000,
      },
      oncePerAgent: true,
      basedOn: "LOCKED_SNAPSHOT",
      notes: "Contoh apresiasi non-tunai demo berdasarkan snapshot kinerja tim terkunci.",
    },
  ];
}

export function formatBasisLabel(basis: CommissionBasis): string {
  if (basis.kind === "PERCENT_OF_CONTRACT") {
    const pct = (basis.basisPoints / 100).toFixed(2).replace(/\.00$/, "");
    const capText = basis.cap > 0 ? ` (maks Rp ${basis.cap.toLocaleString("id-ID")})` : "";
    return `${pct}% kontrak${capText}`;
  }
  return `Rp ${basis.amount.toLocaleString("id-ID")} / jamaah`;
}

export function computeBasisAmount(
  basis: CommissionBasis,
  contractAmount: number,
  agentFlatOverride?: number,
): number {
  if (basis.kind === "PERCENT_OF_CONTRACT") {
    const raw = Math.round((contractAmount * basis.basisPoints) / 10000);
    return basis.cap > 0 ? Math.min(raw, basis.cap) : raw;
  }
  return agentFlatOverride !== undefined && Number.isSafeInteger(agentFlatOverride) && agentFlatOverride > 0
    ? agentFlatOverride
    : basis.amount;
}

export function previewPolicyCalculation(
  policy: CommissionPolicy,
  contractAmount: number,
  agent?: Pick<Agent, "levelId" | "commission">,
): { personal: number; overrides: { depth: number; amount: number; minLevelRank: number }[]; totalPotential: number } {
  const levelRule = agent ? policy.personalByLevel.find(r => r.levelId === agent.levelId)?.basis : undefined;
  const baseBasis = levelRule ?? policy.personal;
  const flatOverride = policy.useAgentFlatOverride && !levelRule && agent?.commission ? agent.commission : undefined;
  const personal = computeBasisAmount(baseBasis, contractAmount, flatOverride);
  const overrides = policy.overrides.map(t => ({
    depth: t.depth,
    minLevelRank: t.minLevelRank,
    amount: computeBasisAmount(t.basis, contractAmount),
  }));
  return {
    personal,
    overrides,
    totalPotential: personal + overrides.reduce((sum, o) => sum + o.amount, 0),
  };
}

function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  const endA = aEnd || "9999-12-31";
  const endB = bEnd || "9999-12-31";
  return aStart <= endB && bStart <= endA;
}

function packagesOverlap(a: string[], b: string[]): boolean {
  if (!a.length || !b.length) return true;
  return a.some(id => b.includes(id));
}

export function validateCommissionPolicy(
  policy: CommissionPolicy,
  existingPolicies: CommissionPolicy[] = [],
): void {
  if (!policy.name.trim() || policy.name.trim().length < 3) {
    throw new Error("Nama kebijakan komisi minimal 3 karakter.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(policy.effectiveFrom)) {
    throw new Error("Tanggal mulai berlaku tidak valid.");
  }
  if (policy.effectiveTo && (!/^\d{4}-\d{2}-\d{2}$/.test(policy.effectiveTo) || policy.effectiveTo < policy.effectiveFrom)) {
    throw new Error("Tanggal berakhir tidak boleh lebih awal dari tanggal mulai berlaku.");
  }
  if (!policy.scope.productTypes.length) {
    throw new Error("Pilih minimal satu kategori produk (Umrah atau Haji Khusus).");
  }
  if (!Number.isSafeInteger(policy.holdDays) || policy.holdDays < 0 || policy.holdDays > 90) {
    throw new Error("Masa tunggu (hold days) harus antara 0 hingga 90 hari.");
  }
  const validateBasis = (basis: CommissionBasis, label: string) => {
    if (basis.kind === "FLAT_PER_PILGRIM") {
      if (!Number.isSafeInteger(basis.amount) || basis.amount < 0) throw new Error(`Nominal ${label} tidak valid.`);
    } else {
      if (!Number.isSafeInteger(basis.basisPoints) || basis.basisPoints <= 0 || basis.basisPoints > 5000) {
        throw new Error(`Persentase ${label} harus antara 0,01% hingga 50%.`);
      }
      if (!Number.isSafeInteger(basis.cap) || basis.cap < 0) throw new Error(`Batas maksimum ${label} tidak valid.`);
    }
  };
  validateBasis(policy.personal, "komisi langsung");
  const seenDepths = new Set<number>();
  for (const tier of policy.overrides) {
    if (!Number.isSafeInteger(tier.depth) || tier.depth < 1 || tier.depth > 3 || seenDepths.has(tier.depth)) {
      throw new Error("Tingkat override jaringan harus unik dan maksimal 3 tingkat (depth 1–3).");
    }
    seenDepths.add(tier.depth);
    validateBasis(tier.basis, `override tingkat ${tier.depth}`);
  }
  if (policy.status === "ACTIVE") {
    const conflict = existingPolicies.find(other =>
      other.id !== policy.id
      && other.status === "ACTIVE"
      && other.scope.productTypes.some(pt => policy.scope.productTypes.includes(pt))
      && packagesOverlap(other.scope.packageIds, policy.scope.packageIds)
      && rangesOverlap(other.effectiveFrom, other.effectiveTo, policy.effectiveFrom, policy.effectiveTo),
    );
    if (conflict) {
      throw new Error(`Kebijakan aktif bentrok periode & cakupan dengan "${conflict.name}" (${conflict.id}). Nonaktifkan atau batasi tanggal efektifnya terlebih dahulu.`);
    }
  }
}

/** Save or create a policy; increments version cleanly so historical ledger snapshots retain prior policyVersion. */
export function saveCommissionPolicy(state: DemoState, input: CommissionPolicy): CommissionPolicy {
  state.commissionPolicies ??= [];
  const clean: CommissionPolicy = {
    ...structuredClone(input),
    id: input.id.trim() || makeUid("POL"),
    name: input.name.trim(),
    notes: input.notes.trim(),
  };
  const existingIdx = state.commissionPolicies.findIndex(p => p.id === clean.id);
  if (existingIdx >= 0) {
    const existing = state.commissionPolicies[existingIdx];
    const usedInLedger = (state.commissionLedger ?? []).some(e => e.policyId === existing.id && e.policyVersion === existing.version);
    clean.version = usedInLedger ? existing.version + 1 : existing.version;
  } else {
    clean.version = Math.max(1, clean.version || 1);
  }
  validateCommissionPolicy(clean, state.commissionPolicies);
  if (existingIdx >= 0) state.commissionPolicies[existingIdx] = clean;
  else state.commissionPolicies.unshift(clean);
  return clean;
}

export function retireCommissionPolicy(state: DemoState, policyId: string): void {
  const pol = (state.commissionPolicies ?? []).find(p => p.id === policyId);
  if (!pol) throw new Error("Kebijakan komisi tidak ditemukan.");
  pol.status = "RETIRED";
}

function bookingPackageId(state: DemoState, b: Booking): string {
  if (b.productType === "HAJJ_SPECIAL") return b.hajjPackageId ?? "";
  return state.departures.find(d => d.id === b.departureId)?.packageId ?? "";
}

export function policyForBooking(
  state: DemoState,
  b: Booking,
  referenceDate: string,
): CommissionPolicy | undefined {
  const pkgId = bookingPackageId(state, b);
  const candidates = (state.commissionPolicies ?? []).filter(p =>
    p.status === "ACTIVE"
    && p.scope.productTypes.includes(b.productType)
    && (!p.scope.packageIds.length || (pkgId && p.scope.packageIds.includes(pkgId)))
    && p.effectiveFrom <= referenceDate
    && (!p.effectiveTo || referenceDate <= p.effectiveTo),
  );
  return candidates.sort((a, bPolicy) => (bPolicy.scope.packageIds.length - a.scope.packageIds.length))[0];
}

export function bookingQualificationForPolicy(
  state: DemoState,
  b: Booking,
  trigger: CommissionPolicy["trigger"],
): { qualified: boolean; date: string; summary: string } {
  if (b.status !== "Aktif") return { qualified: false, date: "", summary: "Booking dibatalkan" };
  const verified = state.payments
    .filter(p => p.bookingId === b.id && p.status === "Terverifikasi")
    .sort((x, y) => x.date.localeCompare(y.date));
  if (trigger === "FIRST_PAYMENT_VERIFIED") {
    if (!verified.length) return { qualified: false, date: "", summary: "Menunggu pembayaran pertama terverifikasi Finance" };
    return { qualified: true, date: verified[0].date, summary: "Pembayaran pertama terverifikasi" };
  }
  if (trigger === "FULLY_PAID") {
    const paidSum = verified.reduce((n, p) => n + p.amount, 0);
    if (paidSum < b.total) {
      const hasPending = state.payments.some(p => p.bookingId === b.id && p.status === "Menunggu");
      return {
        qualified: false,
        date: "",
        summary: hasPending ? "Menunggu verifikasi Finance untuk pelunasan" : "Belum lunas (menunggu pelunasan jamaah)",
      };
    }
    return { qualified: true, date: verified[verified.length - 1]?.date || b.date, summary: "Lunas terverifikasi" };
  }
  const dep = state.departures.find(d => d.id === b.departureId);
  if (!dep || !["Berangkat", "Selesai"].includes(dep.status)) {
    return { qualified: false, date: "", summary: "Menunggu rombongan berangkat" };
  }
  return { qualified: true, date: dep.date, summary: `Keberangkatan ${dep.status}` };
}

/** Generate missing idempotent commission ledger entries from current qualifying bookings. */
export function reconcileCommissions(
  state: DemoState,
  actorId = "USR-1",
  fixedTimestamp?: string,
): CommissionLedgerEntry[] {
  state.commissionLedger ??= [];
  state.commissionPolicies ??= createDefaultCommissionPolicies();
  const created: CommissionLedgerEntry[] = [];

  for (const b of state.bookings) {
    if (b.status !== "Aktif") continue;
    const agentId = bookingAttributedAgentId(state, b);
    if (!agentId) continue;
    const agent = state.agents.find(a => a.id === agentId);
    if (!agent || agent.accountStatus !== "ACTIVE") continue;

    // Pick candidate active policies matching productType & package to evaluate trigger date accurately.
    const pkgId = bookingPackageId(state, b);
    const activePolicies = state.commissionPolicies.filter(p =>
      p.status === "ACTIVE"
      && p.scope.productTypes.includes(b.productType)
      && (!p.scope.packageIds.length || (pkgId && p.scope.packageIds.includes(pkgId))),
    );
    const preferredPolicy = activePolicies.sort((a, bPol) => bPol.scope.packageIds.length - a.scope.packageIds.length)[0];
    if (!preferredPolicy) continue;

    const qual = bookingQualificationForPolicy(state, b, preferredPolicy.trigger);
    if (!qual.qualified) continue;
    const policy = policyForBooking(state, b, qual.date);
    if (!policy) continue;

    const alreadyHasPersonal = state.commissionLedger.some(e =>
      e.bookingId === b.id
      && e.type === "PERSONAL"
      && !state.commissionLedger.some(r => r.reversalOf === e.id),
    );

    const agentLevelId = b.attribution?.levelSnapshot || agent.levelId || "CL-1";
    const payableFrom = addDaysIso(qual.date, policy.holdDays);

    if (!alreadyHasPersonal) {
      const levelRule = policy.personalByLevel.find(r => r.levelId === agentLevelId)?.basis;
      const basis = levelRule ?? policy.personal;
      const flatOverride = policy.useAgentFlatOverride && !levelRule && agent.commission > 0 ? agent.commission : undefined;
      const amount = computeBasisAmount(basis, b.total, flatOverride);
      const key = `PERSONAL:${b.id}:${policy.id}@${policy.version}`;
      if (amount > 0 && !state.commissionLedger.some(e => e.key === key)) {
        const entry: CommissionLedgerEntry = {
          id: `COM-P-${b.id}-${policy.id}-v${policy.version}`,
          key,
          agentId: agent.id,
          type: "PERSONAL",
          amount,
          bookingId: b.id,
          rewardAchievementId: "",
          reversalOf: "",
          policyId: policy.id,
          policyVersion: policy.version,
          tierDepth: 0,
          basisSnapshot: {
            contractAmount: b.total,
            basisKind: basis.kind,
            basisValue: basis.kind === "PERCENT_OF_CONTRACT" ? basis.basisPoints : amount,
            cap: basis.cap,
            agentLevelId,
            trigger: policy.trigger,
            triggerDate: qual.date,
          },
          earnedOn: qual.date,
          payableFrom,
          reason: `Komisi langsung ${b.id} (${qual.summary})`,
          createdAt: fixedTimestamp ?? nowStamp(qual.date),
          createdBy: actorId,
          payoutId: "",
        };
        state.commissionLedger.push(entry);
        created.push(entry);
      }
    }

    const uplines = (b.attribution?.lockedAt && b.attribution.uplineSnapshot.length > 0)
      ? b.attribution.uplineSnapshot
      : ancestorsOf(state, agent.id);

    for (const tier of policy.overrides) {
      const uplineId = uplines[tier.depth - 1];
      if (!uplineId || uplineId === agent.id) continue;
      const upline = state.agents.find(a => a.id === uplineId);
      if (!upline || upline.accountStatus !== "ACTIVE") continue;
      if (levelRankOf(state, upline.levelId) < tier.minLevelRank) continue;

      const alreadyHasTier = state.commissionLedger.some(e =>
        e.bookingId === b.id
        && e.type === "OVERRIDE"
        && e.tierDepth === tier.depth
        && !state.commissionLedger.some(r => r.reversalOf === e.id),
      );
      if (alreadyHasTier) continue;

      const overrideAmount = computeBasisAmount(tier.basis, b.total);
      const key = `OVERRIDE:${b.id}:${policy.id}@${policy.version}:d${tier.depth}`;
      if (overrideAmount > 0 && !state.commissionLedger.some(e => e.key === key)) {
        const entry: CommissionLedgerEntry = {
          id: `COM-O${tier.depth}-${b.id}-${policy.id}-v${policy.version}`,
          key,
          agentId: upline.id,
          type: "OVERRIDE",
          amount: overrideAmount,
          bookingId: b.id,
          rewardAchievementId: "",
          reversalOf: "",
          policyId: policy.id,
          policyVersion: policy.version,
          tierDepth: tier.depth,
          basisSnapshot: {
            contractAmount: b.total,
            basisKind: tier.basis.kind,
            basisValue: tier.basis.kind === "PERCENT_OF_CONTRACT" ? tier.basis.basisPoints : overrideAmount,
            cap: tier.basis.cap,
            agentLevelId: upline.levelId || "CL-1",
            trigger: policy.trigger,
            triggerDate: qual.date,
          },
          earnedOn: qual.date,
          payableFrom,
          reason: `Komisi jaringan tingkat ${tier.depth} dari ${agent.name} (${b.id})`,
          createdAt: fixedTimestamp ?? nowStamp(qual.date),
          createdBy: actorId,
          payoutId: "",
        };
        state.commissionLedger.push(entry);
        created.push(entry);
      }
    }
  }

  return created;
}

/** Cancel booking, simulate refund, release allocations, and append immutable commission reversals. */
export function cancelBooking(
  state: DemoState,
  bookingId: string,
  actorId = "USR-1",
  fixedTimestamp?: string,
): CommissionLedgerEntry[] {
  const b = state.bookings.find(item => item.id === bookingId);
  if (!b) throw new Error("Booking tidak ditemukan.");
  if (b.status === "Batal") throw new Error("Booking sudah dibatalkan sebelumnya.");

  b.status = "Batal";
  state.payments.filter(p => p.bookingId === b.id).forEach(p => { p.status = "Dikembalikan"; });
  state.rooms.filter(r => r.departureId === b.departureId).forEach(r => {
    r.jamaahIds = r.jamaahIds.filter(id => id !== b.jamaahId);
  });
  (state.vehicles ?? []).filter(v => v.departureId === b.departureId).forEach(v => {
    v.jamaahIds = v.jamaahIds.filter(id => id !== b.jamaahId);
  });
  const lead = state.leads.find(l => l.bookingId === b.id);
  if (lead) lead.stage = "Lost";

  state.commissionLedger ??= [];
  state.payouts ??= [];
  const reversals: CommissionLedgerEntry[] = [];
  const targets = state.commissionLedger.filter(
    e => e.bookingId === b.id && ["PERSONAL", "OVERRIDE"].includes(e.type) && e.amount > 0,
  );

  for (const target of targets) {
    const revKey = `REVERSAL:${target.id}`;
    if (state.commissionLedger.some(e => e.key === revKey || e.reversalOf === target.id)) continue;

    // Detach or void unpaid payouts cleanly so invalidated commissions can never be paid silently.
    if (target.payoutId) {
      const payout = state.payouts.find(p => p.id === target.payoutId);
      if (payout && payout.status === "DRAFT") {
        payout.entryIds = payout.entryIds.filter(id => id !== target.id);
        target.payoutId = "";
        recomputePayoutTotals(state, payout);
        if (payout.entryIds.length === 0 || payout.net <= 0) {
          for (const remId of payout.entryIds) {
            const rem = state.commissionLedger.find(e => e.id === remId);
            if (rem) rem.payoutId = "";
          }
          payout.entryIds = [];
          payout.gross = 0;
          payout.deductions = 0;
          payout.net = 0;
          payout.status = "VOID";
          payout.voidReason = `Otomatis dibatalkan karena pembatalan booking ${b.id}`;
        }
      } else if (payout && payout.status === "APPROVED") {
        voidPayout(
          state,
          payout.id,
          `Otomatis dibatalkan karena pembatalan booking ${b.id}; perlu penyiapan dan persetujuan ulang`,
        );
      }
    }

    const rev: CommissionLedgerEntry = {
      id: `REV-${target.id}`,
      key: revKey,
      agentId: target.agentId,
      type: "REVERSAL",
      amount: -target.amount,
      bookingId: b.id,
      rewardAchievementId: "",
      reversalOf: target.id,
      policyId: target.policyId,
      policyVersion: target.policyVersion,
      tierDepth: target.tierDepth,
      basisSnapshot: { ...target.basisSnapshot },
      earnedOn: BUSINESS_DATE,
      payableFrom: BUSINESS_DATE,
      reason: `Pembalikan komisi karena pembatalan booking ${b.id}`,
      createdAt: fixedTimestamp ?? nowStamp(BUSINESS_DATE),
      createdBy: actorId,
      payoutId: "",
    };
    state.commissionLedger.push(rev);
    reversals.push(rev);
  }
  return reversals;
}

export function addManualAdjustment(
  state: DemoState,
  agentId: string,
  amount: number,
  reason: string,
  actorId: string,
): CommissionLedgerEntry {
  if (!state.agents.some(a => a.id === agentId)) throw new Error("Mitra tidak ditemukan.");
  if (!Number.isSafeInteger(amount) || amount === 0) throw new Error("Nominal penyesuaian harus bilangan bulat selain nol.");
  if (!reason.trim() || reason.trim().length < 4) throw new Error("Isi alasan penyesuaian minimal 4 karakter.");
  state.commissionLedger ??= [];
  const entry: CommissionLedgerEntry = {
    id: makeUid("ADJ"),
    key: `ADJUSTMENT:${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    agentId,
    type: "ADJUSTMENT",
    amount,
    bookingId: "",
    rewardAchievementId: "",
    reversalOf: "",
    policyId: "",
    policyVersion: 0,
    tierDepth: 0,
    basisSnapshot: {
      contractAmount: 0,
      basisKind: "MANUAL",
      basisValue: amount,
      cap: 0,
      agentLevelId: state.agents.find(a => a.id === agentId)?.levelId ?? "",
      trigger: "MANUAL_ADJUSTMENT",
      triggerDate: BUSINESS_DATE,
    },
    earnedOn: BUSINESS_DATE,
    payableFrom: BUSINESS_DATE,
    reason: reason.trim(),
    createdAt: nowStamp(BUSINESS_DATE),
    createdBy: actorId,
    payoutId: "",
  };
  state.commissionLedger.push(entry);
  return entry;
}

export function isEntryReversed(
  entry: CommissionLedgerEntry,
  state: Pick<DemoState, "commissionLedger">,
): boolean {
  if (entry.type === "REVERSAL") return true;
  return (state.commissionLedger ?? []).some(r => r.reversalOf === entry.id);
}

export function derivedCommissionStatus(
  entry: CommissionLedgerEntry,
  state: Pick<DemoState, "commissionLedger" | "payouts">,
  today = BUSINESS_DATE,
): DerivedCommissionStatus {
  if (entry.payoutId) {
    const payout = (state.payouts ?? []).find(p => p.id === entry.payoutId && p.status !== "VOID");
    if (payout?.status === "PAID") return "PAID";
    if (payout) return "IN_PAYOUT";
  }
  if (entry.type !== "REVERSAL" && (state.commissionLedger ?? []).some(r => r.reversalOf === entry.id)) {
    return "REVERSED";
  }
  if (entry.type === "REVERSAL") {
    const target = (state.commissionLedger ?? []).find(t => t.id === entry.reversalOf);
    const targetSettled = Boolean(
      target?.payoutId
      && (state.payouts ?? []).some(p => p.id === target.payoutId && p.status !== "VOID"),
    );
    return targetSettled ? "PAYABLE" : "REVERSED";
  }
  if (entry.amount < 0) return "PAYABLE";
  if (entry.payableFrom && today < entry.payableFrom) return "PENDING_HOLD";
  return "PAYABLE";
}

function recomputePayoutTotals(state: Pick<DemoState, "commissionLedger">, payout: Payout): void {
  const entries = (state.commissionLedger ?? []).filter(e => payout.entryIds.includes(e.id));
  payout.gross = entries.filter(e => e.amount > 0).reduce((s, e) => s + e.amount, 0);
  payout.deductions = entries.filter(e => e.amount < 0).reduce((s, e) => s + e.amount, 0);
  payout.net = payout.gross + payout.deductions;
}

export function preparePayout(
  state: DemoState,
  agentId: string,
  entryIds: string[],
  periodLabel: string,
  actorId: string,
  today = BUSINESS_DATE,
  fixedOptions?: { id?: string; timestamp?: string },
): Payout {
  if (!state.agents.some(a => a.id === agentId)) throw new Error("Mitra tidak ditemukan.");
  const uniqueIds = [...new Set(entryIds)];
  if (!uniqueIds.length) throw new Error("Pilih minimal satu entri komisi yang siap dicairkan.");
  const cleanLabel = periodLabel.trim() || "Oktober 2026";
  state.commissionLedger ??= [];
  state.payouts ??= [];

  const selected: CommissionLedgerEntry[] = [];
  for (const id of uniqueIds) {
    const entry = state.commissionLedger.find(e => e.id === id);
    if (!entry) throw new Error(`Entri komisi ${id} tidak ditemukan.`);
    if (entry.agentId !== agentId) throw new Error("Semua entri payout harus milik mitra yang sama.");
    if (entry.payoutId) {
      const activePayout = state.payouts.find(p => p.id === entry.payoutId && p.status !== "VOID");
      if (activePayout) throw new Error(`Entri ${id} sudah terhubung pada payout ${activePayout.id}.`);
    }
    const status = derivedCommissionStatus(entry, state, today);
    if (status === "PENDING_HOLD") throw new Error(`Entri ${id} masih berada dalam masa tunggu hingga ${entry.payableFrom}.`);
    if (status === "REVERSED") {
      throw new Error(`Entri ${id} sudah dibatalkan karena pembatalan booking dan tidak dapat dicairkan.`);
    }
    selected.push(entry);
  }

  const gross = selected.filter(e => e.amount > 0).reduce((s, e) => s + e.amount, 0);
  const deductions = selected.filter(e => e.amount < 0).reduce((s, e) => s + e.amount, 0);
  const net = gross + deductions;
  if (!Number.isSafeInteger(net) || net <= 0) {
    throw new Error("Total bersih payout harus lebih dari Rp 0. Potongan negatif akan dikompensasi pada komisi berikutnya.");
  }

  const payout: Payout = {
    id: fixedOptions?.id ?? makeUid("PO"),
    agentId,
    periodLabel: cleanLabel,
    entryIds: uniqueIds,
    gross,
    deductions,
    net,
    status: "DRAFT",
    preparedBy: actorId,
    preparedAt: fixedOptions?.timestamp ?? nowStamp(today),
    approvedBy: "",
    approvedAt: "",
    paidBy: "",
    paidAt: "",
    reference: "",
    voidReason: "",
  };
  state.payouts.unshift(payout);
  for (const entry of selected) {
    entry.payoutId = payout.id;
  }
  return payout;
}

export function approvePayout(
  state: DemoState,
  payoutId: string,
  actorId: string,
  today = BUSINESS_DATE,
  fixedTimestamp?: string,
): Payout {
  const payout = (state.payouts ?? []).find(p => p.id === payoutId);
  if (!payout) throw new Error("Data payout tidak ditemukan.");
  if (payout.status !== "DRAFT") throw new Error("Hanya payout berstatus Draft yang dapat disetujui.");
  recomputePayoutTotals(state, payout);
  if (payout.net <= 0) throw new Error("Nominal bersih payout harus lebih dari Rp 0.");
  payout.status = "APPROVED";
  payout.approvedBy = actorId;
  payout.approvedAt = fixedTimestamp ?? nowStamp(today);
  return payout;
}

export function markPayoutPaid(
  state: DemoState,
  payoutId: string,
  reference: string,
  actorId: string,
  today = BUSINESS_DATE,
  fixedTimestamp?: string,
): Payout {
  const payout = (state.payouts ?? []).find(p => p.id === payoutId);
  if (!payout) throw new Error("Data payout tidak ditemukan.");
  if (payout.status !== "APPROVED") throw new Error("Payout harus disetujui Owner terlebih dahulu sebelum dibayar.");
  const ref = reference.trim() || `TRF-SIM-${payout.id}`;
  if (ref.length > 80) throw new Error("Referensi pembayaran simulasi terlalu panjang.");
  payout.status = "PAID";
  payout.paidBy = actorId;
  payout.paidAt = fixedTimestamp ?? nowStamp(today);
  payout.reference = ref;
  return payout;
}

export function voidPayout(state: DemoState, payoutId: string, reason: string): Payout {
  const payout = (state.payouts ?? []).find(p => p.id === payoutId);
  if (!payout) throw new Error("Data payout tidak ditemukan.");
  if (payout.status === "PAID") throw new Error("Payout yang sudah dibayar tidak dapat dibatalkan.");
  if (payout.status === "VOID") throw new Error("Payout sudah berstatus dibatalkan.");
  if (!reason.trim()) throw new Error("Isi alasan pembatalan payout.");
  for (const entryId of payout.entryIds) {
    const entry = (state.commissionLedger ?? []).find(e => e.id === entryId);
    if (entry && entry.payoutId === payout.id) entry.payoutId = "";
  }
  payout.status = "VOID";
  payout.voidReason = reason.trim();
  return payout;
}

export function evaluateRewardPrograms(state: DemoState): RewardAchievement[] {
  state.rewardPrograms ??= createDefaultRewardPrograms();
  state.rewardAchievements ??= [];
  const snapshots = state.careerSnapshots ?? [];
  const created: RewardAchievement[] = [];

  for (const prog of state.rewardPrograms) {
    if (prog.status !== "ACTIVE") continue;
    const periodSnaps = snapshots.filter(s => s.periodId === prog.periodId && s.status === "LOCKED");
    for (const snap of periodSnaps) {
      if (prog.eligibleLevelIds.length && !prog.eligibleLevelIds.includes(snap.levelAfterId)) continue;
      if (prog.oncePerAgent && state.rewardAchievements.some(a => a.programId === prog.id && a.agentId === snap.agentId && a.status !== "VOID")) {
        continue;
      }
      let value = 0;
      if (prog.metric === "PERSONAL_PILGRIMS") value = snap.metrics.personalPilgrims;
      if (prog.metric === "PERSONAL_VALUE") value = snap.metrics.personalValue;
      if (prog.metric === "TEAM_PILGRIMS") value = snap.metrics.teamPilgrims;
      if (prog.metric === "TEAM_VALUE") value = snap.metrics.teamValue;
      if (prog.metric === "ACTIVE_DIRECTS") value = snap.metrics.activeDirects;
      if (value < prog.threshold) continue;

      const ach: RewardAchievement = {
        id: makeUid("ACH"),
        programId: prog.id,
        agentId: snap.agentId,
        periodId: prog.periodId,
        snapshotId: snap.id,
        value,
        status: "ELIGIBLE",
        approvedBy: "",
        approvedAt: "",
        fulfilledAt: "",
        voidReason: "",
      };
      state.rewardAchievements.push(ach);
      created.push(ach);
    }
  }
  return created;
}

export function approveRewardAchievement(state: DemoState, achievementId: string, actorId: string): RewardAchievement {
  const ach = (state.rewardAchievements ?? []).find(a => a.id === achievementId);
  if (!ach) throw new Error("Capaian reward tidak ditemukan.");
  if (ach.status !== "ELIGIBLE") throw new Error("Reward sudah diproses.");
  const prog = (state.rewardPrograms ?? []).find(p => p.id === ach.programId);
  if (!prog) throw new Error("Program reward tidak ditemukan.");

  ach.status = "APPROVED";
  ach.approvedBy = actorId;
  ach.approvedAt = nowStamp(BUSINESS_DATE);

  if (prog.reward.kind === "CASH" && prog.reward.amount > 0) {
    state.commissionLedger ??= [];
    const key = `BONUS:${ach.id}`;
    if (!state.commissionLedger.some(e => e.key === key)) {
      state.commissionLedger.push({
        id: makeUid("BON"),
        key,
        agentId: ach.agentId,
        type: "BONUS",
        amount: prog.reward.amount,
        bookingId: "",
        rewardAchievementId: ach.id,
        reversalOf: "",
        policyId: prog.id,
        policyVersion: 1,
        tierDepth: 0,
        basisSnapshot: {
          contractAmount: ach.value,
          basisKind: "REWARD_CASH",
          basisValue: prog.reward.amount,
          cap: 0,
          agentLevelId: state.agents.find(a => a.id === ach.agentId)?.levelId ?? "",
          trigger: prog.metric,
          triggerDate: BUSINESS_DATE,
        },
        earnedOn: BUSINESS_DATE,
        payableFrom: BUSINESS_DATE,
        reason: `Reward ${prog.name} (${ach.periodId})`,
        createdAt: nowStamp(BUSINESS_DATE),
        createdBy: actorId,
        payoutId: "",
      });
    }
  }
  return ach;
}

export function fulfillRewardAchievement(state: DemoState, achievementId: string): RewardAchievement {
  const ach = (state.rewardAchievements ?? []).find(a => a.id === achievementId);
  if (!ach) throw new Error("Capaian reward tidak ditemukan.");
  if (ach.status !== "APPROVED") throw new Error("Reward harus disetujui sebelum ditandai diterima.");
  ach.status = "FULFILLED";
  ach.fulfilledAt = nowStamp(BUSINESS_DATE);
  return ach;
}

export function saveRewardProgram(state: DemoState, input: RewardProgram): RewardProgram {
  state.rewardPrograms ??= [];
  if (!input.name.trim() || input.threshold <= 0) throw new Error("Nama program reward dan ambang batas harus valid.");
  if (input.reward.kind === "CASH" && input.reward.amount <= 0) throw new Error("Nominal bonus tunai harus lebih dari nol.");
  if (input.reward.kind === "NON_CASH" && !input.reward.description.trim()) throw new Error("Isi deskripsi reward non-tunai.");
  const clean: RewardProgram = {
    ...structuredClone(input),
    id: input.id.trim() || makeUid("RWD"),
    name: input.name.trim(),
    basedOn: "LOCKED_SNAPSHOT",
    oncePerAgent: true,
  };
  const idx = state.rewardPrograms.findIndex(r => r.id === clean.id);
  if (idx >= 0) state.rewardPrograms[idx] = clean;
  else state.rewardPrograms.unshift(clean);
  return clean;
}

export function summarizeLedgerEntries(
  entries: CommissionLedgerEntry[],
  state: Pick<DemoState, "commissionLedger" | "payouts">,
  today = BUSINESS_DATE,
) {
  let personalGross = 0;
  let overrideGross = 0;
  let bonusTotal = 0;
  let reversalsAndAdjustments = 0;
  let pendingHold = 0;
  let payable = 0;
  let inPayout = 0;
  let paid = 0;
  let reversedNet = 0;
  let pendingHoldCount = 0;
  let payableCount = 0;
  let inPayoutCount = 0;
  let paidCount = 0;

  for (const e of entries) {
    const status = derivedCommissionStatus(e, state, today);
    if (e.type === "PERSONAL") personalGross += e.amount;
    else if (e.type === "OVERRIDE") overrideGross += e.amount;
    else if (e.type === "BONUS") bonusTotal += e.amount;
    else reversalsAndAdjustments += e.amount;

    if (status === "PENDING_HOLD") {
      pendingHold += e.amount;
      pendingHoldCount += 1;
    } else if (status === "PAYABLE") {
      payable += e.amount;
      payableCount += 1;
    } else if (status === "IN_PAYOUT") {
      inPayout += e.amount;
      inPayoutCount += 1;
    } else if (status === "PAID") {
      paid += e.amount;
      paidCount += 1;
    } else {
      reversedNet += e.amount;
    }
  }

  const netEarned = personalGross + overrideGross + bonusTotal + reversalsAndAdjustments;
  return {
    personalGross,
    overrideGross,
    bonusTotal,
    reversalsAndAdjustments,
    netEarned,
    pendingHold,
    payable,
    inPayout,
    paid,
    reversedNet,
    pendingHoldCount,
    payableCount,
    inPayoutCount,
    paidCount,
    reconciled: netEarned === paid + inPayout + payable + pendingHold + reversedNet,
  };
}

export function agentCommissionSummary(
  state: Pick<DemoState, "commissionLedger" | "payouts" | "bookings" | "jamaah" | "commissionPolicies" | "departures" | "payments">,
  agentId: string,
  today = BUSINESS_DATE,
) {
  const entries = (state.commissionLedger ?? []).filter(e => e.agentId === agentId);
  const totals = summarizeLedgerEntries(entries, state, today);

  // Forecast / belum memenuhi syarat (attributed bookings whose active policy trigger isn't met yet)
  const pendingQualificationDetails = state.bookings
    .filter(b => b.status === "Aktif" && bookingAttributedAgentId(state, b) === agentId)
    .flatMap(b => {
      const pkgId = b.productType === "HAJJ_SPECIAL"
        ? (b.hajjPackageId ?? "")
        : (state.departures.find(d => d.id === b.departureId)?.packageId ?? "");
      const pol = (state.commissionPolicies ?? [])
        .filter(p =>
          p.status === "ACTIVE"
          && p.scope.productTypes.includes(b.productType)
          && (!p.scope.packageIds.length || (pkgId && p.scope.packageIds.includes(pkgId))),
        )
        .sort((a, bPol) => bPol.scope.packageIds.length - a.scope.packageIds.length)[0];
      if (!pol) return [];
      const qual = bookingQualificationForPolicy(state as DemoState, b, pol.trigger);
      if (qual.qualified) return [];
      return [{
        booking: b,
        policyId: pol.id,
        policyName: pol.name,
        trigger: pol.trigger,
        summary: qual.summary,
      }];
    });

  const pendingBookings = pendingQualificationDetails.map(d => d.booking);

  const approvedUnpaidPayouts = (state.payouts ?? [])
    .filter(p => p.agentId === agentId && p.status === "APPROVED")
    .reduce((sum, p) => sum + p.net, 0);

  return {
    entries,
    ...totals,
    approvedUnpaidPayouts,
    pendingQualificationBookings: pendingBookings,
    pendingQualificationDetails,
  };
}

export function liveRewardProgress(
  state: DemoState,
  agentId: string,
  program: RewardProgram,
): { current: number; threshold: number; percent: number } {
  const prog = computeCareerProgress(state, agentId, program.periodId);
  let current = 0;
  if (program.metric === "PERSONAL_PILGRIMS") current = prog.metrics.personalPilgrims;
  if (program.metric === "PERSONAL_VALUE") current = prog.metrics.personalValue;
  if (program.metric === "TEAM_PILGRIMS") current = prog.metrics.teamPilgrims;
  if (program.metric === "TEAM_VALUE") current = prog.metrics.teamValue;
  if (program.metric === "ACTIVE_DIRECTS") current = prog.metrics.activeDirects;
  return {
    current,
    threshold: program.threshold,
    percent: Math.min(100, Math.round((current / Math.max(1, program.threshold)) * 100)),
  };
}
