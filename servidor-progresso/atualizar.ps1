# Atualiza o servidor de progresso do FlowDesk (tabelas novas + código novo). Rodar dentro desta pasta: .\atualizar.ps1
$ErrorActionPreference = 'Stop'
npx wrangler d1 execute flowdesk-progresso --remote --file schema.sql --yes
npx wrangler deploy
Write-Host 'Pronto. O servidor foi atualizado.'
