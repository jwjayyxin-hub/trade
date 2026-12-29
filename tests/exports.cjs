// Run with Node, Playwright, Edge and Python (openpyxl, Pillow, pypdf, pypdfium2).
// Set PYTHON to the desired executable if it is not the bundled runtime.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');

async function exerciseExports() {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const build = (data, settings, hidden, codes = docs.map(([id]) => id)) =>
    codes.map(code => makeSheet(code, data, settings, hidden));
  const text = sheet => sheet.rows.flatMap(r => r.cells.map(c => c.text)).join('\n');
  const save = async (label, sheets) => {
    for (const sheet of sheets) {
      for (const row of sheet.rows) {
        check(row.height > 0 && Number.isFinite(row.height), 'Invalid row height in ' + sheet.name);
        check(row.cells.every(c => c.span === undefined || c.span > 0), 'Invalid merge in ' + sheet.name);
        check(row.cells.reduce((n, c) => n + (c.span || 1), 0) === sheet.widths.length,
          'Column count mismatch in ' + sheet.name);
      }
    }
    for (const [ext, writer] of [['xlsx', tradeXlsx], ['pdf', tradePdf]]) {
      const blob = await writer(sheets);
      const reader = new FileReader();
      const base64 = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      await saveTestFile(label + '.' + ext, base64);
    }
  };
  const state = initialState(), d = state.files[0].data;
  const original = JSON.stringify(d);
  const all = build(d, state.settings, []);
  await save('all', all);
  check(JSON.stringify(d) === original, 'Export mutated the user data');

  const modified = copy(d);
  Object.assign(modified.goods.items[0], {qty:'1', price:'1.005', image:d.seller.logo, custom:{count:'12 型'}});
  Object.assign(modified.goods.items[1], {qty:'2.5', unit:'KG', price:'2.675', custom:{count:'=2+2'}});
  modified.goods.columns = [{id:'count', name:'pcs/box'}];
  modified.file.currency = 'CNY';
  modified.buyer.name = '西湖商贸 <采购> & Sales';
  Object.assign(modified.trade, {freight:'2.005', premium:'0.115', extra:'0.10', discount:'0.335'});
  check(totals(modified).amount === 7.36, 'Freight must be optional, discount must still apply');
  modified.trade.include = true;
  check(totals(modified).amount === 9.59, 'Amounts must round to cents before summing');
  const classic = {...defaults, theme:'green', style:'classic', font:110};
  await save('pair', build(modified, classic, ['goods.remark'], ['ci','pl']));

  const reduced = sample();
  reduced.file.forever = true;
  reduced.file.extras = [{name:'样品信息', value:'内包装 & 外包装'}];
  const hidden = [
    'file.valid','seller.logo','seller.tel','seller.email','buyer.email','bank.account',
    ...'image model spec remark marks dim packages kind gross net volume pack hs origin source elements'.split(' ').map(k => 'goods.'+k)
  ];
  const compact = build(reduced, {...defaults, style:'compact', theme:'red'}, hidden);
  const output = compact.map(text).join('\n');
  for (const token of ['purchasing@example.com', 'sales@example.com', 'Neutral packing',
    '200W / 5000K', '9405429000', '0000 0000 0000 0000', 'No expiry']) {
    check(!output.includes(token), 'Hidden field leaked through export: ' + token);
  }
  check(text(compact[0]).includes('样品信息') && compact.slice(1).every(s => !text(s).includes('样品信息')),
    'Quotation-only extra field appeared in the wrong document');
  check(reduced.goods.items[0].hs === '9405429000' && reduced.seller.logo, 'Hiding data must be reversible');
  await save('compact', compact);

  const large = sample();
  large.goods.items = Array.from({length:64}, (_, i) => ({
    ...copy(large.goods.items[0]), name:'SKU-' + String(i+1).padStart(3,'0'), qty:'1', price:'2.50'
  }));
  large.trade.terms = '附加条款\n' + '每箱印刷两份防潮标签，详见附件。'.repeat(210) + '条款结束';
  await save('long', build(large, {...defaults, theme:'black'}, [], ['sc']));
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trade-exports-'));
  const browser = await chromium.launch({channel:'msedge', headless:true});
  try {
    const page = await browser.newPage({offline:true});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.exposeFunction('saveTestFile', (name, base64) => {
      assert.match(name, /^[a-z]+\.(pdf|xlsx)$/);
      fs.writeFileSync(path.join(dir, name), Buffer.from(base64,'base64'));
    });
    for (const name of ['model','sheets','pdf','xlsx']) {
      await page.addScriptTag({path:path.resolve(__dirname, '../src', name+'.js')});
    }
    await page.evaluate(exerciseExports);
    assert.deepEqual(errors, []);
    const bundled = path.resolve(path.dirname(process.execPath), '../../python/python.exe');
    const python = process.env.PYTHON || (fs.existsSync(bundled) ? bundled : 'python');
    const result = spawnSync(python, ['-X','utf8',path.join(__dirname, 'exports.py'),dir], {stdio:'inherit'});
    if (result.error) throw result.error;
    assert.equal(result.status, 0, 'Export verification failed');
  } finally {
    await browser.close();
    for (const name of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir,name));
    fs.rmdirSync(dir);
  }
})().catch(err => {console.error(err); process.exitCode = 1;});
