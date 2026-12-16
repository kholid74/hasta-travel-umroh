"use client";
import { useState } from "react";
import Link from "next/link";
import { BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, Award, BriefcaseBusiness, CalendarCheck2, Contact, ShieldAlert, TrendingUp, UserX, Wallet } from "lucide-react";
import { exportExcel } from "@/lib/admin/export";
import { dateLabel } from "@/lib/admin/model";
import { executiveInsightsSummary } from "@/lib/admin/wave4-selectors";
import { rupiah, rupiahSingkat } from "@/lib/format";
import { useDemo } from "./Store";
import { Badge, DataTable, PageHeader, Panel, SelectFilter, SimulationDate, Stat } from "./ui";

export default function ExecutiveInsights() {
  const { state } = useDemo();
  const [from, setFrom] = useState("2026-09-01");
  const [to, setTo] = useState("2026-10-31");
  const [statusFilter, setStatusFilter] = useState("");

  const summary = executiveInsightsSummary(state, from, to);
  const filteredDepartures = summary.departureRows.filter(d => !statusFilter || d.status === statusFilter);

  const chartData = summary.departureRows.map(d => ({
    name: d.id.replace("UMR-", ""),
    nilaiBookingJuta: Math.round(d.revenue / 1_000_000),
    kasMasukJuta: Math.round(d.collected / 1_000_000),
    biayaAktualJuta: Math.round(d.actualExpenses / 1_000_000),
  }));

  const applyPreset = (preset: "simulasi" | "oktober" | "semua") => {
    if (preset === "simulasi") { setFrom("2026-09-01"); setTo("2026-10-31"); return; }
    if (preset === "oktober") { setFrom("2026-10-01"); setTo("2026-10-31"); return; }
    setFrom(""); setTo("");
  };

  const handleExport = () => {
    exportExcel(
      "analisis-eksekutif-hasta",
      ["Keberangkatan", "Tanggal", "Status", "Okupansi (%)", "Booking Periode", "Nilai Booking", "Kas Terverifikasi (Periode)", "Biaya Aktual", "Komisi Neto Periode", "Nilai Kontrak Stlh Biaya"],
      filteredDepartures.map(d => [
        d.id,
        d.date,
        d.status,
        d.occupancyPct,
        d.periodBookings,
        d.revenue,
        d.collected,
        d.actualExpenses,
        d.accruedCommission,
        d.contractAfterRecordedCosts,
      ]),
    );
  };

  return (
    <>
      <PageHeader
        title="Analisis Eksekutif"
        description="Ringkasan manajemen lintas penjualan kontrak, arus kas terverifikasi, komisi buku besar, biaya tercatat, dan pemantauan operasional."
        actions={
          <div className="admin-actions" style={{ flexWrap: "wrap" }}>
            <SimulationDate />
            <input type="date" aria-label="Tanggal mulai insight" value={from} onChange={e => setFrom(e.target.value)} />
            <span className="muted">s.d.</span>
            <input type="date" aria-label="Tanggal akhir insight" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} />
            <button type="button" className="admin-button" onClick={() => applyPreset("simulasi")}>Sep–Okt 2026</button>
            <button type="button" className="admin-button" onClick={() => applyPreset("oktober")}>Okt 2026</button>
            <button type="button" className="admin-button" onClick={() => applyPreset("semua")}>Semua</button>
            <button type="button" className="admin-button" onClick={handleExport}>Ekspor Excel</button>
          </div>
        }
      />

      <p className="admin-notice" style={{ marginBottom: 20 }}>
        Angka berasal dari buku besar operasional simulasi (bukan laporan keuangan teraudit/pajak). Nilai kontrak booking dipisahkan jelas dari kas masuk terverifikasi, HPP rencana, biaya aktual, komisi bruto, komisi neto, dan pencairan dibayar.
      </p>

      <div className="admin-stats">
        <Stat
          label="Nilai kontrak booking"
          value={rupiahSingkat(summary.bookingValue)}
          detail={`${summary.bookingCount} booking periode · piutang cohort ${rupiahSingkat(summary.bookingOutstanding)}`}
          icon={<BriefcaseBusiness size={16} />}
        />
        <Stat
          label="Kas masuk terverifikasi"
          value={rupiahSingkat(summary.verifiedCash)}
          detail={`Tanggal verifikasi bayar (Umrah + Haji ${rupiahSingkat(summary.hajjVerifiedCash)}) · total piutang ${rupiahSingkat(summary.allActiveOutstanding)}`}
          icon={<Wallet size={16} />}
        />
        <Stat
          label="Biaya aktual & HPP rencana"
          value={rupiahSingkat(summary.actualExpenses)}
          detail={`HPP rencana Umrah (kapasitas penuh): ${rupiahSingkat(summary.plannedHppUmrah)} · semua batch (+Haji): ${rupiahSingkat(summary.totalPlannedHpp)}`}
          icon={<TrendingUp size={16} />}
        />
        <Stat
          label="Komisi neto buku besar"
          value={rupiahSingkat(summary.netCommission)}
          detail={`Bruto ${rupiahSingkat(summary.grossCommission)} · dibayar periode ${rupiahSingkat(summary.paidPayouts)} · disetujui blm bayar ${rupiahSingkat(summary.approvedUnpaidPayouts)}`}
          icon={<Award size={16} />}
        />
        <Stat
          label="Nilai kontrak setelah biaya tercatat"
          value={rupiahSingkat(summary.contractAfterRecordedCosts)}
          detail={`Kontrak minus biaya & akrual komisi (bukan laba teraudit) · total saldo komisi: ${rupiahSingkat(summary.allLedgerNetEarned)}`}
          icon={<TrendingUp size={16} />}
        />
      </div>

      {summary.bookingCount === 0 && summary.verifiedCash === 0 && summary.actualExpenses === 0 ? (
        <Panel title="Tidak ada transaksi pada rentang tanggal terpilih">
          <div className="panel-body stack">
            <p className="muted">Tidak ada booking, pembayaran terverifikasi, atau pengeluaran tercatat pada periode {from || "awal"} s.d. {to || "akhir"}.</p>
            <div><button type="button" className="admin-button primary" onClick={() => applyPreset("simulasi")}>Kembali ke periode simulasi Sep–Okt 2026</button></div>
          </div>
        </Panel>
      ) : (
        <div className="dashboard-grid">
          <Panel title="Nilai booking vs kas vs biaya per keberangkatan" subtitle="Dalam jutaan rupiah pada periode terpilih">
            <div className="chart-wrap" style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 12, right: 16, bottom: 8, left: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="#e6eadc" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} />
                  <YAxis tick={{ fontSize: 10 }} axisLine={false} />
                  <Tooltip contentStyle={{ fontSize: 11 }} />
                  <Bar isAnimationActive={false} name="Nilai Booking (Jt)" dataKey="nilaiBookingJuta" fill="#2d4a35" radius={[3, 3, 0, 0]} />
                  <Bar isAnimationActive={false} name="Kas Terverifikasi (Jt)" dataKey="kasMasukJuta" fill="#5a7849" radius={[3, 3, 0, 0]} />
                  <Bar isAnimationActive={false} name="Biaya Aktual (Jt)" dataKey="biayaAktualJuta" fill="#c0841b" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Risiko & pengawasan operasional" subtitle="Tersinkronisasi langsung dengan modul operasional & kepatuhan" action={<AlertTriangle size={18} />}>
            <div className="alert-list">
              <Link href="/admin/insiden">
                <span className="alert-icon"><AlertTriangle size={16} /></span>
                <span style={{ flex: 1 }}><b>Insiden lapangan aktif</b><small>{summary.highIncidentsCount} prioritas tinggi menunggu tindak lanjut</small></span>
                <strong>{summary.openIncidentsCount}</strong>
              </Link>
              <Link href="/admin/monitoring-presensi">
                <span className="alert-icon"><CalendarCheck2 size={16} /></span>
                <span style={{ flex: 1 }}><b>Catatan presensi tidak hadir</b><small>Perlu konfirmasi koordinator lapangan</small></span>
                <strong>{summary.attendanceAbsentCount}</strong>
              </Link>
              <Link href="/admin/keberangkatan">
                <span className="alert-icon"><UserX size={16} /></span>
                <span style={{ flex: 1 }}><b>Keberangkatan persiapan tanpa Tour Leader</b><small>Tetapkan Tour Leader di Pusat Kendali</small></span>
                <strong>{summary.unassignedTlCount}</strong>
              </Link>
              <Link href="/admin/kepatuhan">
                <span className="alert-icon"><ShieldAlert size={16} /></span>
                <span style={{ flex: 1 }}><b>Eksepsi kepatuhan dokumen &amp; paspor</b><small>Paspor, visa, atau dokumen belum lengkap</small></span>
                <strong>{summary.complianceIssueCount}</strong>
              </Link>
              <Link href="/admin/crm">
                <span className="alert-icon"><Contact size={16} /></span>
                <span style={{ flex: 1 }}><b>Lead jatuh tempo follow-up</b><small>{summary.leadConverted} dari {summary.leadTotal} lead menjadi booking</small></span>
                <strong>{summary.dueFollowUps}</strong>
              </Link>
            </div>
          </Panel>
        </div>
      )}

      <Panel
        title="Ekonomi & okupansi keberangkatan"
        subtitle="Nilai periode dihitung dari booking dan biaya dalam rentang tanggal; okupansi mencerminkan jamaah terdaftar aktual."
        action={
          <SelectFilter
            label="Semua status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[{ value: "Persiapan", label: "Persiapan" }, { value: "Berangkat", label: "Berangkat" }, { value: "Selesai", label: "Selesai" }]}
          />
        }
      >
        <DataTable
          title="ekonomi-keberangkatan"
          rows={filteredDepartures}
          columns={[
            {
              label: "Keberangkatan",
              value: d => d.id,
              render: d => (
                <Link href={`/admin/keberangkatan/${d.id}`} className="table-link">
                  <b>{d.id}</b>
                  <small>{dateLabel(d.date)} · {d.packageName}</small>
                </Link>
              ),
            },
            {
              label: "Okupansi",
              value: d => d.occupancyPct,
              render: d => `${d.booked}/${d.capacity} (${d.occupancyPct}%)`,
            },
            {
              label: "Nilai booking",
              value: d => d.revenue,
              render: d => rupiah(d.revenue),
            },
            {
              label: "Biaya aktual / HPP",
              value: d => d.actualExpenses,
              render: d => (
                <div>
                  <b>{rupiah(d.actualExpenses)}</b>
                  <small style={{ display: "block" }} className="muted">HPP: {d.plannedCost ? rupiahSingkat(d.plannedCost) : d.costingStatus}</small>
                </div>
              ),
            },
            {
              label: "Komisi tercatat",
              value: d => d.accruedCommission,
              render: d => rupiah(d.accruedCommission),
            },
            {
              label: "Kontrak stlh biaya",
              value: d => d.contractAfterRecordedCosts,
              render: d => <b>{rupiah(d.contractAfterRecordedCosts)}</b>,
            },
            {
              label: "Kesiapan & status",
              value: d => d.status,
              render: d => (
                <div>
                  <Badge>{d.status}</Badge>
                  <small style={{ display: "block", marginTop: 4 }} className="muted">{d.readinessPct}% · {d.openIncidents} insiden</small>
                </div>
              ),
            },
          ]}
        />
      </Panel>

      <div className="two-columns section-gap">
        <Panel title="Performa agen & komisi" subtitle="Terekonsiliasi dengan buku besar komisi agen" action={<Link className="text-button" href="/admin/komisi">Buka modul komisi →</Link>}>
          <DataTable
            title="performa-agen-eksekutif"
            rows={summary.agentRows.slice().sort((a, b) => b.salesTotal - a.salesTotal)}
            columns={[
              {
                label: "Agen / mitra",
                value: r => r.agent.name,
                render: r => (
                  <Link href={`/admin/agen/${r.agent.id}`} className="table-link">
                    <b>{r.agent.name}</b>
                    <small>{r.agent.code} · {r.agent.city}</small>
                  </Link>
                ),
              },
              { label: "Booking periode", value: r => r.bookingCount },
              { label: "Nilai penjualan", value: r => r.salesTotal, render: r => rupiah(r.salesTotal) },
              {
                label: "Akrual periode / saldo siap bayar",
                value: r => r.periodCommission,
                render: r => (
                  <div>
                    <b>{rupiah(r.periodCommission)}</b>
                    <small style={{ display: "block" }} className="muted">Neto total {rupiahSingkat(r.netCommission)} · Siap bayar: {rupiahSingkat(r.payableCommission)}</small>
                  </div>
                ),
              },
            ]}
          />
        </Panel>

        <Panel title="Corong konversi CRM (Saat ini)" subtitle="Distribusi tahap lead dan rasio konversi" action={<Link className="text-button" href="/admin/crm">Buka CRM →</Link>}>
          <div className="panel-body stack">
            {summary.leadBreakdown.map(row => (
              <div className="flex-between" key={row.stage} style={{ padding: "6px 0", borderBottom: "1px solid var(--border-soft, #eaede5)" }}>
                <span><Badge>{row.stage}</Badge></span>
                <span><b>{row.count}</b> lead <small className="muted">({row.converted} booking)</small></span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
