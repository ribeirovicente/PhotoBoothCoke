# Aplicativo Windows do totem

O instalador inicia o servidor local e abre a interface `/totem` em modo kiosk.

Na primeira execução, o aplicativo cria `%APPDATA%\\Coca-Cola Natal Totem\\server.env`. Abra esse arquivo e preencha pelo menos:

```env
IMAGE_PROVIDER=openai
OPENAI_API_KEY=...
OPENAI_IMAGE_SIZE=864x1536
OUTPUT_IMAGE_SIZE=2K
PHOTO_SHARE_REMOTE_URL=https://fotos.divergente.com.br
PHOTO_SHARE_UPLOAD_TOKEN=...
```

O aplicativo precisa de acesso à internet para geração e envio das fotos. A câmera deve ser autorizada na primeira execução do Windows.
