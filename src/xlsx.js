// Native .xlsx output, using the same rows, styles and logo as the preview.
(() => {
  'use strict';
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const encoder = new TextEncoder();
  const escape = s => String(s ?? '').replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // An Excel inline string cannot activate a formula, even when it starts with "=".
  const inline = s => escape(s).replace(/_x([0-9a-f]{4})_/gi, '_x005F_x$1_');
  const argb = s => 'FF' + s.slice(1).toUpperCase();
  const round = n => Math.round(n * 100) / 100;
  const col = n => (n > 26 ? col(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + (n - 1) % 26);

  // Minimal ZIP writer. Files have known sizes and CRCs, so no data descriptors
  // are needed. Stored entries keep the export available in older browsers.
  const crcTable = Uint32Array.from({ length: 256 }, (_, x) => {
    for (let i = 0; i < 8; i++) x = (x >>> 1) ^ (x & 1 ? 0xEDB88320 : 0);
    return x;
  });
  async function archive(files) {
    const body = [], directory = [];
    let offset = 0, directorySize = 0;
    for (const [path, content] of files) {
      const name = encoder.encode(path);
      const raw = typeof content === 'string' ? encoder.encode(declaration + content) : content;
      let checksum = -1;
      for (let i = 0; i < raw.length; i++) checksum = (checksum >>> 8) ^ crcTable[(checksum ^ raw[i]) & 255];
      let payload = raw;
      if (typeof CompressionStream === 'function' && typeof content === 'string' && raw.length > 512) {
        try {
          const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'));
          const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
          if (compressed.length < raw.length) payload = compressed;
        } catch { /* Older engines support deflate but not raw deflate. */ }
      }
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034B50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x800, true);
      local.setUint16(8, payload === raw ? 0 : 8, true);
      local.setUint16(12, 33, true); // 1980-01-01
      local.setUint32(14, ~checksum, true);
      local.setUint32(18, payload.length, true);
      local.setUint32(22, raw.length, true);
      local.setUint16(26, name.length, true);
      body.push(local, name, payload);
      const central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014B50, true);
      central.setUint16(4, 20, true);
      new Uint8Array(central.buffer).set(new Uint8Array(local.buffer, 4), 6);
      central.setUint32(42, offset, true);
      directory.push(central, name);
      offset += local.byteLength + name.length + payload.length;
      directorySize += central.byteLength + name.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054B50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, offset, true);
    return new Blob([...body, ...directory, end], { type: mime + '.sheet' });
  }

  function styleTable() {
    // Keep Calibri 11 as the default style so that one width unit is 7 px.
    const fonts = ['<font><sz val="11"/><name val="Calibri"/></font>'];
    const fills = ['none', 'gray125'].map(f => `<fill><patternFill patternType="${f}"/></fill>`);
    const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
    const formats = [];
    const base = '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"';
    const xfs = [base + ' xfId="0"/>'];
    function index(list, item) {
      const found = list.indexOf(item);
      return found < 0 ? list.push(item) - 1 : found;
    }
    function style(c, sheet) {
      const font = index(fonts, '<font>' + (c.bold ? '<b/>' : '') +
        `<sz val="${round((c.size || 14) * .75)}"/><color rgb="${argb(c.color || '#1d2b40')}"/>` +
        `<name val="${sheet.serif ? 'Times New Roman' : 'Arial'}"/></font>`);
      const fill = !c.bg || c.bg.toLowerCase() === '#ffffff' ? 0 :
        index(fills, `<fill><patternFill patternType="solid"><fgColor rgb="${argb(c.bg)}"/><bgColor indexed="64"/></patternFill></fill>`);
      const grid = !['none', 'top', 'bottom', 'both'].includes(c.border);
      const edges = ['left', 'right', 'top', 'bottom'].map(side => {
        const rule = c.border === side || (c.border === 'both' && ['top', 'bottom'].includes(side));
        if (!rule && !grid) return `<${side}/>`;
        return `<${side} style="${rule ? 'medium' : 'thin'}"><color rgb="${rule ? argb(sheet.accent) : 'FFCAD4E0'}"/></${side}>`;
      });
      const border = index(borders, '<border>' + edges.join('') + '<diagonal/></border>');
      const format = c.format ? 164 + index(formats, c.format) : 0;
      const fit = Number.isFinite(c.num) ? 'shrinkToFit="1"' : 'wrapText="1"';
      return index(xfs, `<xf numFmtId="${format}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" ` +
        'applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1">' +
        `<alignment horizontal="${c.align || 'left'}" vertical="center" ${fit}/></xf>`);
    }
    function xml() {
      const group = (name, list) => `<${name} count="${list.length}">${list.join('')}</${name}>`;
      return `<styleSheet xmlns="${main}">` +
        group('numFmts', formats.map((code, i) => `<numFmt numFmtId="${164 + i}" formatCode="${escape(code)}"/>`)) +
        group('fonts', fonts) + group('fills', fills) + group('borders', borders) +
        group('cellStyleXfs', [base + '/>']) + group('cellXfs', xfs) +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    }
    return { style, xml };
  }

  function relationships(targets) {
    return '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      targets.map(([kind, target], i) => `<Relationship Id="rId${i + 1}" Type="${rel}/${kind}" Target="${target}"/>`).join('') +
      '</Relationships>';
  }

  function logo(data, widths, x, y, span, rowHeight, padding, id) {
    const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), ch => ch.charCodeAt(0));
    const png = new DataView(bytes.buffer);
    if (bytes.length < 24 || png.getUint32(0) !== 0x89504E47) throw new Error('请使用 PNG 格式的公司标志');
    const w = png.getUint32(16), h = png.getUint32(20);
    if (!w || !h) throw new Error('公司标志尺寸无效，请重新选择图片');
    const space = widths.slice(x, x + span).reduce((a, b) => a + b, 0);
    const scale = Math.min(Math.max(1, space - padding * 2) / w, Math.max(1, rowHeight - 8) / h);
    let left = Math.max(0, (space - w * scale) / 2);
    while (widths[x] && left >= widths[x]) left -= widths[x++];
    const emu = px => Math.round(px * 9525);
    const drawing = `<xdr:oneCellAnchor><xdr:from><xdr:col>${x}</xdr:col><xdr:colOff>${emu(left)}</xdr:colOff>` +
      `<xdr:row>${y}</xdr:row><xdr:rowOff>${emu((rowHeight - h * scale) / 2)}</xdr:rowOff></xdr:from>` +
      `<xdr:ext cx="${emu(w * scale)}" cy="${emu(h * scale)}"/><xdr:pic><xdr:nvPicPr>` +
      `<xdr:cNvPr id="${id}" name="Logo ${id}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr>` +
      `</xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>` +
      '<xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>';
    return { bytes, drawing };
  }

  function sheetName(name, used) {
    const valid = String(name || '').replace(/[\\:*?\[\]\/\x00-\x1f]/g, ' ').trim().replace(/^'+|'+$/g, '') || 'Sheet';
    let label = valid.slice(0, 31).trimEnd().replace(/'+$/, '');
    for (let i = 2; used.has(label.toLowerCase()); i++) {
      const suffix = ' ' + i;
      label = valid.slice(0, 31 - suffix.length) + suffix;
    }
    used.add(label.toLowerCase());
    return label;
  }

  window.tradeXlsx = async function tradeXlsx(sheets) {
    if (!sheets.length) throw new Error('暂无可导出的单据');
    const files = [], sheetList = [], titles = [], targets = [], types = [], used = new Set(['history']);
    const add = (path, data, kind) => {
      files.push([path, data]);
      if (kind) types.push(`<Override PartName="/${path}" ContentType="${kind}+xml"/>`);
    };
    const styles = styleTable();
    sheets.forEach((s, i) => {
      const id = i + 1, name = sheetName(s.name, used);
      const { widths, rows } = s;
      const range = `A1:${col(widths.length)}${rows.length}`;
      const quoted = "'" + escape(name.replace(/'/g, "''")) + "'!";
      const define = (key, value) => titles.push(`<definedName name="_xlnm.${key}" localSheetId="${i}">${quoted}${value}</definedName>`);
      define('Print_Area', '$A$1:$' + col(widths.length) + '$' + rows.length);
      sheetList.push(`<sheet name="${escape(name)}" sheetId="${id}" r:id="rId${id}"/>`);
      targets.push(['worksheet', `worksheets/sheet${id}.xml`]);
      const columns = widths.map((px, j) =>
        `<col min="${j + 1}" max="${j + 1}" width="${Math.min(255, Math.round(px * 256 / 7) / 256)}" customWidth="1"/>`);
      const merges = [], pictures = [], pictureTargets = [];
      const data = rows.map((row, y) => {
        let x = 0;
        const r = y + 1;
        const height = Math.min(409, round((row.height + 2) * .75));
        const cells = [];
        for (const c of row.cells) {
          const span = c.span || 1;
          const ref = col(x + 1) + r;
          const style = styles.style(c, s);
          if (c.image) {
            const picture = pictures.length + 1;
            const { bytes, drawing } = logo(c.image, widths, x, y, span, height / .75, c.padding ?? 9, picture);
            pictures.push(drawing);
            const file = `media/logo${id}_${picture}.png`;
            add('xl/' + file, bytes);
            pictureTargets.push(['image', '../' + file]);
          }
          const start = `<c r="${ref}" s="${style}"`;
          if (Number.isFinite(c.num) || c.formula) {
            const calc = c.formula ? `<f>${escape(c.formula)}</f>` : '';
            const cached = Number.isFinite(c.num) ? `<v>${c.num}</v>` : '';
            cells.push(start + '>' + calc + cached + '</c>');
          } else if (c.text != null && c.text !== '') {
            if (String(c.text).length > 32767) throw new Error(`${name} 的 ${ref} 超过 Excel 单元格长度限制`);
            cells.push(start + ` t="inlineStr"><is><t xml:space="preserve">${inline(c.text)}</t></is></c>`);
          } else cells.push(start + '/>');
          if (span > 1) {
            merges.push(`<mergeCell ref="${ref}:${col(x + span)}${r}"/>`);
            // Style all covered cells to preserve edge borders in Excel and WPS.
            for (let n = 2; n <= span; n++) cells.push(`<c r="${col(x + n)}${r}" s="${style}"/>`);
          }
          x += span;
        }
        return `<row r="${r}" ht="${height}" customHeight="1">${cells.join('')}</row>`;
      });
      const repeat = rows.findIndex(row => row.repeat) + 1;
      if (repeat) define('Print_Titles', '$' + repeat + ':$' + repeat);
      if (pictures.length) {
        const file = `drawing${id}.xml`;
        add(`xl/worksheets/_rels/sheet${id}.xml.rels`, relationships([['drawing', '../drawings/' + file]]));
        add(`xl/drawings/_rels/${file}.rels`, relationships(pictureTargets));
        add('xl/drawings/' + file, '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" ' +
          `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${rel}">${pictures.join('')}</xdr:wsDr>`,
          'application/vnd.openxmlformats-officedocument.drawing');
      }
      add(`xl/worksheets/sheet${id}.xml`, `<worksheet xmlns="${main}" xmlns:r="${rel}">` +
        `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="${range}"/>` +
        '<sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/>' +
        `<cols>${columns.join('')}</cols><sheetData>${data.join('')}</sheetData>` +
        (merges.length ? `<mergeCells count="${merges.length}">${merges.join('')}</mergeCells>` : '') +
        '<printOptions horizontalCentered="1"/><pageMargins left="0.35" right="0.35" top="0.45" bottom="0.45" header="0.2" footer="0.2"/>' +
        `<pageSetup paperSize="9" orientation="${s.landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>` +
        (pictures.length ? '<drawing r:id="rId1"/>' : '') + '</worksheet>', mime + '.worksheet');
    });
    targets.push(['styles', 'styles.xml']);
    add('_rels/.rels', relationships([['officeDocument', 'xl/workbook.xml']]));
    add('xl/workbook.xml', `<workbook xmlns="${main}" xmlns:r="${rel}"><bookViews><workbookView/></bookViews>` +
      `<sheets>${sheetList.join('')}</sheets><definedNames>${titles.join('')}</definedNames>` +
      '<calcPr calcId="0" fullCalcOnLoad="1"/></workbook>', mime + '.sheet.main');
    add('xl/_rels/workbook.xml.rels', relationships(targets));
    add('xl/styles.xml', styles.xml(), mime + '.styles');
    add('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
      types.join('') + '</Types>');
    return archive(files);
  };
})();
