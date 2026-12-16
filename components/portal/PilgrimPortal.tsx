"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Info,
  Luggage,
  PhoneCall,
  Plane,
  Plus,
  ShieldCheck,
  Upload,
  UserRound,
} from "lucide-react";
import { useDemo } from "@/components/admin/Store";
import { Badge, Fields, Modal, Progress, SimulationDate } from "@/components/admin/ui";
import PaymentHistory from "@/components/admin/PaymentHistory";
import FinancialDocuments from "@/components/admin/FinancialDocuments";
import HandoverReceipt from "@/components/admin/HandoverReceipt";
import {
  dateLabel,
  documentPercent,
  financialBalance,
  packageForBooking,
  paymentStatus,
  PILGRIM_PAYMENT_METHODS,
  submitPilgrimDocument,
  submitPilgrimPaymentConfirmation,
  validPassport,
} from "@/lib/admin/model";
import {
  assignedTourLeaderUser,
  vehicleForJamaah,
  visibleAnnouncementsForPilgrim,
} from "@/lib/admin/field-operations";
import { allocationLabels, delivered, kitReady, remaining } from "@/lib/admin/inventory";
import { DEMO_TODAY } from "@/content/admin/seed";
import type { AdminPackage, Booking, DemoState, Departure } from "@/content/admin/types";
import { rupiah } from "@/lib/format";
import { linkWa } from "@/lib/whatsapp";

const SAMPLE_PROOFS = [
  "Slip_Transfer_BSI_Simulasi.pdf",
  "Resi_VA_Mandiri_Simulasi.png",
  "Bukti_Setoran_Kantor_Simulasi.pdf",
  "Resi_Mobile_Banking_Simulasi.jpg",
] as const;

const SAMPLE_DOC_FILES: Record<string, string[]> = {
  KTP: ["KTP_Contoh_Simulasi.pdf", "KTP_Depan_Simulasi.jpg"],
  KK: ["KK_Contoh_Simulasi.pdf", "KK_Simulasi_Terbaru.png"],
  Paspor: ["Paspor_Halaman_Identitas_Contoh.pdf", "Paspor_Sampul_Contoh.jpg"],
  Foto: ["Pas_Foto_4x6_Latar_Putih_Contoh.jpg", "Foto_Resmi_Simulasi.png"],
  Vaksin: ["Sertifikat_Vaksin_Meningitis_Simulasi.pdf"],
  "Buku nikah": ["Buku_Nikah_Simulasi.pdf"],
  "Akta kelahiran": ["Akta_Kelahiran_Simulasi.pdf"],
  Asuransi: ["Polis_Asuransi_Perjalanan_Simulasi.pdf"],
};

function maskSensitive(value: string) {
  const clean = value.trim();
  if (!clean) return "Belum diisi";
  if (clean.length <= 4) return "••••";
  return `${"•".repeat(Math.min(6, clean.length - 4))}${clean.slice(-4)}`;
}

function departureCountdown(d: Departure | undefined, b: Booking | undefined) {
  if (!b) return "Belum terdaftar";
  if (b.status === "Batal") return "Pendaftaran dibatalkan";
  if (b.productType === "HAJJ_SPECIAL") return "Jadwal mengikuti konfirmasi kuota";
  if (!d?.date) return "Jadwal belum ditentukan";
  const target = new Date(`${d.date.slice(0, 10)}T00:00:00Z`).getTime();
  const today = new Date(`${DEMO_TODAY}T00:00:00Z`).getTime();
  const diffDays = Math.round((target - today) / 86400000);
  if (d.status === "Selesai" || diffDays < 0) return "Sudah selesai";
  if (d.status === "Berangkat" || diffDays === 0) return "Hari keberangkatan (H-0)";
  return `H-${diffDays}`;
}

function usePilgrimData(selectedId: string) {
  const { state, access } = useDemo();
  const jamaah = state.jamaah.find(j => j.id === access.personaId)!;
  const allBookings = state.bookings
    .filter(b => b.jamaahId === jamaah.id)
    .sort((a, b) => (a.status === b.status ? b.date.localeCompare(a.date) : a.status === "Aktif" ? -1 : 1));
  const booking = allBookings.find(b => b.id === selectedId) ?? allBookings[0];
  const departure = booking?.departureId ? state.departures.find(d => d.id === booking.departureId) : undefined;
  const umrahPkg = booking?.productType === "UMRAH" ? (packageForBooking(state, booking) as AdminPackage | undefined) : undefined;
  const hajjPkg = booking?.productType === "HAJJ_SPECIAL" ? state.hajjPackages.find(h => h.id === booking.hajjPackageId) : undefined;
  return { state, jamaah, allBookings, booking, departure, umrahPkg, hajjPkg };
}

function BookingSwitcher({
  state,
  bookings,
  selectedId,
  onSelect,
}: {
  state: DemoState;
  bookings: Booking[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  if (bookings.length <= 1) return null;
  return (
    <section className="portal-card">
      <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 600 }}>
        Pilih pendaftaran
        <select
          aria-label="Pilih pendaftaran"
          value={selectedId}
          onChange={e => onSelect(e.target.value)}
        >
          {bookings.map(b => {
            const pkgName = packageForBooking(state, b)?.name ?? b.id;
            return (
              <option key={b.id} value={b.id}>
                {b.id} · {pkgName} ({b.status})
              </option>
            );
          })}
        </select>
      </label>
    </section>
  );
}

