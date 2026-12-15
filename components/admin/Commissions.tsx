"use client";
import Link from "next/link";
import { useState } from "react";
import { Award, CheckCircle2, FileDown, Layers, Plus, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import { useDemo } from "./Store";
import { Badge, DataTable, Empty, Fields, Modal, PageHeader, Panel, Person, Progress, SelectFilter, Stat, Tabs } from "./ui";
import { PdfPreviewModal } from "./PdfDocumentButton";
import { rupiah, rupiahSingkat } from "@/lib/format";
import { dateLabel, packageForBooking } from "@/lib/admin/model";
import { CAREER_METRIC_LABELS, DEFAULT_CAREER_LEVELS, lockCareerPeriod } from "@/content/admin/career";
import { DEMO_TODAY } from "@/content/admin/seed";
import type { CommissionBasisKind, CommissionLedgerEntry, CommissionPolicy, CommissionTrigger, ProductType } from "@/content/admin/types";
import {
  addManualAdjustment,
  approvePayout,
  approveRewardAchievement,
  derivedCommissionStatus,
  evaluateRewardPrograms,
  formatBasisLabel,
  fulfillRewardAchievement,
  isEntryReversed,
  liveRewardProgress,
  markPayoutPaid,
  preparePayout,
  previewPolicyCalculation,
  reconcileCommissions,
  retireCommissionPolicy,
  saveCommissionPolicy,
  summarizeLedgerEntries,
  voidPayout,
} from "@/lib/admin/commissions";
import { commissionStatementDocument, payoutSlipDocument } from "@/lib/admin/financial-documents";

const ENTRY_TYPE_LABELS: Record<CommissionLedgerEntry["type"], string> = {
  PERSONAL: "Langsung",
  OVERRIDE: "Jaringan",
  BONUS: "Bonus Penghargaan",
  REVERSAL: "Pembalikan",
  ADJUSTMENT: "Penyesuaian",
};

const LEDGER_STATUS_LABELS = {
  PENDING_HOLD: "Masa tunggu",
  PAYABLE: "Siap bayar",
  IN_PAYOUT: "Dalam pencairan",
  PAID: "Dibayar",
  REVERSED: "Dibatalkan",
} as const;

const PAYOUT_STATUS_LABELS = {
  DRAFT: "Draf (Menunggu Owner)",
  APPROVED: "Disetujui (Siap Dibayar)",
  PAID: "Dibayar (Simulasi)",
  VOID: "Dibatalkan",
} as const;

const TRIGGER_LABELS: Record<CommissionTrigger, string> = {
  FULLY_PAID: "Pembayaran lunas",
  FIRST_PAYMENT_VERIFIED: "Pembayaran pertama terverifikasi",
  DEPARTED: "Sudah berangkat",
};

const CLAWBACK_LABELS: Record<CommissionPolicy["clawback"], string> = {
  NET_AGAINST_FUTURE: "Potong dari komisi berikutnya",
  WRITE_OFF: "Hapus buku",
};

const PRODUCT_LABELS: Record<ProductType, string> = {
  UMRAH: "Umrah",
  HAJJ_SPECIAL: "Haji Khusus",
};

const POLICY_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Aktif",
  DRAFT: "Draf",
  RETIRED: "Nonaktif",
  CLOSED: "Ditutup",
};

const ACHIEVEMENT_STATUS_LABELS: Record<string, string> = {
  ELIGIBLE: "Memenuhi syarat",
  APPROVED: "Disetujui",
  FULFILLED: "Diserahkan",
  VOID: "Dibatalkan",
};

const BASIS_KIND_LABELS: Record<string, string> = {
  FLAT_PER_PILGRIM: "Nominal tetap per jamaah",
  PERCENT_OF_CONTRACT: "Persentase nilai kontrak",
  MANUAL_ADJUSTMENT: "Penyesuaian manual",
};

