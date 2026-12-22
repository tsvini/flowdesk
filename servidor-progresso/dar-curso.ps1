# Libera o curso de graça de quem achou a lendária na Sala de Prova. Rodar dentro desta pasta:
#   .\dar-curso.ps1 PEDIDO CUPOM            (o número do pedido vem no e-mail; o cupom de 100% você cria na Udemy)
#   .\dar-curso.ps1 PEDIDO CUPOM 2027-01-20 (com a data em que o cupom vence; sem data, conta 30 dias)
param([Parameter(Mandatory = $true)][int]$Pedido, [Parameter(Mandatory = $true)][string]$Cupom, [string]$Ate = (Get-Date).AddDays(30).ToString('yyyy-MM-dd'))
$ErrorActionPreference = 'Stop'
$Cupom = $Cupom.Trim().ToUpper()
if ($Cupom -notmatch '^[A-Z0-9._-]{3,40}$') { throw 'O cupom so pode ter letras, numeros, ponto, traco e sublinhado.' }
if ($Ate -notmatch '^\d{4}-\d{2}-\d{2}$') { throw 'A data tem que ser ano-mes-dia, tipo 2027-01-20.' }
npx wrangler d1 execute flowdesk-progresso --remote --yes --command "UPDATE ctfl_pedido SET codigo = '$Cupom', ate = '$Ate' WHERE id = $Pedido"
npx wrangler d1 execute flowdesk-progresso --remote --yes --command "SELECT id AS pedido, curso, codigo AS cupom, ate AS vale_ate FROM ctfl_pedido WHERE id = $Pedido"
Write-Host 'Confira acima: com o curso e o cupom certos, ele ja aparece na colecao da pessoa. Se veio vazio, ela trocou de curso: use o numero do e-mail mais novo.'
