import { useEffect, useState } from "react";
import type { CapturedPhoto } from "../types";
import { TotemCamera } from "./TotemCamera";

type TotemStep = "welcome" | "camera" | "review" | "preview";

export function TotemApp() {
  const [step, setStep] = useState<TotemStep>("welcome");
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Natal no Globo | Totem";
    return () => { document.title = previousTitle; };
  }, []);

  function reset(): void {
    setPhoto(null);
    setStep("welcome");
  }

  return (
    <main className="totem-shell">
      <div className="totem-scene" aria-hidden="true" />
      {step === "welcome" ? (
        <section className="totem-welcome" aria-label="Boas-vindas">
          <div className="totem-welcome-copy">
            <p className="totem-kicker">UMA FOTO PARA GUARDAR</p>
            <h1>Entre no espírito do Natal</h1>
            <p>Prepare seu sorriso para uma lembrança especial.</p>
          </div>
          <div className="totem-bottom-actions">
            <button type="button" className="totem-button totem-button-primary" onClick={() => setStep("camera")}>Começar</button>
            <p className="totem-hint">Toque na tela para iniciar</p>
          </div>
        </section>
      ) : null}

      {step === "camera" ? <TotemCamera onBack={reset} onCaptured={(captured) => {
        setPhoto(captured);
        setStep("review");
      }} /> : null}

      {step === "review" && photo ? (
        <section className="totem-panel totem-review" aria-label="Revisão da foto">
          <div className="totem-topbar"><button type="button" className="totem-back" onClick={() => setStep("camera")}>← Voltar</button><span>PASSO 2 DE 3</span></div>
          <header className="totem-heading"><p className="totem-kicker">CONFIRA SUA FOTO</p><h1>Gostou desta foto?</h1><p>Você pode tirar outra antes de continuar.</p></header>
          <img className="totem-review-photo" src={photo.dataUrl} alt="Foto capturada" />
          <div className="totem-bottom-actions">
            <button type="button" className="totem-button totem-button-primary" onClick={() => setStep("preview")}>Continuar</button>
            <button type="button" className="totem-button totem-button-outline" onClick={() => setStep("camera")}>Tirar outra</button>
          </div>
        </section>
      ) : null}

      {step === "preview" && photo ? (
        <section className="totem-preview" aria-label="Prévia do cenário">
          <div className="totem-topbar"><button type="button" className="totem-back" onClick={() => setStep("review")}>← Voltar</button><span>PASSO 3 DE 3</span></div>
          <div className="totem-preview-photo"><img src={photo.dataUrl} alt="Sua foto posicionada no globo" /></div>
          <div className="totem-preview-caption">
            <p className="totem-kicker">PRÉVIA DE ENQUADRAMENTO</p>
            <h1>Sua foto no cenário</h1>
            <p>Esta é uma prévia. A montagem final ainda não está disponível.</p>
          </div>
          <div className="totem-bottom-actions"><button type="button" className="totem-button totem-button-primary" onClick={reset}>Nova foto</button></div>
        </section>
      ) : null}
    </main>
  );
}
