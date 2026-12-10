import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function PhotoQrCode({ url }: { url?: string }) {
  const [image, setImage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setImage(null);
    if (url) {
      void QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 2, width: 256 })
        .then((value) => { if (active) setImage(value); })
        .catch(() => { if (active) setImage(null); });
    }
    return () => { active = false; };
  }, [url]);

  if (!url) return null;
  return (
    <div className="totem-photo-qr">
      {image ? <img src={image} alt="QR code para abrir e baixar esta foto no celular" /> : <span className="totem-qr-loading">Preparando QR code…</span>}
      <p>Escaneie para baixar no celular</p>
    </div>
  );
}
