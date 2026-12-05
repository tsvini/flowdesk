# Publica o servidor de progresso do FlowDesk (grátis na Cloudflare). Rodar dentro desta pasta: .\publicar.ps1
$ErrorActionPreference = 'Stop'
npx wrangler login
$toml = Get-Content wrangler.toml -Raw
if ($toml -match 'COLAR_O_ID_AQUI') {
  $saida = npx wrangler d1 create flowdesk-progresso 2>&1 | Out-String
  Write-Host $saida
  if ($saida -notmatch '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})') { throw 'Não achei o id do banco na saída acima' }
  ($toml -replace 'COLAR_O_ID_AQUI', $Matches[1]) | Set-Content wrangler.toml -Encoding UTF8
}
npx wrangler d1 execute flowdesk-progresso --remote --file schema.sql
npx wrangler deploy
Write-Host 'Pronto. Teste: https://flowdesk-progresso.tsvini111.workers.dev/progresso?c=x (tem que responder "origem não permitida")'