export default function Commissions({ id }: { id?: string }) {
  const { state, transact, can, actor } = useDemo();
  const [tab, setTab] = useState("Buku besar komisi");
  const [agentFilter, setAgentFilter] = useState("");
  const [packageFilter, setPackageFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [detailEntry, setDetailEntry] = useState<CommissionLedgerEntry | null>(null);
  const [showPrepareModal, setShowPrepareModal] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [policyModal, setPolicyModal] = useState<CommissionPolicy | "NEW" | null>(null);
  const [payPayoutId, setPayPayoutId] = useState<string | null>(null);
  const [voidPayoutId, setVoidPayoutId] = useState<string | null>(null);
  const [previewPayoutSlipId, setPreviewPayoutSlipId] = useState<string | null>(null);
  const [previewStatementAgentId, setPreviewStatementAgentId] = useState<string | null>(null);

  const ledger = state.commissionLedger ?? [];
  const payouts = state.payouts ?? [];
  const policies = state.commissionPolicies ?? [];
  const programs = state.rewardPrograms ?? [];
  const achievements = state.rewardAchievements ?? [];

  const agentName = (agentId: string) => state.agents.find(a => a.id === agentId)?.name ?? agentId;
  const userName = (userId: string) => state.users.find(u => u.id === userId)?.name ?? userId;

  // --- DETAIL VIEW: /admin/komisi/<payoutId> ---
  if (id) {
    const payout = payouts.find(p => p.id === id);
    if (!payout) return <Empty title="Pencairan tidak ditemukan" text="Batch pencairan ini tidak tersedia atau sudah dihapus." />;
    const agent = state.agents.find(a => a.id === payout.agentId);
    const items = ledger.filter(e => payout.entryIds.includes(e.id));

    return (
      <>
        <PageHeader
          title={`Pencairan ${payout.id}`}
          description={`${agent ? `${agent.name} (${agent.code})` : payout.agentId} · Periode ${payout.periodLabel}`}
          actions={
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href="/admin/komisi" className="admin-button">← Semua komisi</Link>
              {payout.status !== "VOID" && (
                <button className="admin-button" onClick={() => setPreviewPayoutSlipId(payout.id)}>
                  <FileDown size={14} /> Slip Pencairan PDF
                </button>
              )}
              {payout.status === "DRAFT" && can("commission.approve") && (
                <button
                  className="admin-button primary"
                  onClick={() => transact(s => approvePayout(s, payout.id, actor.id), `Pencairan ${payout.id} disetujui Owner`, "Komisi", "commission.approve")}
                >
                  Setujui pencairan
                </button>
              )}
              {payout.status === "APPROVED" && can("commission.pay") && (
                <button className="admin-button primary" onClick={() => setPayPayoutId(payout.id)}>
                  Tandai dibayar (simulasi)
                </button>
              )}
            </div>
          }
        />

        <div className="admin-stats">
          <Stat label="Status" value={PAYOUT_STATUS_LABELS[payout.status]} detail={payout.periodLabel} />
          <Stat label="Total Bruto" value={rupiah(payout.gross)} detail={`${items.filter(i => i.amount > 0).length} entri positif`} />
          <Stat label="Potongan / Pembalikan" value={rupiah(payout.deductions)} detail="Kompensasi pembalikan" />
          <Stat label="Total Bersih (Net)" value={rupiah(payout.net)} detail={payout.reference ? `Ref: ${payout.reference}` : "Pembayaran simulasi"} />
        </div>

        <div className="dashboard-grid">
          <Panel title="Informasi Pencairan & Persetujuan">
            <Fields
              data={{
                "ID Pencairan": payout.id,
                Mitra: agent ? <Person name={agent.name} sub={`${agent.code} · ${agent.level}`} href={`/admin/agen/${agent.id}`} /> : payout.agentId,
                Periode: payout.periodLabel,
                Status: <Badge>{PAYOUT_STATUS_LABELS[payout.status]}</Badge>,
                "Disiapkan Oleh": `${userName(payout.preparedBy)} (${dateLabel(payout.preparedAt)})`,
                "Disetujui Oleh": payout.approvedBy ? `${userName(payout.approvedBy)} (${dateLabel(payout.approvedAt)})` : "Menunggu persetujuan Owner",
                "Dibayar Oleh": payout.paidBy ? `${userName(payout.paidBy)} (${dateLabel(payout.paidAt)})` : "Belum dibayarkan",
                "Referensi Simulasi": payout.reference || "-",
                ...(payout.voidReason ? { "Alasan Batal": payout.voidReason } : {}),
              }}
            />
          </Panel>
          <Panel title="Alur Pemisahan Tugas">
            <div className="panel-body stack">
              <p className="admin-notice">Finance menyiapkan pencairan dari entri komisi layak → Owner menyetujui → Finance mencatat pembayaran simulasi. Pencairan berstatus Dibayar bersifat permanen.</p>
              {payout.status !== "PAID" && payout.status !== "VOID" && (can("commission.approve") || (payout.status === "DRAFT" && can("payout.prepare"))) && (
                <button className="admin-button" onClick={() => setVoidPayoutId(payout.id)}>Batalkan pencairan (Void)</button>
              )}
            </div>
          </Panel>
        </div>

        <DataTable
          title="rincian entri pencairan"
          rows={items}
          columns={[
            { label: "Referensi", value: e => e.id, render: e => <><b>{e.id}</b><small>{e.bookingId || e.rewardAchievementId || "Manual"}</small></> },
            { label: "Jenis", value: e => ENTRY_TYPE_LABELS[e.type], render: e => <Badge>{e.type === "OVERRIDE" ? `Jaringan T${e.tierDepth}` : ENTRY_TYPE_LABELS[e.type]}</Badge> },
            { label: "Kebijakan", value: e => e.policyId || "Manual", render: e => e.policyId ? `${e.policyId} v${e.policyVersion}` : "Manual" },
            { label: "Keterangan", value: e => e.reason },
            { label: "Tanggal", value: e => dateLabel(e.earnedOn) },
            { label: "Nominal", value: e => e.amount, render: e => <b>{rupiah(e.amount)}</b> },
          ]}
        />

        {payPayoutId && <MarkPaidModal payoutId={payPayoutId} onClose={() => setPayPayoutId(null)} />}
        {voidPayoutId && <VoidPayoutModal payoutId={voidPayoutId} onClose={() => setVoidPayoutId(null)} />}
        {previewPayoutSlipId && (
          <PdfPreviewModal
            title={`Slip Pencairan ${previewPayoutSlipId}`}
            buildModel={() => payoutSlipDocument(state, previewPayoutSlipId)}
            onClose={() => setPreviewPayoutSlipId(null)}
          />
        )}
      </>
    );
  }

  // --- OVERVIEW: /admin/komisi ---
  const summary = summarizeLedgerEntries(ledger, state, DEMO_TODAY);
  const grossEarnedTotal = summary.personalGross + summary.overrideGross + summary.bonusTotal;

  const packageOptions = [
    ...state.packages.map(p => ({ value: p.id, label: p.name })),
    ...state.hajjPackages.map(p => ({ value: p.id, label: p.name })),
  ];

  const filteredLedger = ledger.filter(e => {
    if (agentFilter && e.agentId !== agentFilter) return false;
    if (typeFilter && e.type !== typeFilter) return false;
    if (statusFilter && derivedCommissionStatus(e, state, DEMO_TODAY) !== statusFilter) return false;
    if (packageFilter) {
      const b = e.bookingId ? state.bookings.find(item => item.id === e.bookingId) : undefined;
      const pkg = b ? packageForBooking(state, b) : undefined;
      if (!pkg || pkg.id !== packageFilter) return false;
    }
    return true;
  });

  const isQ4Locked = (state.careerSnapshots ?? []).some(s => s.periodId === "2026-Q4");

  return (
    <>
      <PageHeader
        title="Komisi, Kebijakan & Pencairan Mitra"
        description="Buku besar komisi transparan, kebijakan bertingkat, evaluasi penghargaan, serta alur persetujuan & pencairan simulasi."
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {can("payout.prepare") && (
              <button
                className="admin-button"
                onClick={() => transact(s => { reconcileCommissions(s, actor.id); }, "Buku besar komisi disinkronkan dari booking memenuhi syarat", "Komisi", "payout.prepare")}
              >
                <RefreshCw size={14} /> Sinkronkan komisi
              </button>
            )}
            {can("payout.prepare") && (
              <button className="admin-button primary" onClick={() => setShowPrepareModal(true)}>
                <Plus size={14} /> Siapkan pencairan
              </button>
            )}
          </div>
        }
      />

      <div className="admin-stats six">
        <Stat label="Total komisi bruto" value={rupiahSingkat(grossEarnedTotal)} detail={`Neto ${rupiahSingkat(summary.netEarned)} · ${ledger.length} entri`} icon={<Wallet />} />
        <Stat label="Siap dibayar" value={rupiahSingkat(summary.payable)} detail={`${summary.payableCount} entri layak`} icon={<CheckCircle2 />} />
        <Stat label="Masa tunggu" value={rupiahSingkat(summary.pendingHold)} detail={`${summary.pendingHoldCount} entri menunggu cair`} icon={<Layers />} />
        <Stat label="Pencairan diproses" value={rupiahSingkat(summary.inPayout)} detail={`${payouts.filter(p => p.status === "DRAFT").length} draf · ${payouts.filter(p => p.status === "APPROVED").length} disetujui`} icon={<ShieldCheck />} />
        <Stat label="Sudah dibayar" value={rupiahSingkat(summary.paid)} detail={`${payouts.filter(p => p.status === "PAID").length} batch selesai`} icon={<CheckCircle2 />} />
        <Stat label="Pembalikan & koreksi" value={rupiahSingkat(summary.reversalsAndAdjustments)} detail="Net dari pembatalan & koreksi" icon={<Award />} />
      </div>

      <Tabs items={["Buku besar komisi", "Pencairan", "Kebijakan", "Penghargaan"]} value={tab} onChange={setTab} />

      {tab === "Buku besar komisi" && (
        <>
          <div className="admin-actions" style={{ marginBottom: 12, justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {can("commission.approve") && (
                <button className="admin-button" onClick={() => setShowAdjustModal(true)}>
                  <Plus size={14} /> Penyesuaian manual
                </button>
              )}
              {agentFilter && (
                <button className="admin-button" onClick={() => setPreviewStatementAgentId(agentFilter)}>
                  <FileDown size={14} /> Laporan Komisi {agentName(agentFilter)} (PDF)
                </button>
              )}
            </div>
          </div>

          <DataTable
            title="buku besar komisi"
            rows={filteredLedger}
            filters={
              <>
                <SelectFilter label="Semua mitra" value={agentFilter} onChange={setAgentFilter} options={state.agents.map(a => ({ value: a.id, label: `${a.name} (${a.code})` }))} />
                <SelectFilter label="Semua paket" value={packageFilter} onChange={setPackageFilter} options={packageOptions} />
                <SelectFilter label="Semua jenis" value={typeFilter} onChange={setTypeFilter} options={["PERSONAL", "OVERRIDE", "BONUS", "REVERSAL", "ADJUSTMENT"].map(v => ({ value: v, label: ENTRY_TYPE_LABELS[v as CommissionLedgerEntry["type"]] }))} />
                <SelectFilter label="Semua status" value={statusFilter} onChange={setStatusFilter} options={Object.entries(LEDGER_STATUS_LABELS).map(([k, v]) => ({ value: k, label: v }))} />
              </>
            }
            columns={[
              {
                label: "Referensi",
                value: e => `${e.id} ${e.bookingId}`,
                render: e => (
                  <>
                    <b>{e.id}</b>
                    <small>{e.bookingId ? <Link className="text-button" href={`/admin/booking/${e.bookingId}`}>{e.bookingId}</Link> : (e.rewardAchievementId || "Manual")}</small>
                  </>
                ),
              },
              {
                label: "Mitra penerima",
                value: e => agentName(e.agentId),
                render: e => <Person name={agentName(e.agentId)} sub={e.agentId} href={`/admin/agen/${e.agentId}`} />,
              },
              {
                label: "Jenis",
                value: e => ENTRY_TYPE_LABELS[e.type],
                render: e => <Badge>{e.type === "OVERRIDE" ? `Jaringan T${e.tierDepth}` : ENTRY_TYPE_LABELS[e.type]}</Badge>,
              },
              {
                label: "Kebijakan",
                value: e => e.policyId || "Manual",
                render: e => e.policyId ? `${e.policyId} v${e.policyVersion}` : "Manual",
              },
              { label: "Tanggal", value: e => e.earnedOn, render: e => dateLabel(e.earnedOn) },
              {
                label: "Nominal",
                value: e => e.amount,
                render: e => <b style={{ color: e.amount < 0 ? "#b3261e" : undefined }}>{rupiah(e.amount)}</b>,
              },
              {
                label: "Status",
                value: e => LEDGER_STATUS_LABELS[derivedCommissionStatus(e, state, DEMO_TODAY)],
                render: e => {
                  const st = derivedCommissionStatus(e, state, DEMO_TODAY);
                  const revTag = st === "PAID" && e.type !== "REVERSAL" && isEntryReversed(e, state);
                  return <Badge>{revTag ? "Dibayar · Booking batal" : LEDGER_STATUS_LABELS[st]}</Badge>;
                },
              },
              {
                label: "Aksi",
                value: e => e.id,
                render: e => <button className="text-button" onClick={() => setDetailEntry(e)}>Rincian</button>,
              },
            ]}
          />
        </>
      )}

      {tab === "Pencairan" && (
        <DataTable
          title="daftar pencairan"
          rows={payouts}
          filters={
            <SelectFilter label="Semua mitra" value={agentFilter} onChange={setAgentFilter} options={state.agents.map(a => ({ value: a.id, label: `${a.name} (${a.code})` }))} />
          }
          columns={[
            { label: "ID Pencairan", value: p => p.id, render: p => <Link className="text-button" href={`/admin/komisi/${p.id}`}><b>{p.id}</b><small>{p.periodLabel}</small></Link> },
            { label: "Mitra", value: p => agentName(p.agentId), render: p => <Person name={agentName(p.agentId)} sub={p.agentId} href={`/admin/agen/${p.agentId}`} /> },
            { label: "Entri", value: p => p.entryIds.length },
            { label: "Bruto / Potongan", value: p => p.gross, render: p => <>{rupiah(p.gross)}<small>Potongan {rupiah(p.deductions)}</small></> },
            { label: "Total Bersih", value: p => p.net, render: p => <b>{rupiah(p.net)}</b> },
            { label: "Status", value: p => PAYOUT_STATUS_LABELS[p.status], render: p => <Badge>{PAYOUT_STATUS_LABELS[p.status]}</Badge> },
            {
              label: "Aksi",
              value: p => p.id,
              render: p => (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Link className="text-button" href={`/admin/komisi/${p.id}`}>Detail</Link>
                  {p.status !== "VOID" && (
                    <button className="text-button" onClick={() => setPreviewPayoutSlipId(p.id)}>Slip Pencairan</button>
                  )}
                  {p.status === "DRAFT" && can("commission.approve") && (
                    <button
                      className="text-button"
                      onClick={() => transact(s => approvePayout(s, p.id, actor.id), `Pencairan ${p.id} disetujui Owner`, "Komisi", "commission.approve")}
                    >
                      Setujui
                    </button>
                  )}
                  {p.status === "APPROVED" && can("commission.pay") && (
                    <button className="text-button" onClick={() => setPayPayoutId(p.id)}>Tandai dibayar</button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === "Kebijakan" && (
        <div style={{ display: "grid", gap: 16 }}>
          <div className="flex-between" style={{ flexWrap: "wrap", gap: 10 }}>
            <p className="admin-notice" style={{ flex: 1 }}>
              Contoh konfigurasi demo — sesuaikan dengan kebijakan resmi travel. Pembaruan kebijakan membuat versi baru tanpa menulis ulang entri komisi historis.
            </p>
            {can("commission.policy") && (
              <button className="admin-button primary" onClick={() => setPolicyModal("NEW")}>
                <Plus size={14} /> Kebijakan baru
              </button>
            )}
          </div>

          <div className="dashboard-grid">
            {policies.map(pol => {
              const sampleContract = pol.scope.productTypes.includes("HAJJ_SPECIAL") ? 200000000 : 30000000;
              const preview = previewPolicyCalculation(pol, sampleContract);
              const networkTotal = preview.overrides.reduce((s, o) => s + o.amount, 0);
              return (
                <Panel
                  key={`${pol.id}@${pol.version}`}
                  title={`${pol.name} (${pol.id} v${pol.version})`}
                  subtitle={`Berlaku ${dateLabel(pol.effectiveFrom)}${pol.effectiveTo ? ` s.d. ${dateLabel(pol.effectiveTo)}` : " – terbuka"} · Syarat: ${TRIGGER_LABELS[pol.trigger]}`}
                  action={<Badge>{POLICY_STATUS_LABELS[pol.status]}</Badge>}
                >
                  <Fields
                    data={{
                      "Cakupan Produk": pol.scope.productTypes.map(pt => PRODUCT_LABELS[pt]).join(", "),
                      "Komisi Langsung": `${formatBasisLabel(pol.personal)}${pol.useAgentFlatOverride ? " (penyesuaian tarif mitra aktif)" : ""}`,
                      "Komisi Jaringan": pol.overrides.length ? pol.overrides.map(t => `Tingkat ${t.depth}: ${formatBasisLabel(t.basis)} (min level peringkat ${t.minLevelRank})`).join(" · ") : "Tanpa komisi jaringan",
                      "Masa Tunggu": `${pol.holdDays} hari`,
                      "Kebijakan Pembatalan": CLAWBACK_LABELS[pol.clawback],
                      [`Simulasi 1 Kontrak (${rupiahSingkat(sampleContract)})`]: `Langsung ${rupiah(preview.personal)} · Override jaringan ${rupiah(networkTotal)} · Total komisi gabungan (langsung + jaringan) ${rupiah(preview.totalPotential)}`,
                      Catatan: pol.notes || "-",
                    }}
                  />
                  {can("commission.policy") && (
                    <div className="panel-body admin-actions">
                      <button className="admin-button" onClick={() => setPolicyModal(pol)}>Ubah kebijakan</button>
                      {pol.status === "ACTIVE" && (
                        <button
                          className="text-button"
                          onClick={() => transact(s => retireCommissionPolicy(s, pol.id), `Kebijakan ${pol.id} dinonaktifkan`, "Komisi", "commission.policy")}
                        >
                          Nonaktifkan
                        </button>
                      )}
                    </div>
                  )}
                </Panel>
              );
            })}
          </div>
        </div>
      )}

      {tab === "Penghargaan" && (
        <div style={{ display: "grid", gap: 16 }}>
          <Panel
            title="Program Penghargaan Kinerja"
            subtitle="Evaluasi penghargaan menggunakan evaluasi kuartal terkunci (satu kali per mitra)"
            action={
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {!isQ4Locked && can("agent.period_lock") && (
                  <button
                    className="admin-button"
                    onClick={() => transact(s => { lockCareerPeriod(s, "2026-Q4", actor.id); evaluateRewardPrograms(s); }, "Kuartal 2026-Q4 dikunci dan penghargaan dievaluasi", "Penghargaan", "agent.period_lock")}
                  >
                    <ShieldCheck size={14} /> Kunci 2026-Q4 & Evaluasi Penghargaan
                  </button>
                )}
                {isQ4Locked && (can("commission.approve") || can("payout.prepare")) && (
                  <button
                    className="admin-button"
                    onClick={() => transact(s => { evaluateRewardPrograms(s); }, "Evaluasi penghargaan diperbarui dari data terkunci", "Penghargaan", can("commission.approve") ? "commission.approve" : "payout.prepare")}
                  >
                    <RefreshCw size={14} /> Evaluasi dari Kuartal Terkunci
                  </button>
                )}
              </div>
            }
          >
            <div className="dashboard-grid" style={{ padding: 16 }}>
              {programs.map(prog => {
                const topAgent = state.agents[0];
                const progState = topAgent ? liveRewardProgress(state, topAgent.id, prog) : null;
                return (
                  <div key={prog.id} style={{ border: "1px solid var(--a-line)", borderRadius: 8, padding: 16, display: "grid", gap: 8 }}>
                    <div className="flex-between">
                      <b>{prog.name}</b>
                      <Badge>{POLICY_STATUS_LABELS[prog.status]}</Badge>
                    </div>
                    <p className="muted" style={{ fontSize: 12 }}>
                      Target: {CAREER_METRIC_LABELS[prog.metric]} ≥ {prog.threshold} · Periode {prog.periodId}
                    </p>
                    <p style={{ fontSize: 13 }}>
                      Hadiah: <b>{prog.reward.kind === "CASH" ? rupiah(prog.reward.amount) : prog.reward.description}</b>
                    </p>
                    {progState && (
                      <div>
                        <div className="flex-between" style={{ fontSize: 11, marginBottom: 4 }}>
                          <span>Progres berjalan ({topAgent.name})</span>
                          <b>{progState.current} / {progState.threshold}</b>
                        </div>
                        <Progress value={progState.percent} />
                      </div>
                    )}
                    <small className="muted">{prog.notes}</small>
                  </div>
                );
              })}
            </div>
          </Panel>

          <DataTable
            title="capaian penghargaan"
            rows={achievements}
            columns={[
              { label: "Mitra", value: a => agentName(a.agentId), render: a => <Person name={agentName(a.agentId)} sub={a.agentId} href={`/admin/agen/${a.agentId}`} /> },
              { label: "Program", value: a => programs.find(p => p.id === a.programId)?.name ?? a.programId },
              { label: "Periode", value: a => a.periodId },
              { label: "Capaian", value: a => a.value },
              { label: "Status", value: a => ACHIEVEMENT_STATUS_LABELS[a.status] ?? a.status, render: a => <Badge>{ACHIEVEMENT_STATUS_LABELS[a.status] ?? a.status}</Badge> },
              {
                label: "Aksi",
                value: a => a.id,
                render: a => (
                  <div style={{ display: "flex", gap: 8 }}>
                    {a.status === "ELIGIBLE" && can("commission.approve") && (
                      <button
                        className="text-button"
                        onClick={() => transact(s => approveRewardAchievement(s, a.id, actor.id), `Penghargaan ${a.id} disetujui Owner`, "Penghargaan", "commission.approve")}
                      >
                        Setujui penghargaan
                      </button>
                    )}
                    {a.status === "APPROVED" && can("payout.prepare") && programs.find(p => p.id === a.programId)?.reward.kind === "NON_CASH" && (
                      <button
                        className="text-button"
                        onClick={() => transact(s => fulfillRewardAchievement(s, a.id), `Penghargaan ${a.id} ditandai diserahkan`, "Penghargaan", "payout.prepare")}
                      >
                        Tandai diserahkan
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}

      {detailEntry && (
        <Modal title="Rincian Komisi" onClose={() => setDetailEntry(null)}>
          <Fields
            data={{
              Mitra: `${agentName(detailEntry.agentId)} (${detailEntry.agentId})`,
              Nominal: rupiah(detailEntry.amount),
              Jenis: ENTRY_TYPE_LABELS[detailEntry.type],
              Status: LEDGER_STATUS_LABELS[derivedCommissionStatus(detailEntry, state, DEMO_TODAY)],
              "Tanggal Perolehan": dateLabel(detailEntry.earnedOn),
              "Mulai Dapat Dicairkan": dateLabel(detailEntry.payableFrom),
              Booking: detailEntry.bookingId ? <Link className="text-button" href={`/admin/booking/${detailEntry.bookingId}`}>{detailEntry.bookingId}</Link> : "-",
              "Dasar Perhitungan": `${BASIS_KIND_LABELS[detailEntry.basisSnapshot.basisKind] ?? detailEntry.basisSnapshot.basisKind} · Nilai kontrak ${rupiah(detailEntry.basisSnapshot.contractAmount)}`,
              "Syarat Kualifikasi": TRIGGER_LABELS[detailEntry.basisSnapshot.trigger as CommissionTrigger] ?? "Penyesuaian manual",
              Kebijakan: detailEntry.policyId ? `${policies.find(p => p.id === detailEntry.policyId)?.name ?? detailEntry.policyId} (v${detailEntry.policyVersion})` : "Manual",
              "Pencairan Terkait": detailEntry.payoutId ? <Link className="text-button" href={`/admin/komisi/${detailEntry.payoutId}`}>{detailEntry.payoutId}</Link> : "Belum masuk pencairan",
              Keterangan: detailEntry.reason,
            }}
          />
          <p className="muted" style={{ fontSize: 11, marginTop: 12, borderTop: "1px solid var(--a-line)", paddingTop: 10 }}>
            Referensi internal: {detailEntry.id} · Dicatat oleh {userName(detailEntry.createdBy)}
          </p>
        </Modal>
      )}

      {showPrepareModal && <PreparePayoutModal onClose={() => setShowPrepareModal(false)} />}
      {showAdjustModal && <AdjustmentModal onClose={() => setShowAdjustModal(false)} />}
      {policyModal && <PolicyModal initial={policyModal === "NEW" ? null : policyModal} onClose={() => setPolicyModal(null)} />}
      {payPayoutId && <MarkPaidModal payoutId={payPayoutId} onClose={() => setPayPayoutId(null)} />}
      {voidPayoutId && <VoidPayoutModal payoutId={voidPayoutId} onClose={() => setVoidPayoutId(null)} />}
      {previewPayoutSlipId && (
        <PdfPreviewModal
          title={`Slip Pencairan ${previewPayoutSlipId}`}
          buildModel={() => payoutSlipDocument(state, previewPayoutSlipId)}
          onClose={() => setPreviewPayoutSlipId(null)}
        />
      )}
      {previewStatementAgentId && (
        <PdfPreviewModal
          title={`Laporan Komisi ${agentName(previewStatementAgentId)}`}
          buildModel={() => commissionStatementDocument(state, previewStatementAgentId)}
          onClose={() => setPreviewStatementAgentId(null)}
        />
      )}
    </>
  );
}

function PreparePayoutModal({ onClose }: { onClose: () => void }) {
  const { state, transact, actor } = useDemo();
  const [agentId, setAgentId] = useState(state.agents[0]?.id ?? "");
  const [periodLabel, setPeriodLabel] = useState("Oktober 2026");

  const eligible = (state.commissionLedger ?? []).filter(
    e => e.agentId === agentId && derivedCommissionStatus(e, state, DEMO_TODAY) === "PAYABLE" && !e.payoutId,
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() => eligible.map(e => e.id));

  const handleAgentChange = (nextAgentId: string) => {
    setAgentId(nextAgentId);
    const nextEligible = (state.commissionLedger ?? []).filter(
      e => e.agentId === nextAgentId && derivedCommissionStatus(e, state, DEMO_TODAY) === "PAYABLE" && !e.payoutId,
    );
    setSelectedIds(nextEligible.map(e => e.id));
  };

  const toggle = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const chosen = eligible.filter(e => selectedIds.includes(e.id));
  const gross = chosen.filter(e => e.amount > 0).reduce((s, e) => s + e.amount, 0);
  const deductions = chosen.filter(e => e.amount < 0).reduce((s, e) => s + e.amount, 0);
  const net = gross + deductions;

  return (
    <Modal title="Siapkan Pencairan Komisi" onClose={onClose} wide>
      <form
        className="admin-form"
        onSubmit={e => {
          e.preventDefault();
          if (transact(s => { preparePayout(s, agentId, selectedIds, periodLabel, actor.id, DEMO_TODAY); }, "Draf pencairan komisi berhasil disiapkan", "Komisi", "payout.prepare")) {
            onClose();
          }
        }}
      >
        <div className="form-grid">
          <label>
            Mitra Penerima
            <select value={agentId} onChange={e => handleAgentChange(e.target.value)}>
              {state.agents.map(a => (
                <option key={a.id} value={a.id}>{a.name} ({a.code})</option>
              ))}
            </select>
          </label>
          <label>
            Label Periode Pencairan
            <input value={periodLabel} onChange={e => setPeriodLabel(e.target.value)} required />
          </label>
        </div>

        <div style={{ border: "1px solid var(--a-line)", borderRadius: 8, padding: 12, display: "grid", gap: 8, maxHeight: 260, overflowY: "auto" }}>
          <b style={{ fontSize: 12 }}>Entri Komisi Siap Dibayar ({eligible.length})</b>
          {eligible.length === 0 ? (
            <p className="muted" style={{ fontSize: 13 }}>Mitra ini belum memiliki entri komisi berstatus Siap Bayar.</p>
          ) : (
            eligible.map(item => (
              <label key={item.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => toggle(item.id)} />
                  <span>{item.id} · {ENTRY_TYPE_LABELS[item.type]} ({item.bookingId || "Manual"})</span>
                </span>
                <b style={{ color: item.amount < 0 ? "#b3261e" : undefined }}>{rupiah(item.amount)}</b>
              </label>
            ))
          )}
        </div>

        <div className="admin-notice">
          Bruto: <b>{rupiah(gross)}</b> · Potongan: <b>{rupiah(deductions)}</b> · Total Bersih Pencairan: <b>{rupiah(net)}</b>
        </div>

        <div className="modal-actions">
          <button type="button" className="admin-button" onClick={onClose}>Batal</button>
          <button type="submit" className="admin-button primary" disabled={chosen.length === 0 || net <= 0}>Simpan Draf Pencairan</button>
        </div>
      </form>
    </Modal>
  );
}

function MarkPaidModal({ payoutId, onClose }: { payoutId: string; onClose: () => void }) {
  const { transact, actor } = useDemo();
  const [reference, setReference] = useState(`TRF-SIM-${payoutId.slice(-6)}`);
  return (
    <Modal title={`Catat Pembayaran Pencairan ${payoutId}`} onClose={onClose}>
      <form
        className="admin-form"
        onSubmit={e => {
          e.preventDefault();
          if (transact(s => markPayoutPaid(s, payoutId, reference, actor.id, DEMO_TODAY), `Pencairan ${payoutId} ditandai dibayar (simulasi)`, "Komisi", "commission.pay")) {
            onClose();
          }
        }}
      >
        <p className="admin-notice">Pencatatan pembayaran simulasi showcase — tidak mengirim transfer bank riil. Pencairan dibayar tidak dapat diubah kembali.</p>
        <label>
          Referensi Transfer Simulasi
          <input value={reference} onChange={e => setReference(e.target.value)} required maxLength={80} />
        </label>
        <div className="modal-actions">
          <button type="button" className="admin-button" onClick={onClose}>Batal</button>
          <button type="submit" className="admin-button primary">Konfirmasi Dibayar</button>
        </div>
      </form>
    </Modal>
  );
}

function VoidPayoutModal({ payoutId, onClose }: { payoutId: string; onClose: () => void }) {
  const { state, transact, can } = useDemo();
  const payout = (state.payouts ?? []).find(p => p.id === payoutId);
  const [reason, setReason] = useState("");
  if (!payout) return null;
  const neededPermission = can("commission.approve") ? "commission.approve" : "payout.prepare";
  return (
    <Modal title={`Batalkan Pencairan ${payoutId}`} onClose={onClose}>
      <form
        className="admin-form"
        onSubmit={e => {
          e.preventDefault();
          if (transact(s => voidPayout(s, payoutId, reason), `Pencairan ${payoutId} dibatalkan`, "Komisi", neededPermission)) onClose();
        }}
      >
        <p className="muted" style={{ fontSize: 13 }}>Entri komisi dalam pencairan ini akan dilepas kembali ke status Siap Bayar.</p>
        <label>
          Alasan Pembatalan
          <input value={reason} onChange={e => setReason(e.target.value)} required minLength={4} placeholder="Contoh: Koreksi periode atau entri" />
        </label>
        <div className="modal-actions">
          <button type="button" className="admin-button" onClick={onClose}>Tutup</button>
          <button type="submit" className="admin-button primary">Batalkan Pencairan</button>
        </div>
      </form>
    </Modal>
  );
}

function AdjustmentModal({ onClose }: { onClose: () => void }) {
  const { state, transact, actor } = useDemo();
  const [agentId, setAgentId] = useState(state.agents[0]?.id ?? "");
  const [amount, setAmount] = useState("250000");
  const [reason, setReason] = useState("");
  return (
    <Modal title="Penyesuaian Komisi Manual" onClose={onClose}>
      <form
        className="admin-form"
        onSubmit={e => {
          e.preventDefault();
          if (transact(s => addManualAdjustment(s, agentId, Number(amount), reason, actor.id), "Penyesuaian komisi dicatat ke buku besar", "Komisi", "commission.approve")) onClose();
        }}
      >
        <label>
          Mitra
          <select value={agentId} onChange={e => setAgentId(e.target.value)}>
            {state.agents.map(a => <option key={a.id} value={a.id}>{a.name} ({a.code})</option>)}
          </select>
        </label>
        <label>
          Nominal (IDR, gunakan negatif untuk koreksi/deduksi)
          <input type="number" step={1} value={amount} onChange={e => setAmount(e.target.value)} required />
        </label>
        <label>
          Alasan Penyesuaian
          <input value={reason} onChange={e => setReason(e.target.value)} required minLength={4} placeholder="Contoh: Koreksi selisih kurs atau penghapusan defisit" />
        </label>
        <div className="modal-actions">
          <button type="button" className="admin-button" onClick={onClose}>Batal</button>
          <button type="submit" className="admin-button primary">Simpan Penyesuaian</button>
        </div>
      </form>
    </Modal>
  );
}

function PolicyModal({ initial, onClose }: { initial: CommissionPolicy | null; onClose: () => void }) {
  const { transact } = useDemo();
  const [name, setName] = useState(initial?.name ?? "Kebijakan Komisi Promo Q4");
  const [status, setStatus] = useState<CommissionPolicy["status"]>(initial?.status ?? "ACTIVE");
  const [effectiveFrom, setEffectiveFrom] = useState(initial?.effectiveFrom ?? "2026-10-01");
  const [effectiveTo, setEffectiveTo] = useState(initial?.effectiveTo ?? "");
  const [productType, setProductType] = useState<ProductType>(initial?.scope.productTypes[0] ?? "UMRAH");
  const [trigger, setTrigger] = useState<CommissionTrigger>(initial?.trigger ?? "FULLY_PAID");
  const [basisKind, setBasisKind] = useState<CommissionBasisKind>(initial?.personal.kind ?? "FLAT_PER_PILGRIM");
  const [personalAmount, setPersonalAmount] = useState(String(initial?.personal.amount ?? 1000000));
  const [personalBps, setPersonalBps] = useState(String(initial?.personal.basisPoints ?? 100));
  const [personalCap, setPersonalCap] = useState(String(initial?.personal.cap ?? 0));
  const [override1, setOverride1] = useState(String(initial?.overrides[0]?.basis.amount ?? 250000));
  const [override2, setOverride2] = useState(String(initial?.overrides[1]?.basis.amount ?? 100000));
  const [holdDays, setHoldDays] = useState(String(initial?.holdDays ?? 3));
  const [notes, setNotes] = useState(initial?.notes ?? "Contoh konfigurasi demo — dapat disesuaikan per kebutuhan travel.");

  const draftPolicy: CommissionPolicy = {
    id: initial?.id ?? "",
    version: initial?.version ?? 1,
    name,
    status,
    effectiveFrom,
    effectiveTo,
    scope: { productTypes: [productType], packageIds: initial?.scope.packageIds ?? [] },
    trigger,
    personal: {
      kind: basisKind,
      amount: basisKind === "FLAT_PER_PILGRIM" ? Math.round(Number(personalAmount) || 0) : 0,
      basisPoints: basisKind === "PERCENT_OF_CONTRACT" ? Math.round(Number(personalBps) || 0) : 0,
      cap: basisKind === "PERCENT_OF_CONTRACT" ? Math.round(Number(personalCap) || 0) : 0,
    },
    personalByLevel: initial?.personalByLevel ?? [],
    useAgentFlatOverride: initial?.useAgentFlatOverride ?? false,
    overrides: [
      ...(Number(override1) > 0 ? [{ depth: 1, basis: { kind: "FLAT_PER_PILGRIM" as const, amount: Math.round(Number(override1)), basisPoints: 0, cap: 0 }, minLevelRank: 1 }] : []),
      ...(Number(override2) > 0 ? [{ depth: 2, basis: { kind: "FLAT_PER_PILGRIM" as const, amount: Math.round(Number(override2)), basisPoints: 0, cap: 0 }, minLevelRank: 3 }] : []),
    ],
    holdDays: Math.round(Number(holdDays) || 0),
    clawback: initial?.clawback ?? "NET_AGAINST_FUTURE",
    notes,
  };
  const preview = previewPolicyCalculation(draftPolicy, productType === "HAJJ_SPECIAL" ? 200000000 : 30000000);
  const previewNetworkTotal = preview.overrides.reduce((s, o) => s + o.amount, 0);

  return (
    <Modal title={initial ? `Ubah Kebijakan ${initial.id}` : "Tambah Kebijakan Komisi"} onClose={onClose} wide>
      <form
        className="admin-form"
        onSubmit={e => {
          e.preventDefault();
          if (transact(s => saveCommissionPolicy(s, draftPolicy), `Kebijakan "${draftPolicy.name}" disimpan`, "Komisi", "commission.policy")) {
            onClose();
          }
        }}
      >
        <div className="form-grid">
          <label>
            Nama Kebijakan
            <input value={name} onChange={e => setName(e.target.value)} required minLength={3} />
          </label>
          <label>
            Status Kebijakan
            <select value={status} onChange={e => setStatus(e.target.value as CommissionPolicy["status"])}>
              <option value="ACTIVE">Aktif</option>
              <option value="DRAFT">Draf</option>
              <option value="RETIRED">Nonaktif</option>
            </select>
          </label>
        </div>
        <div className="form-grid">
          <label>
            Produk Berlaku
            <select value={productType} onChange={e => setProductType(e.target.value as ProductType)}>
              <option value="UMRAH">Umrah</option>
              <option value="HAJJ_SPECIAL">Haji Khusus</option>
            </select>
          </label>
          <label>
            Syarat Kualifikasi
            <select value={trigger} onChange={e => setTrigger(e.target.value as CommissionTrigger)}>
              <option value="FULLY_PAID">Pembayaran lunas</option>
              <option value="FIRST_PAYMENT_VERIFIED">Pembayaran pertama terverifikasi</option>
              <option value="DEPARTED">Sudah berangkat</option>
            </select>
          </label>
        </div>
        <div className="form-grid">
          <label>
            Berlaku Dari
            <input type="date" value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} required />
          </label>
          <label>
            Berlaku Hingga (opsional)
            <input type="date" value={effectiveTo} onChange={e => setEffectiveTo(e.target.value)} />
          </label>
        </div>
        <div className="form-grid">
          <label>
            Jenis Perhitungan Langsung
            <select value={basisKind} onChange={e => setBasisKind(e.target.value as CommissionBasisKind)}>
              <option value="FLAT_PER_PILGRIM">Nominal Tetap per Jamaah (Rp)</option>
              <option value="PERCENT_OF_CONTRACT">Persentase Kontrak (Basis Points)</option>
            </select>
          </label>
          {basisKind === "FLAT_PER_PILGRIM" ? (
            <label>
              Nominal Langsung (Rp)
              <input type="number" min={0} step={1} value={personalAmount} onChange={e => setPersonalAmount(e.target.value)} required />
            </label>
          ) : (
            <label>
              Basis Points (100 bps = 1%)
              <input type="number" min={1} max={5000} step={1} value={personalBps} onChange={e => setPersonalBps(e.target.value)} required />
            </label>
          )}
        </div>
        <div className="form-grid">
          {basisKind === "PERCENT_OF_CONTRACT" && (
            <label>
              Batas Maksimum Komisi (Rp, 0 = tanpa batas)
              <input type="number" min={0} step={1} value={personalCap} onChange={e => setPersonalCap(e.target.value)} />
            </label>
          )}
          <label>
            Masa Tunggu (hari)
            <input type="number" min={0} max={90} value={holdDays} onChange={e => setHoldDays(e.target.value)} required />
          </label>
          <label>
            Komisi Jaringan Tingkat 1 (Rp, 0 = nonaktif)
            <input type="number" min={0} step={1} value={override1} onChange={e => setOverride1(e.target.value)} />
          </label>
          <label>
            Komisi Jaringan Tingkat 2 (Rp, Koordinator ke atas)
            <input type="number" min={0} step={1} value={override2} onChange={e => setOverride2(e.target.value)} />
          </label>
        </div>
        <label>
          Catatan Kebijakan
          <input value={notes} onChange={e => setNotes(e.target.value)} />
        </label>
        <div className="admin-notice">
          Simulasi 1 kontrak ({productType === "HAJJ_SPECIAL" ? "Rp 200 jt" : "Rp 30 jt"}): Langsung <b>{rupiah(preview.personal)}</b> · Override jaringan <b>{rupiah(previewNetworkTotal)}</b> · Total komisi gabungan (langsung + jaringan) <b>{rupiah(preview.totalPotential)}</b>. Level tersedia: {DEFAULT_CAREER_LEVELS.map(l => l.name).join(", ")}.
        </div>
        <div className="modal-actions">
          <button type="button" className="admin-button" onClick={onClose}>Batal</button>
          <button type="submit" className="admin-button primary">Simpan Kebijakan</button>
        </div>
      </form>
    </Modal>
  );
}
