# Totem Windows: arquitetura da experiência

## Objetivo

Executar o fotobooth em um PC Windows com webcam e tela vertical sensível ao toque. A experiência do visitante é: iniciar, enquadrar, fotografar, revisar e visualizar a cena de referência. A saída final aprovada será 9:16, com as pessoas recortadas sobre o cenário fixo e a marca preservada.

## Limite desta primeira etapa

Esta etapa cria o front do totem e reutiliza a captura da webcam. A tela final mostra uma **prévia de enquadramento**, com a foto original sobre a cena, sem prometer que o fundo da foto já foi removido. A composição exportável depende de uma etapa posterior de recorte das pessoas e deve substituir essa prévia. A arte atual é provisória para integração; revisar a imagem final com a pessoa responsável antes da operação pública.

## Organização

- `/totem`: entrada independente da interface de estilos existente. Funciona no servidor local em `http://localhost:3001/totem` após a compilação, ou no Vite em `http://localhost:5173/totem` durante desenvolvimento.
- `client/src/totem/TotemApp.tsx`: estados da experiência e reinício de sessão.
- `client/src/totem/TotemCamera.tsx`: webcam, contagem regressiva e captura. Reutiliza `useCamera` e `captureVideoFrame`.
- `client/src/styles/totem.css`: layout vertical, áreas de toque e adaptações para telas menores.
- `docs/references/christmas-snow-globe-set-9x16-coca-cola.png`: referência mestra, provisoriamente aprovada. `client/public/totem/christmas-scene.webp` é a cópia otimizada usada pelo front. O cenário não deve ser refeito pela IA em cada sessão.

## Próxima integração

O serviço de recorte receberá a foto capturada e devolverá as pessoas com canal alfa. Um compositor local posicionará o recorte na área central do globo sobre o cenário fixo, exportará PNG 1080 × 1920 e conservará a placa e as bordas do globo. A tela de prévia será substituída pelo resultado exportável. Validar especialmente cabelo, braços, grupos, roupas claras e reflexos do vidro. A chave Gemini só será necessária se a solução de recorte escolhida usar esse provedor.

## Operação no Windows

Usar Chrome ou Edge em tela cheia no endereço local, com permissão de câmera concedida. Manter o servidor Node ativo e impedir suspensão automática do PC durante o evento. O botão de reinício volta à tela inicial e descarta a foto da sessão. Para homologação, usar a webcam real e uma tela vertical com toque; testar também a ausência de câmera e a câmera ocupada.

Com `VITE_DEVELOPER_MODE=true`, a tela de captura permite selecionar entre webcams conectadas e usar uma foto de teste. A escolha da webcam fica salva no navegador.
