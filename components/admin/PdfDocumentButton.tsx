"use client";
import { useEffect, useState } from "react";
import { FileDown } from "lucide-react";
import { Modal } from "./ui";
import { renderFinancialPDF, type RenderablePDFModel } from "@/lib/admin/financial-pdf";

export function PdfPreviewModal({
  title,
  buildModel,
  onClose,
}: {
  title: string;
  buildModel: () => RenderablePDFModel;
  onClose: () => void;
}) {
  const [result, setResult] = useState({ url: "", filename: "", error: "" });

  useEffect(() => {
    let active = true;
    let url = "";
    (async () => {
      try {
        const model = buildModel();
        const bytes = await renderFinancialPDF(model);
        url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
        if (active) setResult({ url, filename: `${model.id}.pdf`, error: "" });
        else URL.revokeObjectURL(url);
      } catch (e) {
        if (active) {
          setResult({ url: "", filename: "", error: `PDF tidak tersedia: ${e instanceof Error ? e.message : "Coba lagi."}` });
        }
      }
    })();
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [buildModel]);

  return (
    <Modal title={title} onClose={onClose} wide>
      {result.error ? (
        <p role="alert" className="form-error">{result.error}</p>
      ) : result.url ? (
        <>
          <p className="admin-notice">Pratinjau menampilkan PDF yang sama dengan unduhan. Jika penampil PDF tersemat tidak muncul pada peramban Anda, gunakan Unduh atau Buka di tab baru.</p>
          <div className="admin-actions section-gap" style={{ flexWrap: "wrap" }}>
            <a className="admin-button primary" href={result.url} download={result.filename}>
              <FileDown size={14} aria-hidden="true" /> Unduh {title}
            </a>
            <a className="admin-button" href={result.url} target="_blank" rel="noopener noreferrer">
              Buka di tab baru
            </a>
          </div>
          <iframe title={title} src={result.url} style={{ width: "100%", height: "60vh", border: 0 }} />
        </>
      ) : (
        <p role="status">Menyiapkan PDF…</p>
      )}
    </Modal>
  );
}
