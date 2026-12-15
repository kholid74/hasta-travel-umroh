"use client";
import { useState } from "react";
import { Plus, Bus, Plane, CalendarDays, Pencil } from "lucide-react";
import { useDemo, useModuleAccess } from "./Store";
import { Badge, DataTable, Fields, Modal, PageHeader, Panel, Person, SelectFilter } from "./ui";
import { dateLabel, members, uid } from "@/lib/admin/model";
import {
  assignPassengersToVehicle,
  departureVehicles,
  toggleManasikWithAttendance,
  upsertVehicle,
  vehicleForJamaah,
} from "@/lib/admin/field-operations";
import type { Jamaah, Vehicle } from "@/content/admin/types";

export default function Operations({ module }: { module: string }) {
  const { state, actor, transact, can } = useDemo();
  const { writable } = useModuleAccess();
  const [departure, setDeparture] = useState(state.departures[0].id);
  const [eventId, setEventId] = useState(state.manasik[0].id);
  const [create, setCreate] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const [vehicleModal, setVehicleModal] = useState<"create" | Vehicle | null>(null);

  const d = state.departures.find(d => d.id === departure)!;
  const people = members(state, departure);
  const vehicles = departureVehicles(state, departure);
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const activeVehicle = vehicles.find(v => v.id === selectedVehicleId) ?? vehicles[0];

  if (module === "manasik") {
    const events = state.manasik.filter(e => e.departureId === departure);
    const event = events.find(e => e.id === eventId) ?? events[0];
    return (
      <>
        <PageHeader
          title="Manasik & briefing"
          description="Persiapan ibadah yang terencana, kehadiran jamaah yang tercatat."
          actions={writable ? <button className="admin-button primary" onClick={() => setCreate(true)}><Plus size={14} />Buat kegiatan</button> : undefined}
        />
        <div className="admin-actions" style={{ marginBottom: 20 }}>
          <SelectFilter label="Pilih keberangkatan" value={departure} onChange={v => setDeparture(v || state.departures[0].id)} options={state.departures.map(d => ({ value: d.id, label: d.id }))} />
        </div>
        <div className="three-columns" style={{ marginBottom: 22 }}>
          {events.map(e => (
            <button className="admin-panel" key={e.id} style={{ textAlign: "left", borderColor: e.id === event?.id ? "#718657" : undefined }} onClick={() => setEventId(e.id)}>
              <div className="panel-heading"><h2>{e.name}</h2><CalendarDays size={17} /></div>
              <div className="panel-body">
                <p>{dateLabel(e.date)} · {e.time} WIB</p>
                <p className="muted" style={{ marginTop: 5 }}>{e.location}</p>
                <p className="muted">{e.speaker}</p>
                <div className="section-gap"><Badge>{e.attendees.filter(id => people.some(j => j.id === id)).length} / {people.length} hadir</Badge></div>
              </div>
            </button>
          ))}
        </div>
        {event ? (
          <Panel title={`Presensi · ${event.name}`} subtitle="Tersinkronisasi langsung dengan sesi presensi Tour Leader">
            <DataTable
              title="presensi"
              rows={people}
              columns={[
                { label: "Jamaah", value: j => j.name, render: j => <Person name={j.name} sub={j.id} /> },
                { label: "Telepon", value: j => j.phone },
                { label: "Kehadiran", value: j => event.attendees.includes(j.id) ? "Hadir" : "Belum hadir", render: j => <Badge>{event.attendees.includes(j.id) ? "Hadir" : "Belum hadir"}</Badge> },
                ...(writable ? [{
                  label: "Check-in",
                  value: (j: Jamaah) => j.id,
                  render: (j: Jamaah) => (
                    <button
                      className="admin-button"
                      onClick={() => transact(
                        s => toggleManasikWithAttendance(s, actor.id, event.id, j.id),
                        `Presensi ${j.name} ${event.name} diperbarui`,
                        "Manasik",
                      )}
                    >
                      {event.attendees.includes(j.id) ? "Batalkan check-in" : "Check-in"}
                    </button>
                  ),
                }] : []),
              ]}
            />
          </Panel>
        ) : (
          <p className="admin-notice">Belum ada jadwal untuk rombongan ini. Buat kegiatan pertama untuk mencatat presensi.</p>
        )}
        {create && (
          <Modal title="Jadwalkan kegiatan" onClose={() => setCreate(false)}>
            <form
              className="admin-form"
              onSubmit={e => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                if (transact(s => {
                  s.manasik.push({ id: uid("EVT"), name: String(f.get("name")), date: String(f.get("date")), time: String(f.get("time")), location: String(f.get("location")), speaker: String(f.get("speaker")), departureId: departure, attendees: [] });
                }, "Kegiatan manasik dijadwalkan", "Manasik")) setCreate(false);
              }}
            >
              <label>Kegiatan<select name="name">{["Manasik #1", "Manasik #2", "Technical Meeting", "Verifikasi Dokumen", "Airport Briefing"].map(v => <option key={v}>{v}</option>)}</select></label>
              <div className="form-grid"><label>Tanggal<input name="date" type="date" required defaultValue="2026-10-03" /></label><label>Waktu<input name="time" type="time" required defaultValue="09:00" /></label></div>
              <label>Lokasi<input name="location" required defaultValue="Aula Hasta Travel, Jakarta" /></label>
              <label>Pemateri<input name="speaker" required defaultValue="Ust. Abdullah Karim" /></label>
              <button className="admin-button primary">Simpan jadwal</button>
            </form>
          </Modal>
        )}
      </>
    );
  }

  if (module === "transportasi") {
    const canAssignTransport = can("transport.assign");
    return (
      <>
        <PageHeader
          title="Penerbangan & transportasi"
          description="Jadwal penerbangan, armada bus terintegrasi, dan penempatan jamaah per rombongan."
          actions={canAssignTransport ? <button className="admin-button primary" onClick={() => setVehicleModal("create")}><Plus size={14} />Tambah armada</button> : undefined}
        />
        <div className="admin-actions" style={{ marginBottom: 20 }}>
          <SelectFilter label="Pilih keberangkatan" value={departure} onChange={v => { setDeparture(v || state.departures[0].id); setSelection([]); setSelectedVehicleId(""); }} options={state.departures.map(d => ({ value: d.id, label: d.id }))} />
        </div>
        <div className="two-columns">
          <Panel title="Penerbangan utama" action={<Plane size={19} />}>
            <Fields data={{ Maskapai: d.airline, "Nomor penerbangan": d.flight, Rute: `${d.origin} → JED`, PNR: d.pnr, Tanggal: dateLabel(d.date), "Berangkat / tiba (waktu lokal)": "09:20 WIB / 15:40 AST", Terminal: "Terminal 3, Soekarno-Hatta" }} />
            <div className="panel-body"><p className="admin-notice">Jadwal simulasi. Tidak terhubung dengan API maskapai.</p></div>
          </Panel>
          <Panel
            title="Armada darat rombongan"
            action={activeVehicle && canAssignTransport ? <button className="text-button" onClick={() => setVehicleModal(activeVehicle)}><Pencil size={13} style={{ display: "inline" }} /> Edit armada</button> : <Bus size={19} />}
          >
            {activeVehicle ? (
              <Fields
                data={{
                  Armada: `${activeVehicle.label} (${vehicles.length} armada)`,
                  Kapasitas: `${activeVehicle.capacity} kursi`,
                  Terisi: `${activeVehicle.jamaahIds.length} / ${activeVehicle.capacity} kursi`,
                  Segmen: activeVehicle.segment,
                  Pengemudi: activeVehicle.driverName,
                  "Kontak pengemudi (demo)": activeVehicle.driverPhone,
                }}
              />
            ) : (
              <div className="panel-body"><p className="muted">Belum ada armada terdaftar untuk keberangkatan ini.</p></div>
            )}
          </Panel>
        </div>
        <div className="section-gap">
          <DataTable
            title="alokasi bus"
            rows={people}
            selection={canAssignTransport ? selection : undefined}
            onSelection={canAssignTransport ? setSelection : undefined}
            actions={canAssignTransport && vehicles.length ? (
              <>
                <select aria-label="Bus tujuan" value={activeVehicle?.id ?? ""} onChange={e => setSelectedVehicleId(e.target.value)}>
                  {vehicles.map(v => <option key={v.id} value={v.id}>{v.label} ({v.jamaahIds.length}/{v.capacity})</option>)}
                </select>
                <button
                  className="admin-button primary"
                  disabled={!selection.length || !activeVehicle}
                  onClick={() => transact(
                    s => assignPassengersToVehicle(s, departure, activeVehicle!.id, selection),
                    `${selection.length} jamaah dialokasikan ke ${activeVehicle?.label}`,
                    "Transportasi",
                    "transport.assign",
                  )}
                >
                  Alokasikan pilihan
                </button>
              </>
            ) : undefined}
            columns={[
              { label: "Jamaah", value: j => j.name, render: j => <Person name={j.name} sub={j.id} /> },
              { label: "Keluarga", value: j => j.family || "—" },
              {
                label: "Armada",
                value: j => vehicleForJamaah(state, departure, j.id)?.label ?? (j.bus || "Belum dialokasikan"),
                render: j => {
                  const v = vehicleForJamaah(state, departure, j.id);
                  return v ? <Badge>{v.label}</Badge> : <span className="muted">Belum dialokasikan</span>;
                },
              },
            ]}
          />
        </div>
        {vehicleModal && (
          <Modal title={vehicleModal === "create" ? "Tambah armada rombongan" : `Edit ${vehicleModal.label}`} onClose={() => setVehicleModal(null)}>
            <form
              className="admin-form"
              onSubmit={e => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const label = String(f.get("label") ?? "").trim();
                const capacity = Number(f.get("capacity"));
                if (transact(
                  s => upsertVehicle(s, {
                    id: vehicleModal === "create" ? undefined : vehicleModal.id,
                    departureId: departure,
                    label,
                    capacity,
                    segment: String(f.get("segment") ?? ""),
                    driverName: String(f.get("driverName") ?? ""),
                    driverPhone: String(f.get("driverPhone") ?? ""),
                  }),
                  `Data armada ${label} disimpan`,
                  "Transportasi",
                  "transport.assign",
                )) setVehicleModal(null);
              }}
            >
              <div className="form-grid">
                <label>Nama armada<input name="label" required maxLength={40} defaultValue={vehicleModal === "create" ? `Bus 0${vehicles.length + 1}` : vehicleModal.label} /></label>
                <label>Kapasitas kursi<input name="capacity" type="number" min={1} max={100} required defaultValue={vehicleModal === "create" ? 45 : vehicleModal.capacity} /></label>
              </div>
              <label>Segmen rute<input name="segment" required maxLength={80} defaultValue={vehicleModal === "create" ? "JED Airport → Madinah" : vehicleModal.segment} /></label>
              <div className="form-grid">
                <label>Pengemudi<input name="driverName" required maxLength={60} defaultValue={vehicleModal === "create" ? "Ahmad Al Harbi" : vehicleModal.driverName} /></label>
                <label>Kontak pengemudi (demo)<input name="driverPhone" required maxLength={30} defaultValue={vehicleModal === "create" ? "+966 50 000 0303" : vehicleModal.driverPhone} /></label>
              </div>
              <div className="modal-actions">
                <button type="button" className="admin-button" onClick={() => setVehicleModal(null)}>Batal</button>
                <button className="admin-button primary">Simpan armada</button>
              </div>
            </form>
          </Modal>
        )}
      </>
    );
  }
  return null;
}
