import { useEffect, useRef, useState } from "react";
import { captureVideoFrame, photoFromFile } from "../camera/capture";
import { useCamera } from "../camera/useCamera";
import { CAMERA_STORAGE_KEY, COUNTDOWN_STEP_MS, COUNTDOWN_STEPS, DEVELOPER_MODE } from "../config/developer";
import type { CameraIssue, CapturedPhoto } from "../types";

interface TotemCameraProps {
  onBack: () => void;
  onCaptured: (photo: CapturedPhoto) => void;
}

const ISSUE_MESSAGES: Record<CameraIssue, string> = {
  denied: "Permita o acesso à câmera no navegador e tente novamente.",
  unavailable: "Nenhuma webcam foi encontrada. Verifique a conexão e tente novamente.",
  busy: "A webcam está em uso por outro aplicativo. Feche-o e tente novamente.",
  unsupported: "Abra este totem em localhost com Chrome ou Edge para usar a câmera.",
  unknown: "Não foi possível iniciar a webcam. Tente novamente.",
};

export function TotemCamera({ onBack, onCaptured }: TotemCameraProps) {
  const [retryToken, setRetryToken] = useState(0);
  const [countdown, setCountdown] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState(() => window.localStorage.getItem(CAMERA_STORAGE_KEY) ?? "");
  const busyRef = useRef(false);
  const activeRef = useRef(true);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { videoRef, status, issue, live } = useCamera(true, deviceId, retryToken);

  useEffect(() => {
    activeRef.current = true;
    return () => { activeRef.current = false; };
  }, []);

  async function takePhoto(): Promise<void> {
    const video = videoRef.current;
    if (!video || status !== "live" || busyRef.current) return;
    busyRef.current = true;
    setMessage(null);
    try {
      for (const step of COUNTDOWN_STEPS) {
        if (!activeRef.current) return;
        setCountdown(step);
        await new Promise<void>((resolve) => window.setTimeout(resolve, COUNTDOWN_STEP_MS));
      }
      if (!activeRef.current) return;
      setCountdown(null);
      const photo = await captureVideoFrame(video, "Webcam do totem");
      if (activeRef.current) onCaptured(photo);
    } catch (error) {
      console.error("[totem-capture]", error);
      if (activeRef.current) setMessage("Não foi possível tirar a foto. Tente novamente.");
    } finally {
      busyRef.current = false;
      if (activeRef.current) setCountdown(null);
    }
  }

  async function useTestImage(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      onCaptured(await photoFromFile(file));
    } catch {
      setMessage("Escolha uma imagem JPEG, PNG ou WebP.");
    }
  }

  return (
    <section className="totem-panel totem-camera-screen" aria-label="Captura de foto">
      <div className="totem-topbar">
        <button type="button" className="totem-back" onClick={onBack} disabled={countdown !== null}>← Voltar</button>
        <span>PASSO 1 DE 3</span>
      </div>
      <header className="totem-heading">
        <p className="totem-kicker">SEU MOMENTO DE NATAL</p>
        <h1>Olhe para a câmera</h1>
        <p>Fique no centro e deixe um pouco de espaço ao redor do rosto.</p>
      </header>
      <div className="totem-camera-frame">
        <video ref={videoRef} autoPlay muted playsInline aria-label="Imagem ao vivo da webcam" />
        <div className="totem-camera-guide" aria-hidden="true" />
        {countdown ? <div className="totem-countdown" aria-live="assertive">{countdown}</div> : null}
        {status === "starting" ? <p className="totem-camera-overlay">Iniciando câmera…</p> : null}
      </div>
      {issue ? (
        <div className="totem-notice" role="alert">
          <p>{ISSUE_MESSAGES[issue]}</p>
          <button type="button" className="totem-button totem-button-outline" onClick={() => setRetryToken((n) => n + 1)}>Tentar novamente</button>
        </div>
      ) : null}
      {message ? <p className="totem-notice" role="alert">{message}</p> : null}
      <div className="totem-bottom-actions">
        <button type="button" className="totem-button totem-button-primary" disabled={status !== "live" || countdown !== null} onClick={() => void takePhoto()}>Tirar foto</button>
        {DEVELOPER_MODE ? (
          <>
            {live && live.devices.length > 1 ? (
              <label className="totem-device-picker">
                Webcam
                <select value={deviceId || live.deviceId} onChange={(event) => {
                  const selected = event.target.value;
                  window.localStorage.setItem(CAMERA_STORAGE_KEY, selected);
                  setDeviceId(selected);
                }}>
                  {live.devices.map((device) => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}
                </select>
              </label>
            ) : null}
            <button type="button" className="totem-button totem-button-outline" onClick={() => fileRef.current?.click()}>Usar imagem de teste</button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => {
              void useTestImage(event.target.files?.[0]);
              event.target.value = "";
            }} />
          </>
        ) : null}
      </div>
    </section>
  );
}