function kitTotals(state: DemoState, booking: Booking | undefined) {
  if (!booking) return { allocated: 0, received: 0, remainingCount: 0, ready: false, allocations: [], handovers: [] };
  const allocations = state.kitAllocations.filter(a => a.bookingId === booking.id);
  const handovers = state.handovers.filter(h => h.bookingId === booking.id);
  const allocated = allocations.reduce(
    (sum, a) => sum + a.allocatedItems.reduce((s, item) => s + Math.max(0, item.quantity - item.releasedQuantity), 0),
    0,
  );
  const received = allocations.reduce(
    (sum, a) => sum + a.allocatedItems.reduce((s, item) => s + delivered(state, a.id, item.itemId), 0),
    0,
  );
  const remainingCount = allocations.reduce(
    (sum, a) => sum + a.allocatedItems.reduce((s, item) => s + Math.max(0, remaining(state, a, item.itemId)), 0),
    0,
  );
  return { allocated, received, remainingCount, ready: kitReady(state, booking.id), allocations, handovers };
}

export function PilgrimHome() {
  const [selectedId, setSelectedId] = useState("");
  const { state, jamaah, allBookings, booking, departure, umrahPkg, hajjPkg } = usePilgrimData(selectedId);

  const docEntries = Object.entries(jamaah.documents);
  const docPercent = documentPercent(jamaah);
  const docPendingCount = docEntries.filter(([, s]) => s === "Diunggah").length;
  const docRejectedCount = docEntries.filter(([, s]) => s === "Ditolak").length;
  const docMissingCount = docEntries.filter(([, s]) => s === "Belum ada").length;

  const balance = booking ? financialBalance(state, booking) : null;
  const pendingPayments = booking ? balance!.history.filter(p => p.status === "Menunggu") : [];
  const kits = kitTotals(state, booking);

  const manasikList = departure
    ? state.manasik
        .filter(m => m.departureId === departure.id)
        .sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const nextManasik = manasikList.find(m => m.date >= DEMO_TODAY) ?? manasikList[0];

  const passportOk = departure ? validPassport(jamaah, departure.date) : Boolean(jamaah.passport && jamaah.passportExpiry);
  const countdown = departureCountdown(departure, booking);

  const nextActions: { href: string; label: string; detail: string }[] = [];
  if (booking?.status === "Aktif" && balance && balance.balance > BigInt(0)) {
    nextActions.push({
      href: "/portal/jamaah/pembayaran",
      label: "Pembayaran & invoice",
      detail: `Sisa tagihan ${rupiah(Number(balance.balance))}${pendingPayments.length ? ` · ${pendingPayments.length} menunggu verifikasi` : ""}`,
    });
  }
  if (docRejectedCount > 0 || docMissingCount > 0 || !passportOk) {
    nextActions.push({
      href: "/portal/jamaah/dokumen",
      label: docRejectedCount > 0 ? "Perbaiki dokumen ditolak" : "Lengkapi checklist dokumen",
      detail: docRejectedCount > 0
        ? `${docRejectedCount} dokumen perlu unggahan ulang`
        : `${docMissingCount} dokumen belum diunggah`,
    });
  }
  if (booking?.status === "Aktif" && (kits.allocated === 0 || kits.remainingCount > 0)) {
    nextActions.push({
      href: "/portal/jamaah/perlengkapan",
      label: "Cek perlengkapan jamaah",
      detail: kits.allocated === 0 ? "Menunggu alokasi kit dari operasional" : `${kits.remainingCount} item belum diterima`,
    });
  }
  nextActions.push({
    href: "/portal/jamaah/perjalanan",
    label: "Detail penerbangan, hotel & manasik",
    detail: nextManasik ? `Agenda terdekat: ${nextManasik.name} (${dateLabel(nextManasik.date)})` : "Lihat informasi perjalanan",
  });

  const pkgTitle = umrahPkg?.name ?? hajjPkg?.name ?? "Belum ada paket";

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL JAMAAH</span>
        <h1>Assalamu&apos;alaikum, {jamaah.name.split(" ")[0]}</h1>
        <p>{jamaah.name} · {jamaah.city}{booking ? ` · ${booking.id}` : ""}</p>
        <SimulationDate className="on-dark" />
      </section>

      <BookingSwitcher
        state={state}
        bookings={allBookings}
        selectedId={booking?.id ?? ""}
        onSelect={setSelectedId}
      />

      {!booking ? (
        <section className="portal-card">
          <h2>Belum ada pendaftaran aktif</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Akun jamaah Anda belum terhubung ke booking keberangkatan. Jelajahi paket resmi atau hubungi layanan pelanggan Hasta Travel.
          </p>
          <div className="admin-actions">
            <Link className="admin-button primary" href="/paket-umroh">Lihat katalog paket</Link>
            <a className="admin-button" href={linkWa({ kind: "umum" })} target="_blank" rel="noopener noreferrer">
              Hubungi CS via WhatsApp
            </a>
          </div>
        </section>
      ) : (
        <>
          <section className="portal-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
              <div>
                <small style={{ color: "var(--a-muted)", fontSize: 11 }}>Pendaftaran {booking.id}</small>
                <h2 style={{ fontSize: 18, marginTop: 2 }}>{pkgTitle}</h2>
              </div>
              <Badge>{booking.status === "Batal" ? "Batal" : booking.productType === "HAJJ_SPECIAL" ? (booking.hajjRegistration ?? "Terdaftar") : (departure?.status ?? "Aktif")}</Badge>
            </div>
            <Fields
              data={{
                Keberangkatan: booking.productType === "HAJJ_SPECIAL"
                  ? `${hajjPkg?.departureYear ?? "Rencana kuota"} · Haji Khusus`
                  : departure
                    ? `${dateLabel(departure.date)} · ${departure.origin}`
                    : "Belum dijadwalkan",
                "Hitung mundur": countdown,
                "Penerbangan / kamar": booking.productType === "HAJJ_SPECIAL"
                  ? booking.hajjPlanning || "Dalam perencanaan"
                  : `${departure ? `${departure.airline} ${departure.flight}` : "Maskapai menunggu"} · Kamar ${booking.roomType}`,
                ...(booking.productType === "HAJJ_SPECIAL" && booking.priceAssumption
                  ? { "Asumsi kurs": `${booking.priceAssumption.currency} ${booking.priceAssumption.amount} (IDR ${booking.priceAssumption.exchangeRate})` }
                  : {}),
              }}
            />
          </section>

          <div className="portal-stats">
            <div>
              <strong>{rupiah(Number(balance!.balance))}</strong>
              <small>
                Sisa tagihan · {paymentStatus(state, booking)}
                {pendingPayments.length > 0 ? ` (${pendingPayments.length} menunggu)` : ""}
              </small>
            </div>
            <div>
              <strong>{docPercent}%</strong>
              <small>
                Dokumen terverifikasi
                {docPendingCount > 0 ? ` · ${docPendingCount} ditinjau` : ""}
              </small>
            </div>
            <div>
              <strong>{jamaah.visa}</strong>
              <small>{jamaah.visaNumber ? `Visa ${jamaah.visaNumber}` : "Status visa"}</small>
            </div>
            <div>
              <strong>{kits.allocated > 0 ? `${kits.received}/${kits.allocated}` : "0"}</strong>
              <small>{kits.allocated > 0 ? (kits.ready ? "Perlengkapan lengkap" : "Item perlengkapan diterima") : "Belum dialokasikan"}</small>
            </div>
          </div>

          <section className="portal-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <h2>Persiapan Manasik Terdekat</h2>
              <CalendarClock size={16} aria-hidden="true" className="muted" />
            </div>
            {nextManasik ? (
              <div className="portal-step">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                  <b>{nextManasik.name}</b>
                  <Badge>{nextManasik.attendees.includes(jamaah.id) ? "Terverifikasi" : "Terjadwal"}</Badge>
                </div>
                <span style={{ fontSize: 12, color: "var(--a-muted)" }}>
                  {dateLabel(nextManasik.date)} · {nextManasik.time} WIB · {nextManasik.location}
                </span>
                <span style={{ fontSize: 12, color: "var(--a-muted)" }}>Pembimbing: {nextManasik.speaker}</span>
              </div>
            ) : (
              <p className="muted" style={{ fontSize: 13 }}>
                {booking.status === "Batal"
                  ? "Jadwal manasik tidak aktif karena pendaftaran dibatalkan."
                  : "Jadwal manasik untuk keberangkatan ini belum diterbitkan oleh tim operasional."}
              </p>
            )}
          </section>

          {(() => {
            const announcements = visibleAnnouncementsForPilgrim(state, jamaah.id);
            if (!announcements.length) return null;
            return (
              <section className="portal-card" aria-label="Pengumuman resmi untuk Anda">
                <h2>Pengumuman Terbaru</h2>
                <div style={{ display: "grid", gap: 8 }}>
                  {announcements.slice(0, 2).map(a => (
                    <div key={a.id} className="portal-step">
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                        <b>{a.title}</b>
                        <Badge>{dateLabel(a.date)}</Badge>
                      </div>
                      <span style={{ fontSize: 12, color: "var(--a-muted)", lineHeight: 1.6 }}>{a.body}</span>
                    </div>
                  ))}
                </div>
              </section>
            );
          })()}

          <section className="portal-card">
            <h2>Langkah Berikutnya</h2>
            <ul className="portal-list">
              {nextActions.map(item => (
                <li key={item.href + item.label} style={{ width: "100%" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, width: "100%" }}>
                    <div style={{ minWidth: 0 }}>
                      <b style={{ display: "block" }}>{item.label}</b>
                      <span>{item.detail}</span>
                    </div>
                    <Link className="admin-button" href={item.href} style={{ flexShrink: 0 }}>
                      Buka <ArrowRight size={13} />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
            <div className="admin-actions" style={{ marginTop: 4 }}>
              <Link className="text-button" href="/portal/jamaah/perlengkapan">Rincian perlengkapan →</Link>
              <Link className="text-button" href="/portal/jamaah/profil">Profil & bantuan CS →</Link>
            </div>
          </section>
        </>
      )}
    </>
  );
}

export function PilgrimPembayaran() {
  const [selectedId, setSelectedId] = useState("");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const { state, jamaah, allBookings, booking, hajjPkg, umrahPkg } = usePilgrimData(selectedId);

  if (!booking) {
    return (
      <>
        <section className="portal-hero">
          <span className="eyebrow">PORTAL JAMAAH</span>
          <h1>Pembayaran & Invoice</h1>
          <p>{jamaah.name}</p>
          <SimulationDate className="on-dark" />
        </section>
        <section className="portal-card">
          <h2>Belum ada tagihan aktif</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Invoice dan riwayat pembayaran akan muncul otomatis setelah pendaftaran dibuat.
          </p>
          <Link className="admin-button primary" href="/paket-umroh">Jelajahi paket umrah</Link>
        </section>
      </>
    );
  }

  const balance = financialBalance(state, booking);
  const pendingTotal = balance.history
    .filter(p => p.status === "Menunggu")
    .reduce((sum, p) => sum + BigInt(p.amount), BigInt(0));
  const submittableBalance = balance.balance > pendingTotal ? Number(balance.balance - pendingTotal) : 0;
  const pkgName = umrahPkg?.name ?? hajjPkg?.name ?? booking.contractDescription ?? booking.id;

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL JAMAAH</span>
        <h1>Pembayaran & Invoice</h1>
        <p>{booking.id} · {pkgName}</p>
        <SimulationDate className="on-dark" />
      </section>

      <BookingSwitcher
        state={state}
        bookings={allBookings}
        selectedId={booking.id}
        onSelect={setSelectedId}
      />

      {booking.status === "Batal" && (
        <p className="admin-notice warning">
          Pendaftaran <b>{booking.id}</b> berstatus Batal. Dana terverifikasi sebelumnya diproses sebagai pengembalian simulasi; konfirmasi pembayaran baru dinonaktifkan.
        </p>
      )}

      {booking.productType === "HAJJ_SPECIAL" && booking.priceAssumption && (
        <p className="admin-notice">
          Pendaftaran Haji Khusus simulasi: nilai kontrak menggunakan kurs asumsi {booking.priceAssumption.currency}{" "}
          {booking.priceAssumption.amount} (IDR {booking.priceAssumption.exchangeRate} per{" "}
          {dateLabel(booking.priceAssumption.date)}).
        </p>
      )}

      <div className="portal-stats">
        <div>
          <strong>{rupiah(Number(balance.contract))}</strong>
          <small>Total kontrak</small>
        </div>
        <div>
          <strong>{rupiah(Number(balance.collected))}</strong>
          <small>Terbayar terverifikasi</small>
        </div>
        <div>
          <strong>{rupiah(Number(balance.balance))}</strong>
          <small>Sisa tagihan terverifikasi</small>
        </div>
        <div>
          <strong>{rupiah(Number(pendingTotal))}</strong>
          <small>Menunggu verifikasi Finance</small>
        </div>
      </div>

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <h2>Dokumen & Konfirmasi Pembayaran</h2>
          <Badge>{paymentStatus(state, booking)}</Badge>
        </div>
        <Fields
          data={{
            "Nomor invoice": `INV/${booking.id}`,
            "Jatuh tempo": booking.due ? dateLabel(booking.due) : "Mengikuti jadwal operasional",
            "Rekening tujuan (simulasi)": `${state.settings.bank} · ${state.settings.account} a.n. ${state.settings.accountHolder}`,
          }}
        />
        <div className="admin-actions">
          <button
            type="button"
            className="admin-button primary"
            disabled={booking.status !== "Aktif" || submittableBalance <= 0}
            onClick={() => setShowConfirmModal(true)}
          >
            <Plus size={14} /> Konfirmasi pembayaran (simulasi)
          </button>
          <FinancialDocuments bookingId={booking.id} />
        </div>
        {booking.status === "Aktif" && Number(balance.balance) > 0 && submittableBalance === 0 && (
          <p className="admin-notice">
            Seluruh sisa tagihan sudah memiliki pengajuan yang menunggu verifikasi Finance. Sisa terverifikasi berkurang setelah diverifikasi Finance.
          </p>
        )}
      </section>

      <section className="portal-card">
        <PaymentHistory bookingId={booking.id} variant="portal" />
      </section>

      {showConfirmModal && (
        <SubmitPaymentModal
          bookingId={booking.id}
          pilgrimId={jamaah.id}
          maxAmount={submittableBalance}
          onClose={() => setShowConfirmModal(false)}
        />
      )}
    </>
  );
}

function SubmitPaymentModal({
  bookingId,
  pilgrimId,
  maxAmount,
  onClose,
}: {
  bookingId: string;
  pilgrimId: string;
  maxAmount: number;
  onClose: () => void;
}) {
  const { transact } = useDemo();
  const [amount, setAmount] = useState(Math.min(maxAmount, 5000000));
  const [method, setMethod] = useState<string>(PILGRIM_PAYMENT_METHODS[0]);
  const [proofName, setProofName] = useState<string>(SAMPLE_PROOFS[0]);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");

  return (
    <Modal title="Konfirmasi Pembayaran (Simulasi)" onClose={onClose}>
      <form
        className="admin-form"
        onSubmit={e => {
          e.preventDefault();
          setError("");
          const ok = transact(
            s => {
              submitPilgrimPaymentConfirmation(s, pilgrimId, bookingId, {
                amount: Number(amount),
                method,
                date: DEMO_TODAY,
                proofName,
                reference,
              });
            },
            `Konfirmasi pembayaran ${rupiah(Number(amount))} dikirim (Menunggu verifikasi Finance)`,
            "Pembayaran",
            "payment.submit_proof",
          );
          if (ok) onClose();
          else setError("Pengajuan tidak dapat dikirim. Periksa nominal, metode, atau kemungkinan pengajuan ganda.");
        }}
      >
        <p className="admin-notice warning">
          Transaksi simulasi tanpa transfer dana riil atau unggahan dokumen bank asli. Pengajuan berstatus{" "}
          <b>Menunggu</b> sampai diverifikasi oleh tim Finance.
        </p>
        <div className="portal-chip-row" aria-label="Pilih cepat nominal">
          {maxAmount >= 5000000 && (
            <button type="button" className="portal-chip" aria-pressed={amount === 5000000} onClick={() => setAmount(5000000)}>
              Cicilan Rp 5 jt
            </button>
          )}
          <button type="button" className="portal-chip" aria-pressed={amount === maxAmount} onClick={() => setAmount(maxAmount)}>
            Sisa ({rupiah(maxAmount)})
          </button>
        </div>
        <label>
          Nominal transfer simulasi (Rp)
          <input
            name="amount"
            type="number"
            min={1}
            max={maxAmount}
            step={1}
            value={amount}
            onChange={e => setAmount(Number(e.target.value))}
            required
          />
        </label>
        <label>
          Metode pembayaran
          <select name="method" value={method} onChange={e => setMethod(e.target.value)}>
            {PILGRIM_PAYMENT_METHODS.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          Contoh bukti transfer simulasi
          <select name="proofName" value={proofName} onChange={e => setProofName(e.target.value)}>
            {SAMPLE_PROOFS.map(sample => (
              <option key={sample} value={sample}>{sample}</option>
            ))}
          </select>
        </label>
        <label>
          Nomor referensi simulasi (opsional)
          <input
            name="reference"
            maxLength={60}
            value={reference}
            onChange={e => setReference(e.target.value)}
            placeholder="Contoh: TRF-DEMO-1002"
          />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="admin-button" onClick={onClose}>Batal</button>
          <button type="submit" className="admin-button primary">Kirim konfirmasi simulasi</button>
        </div>
      </form>
    </Modal>
  );
}

export function PilgrimDokumen() {
  const [selectedId, setSelectedId] = useState("");
  const [uploadTarget, setUploadTarget] = useState<string | null>(null);
  const { state, jamaah, allBookings, booking, departure } = usePilgrimData(selectedId);

  const entries = Object.entries(jamaah.documents);
  const docPct = documentPercent(jamaah);
  const passportValid = departure
    ? validPassport(jamaah, departure.date)
    : validPassport(jamaah, "2027-04-01");

  const rejectionNote = (docName: string) =>
    state.activities.find(
      a => a.module === "Dokumen" && a.action.includes(jamaah.name) && a.action.includes(docName) && a.action.includes("ditolak"),
    );

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL JAMAAH</span>
        <h1>Dokumen & Visa</h1>
        <p>{docPct}% terverifikasi · Status visa: {jamaah.visa}</p>
        <SimulationDate className="on-dark" />
      </section>

      <BookingSwitcher
        state={state}
        bookings={allBookings}
        selectedId={booking?.id ?? ""}
        onSelect={setSelectedId}
      />

      <p className="admin-notice">
        <ShieldCheck size={14} aria-hidden="true" style={{ display: "inline", marginRight: 6 }} />
        Simulasi penyerahan berkas menggunakan contoh dokumen sistem. Jangan mengunggah foto KTP, paspor, atau data kependudukan asli.
      </p>

      <section className="portal-card">
        <Progress value={docPct} label="Kelengkapan dokumen terverifikasi" />
        <div style={{ display: "grid", gap: 10 }}>
          {entries.map(([name, status]) => {
            const rejectedLog = status === "Ditolak" ? rejectionNote(name) : undefined;
            return (
              <div key={name} className="portal-step">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <b>{name}</b>
                  <Badge>{status}</Badge>
                </div>
                {status === "Ditolak" && (
                  <p className="admin-notice warning" style={{ margin: 0 }}>
                    Dokumen ditolak oleh tim Operasional{rejectedLog ? ` (${dateLabel(rejectedLog.date)}): ${rejectedLog.action}` : "."}{" "}
                    Kirim ulang berkas simulasi yang lebih jelas.
                  </p>
                )}
                {status === "Diunggah" && (
                  <small className="muted">Menunggu pemeriksaan dan verifikasi tim Operasional.</small>
                )}
                {status !== "Terverifikasi" && (
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="admin-button"
                      onClick={() => setUploadTarget(name)}
                    >
                      <Upload size={13} /> {status === "Ditolak" ? "Kirim ulang simulasi" : "Kirim contoh berkas"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h2>Paspor & Visa</h2>
          <Badge>{jamaah.visa}</Badge>
        </div>
        <Fields
          data={{
            "Nomor paspor": maskSensitive(jamaah.passport),
            "Berlaku hingga": jamaah.passportExpiry ? dateLabel(jamaah.passportExpiry) : "Belum diisi",
            "Kesiapan masa berlaku": jamaah.passport && passportValid
              ? "Memenuhi (> 6 bulan sebelum berangkat)"
              : "Perlu dilengkapi atau diperpanjang",
            "Nomor visa": jamaah.visaNumber || "Belum terbit",
            "Tanggal pengajuan": jamaah.visaSubmitted ? dateLabel(jamaah.visaSubmitted) : "Belum diajukan",
            "Persetujuan / berlaku": jamaah.visaApproved ? `${dateLabel(jamaah.visaApproved)} s.d. ${dateLabel(jamaah.visaExpiry)}` : "Dalam pemantauan",
            ...(jamaah.visaNotes ? { "Catatan visa": jamaah.visaNotes } : {}),
          }}
        />
        <p className="admin-notice" style={{ margin: 0 }}>
          Verifikasi dokumen dan persetujuan status visa dilakukan secara eksklusif oleh tim Operasional.
        </p>
      </section>

      {uploadTarget && (
        <UploadSampleModal
          pilgrimId={jamaah.id}
          pilgrimName={jamaah.name}
          docName={uploadTarget}
          onClose={() => setUploadTarget(null)}
        />
      )}
    </>
  );
}

function UploadSampleModal({
  pilgrimId,
  pilgrimName,
  docName,
  onClose,
}: {
  pilgrimId: string;
  pilgrimName: string;
  docName: string;
  onClose: () => void;
}) {
  const { transact } = useDemo();
  const options = SAMPLE_DOC_FILES[docName] ?? [`${docName.replace(/\s+/g, "_")}_Simulasi.pdf`];
  const [sample, setSample] = useState(options[0]);
  const [error, setError] = useState("");

  return (
    <Modal title={`Kirim Simulasi ${docName}`} onClose={onClose}>
      <form
        className="admin-form"
        onSubmit={e => {
          e.preventDefault();
          setError("");
          const ok = transact(
            s => {
              submitPilgrimDocument(s, pilgrimId, pilgrimId, docName, sample);
            },
            `${docName} ${pilgrimName} diunggah (simulasi)`,
            "Dokumen",
            "document.upload",
          );
          if (ok) onClose();
          else setError("Dokumen simulasi belum terkirim.");
        }}
      >
        <p className="admin-notice">
          Pilih berkas contoh simulasi untuk dikirim ke antrean verifikasi Operasional. Status akan menjadi <b>Diunggah</b>.
        </p>
        <label>
          Berkas simulasi
          <select value={sample} onChange={e => setSample(e.target.value)}>
            {options.map(item => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="admin-button" onClick={onClose}>Batal</button>
          <button type="submit" className="admin-button primary">Kirim untuk verifikasi</button>
        </div>
      </form>
    </Modal>
  );
}

export function PilgrimPerjalanan() {
  const [selectedId, setSelectedId] = useState("");
  const { state, jamaah, allBookings, booking, departure, umrahPkg, hajjPkg } = usePilgrimData(selectedId);

  const makkahRoom = departure
    ? state.rooms.find(r => r.departureId === departure.id && r.hotel === "Makkah" && r.jamaahIds.includes(jamaah.id))
    : undefined;
  const madinahRoom = departure
    ? state.rooms.find(r => r.departureId === departure.id && r.hotel === "Madinah" && r.jamaahIds.includes(jamaah.id))
    : undefined;
  const manasikEvents = departure
    ? state.manasik.filter(m => m.departureId === departure.id).sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const roommateNames = (ids: string[]) =>
    ids
      .map(id => state.jamaah.find(p => p.id === id)?.name ?? id)
      .join(", ");

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL JAMAAH</span>
        <h1>Rencana Perjalanan</h1>
        <p>{umrahPkg?.name ?? hajjPkg?.name ?? "Informasi keberangkatan & manasik"}</p>
        <SimulationDate className="on-dark" />
      </section>

      <BookingSwitcher
        state={state}
        bookings={allBookings}
        selectedId={booking?.id ?? ""}
        onSelect={setSelectedId}
      />

      {!booking ? (
        <section className="portal-card">
          <h2>Belum ada jadwal perjalanan</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Rincian penerbangan, hotel, manasik, dan kamar tersedia setelah Anda memiliki booking aktif.
          </p>
        </section>
      ) : booking.status === "Batal" ? (
        <section className="portal-card">
          <h2>Booking dibatalkan</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Pendaftaran <b>{booking.id}</b> telah dibatalkan sehingga kursi penerbangan, kamar hotel, dan bus sudah dilepas.
          </p>
        </section>
      ) : booking.productType === "HAJJ_SPECIAL" ? (
        <section className="portal-card">
          <h2>Program Haji Khusus · {hajjPkg?.name}</h2>
          <Fields
            data={{
              "Status pendaftaran": booking.hajjRegistration ?? "Terdaftar",
              "Tahap perencanaan": booking.hajjPlanning ?? "Persiapan",
              "Target keberangkatan": hajjPkg?.departureYear ?? "Menunggu alokasi kuota",
              Catatan: hajjPkg?.planningNotes ?? "Jadwal penerbangan, hotel, dan manasik Haji Khusus diterbitkan mengikuti kuota resmi.",
            }}
          />
        </section>
      ) : (
        <>
          <section className="portal-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <h2>Jadwal & Penerbangan</h2>
              {departure && <Badge>{departure.status}</Badge>}
            </div>
            {departure ? (
              <Fields
                data={{
                  Keberangkatan: `${departure.id} · ${dateLabel(departure.date)}`,
                  "Hitung mundur": departureCountdown(departure, booking),
                  "Maskapai & nomor": `${departure.airline} · ${departure.flight}`,
                  "Jadwal & terminal": `${departure.departureTime || "09:20 WIB"} / ${departure.arrivalTime || "15:40 AST"} · ${departure.terminal || "Terminal 3, Soekarno-Hatta"}`,
                  "Bandara asal & PNR": `${departure.origin} · PNR ${departure.pnr}`,
                }}
              />
            ) : (
              <p className="muted">Batch keberangkatan belum ditetapkan.</p>
            )}
          </section>

          {umrahPkg && (
            <section className="portal-card">
              <h2>Akomodasi Hotel</h2>
              <div style={{ display: "grid", gap: 10 }}>
                {[
                  { city: "Makkah", hotel: umrahPkg.makkahHotel },
                  { city: "Madinah", hotel: umrahPkg.madinahHotel },
                ].map(({ city, hotel }) => (
                  <div key={city} className="portal-step">
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <b>{city}: {hotel.name}</b>
                      <Badge>{`${hotel.starRating} Bintang`}</Badge>
                    </div>
                    <span style={{ fontSize: 12, color: "var(--a-muted)" }}>
                      {hotel.distanceMeters} m ke {hotel.landmark} · {hotel.stepFree ? "Akses bebas tangga" : "Tangga / ramp sebagian"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {(() => {
            const assignedTl = departure ? assignedTourLeaderUser(state, departure.id) : undefined;
            const assignedVehicle = departure ? vehicleForJamaah(state, departure.id, jamaah.id) : undefined;
            const announcements = visibleAnnouncementsForPilgrim(state, jamaah.id);
            const depProgress = departure ? (state.itineraryProgress ?? []).filter(p => p.departureId === departure.id) : [];
            return (
              <>
                <section className="portal-card">
                  <h2>Alokasi Kamar, Bus & Pembimbing</h2>
                  <Fields
                    data={{
                      "Kamar Makkah": makkahRoom ? `No. ${makkahRoom.number} (kapasitas ${makkahRoom.capacity} · ${makkahRoom.gender})` : "Belum ditetapkan",
                      ...(makkahRoom ? { "Sekamar Makkah": roommateNames(makkahRoom.jamaahIds) } : {}),
                      "Kamar Madinah": madinahRoom ? `No. ${madinahRoom.number} (kapasitas ${madinahRoom.capacity} · ${madinahRoom.gender})` : "Belum ditetapkan",
                      ...(madinahRoom ? { "Sekamar Madinah": roommateNames(madinahRoom.jamaahIds) } : {}),
                      "Bus rombongan": assignedVehicle
                        ? `${assignedVehicle.label} · ${assignedVehicle.segment} (Pengemudi: ${assignedVehicle.driverName})`
                        : jamaah.bus || "Belum ditetapkan",
                      "Tour leader": assignedTl
                        ? `${assignedTl.name} (Ditugaskan)`
                        : "Belum ditetapkan — koordinasi melalui tim operasional Hasta Travel",
                    }}
                  />
                </section>

                {announcements.length > 0 && (
                  <section className="portal-card" aria-label="Pengumuman perjalanan">
                    <h2>Pengumuman Rombongan & Perjalanan</h2>
                    <div style={{ display: "grid", gap: 8 }}>
                      {announcements.map(a => (
                        <div key={a.id} className="portal-step">
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                            <b>{a.title}</b>
                            <Badge>{dateLabel(a.date)}</Badge>
                          </div>
                          <span style={{ fontSize: 12, color: "var(--a-muted)", lineHeight: 1.6 }}>{a.body}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className="portal-card">
                  <h2>Jadwal & Kehadiran Manasik</h2>
                  {manasikEvents.length === 0 ? (
                    <p className="muted" style={{ fontSize: 13 }}>Belum ada sesi manasik terjadwal untuk keberangkatan ini.</p>
                  ) : (
                    <div style={{ display: "grid", gap: 8 }}>
                      {manasikEvents.map(m => {
                        const hadir = m.attendees.includes(jamaah.id);
                        return (
                          <div key={m.id} className="portal-step">
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                              <b>{m.name}</b>
                              <Badge>{hadir ? "Terverifikasi" : "Terjadwal"}</Badge>
                            </div>
                            <span style={{ fontSize: 12, color: "var(--a-muted)" }}>
                              {dateLabel(m.date)} · {m.time} WIB · {m.location}
                            </span>
                            <span style={{ fontSize: 12, color: "var(--a-muted)" }}>Pembimbing: {m.speaker} · Status Anda: {hadir ? "Hadir" : "Terjadwal"}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {umrahPkg && (
                  <section className="portal-card">
                    <h2>Rencana Perjalanan Harian</h2>
                    <div style={{ display: "grid", gap: 8 }}>
                      {umrahPkg.itinerary.map(item => {
                        const prog = depProgress.find(p => p.day === item.day);
                        return (
                          <div key={item.day} className="portal-step">
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                              <b>Hari {item.day} · {item.title}</b>
                              {prog && <Badge>{prog.status === "SELESAI" ? "Selesai" : prog.status === "BERJALAN" ? "Sedang berjalan" : "Terjadwal"}</Badge>}
                            </div>
                            <span style={{ fontSize: 12, color: "var(--a-muted)", lineHeight: 1.6 }}>{item.description}</span>
                            {prog?.jamaahUpdate && (
                              <p className="admin-notice" style={{ margin: 0 }}>
                                Pembaruan lapangan: {prog.jamaahUpdate}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {umrahPkg.requirements.length > 0 && (
                      <div style={{ marginTop: 6 }}>
                        <h3 style={{ fontSize: 13, marginBottom: 6 }}>Persyaratan & persiapan keberangkatan</h3>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: "var(--a-muted)", display: "grid", gap: 4 }}>
                          {umrahPkg.requirements.map(req => <li key={req}>{req}</li>)}
                        </ul>
                      </div>
                    )}
                  </section>
                )}
              </>
            );
          })()}
        </>
      )}

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h2>Perlengkapan & Kontak Operasional</h2>
          <Plane size={16} aria-hidden="true" className="muted" />
        </div>
        <Fields
          data={{
            Kantor: `${state.settings.name} · ${state.settings.address}`,
            "Telepon / Email": `${state.settings.phone} · ${state.settings.email}`,
          }}
        />
        <div className="admin-actions">
          <Link className="admin-button" href="/portal/jamaah/perlengkapan">
            <Luggage size={14} /> Cek perlengkapan & bukti serah terima
          </Link>
          <a className="admin-button primary" href={linkWa({ kind: "umum" })} target="_blank" rel="noopener noreferrer">
            <PhoneCall size={14} /> Hubungi CS WhatsApp
          </a>
        </div>
      </section>
    </>
  );
}

export function PilgrimPerlengkapan() {
  const [selectedId, setSelectedId] = useState("");
  const { state, jamaah, allBookings, booking } = usePilgrimData(selectedId);
  const kits = kitTotals(state, booking);

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL JAMAAH</span>
        <h1>Perlengkapan Jamaah</h1>
        <p>{booking ? `${booking.id} · ${kits.received} / ${kits.allocated} item diterima` : jamaah.name}</p>
        <SimulationDate className="on-dark" />
      </section>

      <BookingSwitcher
        state={state}
        bookings={allBookings}
        selectedId={booking?.id ?? ""}
        onSelect={setSelectedId}
      />

      {!booking ? (
        <section className="portal-card">
          <h2>Belum ada alokasi perlengkapan</h2>
          <p className="muted" style={{ fontSize: 13 }}>Perlengkapan dialokasikan setelah booking keberangkatan aktif.</p>
        </section>
      ) : kits.allocations.length === 0 ? (
        <section className="portal-card">
          <h2>Menunggu alokasi perlengkapan</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Tim gudang dan operasional belum mengalokasikan paket perlengkapan untuk booking {booking.id}. Status akan diperbarui otomatis saat dialokasikan.
          </p>
        </section>
      ) : (
        <>
          <div className="portal-stats">
            <div>
              <strong>{kits.received}</strong>
              <small>Total item diterima</small>
            </div>
            <div>
              <strong>{kits.remainingCount}</strong>
              <small>Belum diterima</small>
            </div>
          </div>

          {kits.allocations.map(alloc => (
            <section key={alloc.id} className="portal-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div>
                  <h2>{alloc.templateName}</h2>
                  <small className="muted">{alloc.packageName}</small>
                </div>
                <Badge>{allocationLabels[alloc.status]}</Badge>
              </div>
              <div style={{ display: "grid", gap: 8 }}>
                {alloc.allocatedItems.map(item => {
                  const rec = delivered(state, alloc.id, item.itemId);
                  const rem = Math.max(0, remaining(state, alloc, item.itemId));
                  return (
                    <div key={item.itemId} className="portal-step">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <b>{item.name}</b>
                        <Badge>{rem === 0 && rec > 0 ? "Selesai" : rec > 0 ? "Sebagian diterima" : "Dialokasikan"}</Badge>
                      </div>
                      <span style={{ fontSize: 12, color: "var(--a-muted)" }}>
                        Alokasi: {item.quantity} {item.unit} · Diterima: {rec} · Sisa: {rem}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          <section className="portal-card">
            <h2>Riwayat Serah Terima & Bukti PDF</h2>
            {kits.handovers.length === 0 ? (
              <p className="muted" style={{ fontSize: 13 }}>Belum ada penyerahan barang yang dicatat.</p>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {kits.handovers.map(h => (
                  <div key={h.id} className="portal-step">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <div>
                        <b>{h.receiptNumber}</b>
                        <small style={{ display: "block", color: "var(--a-muted)" }}>
                          {dateLabel(h.receivedAt)} · Penerima: {h.receivedBy} · {h.warehouseName}
                        </small>
                      </div>
                      <HandoverReceipt id={h.id} />
                    </div>
                    <span style={{ fontSize: 12, color: "var(--a-muted)" }}>
                      Barang: {h.items.map(i => `${i.name} (${i.quantity})`).join(", ")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <Link className="text-button" href="/portal/jamaah/perjalanan">← Kembali ke info perjalanan</Link>
    </>
  );
}

export function PilgrimProfil() {
  const [selectedId, setSelectedId] = useState("");
  const { state, jamaah, allBookings, booking, umrahPkg, hajjPkg } = usePilgrimData(selectedId);

  const familyMembers = jamaah.family
    ? state.jamaah.filter(m => m.family === jamaah.family && m.id !== jamaah.id)
    : [];

  return (
    <>
      <section className="portal-hero">
        <span className="eyebrow">PORTAL JAMAAH</span>
        <h1>Profil & Bantuan</h1>
        <p>{jamaah.name} · {jamaah.city}</p>
        <SimulationDate className="on-dark" />
      </section>

      <BookingSwitcher
        state={state}
        bookings={allBookings}
        selectedId={booking?.id ?? ""}
        onSelect={setSelectedId}
      />

      <p className="admin-notice">
        <Info size={13} aria-hidden="true" style={{ display: "inline", marginRight: 6 }} />
        Nomor identitas sensitif disamarkan. Untuk pembaruan data paspor atau identitas resmi, hubungi tim Sales & CS Hasta Travel.
      </p>

      <section className="portal-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h2>Data Pribadi</h2>
          <UserRound size={16} aria-hidden="true" className="muted" />
        </div>
        <Fields
          data={{
            "Nama lengkap": jamaah.name,
            "Jenis kelamin": jamaah.gender,
            "Tempat, tanggal lahir": `${jamaah.birthPlace || "-"}, ${dateLabel(jamaah.birthDate)}`,
            "Nomor telepon": jamaah.phone,
            Email: jamaah.email || "Belum diisi",
            "Alamat & kota": `${jamaah.address || "-"}, ${jamaah.city}`,
            "NIK (disamarkan)": maskSensitive(jamaah.nik),
            "Paspor (disamarkan)": maskSensitive(jamaah.passport),
            "Kontak darurat": jamaah.emergency || "Belum diisi",
          }}
        />
      </section>

      <section className="portal-card">
        <h2>Pendaftaran & Rombongan Keluarga</h2>
        <Fields
          data={{
            "Booking terhubung": booking ? `${booking.id} (${booking.status})` : "Belum ada",
            Paket: umrahPkg?.name ?? hajjPkg?.name ?? "-",
            "Grup keluarga": jamaah.family || "Mandiri",
            ...(familyMembers.length > 0
              ? { "Anggota rombongan": familyMembers.map(m => `${m.name} (${m.city})`).join(", ") }
              : {}),
          }}
        />
      </section>

      <section className="portal-card">
        <h2>Bantuan & Kontak Resmi {state.settings.name}</h2>
        <Fields
          data={{
            Perusahaan: `${state.settings.name} (${state.settings.license})`,
            Alamat: state.settings.address,
            "Telepon kantor": state.settings.phone,
            Email: state.settings.email,
            Cabang: state.settings.branches,
          }}
        />
        <div className="admin-actions">
          <a className="admin-button primary" href={linkWa({ kind: "umum" })} target="_blank" rel="noopener noreferrer">
            <PhoneCall size={14} /> Konsultasi CS via WhatsApp
          </a>
          <Link className="admin-button" href="/faq">Buka FAQ umum</Link>
        </div>
      </section>

      <p className="admin-notice">
        <CheckCircle2 size={13} aria-hidden="true" style={{ display: "inline", marginRight: 6 }} />
        Pengumuman rombongan terperinci disampaikan oleh tim operasional melalui kanal konsultasi resmi saat jadwal keberangkatan terkonfirmasi.
      </p>
    </>
  );
}
