"use client";
import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, Building2, Info, Smartphone } from "lucide-react";
import { enterDemo } from "@/app/admin/actions";
import { roleIds, roles, type UserRole } from "@/content/admin/roles";
import type { DemoState } from "@/content/admin/types";
import { createSeed } from "@/content/admin/seed";
import { bookingFor, packageForBooking } from "@/lib/admin/model";
import { DEMO_STORAGE_KEY, decodeDemo, encodeDemo } from "@/lib/admin/persistence";
import { Confirm } from "./ui";
import styles from "./DemoGateway.module.css";

type AccessCategory = "admin" | "portal";
type PersonaOption = { id: string; label: string; sub: string };

const officeRoles = roleIds.filter(id => roles[id].shell === "admin");
const portalRoles = roleIds.filter(id => roles[id].shell === "portal");

/** Persona choices are read from this browser's demo data (the server cannot see localStorage). */
function personaOptions(state: DemoState): Record<"agent" | "pilgrim" | "tourLeader" | "staff", PersonaOption[]> {
  return {
    agent: state.agents.map(a => ({ id: a.id, label: a.name, sub: `${a.city} · ${a.level}` })),
    pilgrim: state.jamaah
      .filter(j => bookingFor(state, j.id))
      .map(j => {
        const b = bookingFor(state, j.id)!;
        return { id: j.id, label: j.name, sub: `${packageForBooking(state, b)?.name ?? b.id} · ${b.id}` };
      }),
    tourLeader: state.users
      .filter(u => u.roleId === "TOUR_LEADER" && u.active)
      .map(u => ({ id: u.id, label: u.name, sub: "Tour Leader" })),
    staff: state.users.map(u => ({ id: u.id, label: u.name, sub: u.id })),
  };
}

function loadState(): { state: DemoState; notice: string } {
  try {
    const stored = localStorage.getItem(DEMO_STORAGE_KEY);
    return { state: stored ? decodeDemo(stored) : createSeed(), notice: "" };
  } catch {
    return {
      state: createSeed(),
      notice: "Data demo tersimpan tidak dapat dibaca. Pilihan akun memakai data awal; workspace akan meminta reset.",
    };
  }
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "HT";
  return parts.slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

function EnterButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={styles.primary} disabled={pending} aria-busy={pending}>
      <span>{pending ? "Menyiapkan akses…" : label}</span>
      <ArrowRight size={17} aria-hidden="true" />
    </button>
  );
}

