/** export.js — geração de XLSX (SheetJS), CSV (UTF-8 com BOM) e PDF (jsPDF + autoTable). */
const Exporter = (() => {
  const fmt = iso => new Date(iso).toLocaleString('pt-BR');
  const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const HEAD = ['Nº', 'MAC Bluetooth', 'Parâmetro S', 'Parâmetro D', 'Número adicional', 'Data da leitura', 'URL original'];
  const table = list => list.map((r, i) => [i + 1, r.mac, r.s, r.d, r.extra || '', fmt(r.createdAt), r.url]);
  const save = (blob, name) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };
  return {
    xlsx(list) {
      const ws = XLSX.utils.aoa_to_sheet([HEAD, ...table(list)]);
      ws['!cols'] = [6, 18, 14, 14, 18, 20, 60].map(wch => ({ wch }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Equipamentos');
      XLSX.writeFile(wb, `equipamentos_${stamp()}.xlsx`);
    },
    csv(list) {
      const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const text = [HEAD, ...table(list)].map(l => l.map(q).join(';')).join('\r\n');
      save(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }), `equipamentos_${stamp()}.csv`);
    },
    pdf(list) {
      const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' });
      doc.setFontSize(16); doc.text('Relatório de Equipamentos Lidos', 14, 16);
      doc.setFontSize(10);
      doc.text('Exportado em: ' + new Date().toLocaleString('pt-BR'), 14, 23);
      doc.text('Total de equipamentos: ' + list.length, 14, 29);
      doc.autoTable({
        startY: 34, styles: { fontSize: 9 }, headStyles: { fillColor: [37, 99, 235] },
        head: [['Nº', 'MAC Bluetooth', 'Parâmetro S', 'Parâmetro D', 'Nº adicional', 'Data da leitura']],
        body: table(list).map(r => r.slice(0, 6))
      });
      const n = doc.getNumberOfPages(), w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
      for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(9); doc.text(`Página ${i} de ${n}`, w / 2, h - 8, { align: 'center' }); }
      doc.save(`relatorio_equipamentos_${stamp()}.pdf`);
    }
  };
})();
