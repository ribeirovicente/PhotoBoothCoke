# Compartilhamento de fotos pela web

## Arquitetura

O totem continua operando localmente: webcam, geração com OpenAI e imagem final não precisam ser expostos à internet. Um serviço separado em [`photo-service/`](../photo-service/) recebe **somente a foto final** por HTTPS e devolve um link para o QR code. A página pública mostra a foto e um botão de download. Não há endpoint público para gerar imagens, acessar a chave da OpenAI, listar fotos ou consultar as configurações do totem.

```text
Totem Windows ── HTTPS + token + foto final ──► Serviço público
      │                                        │
      └── download local                      └── volume persistente
                                                       │
Celular ── HTTPS via QR code ──► página /cocacolanatal-<uuid>.<formato>
```

O link usa um UUID aleatório. Qualquer pessoa que o receba pode abrir a foto, portanto ele deve ser tratado como um segredo compartilhável. O serviço envia cabeçalhos `no-store`, `noindex` e `no-referrer`. O token de upload fica apenas no servidor local do totem e na configuração do serviço público. Não há necessidade de PostgreSQL ou Supabase para o tráfego e armazenamento desta versão; imagens são arquivos binários, e o volume persistente evita guardar fotos no banco relacional.

## Hospedagem recomendada

Use um **VPS da Hostinger com EasyPanel**. O domínio pode ser administrado pela Hostinger; a aplicação pode ser publicada no EasyPanel com HTTPS e um volume persistente. Se a empresa já possui outro VPS com EasyPanel, o mesmo procedimento serve. Não use o diretório de uma aplicação Node da hospedagem web gerenciada da Hostinger como armazenamento definitivo: novos deploys usam diretórios de build próprios.

1. Crie um subdomínio dedicado, por exemplo `fotos.exemplo.com.br`, apontando para o VPS.
2. No EasyPanel, crie uma App a partir do repositório e selecione o build path `/photo-service`. Selecione Node.js 22 ou 24 e o comando de início `npm start`.
3. Monte um **volume persistente** no caminho `/data/photos`. Faça backup desse volume e garanta que o usuário do processo possa gravar nele.
4. Configure o domínio da App com HTTPS e target port `3000`. A aplicação escuta em `0.0.0.0`; não é necessário publicar a porta 3000 diretamente na internet.
5. Configure as variáveis abaixo no painel. Use um token aleatório de pelo menos 32 caracteres. Não o inclua no Git.
6. Publique a App e teste `https://<domínio>/healthz`: deve retornar `ok`. Teste depois um upload autorizado e a abertura do link retornado em um celular usando dados móveis.

| Variável | Valor |
| --- | --- |
| `PUBLIC_ORIGIN` | Origem HTTPS exata do subdomínio, sem barra final nem caminho. |
| `UPLOAD_TOKEN` | Segredo aleatório, igual ao configurado no servidor local do totem. |
| `PHOTO_STORAGE_DIR` | `/data/photos` quando o volume acima estiver montado. |
| `PORT` | `3000`, ou a porta atribuída pela hospedagem. |

A API recebe `POST /api/photos` com `Authorization: Bearer <UPLOAD_TOKEN>`, `Content-Type: image/png`, `image/jpeg` ou `image/webp`, e o arquivo como corpo binário. O limite é 15 MiB. Uma resposta bem-sucedida tem status `201` e `{ "shareUrl": "https://<domínio>/cocacolanatal-<uuid>.<formato>" }`. O serviço não aceita outros formatos. `GET /cocacolanatal-<uuid>.<formato>`, `/image` e `/download` são públicos. `GET /healthz` permite monitoramento.

## Operação e privacidade

- Mantenha HTTPS válido e não exponha a porta interna da App diretamente.
- Faça backup do volume antes de atualizações. Os arquivos continuam disponíveis até serem removidos pelo operador; defina uma política de retenção antes do evento.
- Gire `UPLOAD_TOKEN` se ele vazar; atualize o mesmo segredo no totem.
- O QR code só deve aparecer após o serviço confirmar a gravação da foto. Se a conexão externa falhar, o download local no totem continua disponível.

**Integração:** o código do totem aceita `PHOTO_SHARE_REMOTE_URL=https://fotos.divergente.tech` e o mesmo `PHOTO_SHARE_UPLOAD_TOKEN` do serviço público. Até o deploy do serviço e a configuração desse segredo no Windows, o totem mantém o compartilhamento local atual.