export function DemoGateway({ current }: { current: { role: UserRole; personaId: string } | null }) {
  const [state, action] = useActionState(enterDemo, { error: "" });
  const [data, setData] = useState<{ state: DemoState; notice: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [message, setMessage] = useState("");

  // Default to Tim Kantor + Owner / Direktur on fresh entry; preserve active role when switching.
  const initialRole: UserRole = current ? current.role : "OWNER";
  const initialCategory: AccessCategory = roles[initialRole].shell;
  const [category, setCategory] = useState<AccessCategory>(initialCategory);
  const [savedRoleByCategory, setSavedRoleByCategory] = useState<Record<AccessCategory, UserRole>>({
    admin: initialCategory === "admin" ? initialRole : "OWNER",
    portal: initialCategory === "portal" ? initialRole : "AGENT",
  });
  const [selectedPersona, setSelectedPersona] = useState<string>(
    current ? current.personaId : roles.OWNER.persona.defaultId,
  );

  // Read browser-only demo data after mount so SSR and client never diverge on localStorage.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setData(loadState()); }, []);

  const availableRoles = category === "admin" ? officeRoles : portalRoles;
  const candidateRole = savedRoleByCategory[category];
  const selectedRole: UserRole = availableRoles.includes(candidateRole) ? candidateRole : availableRoles[0];
  const roleDef = roles[selectedRole];

  const allOptions = data ? personaOptions(data.state) : null;
  const roleOptions: PersonaOption[] = (() => {
    if (!allOptions) return [];
    const kind = roleDef.persona.kind;
    return allOptions[kind].filter(o => kind !== "staff" || o.id === roleDef.persona.defaultId);
  })();

  const isSelectable = roleDef.shell === "portal" && roleOptions.length > 1;
  const defaultPersonaOption = roleOptions.find(o => o.id === roleDef.persona.defaultId) ?? roleOptions[0];
  const resolvedPersona = roleOptions.find(o => o.id === selectedPersona) ?? defaultPersonaOption;
  const effectivePersonaId = resolvedPersona?.id ?? roleDef.persona.defaultId;

  function selectCategory(nextCategory: AccessCategory) {
    setCategory(nextCategory);
    const nextRole = savedRoleByCategory[nextCategory];
    setSelectedPersona(
      current && current.role === nextRole ? current.personaId : roles[nextRole].persona.defaultId,
    );
  }

  function selectRole(nextRole: UserRole) {
    setSavedRoleByCategory(prev => ({ ...prev, [category]: nextRole }));
    setSelectedPersona(
      current && current.role === nextRole ? current.personaId : roles[nextRole].persona.defaultId,
    );
  }

  function resetData() {
    try {
      const seed = createSeed();
      localStorage.setItem(DEMO_STORAGE_KEY, encodeDemo(seed));
      setData({ state: seed, notice: "" });
      setMessage("Data demo dikembalikan ke kondisi awal. Akses peran tidak berubah.");
    } catch {
      setMessage("Reset belum tersimpan: izinkan penyimpanan browser, lalu coba lagi.");
    }
  }

  const currentDef = current ? roles[current.role] : null;
  const ctaLabel = category === "admin" ? "Masuk ke dashboard" : "Masuk ke portal";
  const fixedTitle = resolvedPersona?.label ?? (data ? roleDef.label : "Memuat akun demo…");
  const fixedDetail = resolvedPersona
    ? (roleDef.persona.kind === "staff" ? roleDef.label : resolvedPersona.sub)
    : roleDef.label;

  return (
    <div className={`gateway ${styles.gateway}`} data-ready={data ? "true" : "false"}>
      <aside className={styles.brand} aria-label="Identitas Hasta">
        <svg className={styles.brandArt} viewBox="0 0 600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <pattern id="hasta-gateway-geo" width="72" height="72" patternUnits="userSpaceOnUse">
              <path d="M36 1 71 36 36 71 1 36Z M36 13 59 36 36 59 13 36Z" fill="none" stroke="#d5b778" strokeWidth="0.6" />
            </pattern>
            <linearGradient id="hasta-gateway-fade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="white" stopOpacity="0" />
              <stop offset="1" stopColor="white" stopOpacity="0.55" />
            </linearGradient>
            <mask id="hasta-gateway-mask">
              <rect width="600" height="900" fill="url(#hasta-gateway-fade)" />
            </mask>
          </defs>
          <g fill="none" stroke="#c6a76a" opacity="0.19">
            <path d="M290 940V560Q290 390 600 217Q910 390 910 560V940" />
            <path d="M320 940V570Q320 420 600 260Q880 420 880 570V940" />
            <path d="M350 940V580Q350 450 600 303Q850 450 850 580V940" />
            <path d="M380 940V590Q380 480 600 346Q820 480 820 590V940" />
            <path d="M410 940V600Q410 510 600 389Q790 510 790 600V940" />
          </g>
          <rect x="270" y="420" width="400" height="500" fill="url(#hasta-gateway-geo)" mask="url(#hasta-gateway-mask)" opacity="0.16" />
        </svg>

        <Link className={styles.logo} href="/" aria-label="Hasta Travel & Umrah">
          <Image src="/logo-mark.png" width={36} height={55} alt="" className={styles.logoMark} priority />
          <div>
            <div className={styles.wordmark}>hasta</div>
            <div className={styles.descriptor}>Travel &amp; Umrah</div>
          </div>
        </Link>

        <div className={styles.brandCopy}>
          <div className={styles.eyebrow}>Hasta Workspace</div>
          <h2>Manajemen travel umroh &amp; haji.</h2>
          <p>Kelola jamaah, pembayaran, dan kesiapan keberangkatan dalam satu ruang kerja.</p>
        </div>

        <small className={styles.brandSmall}>Sebuah karya Kalsara Digital Studio · 2026</small>
      </aside>

      <main className={styles.main}>
        <div className={styles.top}>
          <span className={styles.demoBadge}>Lingkungan demo</span>
        </div>

        <div className={styles.center}>
          <section className={styles.formCard} aria-labelledby="gateway-title">
            <Link className={styles.mobileLogo} href="/" aria-label="Hasta Travel & Umrah">
              <span className={styles.mobileLogoBadge} aria-hidden="true">
                <Image src="/logo-mark.png" width={24} height={36} alt="" />
              </span>
              <div>
                <div className={styles.wordmark}>hasta</div>
                <div className={styles.descriptor}>Travel &amp; Umrah</div>
              </div>
            </Link>

            <h1 id="gateway-title">Masuk ke Hasta</h1>
            <p className={styles.intro}>Pilih akun demo untuk mengakses ruang kerja Hasta.</p>

            {(currentDef || state.error || data?.notice || message) && (
              <div className={styles.statusStack}>
                {currentDef && current && (
                  <p className={styles.statusBox} role="status">
                    Saat ini Anda masuk sebagai <b>{currentDef.label}</b> ({current.personaId}). Pilih peran lain untuk berganti — data demo tidak berubah.
                  </p>
                )}
                {state.error && (
                  <p className={`${styles.statusBox} ${styles.statusError}`} role="alert">
                    {state.error}
                  </p>
                )}
                {data?.notice && (
                  <p className={`${styles.statusBox} ${styles.statusWarning}`} role="alert">
                    {data.notice}
                  </p>
                )}
                {message && (
                  <p className={styles.statusBox} role="status">
                    {message}
                  </p>
                )}
              </div>
            )}

            <fieldset className={styles.types}>
              <legend>Jenis akses</legend>
              <div className={styles.typeGrid}>
                <button
                  type="button"
                  className={`${styles.typeCard} ${category === "admin" ? styles.typeCardSelected : ""}`}
                  aria-pressed={category === "admin"}
                  onClick={() => selectCategory("admin")}
                >
                  <Building2 className={styles.typeIcon} strokeWidth={1.6} aria-hidden="true" />
                  <span className={styles.radioDot} aria-hidden="true" />
                  <strong>Tim kantor</strong>
                  <small>Dashboard internal travel</small>
                </button>
                <button
                  type="button"
                  className={`${styles.typeCard} ${category === "portal" ? styles.typeCardSelected : ""}`}
                  aria-pressed={category === "portal"}
                  onClick={() => selectCategory("portal")}
                >
                  <Smartphone className={styles.typeIcon} strokeWidth={1.6} aria-hidden="true" />
                  <span className={styles.radioDot} aria-hidden="true" />
                  <strong>Portal</strong>
                  <small>Agen, tour leader &amp; jamaah</small>
                </button>
              </div>
            </fieldset>

            <form action={action} aria-label="Formulir akses demo Hasta">
              <input type="hidden" name="persona" value={effectivePersonaId} />

              <div className={styles.field}>
                <label className={styles.label} htmlFor="gateway-role">Masuk sebagai</label>
                <select
                  id="gateway-role"
                  name="role"
                  className={styles.select}
                  value={selectedRole}
                  aria-describedby="gateway-role-help"
                  onChange={e => selectRole(e.target.value as UserRole)}
                >
                  {availableRoles.map(id => (
                    <option key={id} value={id}>
                      {roles[id].label}
                    </option>
                  ))}
                </select>
                <p className={styles.helper} id="gateway-role-help">{roleDef.description}</p>
              </div>

              <div className={styles.field}>
                {isSelectable ? (
                  <>
                    <label className={styles.label} htmlFor="gateway-persona">Akun demo</label>
                    <select
                      id="gateway-persona"
                      className={styles.select}
                      value={effectivePersonaId}
                      aria-describedby="gateway-persona-meta"
                      onChange={e => setSelectedPersona(e.target.value)}
                    >
                      {roleOptions.map(option => (
                        <option key={option.id} value={option.id}>
                          {roleDef.persona.kind === "tourLeader" ? option.label : `${option.label} (${option.id})`}
                        </option>
                      ))}
                    </select>
                    <p className={styles.helper} id="gateway-persona-meta">
                      {resolvedPersona?.sub ?? roleDef.destination}
                    </p>
                  </>
                ) : (
                  <>
                    <span className={styles.label} id="gateway-persona-label">Akun demo</span>
                    <div className={styles.persona} aria-labelledby="gateway-persona-label">
                      <span className={styles.avatar} aria-hidden="true">{initialsOf(fixedTitle)}</span>
                      <div className={styles.personaText}>
                        <strong>{fixedTitle}</strong>
                        <small>{fixedDetail}</small>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <EnterButton label={ctaLabel} />
            </form>

            <p className={styles.note}>
              <Info size={15} aria-hidden="true" />
              <span>Data simulasi. Tidak memerlukan email atau kata sandi.</span>
            </p>

            <div className={styles.links}>
              <Link href="/" className={styles.linkAnchor}>
                ← Kembali ke Website
              </Link>
              <button
                type="button"
                className={styles.linkButton}
                aria-expanded={guideOpen}
                aria-controls="gateway-demo-guide"
                onClick={() => setGuideOpen(open => !open)}
              >
                Panduan demo
              </button>
            </div>

            <div className={styles.guide} id="gateway-demo-guide" hidden={!guideOpen}>
              <p><strong>Cara menjelajahi demo</strong></p>
              <p>
                1. Pilih jenis akses (<b>Tim kantor</b> atau <b>Portal</b>) dan peran.<br />
                2. Pilih akun demo bila peran memiliki beberapa persona.<br />
                3. Klik masuk untuk menjelajahi dashboard atau portal sesuai peran.
              </p>
              <p>
                Semua peran memakai data simulasi yang sama di browser ini (periode simulasi Oktober 2026). Mengganti peran tidak menghapus data; panduan lengkap fitur kantor tersedia di menu <b>Panduan Admin</b> setelah masuk ke dashboard.
              </p>
            </div>
          </section>
        </div>

        <footer className={styles.footer}>
          <span>Akses demo · bukan autentikasi produksi</span>
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => setConfirmReset(true)}
          >
            Reset data demo
          </button>
        </footer>
      </main>

      {confirmReset && (
        <Confirm
          title="Reset data demo?"
          text="Seluruh data simulasi demo yang tersimpan di browser ini akan diganti dengan data awal. Akses peran Anda tidak berubah. Tindakan ini tidak dapat dibatalkan."
          onClose={() => setConfirmReset(false)}
          onConfirm={resetData}
        />
      )}
    </div>
  );
}
