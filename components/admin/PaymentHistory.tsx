"use client";
import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { useDemo } from "./Store";
import { Badge, DataTable, Empty, Fields, Panel } from "./ui";
import { dateLabel, financialBalance, paymentStatus, verifyPayment } from "@/lib/admin/model";
import { documentMoney } from "@/lib/admin/financial-documents";
import { exportExcel } from "@/lib/admin/export";
import FinancialDocuments from "./FinancialDocuments";

type SortOption = "newest" | "oldest" | "highest" | "lowest";
const PORTAL_PAGE_SIZE = 5;

export default function PaymentHistory({
  bookingId,
  action,
  variant = "table",
}: {
  bookingId: string;
  action?: ReactNode;
  variant?: "table" | "portal";
}) {
  const { state, transact, can } = useDemo();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [page, setPage] = useState(1);

  const booking = state.bookings.find(b => b.id === bookingId);
  if (!booking) return <Empty title="Booking tidak ditemukan" />;
  const balance = financialBalance(state, booking);

  if (variant === "portal") {
    const q = query.trim().toLocaleLowerCase("id");
    const filtered = balance.history
      .filter(p => !statusFilter || p.status === statusFilter)
      .filter(p => {
        if (!q) return true;
        return [p.id, p.reference ?? "", p.method, p.status, dateLabel(p.date), String(p.amount)]
          .some(v => v.toLocaleLowerCase("id").includes(q));
      })
      .slice()
      .sort((a, b) => {
        if (sortBy === "oldest") return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
        if (sortBy === "highest") return b.amount - a.amount || b.date.localeCompare(a.date);
        if (sortBy === "lowest") return a.amount - b.amount || b.date.localeCompare(a.date);
        return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
      });

    const pages = Math.max(1, Math.ceil(filtered.length / PORTAL_PAGE_SIZE));
    const currentPage = Math.min(page, pages);
    const visible = filtered.slice((currentPage - 1) * PORTAL_PAGE_SIZE, currentPage * PORTAL_PAGE_SIZE);

    return (
      <Panel title="Riwayat pembayaran" action={action}>
        <Fields
          data={{
            "Total Harga Paket": documentMoney(balance.contract),
            "Total Pembayaran Terverifikasi": documentMoney(balance.collected),
            "Sisa Tagihan": documentMoney(balance.balance),
            Status: <Badge>{paymentStatus(state, booking)}</Badge>,
          }}
        />
        <p className="admin-notice">
          Hanya pembayaran Terverifikasi mengurangi tagihan. Menunggu dan Dikembalikan tidak dihitung.
          {booking.status === "Batal" ? " Booking dibatalkan; sisa tagihan ditutup sesuai status booking." : ""}
        </p>
        {balance.balance < BigInt(0) && (
          <p role="alert" className="form-error">
            Pembayaran melebihi kontrak. Tinjau transaksi; penerbitan PDF diblokir.
          </p>
        )}

        <div className="portal-tx-controls">
          <label className="table-search">
            <Search size={16} aria-hidden="true" />
            <input
              aria-label="Cari transaksi"
              placeholder="Cari referensi, metode, atau status…"
              value={query}
              onChange={e => { setQuery(e.target.value); setPage(1); }}
            />
          </label>
          <div className="portal-tx-row">
            <select
              aria-label="Filter status transaksi"
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            >
              <option value="">Semua status</option>
              <option value="Terverifikasi">Terverifikasi</option>
              <option value="Menunggu">Menunggu</option>
              <option value="Dikembalikan">Dikembalikan</option>
            </select>
            <select
              aria-label="Urutkan transaksi"
              value={sortBy}
              onChange={e => { setSortBy(e.target.value as SortOption); setPage(1); }}
            >
              <option value="newest">Tanggal terbaru</option>
              <option value="oldest">Tanggal terlama</option>
              <option value="highest">Nominal tertinggi</option>
              <option value="lowest">Nominal terendah</option>
            </select>
            <button
              type="button"
              className="admin-button"
              onClick={() =>
                exportExcel(
                  `transaksi-${booking.id}`,
                  ["Referensi", "Tanggal transaksi", "Metode", "Nominal", "Status verifikasi"],
                  filtered.map(p => [
                    p.reference ? `${p.id} · ${p.reference}` : p.id,
                    dateLabel(p.date),
                    p.method,
                    p.amount,
                    p.status,
                  ]),
                )
              }
            >
              <Download size={14} aria-hidden="true" /> Ekspor Excel
            </button>
          </div>
        </div>

        {visible.length === 0 ? (
          <Empty title="Belum ada transaksi yang cocok" text="Coba kata pencarian lain atau ubah filter status." />
        ) : (
          <div className="portal-tx-list" role="list" aria-label="Daftar transaksi pembayaran">
            {visible.map(p => (
              <article key={p.id} className="portal-tx-card" role="listitem" data-payment-card={p.id}>
                <div className="portal-tx-head">
                  <div style={{ minWidth: 0 }}>
                    <b style={{ display: "block", fontSize: 13 }}>{p.id}</b>
                    {p.reference && (
                      <small style={{ display: "block", fontSize: 11, color: "var(--a-muted)", overflowWrap: "anywhere" }}>
                        {p.reference}
                      </small>
                    )}
                  </div>
                  <Badge>{p.status}</Badge>
                </div>

                <div className="portal-tx-amount">{documentMoney(BigInt(p.amount))}</div>

                <div className="portal-tx-meta">
                  <div>
                    <small>Tanggal transaksi</small>
                    <span>{dateLabel(p.date)}</span>
                  </div>
                  <div>
                    <small>Metode</small>
                    <span>{p.method}</span>
                  </div>
                  {p.verifiedAt && (
                    <div style={{ gridColumn: "1 / -1" }}>
                      <small>Waktu verifikasi</small>
                      <span>{dateLabel(p.verifiedAt)}</span>
                    </div>
                  )}
                </div>

                <div className="portal-tx-actions">
                  <FinancialDocuments bookingId={booking.id} paymentId={p.id} />
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="portal-tx-footer">
          <span>
            {filtered.length ? (currentPage - 1) * PORTAL_PAGE_SIZE + 1 : 0}–
            {Math.min(currentPage * PORTAL_PAGE_SIZE, filtered.length)} dari {filtered.length} transaksi
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              type="button"
              aria-label="Halaman sebelumnya"
              className="icon-button"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <span>{currentPage} / {pages}</span>
            <button
              type="button"
              aria-label="Halaman berikutnya"
              className="icon-button"
              disabled={currentPage >= pages}
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </Panel>
    );
  }

  return (
    <Panel title="Riwayat pembayaran" action={action}>
      <Fields data={{ "Total Harga Paket": documentMoney(balance.contract), "Total Pembayaran Terverifikasi": documentMoney(balance.collected), "Sisa Tagihan": documentMoney(balance.balance), Status: <Badge>{paymentStatus(state, booking)}</Badge> }} />
      <p className="admin-notice">Hanya pembayaran Terverifikasi mengurangi tagihan. Menunggu dan Dikembalikan tidak dihitung.{booking.status === "Batal" ? " Booking dibatalkan; sisa tagihan ditutup sesuai status booking." : ""}</p>
      {balance.balance < BigInt(0) && <p role="alert" className="form-error">Pembayaran melebihi kontrak. Tinjau transaksi; penerbitan PDF diblokir.</p>}
      <DataTable title="transaksi" rows={balance.history} columns={[
        { label: "Referensi", value: p => `${p.id} ${p.reference || ""}`, render: p => <>{p.id}{p.reference && <small>{p.reference}</small>}</> },
        { label: "Tanggal transaksi", value: p => p.date, render: p => dateLabel(p.date) },
        { label: "Metode", value: p => p.method },
        { label: "Nominal", value: p => p.amount, render: p => documentMoney(BigInt(p.amount)) },
        { label: "Status verifikasi", value: p => p.status, render: p => <><Badge>{p.status}</Badge>{p.verifiedAt && <small>Verifikasi: {dateLabel(p.verifiedAt)}</small>}</> },
        { label: "Aksi", value: p => p.status, render: p => <>{p.status === "Menunggu" && can("payment.verify") && <button className="admin-button" disabled={booking.status !== "Aktif"} onClick={() => transact(s => verifyPayment(s, p.id), `Pembayaran ${p.id} terverifikasi`, "Pembayaran", "payment.verify")}>Verifikasi</button>}<FinancialDocuments bookingId={booking.id} paymentId={p.id} /></> },
      ]} />
    </Panel>
  );
}
