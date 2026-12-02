# Leitor QR Code — ESCORT TD BLE

Sistema 100% frontend (HTML, CSS, JavaScript puro, Bootstrap 5) que lê QR Codes pela câmera, extrai o **MAC Bluetooth** do parâmetro `m` da URL, guarda tudo no `localStorage` e exporta em **XLSX, CSV e PDF**.

## Como executar no VS Code
A câmera só funciona em **HTTPS ou localhost**. Não abra o `index.html` com duplo clique (`file://`).
1. Abra a pasta `leitor-qrcode` no VS Code.
2. Instale a extensão **Live Server** e clique em **Go Live** (abre em `http://127.0.0.1:5500`).
   - Alternativa: no terminal, `python -m http.server 8000` e acesse `http://localhost:8000`.
3. É preciso internet na primeira carga (Bootstrap e bibliotecas vêm de CDN).
4. Para testar no celular, use um endereço HTTPS (ex.: hospedagem estática ou túnel HTTPS).

## Como funciona
- `https://doc.esensors.pro/m/124?s=523795&d=24.01&m=E0:AB:92:EA:39:D0` → MAC **E0AB92EA39D0** (sem `:` e em maiúsculas), S = `523795`, D = `24.01`.
- O MAC é validado (6 pares hexadecimais). Sem URL, sem `m` ou MAC inválido = **leitura inválida**.
- Um número extra no fim do conteúdo (ex.: `401163523795`) fica salvo no campo “Número adicional”, separado do MAC.
- A URL original e o conteúdo bruto são preservados (clique na linha da tabela para ver).
- MAC repetido (ignorando maiúsculas/minúsculas e separadores) mostra “Este equipamento já foi registrado!” e não é gravado.
- A mesma leitura em sequência é ignorada por alguns segundos (configurável em Configurações).

## Como testar
- **Câmera:** aba *Leitor QR Code* → *Iniciar* → permita o acesso → aponte para QR Codes em sequência (a câmera continua ativa). Use *Pausar* e *Encerrar* quando quiser.
- **Sem câmera:** cole a URL no campo *Entrada manual* e clique em *Processar*. Teste também uma URL com o mesmo MAC (duplicidade) e um texto qualquer (inválido).
- **Persistência:** recarregue a página ou feche o navegador; os registros continuam.

## Exportações
Aba *Exportações*: escolha *todos* ou *somente os filtrados* (busca/período da tabela) e clique em Excel, CSV ou PDF. O CSV usa `;` e UTF-8 com BOM (abre com acentos corretos no Excel em português). O PDF traz título, data/hora, total e numeração de páginas.

## Estrutura
```
index.html · css/style.css · assets/icons/
js/storage.js  (localStorage, duplicidade, contadores)
js/scanner.js  (câmera, leitura contínua, interpretação da URL)
js/export.js   (XLSX, CSV, PDF)
js/app.js      (interface, navegação, tabela, modal)
```
