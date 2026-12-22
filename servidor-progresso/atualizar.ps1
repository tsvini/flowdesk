# Atualiza o servidor de progresso do FlowDesk (tabelas novas + código novo). Rodar dentro desta pasta: .\atualizar.ps1
$ErrorActionPreference = 'Stop'
npx wrangler d1 execute flowdesk-progresso --remote --file schema.sql --yes
# as artes da roleta do CTFL (o arquivo é segredo: não vai pro GitHub)
if (Test-Path ctfl_artes.sql) { npx wrangler d1 execute flowdesk-progresso --remote --file ctfl_artes.sql --yes }
npx wrangler deploy
Write-Host 'Pronto. O servidor foi atualizado.'
