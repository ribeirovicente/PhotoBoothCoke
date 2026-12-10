# Totem Windows: arquitetura da experiência

## Fluxo do visitante

O visitante inicia, fotografa com a webcam, revisa a captura e solicita uma imagem de Natal. O servidor envia a captura e a cena vertical aprovada à OpenAI, recebe uma imagem 9:16 e a amplia localmente para 1152 × 2048. A tela final oferece download direto no totem e um QR code para abrir a foto no celular.

## Componentes

- `/totem`: interface do visitante, servida pelo processo local em `http://127.0.0.1:3001/totem/`.
- `client/src/totem/TotemApp.tsx`: fluxo de captura, geração, resultado e reinício.
- `client/src/totem/PhotoQrCode.tsx`: QR code gerado no navegador, sem serviço externo.
- `server/src/routes/generate.ts`: chamada ao provedor de imagem com a foto e o cenário de referência.
- `server/src/routes/upscale.ts`: ampliação local, gravação da foto final e retorno do endereço de compartilhamento.
- `server/src/photoShare.ts`: servidor HTTP separado, somente de leitura, com página móvel, visualização e download da foto.
- `server/src/services/outputStore.ts`: armazenamento em `outputs/YYYY-MM-DD/` com identificadores aleatórios.

## Rede e acesso

A API do totem escuta apenas em `127.0.0.1:3001`. O servidor de fotos escuta em `0.0.0.0:3002`, sem rotas de geração ou configuração. O QR code usa automaticamente o endereço IPv4 privado de Wi-Fi/Ethernet do Windows. `PHOTO_SHARE_PUBLIC_URL` substitui esse endereço quando necessário; `PHOTO_SHARE_PORT` define a porta do servidor de fotos.

Para baixar pelo celular na rede local, o totem e o celular precisam estar na mesma rede e o firewall do Windows deve permitir entrada TCP na porta de fotos. Para acesso fora da rede, publicar somente o servidor de fotos por um proxy HTTPS e configurar `PHOTO_SHARE_PUBLIC_URL`. A existência do QR code não garante a conectividade externa; testar com um celular antes do evento.

Os links são difíceis de adivinhar, mas qualquer pessoa que tenha o link pode abrir a foto. Os arquivos permanecem no disco até a limpeza feita pelo operador. A foto original da webcam não é salva por padrão.
