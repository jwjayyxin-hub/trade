// Self-contained PDF writer. Text stays searchable and the table rules are vector paths.
// The only bitmap data are the seller's logo and masks for non-standard glyphs.
(() => {
  'use strict';
  const enc = new TextEncoder();
  const bytes = s => enc.encode(s);
  const pt = n => Number(n.toFixed(3));
  const hex = n => n.toString(16).padStart(2, '0');
  const rgb = color => color.slice(1).match(/../g).map(pair => pt(parseInt(pair,16)/255)).join(' ');

  function writer() {
    const objects = [null];
    const add = body => objects.push(body) - 1;
    const set = (id, body) => objects[id] = body;
    const stream = (dict, data) => add({dict, data:typeof data === 'string' ? bytes(data) : data});
    async function pack(obj) {
      if(typeof obj==='string') return obj;
      let {dict,data} = obj;
      if(data.length>512 && !dict.includes('/Filter') && typeof CompressionStream==='function') {
        try {
          const compressed = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'));
          const out = new Uint8Array(await new Response(compressed).arrayBuffer());
          if(out.length<data.length) {
            dict += ' /Filter /FlateDecode';
            data = out;
          }
        } catch { /* PDF permits uncompressed streams on older browsers. */ }
      }
      return new Blob([`<< /Length ${data.length} ${dict} >>\nstream\n`, data, '\nendstream']);
    }
    async function finish(root) {
      const parts = [bytes('%PDF-1.6\n%âãÏÓ\n')];
      let offset = parts[0].length;
      const xref = ['0000000000 65535 f \n'];
      for (let first=1; first<objects.length; first+=32) {
        const batch = await Promise.all(objects.slice(first,first+32).map(pack));
        for(let i=0;i<batch.length;i++) {
          const obj = new Blob([(first+i)+' 0 obj\n', batch[i], '\nendobj\n']);
          xref.push(String(offset).padStart(10,'0')+' 00000 n \n');
          parts.push(obj);
          offset += obj.size;
        }
      }
      parts.push(`xref\n0 ${objects.length}\n`, ...xref,
        `trailer\n<< /Size ${objects.length} /Root ${root} 0 R >>\nstartxref\n${offset}\n%%EOF\n`);
      return new Blob(parts, {type:'application/pdf'});
    }
    return {add, set, stream, finish};
  }

  // PDF core fonts, printable ASCII advance widths in thousandths of an em.
  const names = ['Helvetica','Helvetica-Bold','Times-Roman','Times-Bold'];
  const metrics = [
    [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
    [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584],
    [250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541],
    [250,333,555,500,500,1000,833,278,333,333,500,570,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,570,570,570,500,930,722,667,722,722,667,611,778,778,389,500,778,667,944,722,778,611,778,722,556,667,722,722,1000,722,722,667,333,278,333,581,500,333,500,556,444,556,444,333,500,556,278,333,556,278,833,556,500,556,556,444,389,333,556,500,722,500,500,444,394,220,394,520]
  ];

  // Build compact Type 3 subsets from glyphs actually used. This avoids shipping a
  // multi-megabyte CJK font, and keeps text selectable even on a PC without it.
  function typefaces(pdf) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    const em = 96, side = 160, left = 20, baseline = 110;
    canvas.width = canvas.height = side;
    const faces = names.map(name => pdf.add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`));
    const groups = [], lookup = new Map();
    function glyph(ch,face) {
      const cp = ch.codePointAt(0);
      if(cp>=32 && cp<=126) return {face, code:cp, width:metrics[face][cp-32]};
      const key = face + ch;
      if(lookup.has(key)) return lookup.get(key);
      let group = groups.at(-1);
      if(!group || group.length === 96) {
        groups.push(group = []);
        faces.push(pdf.add());
      }
      ctx.font = (face%2?'bold ':'') + em + 'px ' +
        (face>=2?'"Times New Roman", SimSun, serif':'Arial, "Microsoft YaHei", sans-serif');
      const width = Math.round(ctx.measureText(ch).width * 1000 / em);
      ctx.clearRect(0,0,side,side);
      ctx.fillText(ch,left,baseline);
      const rgba = ctx.getImageData(0,0,side,side).data;
      const mask = new Uint8Array(side*side/8);
      for(let i=0; i<side*side; i++) {
        if(rgba[4*i+3]>=110) mask[i>>3] |= 128>>(i%8);
      }
      const image = pdf.stream(`/Type /XObject /Subtype /Image /ImageMask true /Width ${side} /Height ${side} /BitsPerComponent 1 /Decode [1 0]`,mask);
      const code = group.length+1, scale = pt(1000*side/em);
      const proc = pdf.stream('',`${width} 0 -250 -550 1500 1200 d1\nq ${scale} 0 0 ${scale} ${pt(-left*1000/em)} ${pt((baseline-side)*1000/em)} cm /G${code} Do Q`);
      let unicode = '';
      for(let i=0;i<ch.length;i++) unicode += ch.charCodeAt(i).toString(16).padStart(4,'0');
      const data = {face:faces.length-1,code,width,proc,image,unicode};
      group.push(data);
      lookup.set(key,data);
      return data;
    }
    function embed() {
      for(const group of groups) {
        const id = group[0].face;
        const cmap = pdf.stream('',`/CIDInit /ProcSet findresource begin
12 dict begin begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /TradeGlyphs${id} def /CMapType 2 def
1 begincodespacerange <00> <ff> endcodespacerange
${group.length} beginbfchar
${group.map(g=>'<'+hex(g.code)+'> <'+g.unicode+'>').join('\n')}
endbfchar
endcmap CMapName currentdict /CMap defineresource pop end end`);
        pdf.set(faces[id],`<< /Type /Font /Subtype /Type3 /Name /F${id}
/FontBBox [-250 -550 1500 1200] /FontMatrix [0.001 0 0 0.001 0 0]
/FirstChar 1 /LastChar ${group.length} /Widths [${group.map(g=>g.width).join(' ')}]
/Encoding << /Type /Encoding /Differences [1 ${group.map(g=>'/u'+g.code).join(' ')}] >>
/Resources << /XObject << ${group.map(g=>'/G'+g.code+' '+g.image+' 0 R').join(' ')} >> >>
/CharProcs << ${group.map(g=>'/u'+g.code+' '+g.proc+' 0 R').join(' ')} >>
/ToUnicode ${cmap} 0 R >>`);
      }
      return faces.map((id,i)=>'/F'+i+' '+id+' 0 R').join(' ');
    }
    return {glyph, embed};
  }

  function linesFor(text,face,fonts,limit) {
    const lines = [];
    for (const paragraph of text.replace(/\r\n?/g,'\n').replace(/\t/g,'    ').replace(/[\x00-\x09\x0b-\x1f\x7f]/g,'').split('\n')) {
      let glyphs = [], width = 0, cut = 0;
      const flush = n => {
        const head = glyphs.splice(0,n);
        while(head.at(-1)?.space) head.pop();
        lines.push({glyphs:head, width:head.reduce((sum,g)=>sum+g.width,0)});
        width = glyphs.reduce((sum,g)=>sum+g.width,0);
        cut = 0;
      };
      for (const ch of paragraph) {
        const g = fonts.glyph(ch,face);
        const wide = /[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch);
        if(wide && !/[。，、；：！？）〉》」』】]/.test(ch)) cut = glyphs.length;
        if(glyphs.length && width+g.width > limit) {
          flush(ch===' ' ? glyphs.length : cut || glyphs.length);
          if(ch===' ') continue;
        }
        glyphs.push(ch===' ' ? {...g,space:true} : g);
        width += g.width;
        if(wide || /[ \-\/]/.test(ch)) cut = glyphs.length;
      }
      if(glyphs.length || !paragraph) flush(glyphs.length);
    }
    return lines;
  }

  function prepare(sheet, fonts) {
    return sheet.rows.map(row => {
      let height = row.height, x = 0, col = 0;
      const cells = row.cells.map(cell => {
        let width = 0;
        for(let i=0; i<(cell.span || 1);i++) width += sheet.widths[col++];
        const padding = Math.min(cell.padding ?? 9, width*0.25);
        const available = width - padding*2;
        const face = (sheet.serif ? 2 : 0) + (cell.bold ? 1 : 0);
        const text = String(cell.text ?? cell.num ?? '');
        let size = cell.size || 14;
        let lines = linesFor(text,face,fonts,1000*available/size);
        if(lines.length > 1 && cell.num != null && !text.includes('\n')) {
          const fitted = linesFor(text,face,fonts,Infinity);
          const fittedSize = 1000*available/fitted[0].width;
          if(fittedSize>=size*.77) {
            size = Math.min(size,fittedSize);
            lines = fitted;
          }
        }
        const lineHeight = size*1.3;
        if(!cell.image) height = Math.max(height,lines.length*lineHeight+7);
        x += width;
        return {...cell, x:x-width, width, size, padding, lines, lineHeight};
      });
      return {cells, height, repeat:row.repeat};
    });
  }

  // Keep normal rows intact. Break an unusually long field on a line boundary
  // instead of truncating the text or pushing an entire row off the page.
  function divide(row,limit) {
    if(row.height <= limit) return [row];
    const chunks = [];
    for(let i=0;;i++) {
      let height = 0, any = false;
      const cells = row.cells.map(cell => {
        const count = Math.max(1,Math.floor((limit-7)/cell.lineHeight));
        const lines = cell.lines.slice(i*count,(i+1)*count);
        if(lines.length) any = true;
        height = Math.max(height,lines.length*cell.lineHeight+7);
        return {...cell,lines,image:i===0?cell.image:undefined};
      });
      if(!any) break;
      chunks.push({cells, height});
    }
    return chunks;
  }

  function paginate(rows,limit) {
    const pages = [[]];
    let remaining = limit, header;
    const push = row => {
      pages.at(-1).push(row);
      remaining -= row.height;
    };
    for(let i=0; i<rows.length; i++) {
      const row = rows[i], next = rows[i+1];
      if(row.repeat || row.cells.length !== header?.cells.length) header = null;
      const reserve = header?.height || 0;
      const title = row.repeat || (row.cells.length===1 && row.cells[0].bold);
      const endOfTable = header && next && next.cells.length!==row.cells.length;
      const chunks = divide(row,limit-reserve);
      for(const chunk of chunks) {
        const withNext = next && (title || endOfTable) && chunks.length===1 ? chunk.height+next.height : Infinity;
        if(remaining < chunk.height || (withNext<=limit-reserve && remaining<withNext)) {
          pages.push([]);
          remaining = limit;
          if(header) push(header);
        }
        push(chunk);
      }
      if(row.repeat && row.height<limit*.35) header = row;
    }
    return pages;
  }

  async function embedImage(pdf, src, bg) {
    if(!/^data:image\/(png|jpeg);base64,/i.test(src)) throw new Error('Logo 格式不支持，请重新选择 PNG 图片。');
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement('canvas');
    const factor = Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
    const w = canvas.width = Math.max(1,Math.round(img.naturalWidth*factor));
    const h = canvas.height = Math.max(1,Math.round(img.naturalHeight*factor));
    const ctx = canvas.getContext('2d',{alpha:false});
    ctx.fillStyle = bg || '#ffffff';
    ctx.fillRect(0,0,w,h);
    ctx.drawImage(img,0,0,w,h);
    const jpg = atob(canvas.toDataURL('image/jpeg',.98).split(',')[1]);
    const id = pdf.stream(`/Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /Width ${w} /Height ${h} /BitsPerComponent 8 /Filter /DCTDecode`,
      Uint8Array.from(jpg,c=>c.charCodeAt(0)));
    return {id,w,h};
  }

  function drawLine(ops,line,size,x,y,color) {
    if(!line.glyphs.length) return;
    let face, run = '';
    ops.push(`BT ${rgb(color)} rg ${pt(x)} ${pt(y)} Td`);
    for(const g of line.glyphs) {
      if(face!==g.face) {
        if(run) ops.push('<'+run+'> Tj');
        face=g.face;
        run='';
        ops.push(`/F${face} ${pt(size)} Tf`);
      }
      run += hex(g.code);
    }
    ops.push('<'+run+'> Tj ET');
  }

  function drawPage(rows, sheet, height, scale, left, top, images) {
    const fill=[], rules=[], accents=[], content=[];
    let y = height-top;
    for(const row of rows) {
      const h = row.height*scale;
      y -= h;
      for(const cell of row.cells) {
        const x = left+cell.x*scale, w=cell.width*scale;
        const rect = `${pt(x)} ${pt(y)} ${pt(w)} ${pt(h)} re`;
        if(cell.bg) fill.push(`${rgb(cell.bg)} rg ${rect} f`);
        if(!cell.border) rules.push(rect);
        else if(cell.border!=='none') {
          const rule = v => accents.push(`${pt(x)} ${pt(v)} m ${pt(x+w)} ${pt(v)} l`);
          if(cell.border!=='bottom') rule(y+h);
          if(cell.border!=='top') rule(y);
        }
        const pad = cell.padding*scale;
        if(cell.image) {
          const {id,w:iw,h:ih} = images.get(cell.image);
          const fit = Math.min((w-2*pad)/iw, (h-6*scale)/ih);
          const dx = cell.align==='right' ? w-pad-iw*fit : cell.align==='left' ? pad : (w-iw*fit)/2;
          content.push(`q ${pt(iw*fit)} 0 0 ${pt(ih*fit)} ${pt(x+dx)} ${pt(y+(h-ih*fit)/2)} cm /I${id} Do Q`);
          continue;
        }
        const size = cell.size*scale, leading = cell.lineHeight*scale;
        let mid = y+(h+(cell.lines.length-1)*leading)/2;
        for(const line of cell.lines) {
          const fs = Math.min(size, (w-2*pad)*1000/(line.width||1));
          const textWidth = line.width*fs/1000;
          const offset = cell.align==='center' ? (w-textWidth)/2 : cell.align==='right' ? w-pad-textWidth : pad;
          drawLine(content,line,fs,x+offset,mid-.335*fs,cell.color || '#1d2b40');
          mid -= leading;
        }
      }
    }
    return [
      ...fill, rgb('#cad4e0')+' RG 0.42 w',...rules,'S',
      rgb(sheet.accent)+' RG 1.1 w',...accents,'S',...content
    ];
  }

  window.tradePdf = async sheets => {
    const pdf = writer(), fonts = typefaces(pdf);
    const root = pdf.add(), tree = pdf.add(), resources = pdf.add();
    const pages = [], images = new Map();
    for(const sheet of sheets) {
      const [width,height] = sheet.landscape ? [841.89,595.28] : [595.28,841.89];
      const rows = prepare(sheet,fonts);
      const total = sheet.widths.reduce((a,b)=>a+b,0);
      const top = 31, available = height-2*top;
      const contentHeight = rows.reduce((a,r)=>a+r.height,0);
      let scale = (width-54)/total;
      // Avoid spilling a signature row or a small footer onto a second page.
      if(contentHeight*scale<=available*1.09) scale = Math.min(scale,available/(contentHeight+0.01));
      const left = (width-total*scale)/2;
      const groups = paginate(rows,available/scale);
      for(const row of rows) {
        for(const cell of row.cells) {
          if(cell.image && !images.has(cell.image)) images.set(cell.image,await embedImage(pdf,cell.image,cell.bg));
        }
      }
      for(let index=0;index<groups.length;index++) {
        const ops = drawPage(groups[index],sheet,height,scale,left,top,images);
        if(groups.length>1) {
          const label = linesFor(`${sheet.name}    ${index+1} / ${groups.length}`,0,fonts,Infinity)[0];
          drawLine(ops,label,8,width-left-label.width*.008,14,'#61748b');
        }
        const stream = pdf.stream('',ops.join('\n'));
        pages.push(pdf.add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${width} ${height}] /Resources ${resources} 0 R /Contents ${stream} 0 R >>`));
      }
    }
    const refs = [...images.values()].map(({id})=>`/I${id} ${id} 0 R`).join(' ');
    pdf.set(resources,`<< /Font << ${fonts.embed()} >> /XObject << ${refs} >> >>`);
    pdf.set(tree,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map(id=>id+' 0 R').join(' ')}] >>`);
    pdf.set(root,`<< /Type /Catalog /Pages ${tree} 0 R >>`);
    return pdf.finish(root);
  };
})();
