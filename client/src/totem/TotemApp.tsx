import { useEffect, useRef, useState } from "react";
import { GenerateClientError, requestPortraits, upscalePortrait } from "../api/client";
import type { CapturedPhoto, GeneratedPhoto } from "../types";
import { TotemCamera } from "./TotemCamera";
import { PhotoQrCode } from "./PhotoQrCode";

type TotemStep = "welcome" | "camera" | "review" | "generating" | "result";

const ERROR_MESSAGES: Record<string, string> = {
  invalid_api_key: "A chave da OpenAI não foi aceita. Verifique a configuração do servidor.",
  plan_required: "A geração de imagens não está disponível nesta conta. Verifique o faturamento da OpenAI.",
  rate_limit: "O serviço está ocupado. Aguarde um momento e tente novamente.",
  timeout: "A geração demorou demais. Tente novamente.",
  image_too_large: "A foto ficou grande demais. Tire outra foto.",
  malformed_image: "Não foi possível ler a foto. Tire outra foto.",
};

export function TotemApp() {
  const [step, setStep] = useState<TotemStep>("welcome");
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [result, setResult] = useState<GeneratedPhoto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const generationRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Natal no Globo | Totem";
    return () => {
      generationRef.current?.abort();
      document.title = previousTitle;
    };
  }, []);

  function reset(): void {
    generationRef.current?.abort();
    generationRef.current = null;
    setPhoto(null);
    setResult(null);
    setError(null);
    setStep("welcome");
  }

  async function generate(): Promise<void> {
    if (!photo || generationRef.current) return;
    const controller = new AbortController();
    generationRef.current = controller;
    setError(null);
    setStep("generating");
    try {
      const images = await requestPortraits({
        image: photo.blob,
        styleId: "snow-globe",
        sessionId: crypto.randomUUID(),
        signal: controller.signal,
        singleResult: true,
      });
      const enlarged = await upscalePortrait(images[0], controller.signal);
      if (generationRef.current !== controller) return;
      setResult(enlarged);
      setStep("result");
    } catch (cause) {
      if (controller.signal.aborted || generationRef.current !== controller) return;
      const code = cause instanceof GenerateClientError ? cause.code : "unknown";
      setError(ERROR_MESSAGES[code] ?? "Não foi possível gerar sua imagem. Tente novamente.");
      setStep("review");
    } finally {
      if (generationRef.current === controller) generationRef.current = null;
    }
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
        setError(null);
        setStep("review");
      }} /> : null}

      {step === "review" && photo ? (
        <section className="totem-panel totem-review" aria-label="Revisão da foto">
          <div className="totem-topbar"><button type="button" className="totem-back" onClick={() => setStep("camera")}>← Voltar</button><span>PASSO 2 DE 3</span></div>
          <header className="totem-heading"><p className="totem-kicker">CONFIRA SUA FOTO</p><h1>Gostou desta foto?</h1><p>Você pode tirar outra antes de continuar.</p></header>
          <img className="totem-review-photo" src={photo.dataUrl} alt="Foto capturada" />
          {error ? <p className="totem-notice" role="alert">{error}</p> : null}
          <div className="totem-bottom-actions">
            <button type="button" className="totem-button totem-button-primary" onClick={() => void generate()}>Gerar imagem de Natal</button>
            <button type="button" className="totem-button totem-button-outline" onClick={() => setStep("camera")}>Tirar outra</button>
          </div>
        </section>
      ) : null}

      {step === "generating" ? (
        <section className="totem-panel totem-generating" aria-label="Gerando imagem">
          <div className="totem-progress" role="status" aria-live="polite">
            <div className="totem-spinner" aria-hidden="true" />
            <p className="totem-kicker">MAGIA EM ANDAMENTO</p>
            <h1>Preparando sua lembrança</h1>
            <p>Isso pode levar alguns instantes.</p>
          </div>
          <div className="totem-bottom-actions"><button type="button" className="totem-button totem-button-outline" onClick={() => {
            generationRef.current?.abort();
            generationRef.current = null;
            setStep("review");
          }}>Cancelar</button></div>
        </section>
      ) : null}

      {step === "result" && result ? (
        <section className="totem-panel totem-result" aria-label="Imagem final">
          <div className="totem-topbar"><span>SUA LEMBRANÇA DE NATAL</span><span>9:16</span></div>
          <img className={`totem-result-image${result.shareUrl ? "" : " totem-result-image-full"}`} src={result.dataUrl} alt="Sua imagem de Natal no globo de neve" />
          <PhotoQrCode url={result.shareUrl} />
          <div className="totem-bottom-actions">
            <a className="totem-button totem-button-primary" href={result.dataUrl} download={`natal-no-globo.${result.mimeType === "image/jpeg" ? "jpg" : result.mimeType === "image/webp" ? "webp" : "png"}`}>Baixar imagem</a>
            <button type="button" className="totem-button totem-button-outline" onClick={reset}>Nova foto</button>
          </div>
        </section>
      ) : null}
    </main>
  );
}
