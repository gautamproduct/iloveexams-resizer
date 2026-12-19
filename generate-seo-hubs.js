#!/usr/bin/env node
/**
 * Generates the SEO "hub" layer around the exam landing pages:
 *   /resizer/photo-signature-size-chart/        master chart of every exam
 *   /resizer/{category-hub}/                     one hub per exam category
 *   /resizer/{bank-exam}-thumb-impression-resize/, -declaration-resize/
 *   /resizer/size/ and /resizer/size/{W}x{H}-pixels/   generic pixel-size resizers
 *   /llms.txt                                    summary for AI answer engines
 * and rewrites the size table inside resizer/index.html from exams-data.js.
 *
 * Run after generate-pages.js:  node generate-seo-hubs.js
 */

const fs = require('fs');
const path = require('path');

const D = require('./exams-data');
const { EXAMS, seoOf, CATEGORIES, BANK_EXTRA_EXAMS, BANK_EXTRA_DOCS, DECLARATION_TEXT, EXTRA_SIZES, NEET_POSTCARD } = D;
const S = require('./seo-shell');
const { SITE, YEARS: YEAR, MONTH_YEAR, esc } = S;

const ROOT = __dirname;
const write = (rel, html) => {
  const dir = path.join(ROOT, rel);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
};
const px = sp => `${sp.w}×${sp.h}`;
const kb = sp => `${sp.min}–${sp.max} KB`;
const mode = arr => { const c = {}; arr.forEach(x => c[x] = (c[x] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; };
const presetURL = ({ slug, w, h, min, max, title, canon, unit, dpi }) =>
  `/resizer/?preset=${encodeURIComponent(slug)}&w=${w}&h=${h}&minkb=${min}&maxkb=${max}&fmt=JPG&title=${encodeURIComponent(title)}&canon=${encodeURIComponent(canon)}${unit ? `&unit=${unit}&dpi=${dpi}` : ''}&embed=1`;

let pages = 0;

// ─── 0. Guard: engine data must match exams-data.js ───────────────────────────
const enginePath = path.join(ROOT, 'resizer', 'index.html');
let engine = fs.readFileSync(enginePath, 'utf8');
{
  const i = engine.indexOf('const EXAMS = [');
  const j = engine.indexOf('\n];', i);
  const engineExams = eval('(' + engine.slice(i + 14, j + 2) + ')');
  const bad = EXAMS.filter(a => {
    const b = engineExams.find(x => x.slug === a.slug);
    return !b || JSON.stringify([a.photo, a.sig]) !== JSON.stringify([b.photo, b.sig]);
  });
  if (bad.length || engineExams.length !== EXAMS.length) {
    console.error('❌ Spec mismatch between exams-data.js and resizer/index.html:', bad.map(e => e.slug).join(', '));
    process.exit(1);
  }
}

// ─── Shared: exam table rows ─────────────────────────────────────────────────
const examTable = (list, { showCat = false } = {}) => `<div class="tbl-wrap"><table class="grid">
  <thead><tr><th>Exam</th>${showCat ? '<th>Category</th>' : ''}<th>Photo (px)</th><th>Photo KB</th><th>Signature (px)</th><th>Signature KB</th></tr></thead>
  <tbody>
  ${list.map(e => `<tr><td><strong>${esc(seoOf(e).short)}</strong></td>${showCat ? `<td>${esc(e.cat)}</td>` : ''}<td class="m"><a href="/resizer/${e.slug}-photo-resize/">${px(e.photo)}</a></td><td class="m">${kb(e.photo)}</td><td class="m"><a href="/resizer/${e.slug}-signature-resize/">${px(e.sig)}</a></td><td class="m">${kb(e.sig)}</td></tr>`).join('\n  ')}
  </tbody></table></div>`;

// ─── 1. Category hubs ─────────────────────────────────────────────────────────
for (const [catName, cat] of Object.entries(CATEGORIES)) {
  const list = EXAMS.filter(e => e.cat === catName);
  if (!list.length) continue;
  const canonical = `${SITE}/resizer/${cat.hub}/`;
  const title = `${cat.title.replace(/\s*\(.*\)/, '')} Photo & Signature Size ${YEAR} – ${list.length} Exams`;
  const desc = `Photo and signature size for ${list.length} ${cat.title.replace(/\s*\(.*\)/, '')} in ${YEAR}: pixels, KB and format for ${list.slice(0, 4).map(e => seoOf(e).short).join(', ')} and more. Resize free in one click.`;
  const mp = mode(list.map(e => `${px(e.photo)} px, ${kb(e.photo)}`));
  const ms = mode(list.map(e => `${px(e.sig)} px, ${kb(e.sig)}`));
  const crumbs = [{ name: 'Home', url: `${SITE}/` }, { name: 'Exam Resizer', url: `${SITE}/resizer/` }, { name: cat.title, url: canonical }];
  const faqs = [
    { q: `What is the most common photo size for ${cat.title.replace(/\s*\(.*\)/, '')}?`, a: `Most ${esc(cat.title.replace(/\s*\(.*\)/, ''))} ask for a photo of <strong>${mp}</strong> and a signature of <strong>${ms}</strong>, in JPG format. Check the table for each exam's exact size.` },
    ...list.slice(0, 6).map(e => ({ q: `What is the ${seoOf(e).short} photo and signature size?`,
      a: `${esc(e.name)} photo: ${px(e.photo)} px, ${kb(e.photo)}. Signature: ${px(e.sig)} px, ${kb(e.sig)}. Both ${e.photo.fmt}. <a href="/resizer/${e.slug}-photo-resize/">Resize ${esc(seoOf(e).short)} photo</a>.` })),
  ];
  const html = `${S.head({ title, desc, canonical, schema: [S.webPageSchema({ url: canonical, name: title, desc, crumbs }), S.faqSchema(faqs),
    { '@context': 'https://schema.org', '@type': 'ItemList', name: title, itemListElement: list.map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/resizer/${e.slug}-photo-resize/`, name: `${e.name} photo size` })) }] })}
<header class="hero"><div class="hero-in">
  ${S.crumbsHtml(crumbs)}
  <h1>${esc(cat.title)} Photo &amp; Signature Size ${YEAR}</h1>
  <p class="lede">Exact photo and signature dimensions, KB limits and format for <strong>${list.length} ${esc(cat.title.replace(/\s*\(.*\)/, ''))}</strong>. Tap any size to open that exam's free resizer.</p>
</div></header>
<main class="wrap">
  <div class="answer"><p>Most ${esc(cat.title.replace(/\s*\(.*\)/, ''))} require a <strong>photo of ${mp}</strong> and a <strong>signature of ${ms}</strong> in JPG format. The exact requirement for every exam is in the table below.</p></div>
  <section class="card"><h2>${esc(cat.title)} — Size Chart ${YEAR}</h2>${examTable(list)}</section>
  ${catName === 'Banking' ? `<section class="card"><h2>Thumb impression &amp; handwritten declaration</h2><p>IBPS, SBI, RBI, NIACL and LIC AAO forms also need a <strong>left thumb impression (240×240px, 20–50 KB)</strong> and a <strong>handwritten declaration (800×400px, 50–100 KB)</strong>.</p><ul class="links">${BANK_EXTRA_EXAMS.map(s => EXAMS.find(e => e.slug === s)).map(e => `<li><a href="/resizer/${e.slug}-declaration-resize/">${esc(seoOf(e).short)} declaration</a></li><li><a href="/resizer/${e.slug}-thumb-impression-resize/">${esc(seoOf(e).short)} thumb</a></li>`).join('')}</ul></section>` : ''}
  <section class="card"><h2>How to get your ${esc(cat.title.replace(/\s*\(.*\)/, ''))} photo &amp; signature accepted</h2>
    <ol style="margin:0;padding-left:20px">
      <li><strong>Find your exam's exact size</strong> in the table above — sizes differ even between exams from the same body, and the portal checks them strictly.</li>
      <li><strong>Start from a good original.</strong> Take a fresh photo against a plain white wall in daylight, and sign in black ink on white paper. <a href="/resizer/guides/take-exam-photo-with-phone/">Photo guide</a> · <a href="/resizer/guides/scan-signature-for-online-form/">Signature guide</a>.</li>
      <li><strong>Crop to the required shape before resizing</strong>, so your face or signature is not stretched. Every resizer here locks the crop to the right ratio.</li>
      <li><strong>Hit the KB window, not just the pixels.</strong> Files below the minimum are rejected just like files above the maximum — the tool handles both.</li>
      <li><strong>Save as JPG</strong> and check the preview before you submit. If something goes wrong, see <a href="/resizer/guides/photo-upload-rejected-reasons/">12 reasons uploads get rejected</a>.</li>
    </ol>
  </section>
  ${S.adSlot()}
  <section style="margin:0 0 20px"><h2 style="font-size:19px;font-weight:800;margin:8px 0 12px">FAQs</h2>${S.faqHtml(faqs)}</section>
  <section class="card"><h2>Other exam categories</h2><ul class="links">${Object.values(CATEGORIES).filter(c => c !== cat).map(c => `<li><a href="/resizer/${c.hub}/">${esc(c.title)}</a></li>`).join('')}<li><a href="/resizer/photo-signature-size-chart/">All exams chart</a></li></ul></section>
  <p class="note">Compiled from recent official notifications. Always verify against the latest notification — the resizer lets you edit width, height and KB if a size changes.</p>
</main>
${S.footer()}`;
  write(`resizer/${cat.hub}`, html); pages++;
}

// ─── 2. Master chart ──────────────────────────────────────────────────────────
{
  const canonical = `${SITE}/resizer/photo-signature-size-chart/`;
  const title = `Photo & Signature Size for All Govt Exams ${YEAR} (${EXAMS.length}+ Exams Chart)`;
  const desc = `Photo and signature size chart ${YEAR} for ${EXAMS.length}+ Indian exams — UPSC, SSC, IBPS, SBI, RRB, NEET, JEE, CAT, State PSC and Police: pixels, KB and format, with a free one-click resizer.`;
  const crumbs = [{ name: 'Home', url: `${SITE}/` }, { name: 'Exam Resizer', url: `${SITE}/resizer/` }, { name: `Size Chart ${YEAR}`, url: canonical }];
  const ordered = Object.keys(CATEGORIES).flatMap(c => EXAMS.filter(e => e.cat === c));
  const faqs = [
    { q: 'What is the standard photo size for government exams in India?', a: `There is no single standard. The most common sizes are <strong>200×230 px (20–50 KB)</strong> for bank exams (IBPS, SBI, RBI) and <strong>275×354 px (20–50 KB)</strong> for SSC, NTA and many State PSC exams. Always use your exam's exact size from the chart.` },
    { q: 'What is the standard signature size for government exams?', a: `Bank exams usually ask for <strong>140×60 px, 10–20 KB</strong>. SSC CGL/CPO/JE use <strong>236×79 px, 10–20 KB</strong>, and NTA exams (JEE, NEET) use <strong>275×118 px</strong>.` },
    { q: 'How do I resize my photo to the exact exam size?', a: 'Tap your exam\'s size in the chart. The resizer opens with the exact width, height and KB range preset — upload, crop and download. Images never leave your device.' },
    { q: 'What format should exam photos and signatures be in?', a: 'Almost every Indian exam portal accepts only JPG/JPEG. Convert PNG, HEIC or WEBP images to JPG — the resizer does this automatically.' },
    { q: 'How can I reduce a photo to 50 KB or 20 KB?', a: 'Use the exam resizer or the <a href="/resize-image-to-50kb/">resize to 50 KB</a> and <a href="/resize-image-to-20kb/">resize to 20 KB</a> tools. They lower JPG quality step by step until the file fits.' },
  ];
  const html = `${S.head({ title, desc, canonical, schema: [S.webPageSchema({ url: canonical, name: title, desc, crumbs }), S.faqSchema(faqs),
    { '@context': 'https://schema.org', '@type': 'Dataset', name: `Indian exam photo and signature size requirements ${YEAR}`, description: desc, url: canonical, dateModified: S.ISO_DATE, creator: { '@type': 'Organization', name: 'ILoveExams', url: `${SITE}/` }, license: `${SITE}/terms/`, isAccessibleForFree: true, variableMeasured: ['Photo width (px)', 'Photo height (px)', 'Photo file size (KB)', 'Signature width (px)', 'Signature height (px)', 'Signature file size (KB)'] }] })}
<header class="hero"><div class="hero-in">
  ${S.crumbsHtml(crumbs)}
  <h1>Photo &amp; Signature Size Chart ${YEAR} — ${EXAMS.length}+ Indian Exams</h1>
  <p class="lede">Every size in one place: <strong>pixels, KB and format</strong> for UPSC, SSC, IBPS, SBI, RRB, NEET, JEE, CAT, State PSC, Police and Judiciary exams. Tap a size to resize free.</p>
</div></header>
<main class="wrap">
  <div class="answer"><p>The most common exam photo sizes are <strong>200×230 px, 20–50 KB</strong> (bank exams) and <strong>275×354 px, 20–50 KB</strong> (SSC, NTA, State PSC). The most common signature size is <strong>140×60 px, 10–20 KB</strong>. All exams accept <strong>JPG</strong>. Find your exam below.</p></div>
  <section class="card"><h2>Browse by category</h2><ul class="links">${Object.values(CATEGORIES).map(c => `<li><a href="/resizer/${c.hub}/">${esc(c.title)}</a></li>`).join('')}<li><a href="/resizer/size/">Resize by pixel size</a></li></ul></section>
  <section class="card"><h2>All Exams — Photo &amp; Signature Size ${YEAR}</h2>${examTable(ordered, { showCat: true })}</section>
  ${S.adSlot()}
  <section style="margin:0 0 20px"><h2 style="font-size:19px;font-weight:800;margin:8px 0 12px">FAQs</h2>${S.faqHtml(faqs)}</section>
  <p class="note">Compiled from recent official notifications. Sizes can change between exam cycles — always verify against the latest notification.</p>
</main>
${S.footer()}`;
  write('resizer/photo-signature-size-chart', html); pages++;
}

// ─── 3. Bank thumb impression + handwritten declaration pages ────────────────
for (const slug of BANK_EXTRA_EXAMS) {
  const exam = EXAMS.find(e => e.slug === slug);
  const short = seoOf(exam).short;
  for (const [key, doc] of Object.entries(BANK_EXTRA_DOCS)) {
    const dirName = `${slug}-${key}-resize`;
    const canonical = `${SITE}/resizer/${dirName}/`;
    const isDecl = key === 'declaration';
    // Search data: declaration searchers want the wording first, the size second ("rrb po declaration 2026")
    const title = isDecl
      ? `${short} Declaration ${S.YEAR_ONLY}: Text to Copy + ${doc.w}×${doc.h}px Size`
      : `${short} ${doc.short} Size ${YEAR}: ${doc.w}×${doc.h}px, ${doc.min}–${doc.max}KB`;
    const desc = isDecl
      ? `${short} handwritten declaration ${S.YEAR_ONLY}: copy the exact text, write it in running English, then resize to ${doc.w}×${doc.h} px, ${doc.min}–${doc.max} KB JPG — free, no upload.`
      : `${short} ${doc.label.toLowerCase()} size ${YEAR}: ${doc.w}×${doc.h} pixels, ${doc.min}–${doc.max} KB, JPG. Resize free online — no upload, works on mobile.`;
    const cat = CATEGORIES[exam.cat];
    const crumbs = [{ name: 'Home', url: `${SITE}/` }, { name: 'Exam Resizer', url: `${SITE}/resizer/` }, { name: cat.title, url: `${SITE}/resizer/${cat.hub}/` }, { name: `${short} ${doc.label}`, url: canonical }];
    const faqs = [
      { q: `What is the ${short} ${doc.label.toLowerCase()} size?`, a: `${doc.w}×${doc.h} pixels, ${doc.min}–${doc.max} KB, JPG format.` },
      ...(isDecl ? [{ q: `What is the ${short} handwritten declaration text?`, a: `Write in English, in your own handwriting: “${DECLARATION_TEXT}” Use the exact text given in your official notification if it differs.` },
                    { q: 'Can I write the declaration in capital letters?', a: 'No. The declaration must be in your normal running handwriting — text in CAPITAL letters is not accepted.' }]
                 : [{ q: 'Which thumb should I use?', a: 'Use your LEFT thumb. If it is not available, the notification usually allows the right thumb — check your exam notification.' }]),
      { q: `How do I reduce the ${doc.label.toLowerCase()} to under ${doc.max} KB?`, a: `Upload it in the tool on this page — it resizes to ${doc.w}×${doc.h}px and compresses to ${doc.min}–${doc.max} KB automatically, in your browser.` },
      { q: `What are the ${short} photo and signature sizes?`, a: `Photo ${px(exam.photo)} px, ${kb(exam.photo)}; signature ${px(exam.sig)} px, ${kb(exam.sig)}. <a href="/resizer/${slug}-photo-resize/">Photo resizer</a> · <a href="/resizer/${slug}-signature-resize/">Signature resizer</a>.` },
    ];
    const html = `${S.head({ title, desc, canonical, schema: [S.webPageSchema({ url: canonical, name: title, desc, crumbs }), S.appSchema({ url: canonical, name: `${short} ${doc.label} Resizer`, desc }), S.faqSchema(faqs)] })}
<header class="hero"><div class="hero-in">
  ${S.crumbsHtml(crumbs)}
  <h1>${esc(short)} ${doc.label} Size ${YEAR} &amp; Free Resizer</h1>
  <p class="lede">Resize your ${esc(exam.name)} ${doc.label.toLowerCase()} to <strong>${doc.w}×${doc.h} px</strong> and <strong>${doc.min}–${doc.max} KB</strong> (JPG) — free, instant, private.</p>
  <div class="chips"><span class="chip">📐 ${doc.w}×${doc.h} px</span><span class="chip">💾 ${doc.min}–${doc.max} KB</span><span class="chip">🖼 JPG</span><span class="chip ok">✓ No upload</span></div>
</div></header>
<main class="wrap">
  ${isDecl ? `<div class="answer"><p><strong>${esc(short)} declaration text ${S.YEAR_ONLY}:</strong> “${esc(DECLARATION_TEXT)}” — write it in English in your own running handwriting (not capitals), sign below, scan it and resize to <strong>${doc.w}×${doc.h} px, ${doc.min}–${doc.max} KB JPG</strong>.</p></div>` : ''}
  <div class="answer"><p>The <strong>${esc(exam.name)} ${doc.label.toLowerCase()}</strong> must be <strong>${doc.w} × ${doc.h} pixels</strong>, between <strong>${doc.min} and ${doc.max} KB</strong>, in <strong>JPG</strong> format. ${doc.tip}</p></div>
  ${isDecl ? `<section class="card"><h2>${esc(short)} Handwritten Declaration Text</h2><p>Copy this text in your own handwriting (English, running letters, black ink, white paper):</p><p class="decl">${esc(DECLARATION_TEXT)}</p><p class="note">Use the exact wording in your official notification if it differs.</p><p style="font-size:14px;margin:14px 0 6px"><strong>What a good declaration looks like</strong> (800×400 px shape, 2:1):</p><svg viewBox="0 0 400 200" role="img" aria-label="Sample handwritten declaration layout: four even lines of running handwriting in black ink on white paper, signature at bottom right" style="width:100%;max-width:520px;display:block;border:1px solid #cbd5e1;border-radius:6px;background:#fff"><g font-family="'Segoe Script','Bradley Hand','Snell Roundhand',cursive" font-size="13.5" fill="#111827"><text x="18" y="38">I, Rahul Kumar, hereby declare that all the</text><text x="18" y="70">information submitted by me in the application</text><text x="18" y="102">form is correct, true and valid. I will present</text><text x="18" y="134">the supporting documents as and when required.</text><text x="270" y="178" font-size="17">Rahul Kumar</text></g><line x1="262" y1="184" x2="380" y2="184" stroke="#94a3b8" stroke-width=".8"/></svg><p class="note">Sample name shown. Fill the frame, keep 4 even lines, and leave only a thin white margin, so the text stays readable at 800×400 px.</p></section>` : ''}
  ${S.toolFrame(presetURL({ slug: dirName, ...doc, title: `${short} ${doc.label}`, canon: canonical }), `${short} ${doc.label} Resizer — ${doc.w}×${doc.h}px, ${doc.min}–${doc.max} KB`)}
  ${S.adSlot()}
  <section class="card"><h2>How to make the ${esc(short)} ${doc.label.toLowerCase()}</h2>
    <ol style="margin:0;padding-left:20px">${doc.steps.map(x => `<li>${x}</li>`).join('')}</ol>
    <h3>Common mistakes that get it rejected</h3>
    <ul class="check x">${doc.mistakes.map(x => `<li>${x}</li>`).join('')}</ul>
    <p style="margin:12px 0 0;font-size:14px">📖 Full guide: <a href="/resizer/guides/ibps-thumb-impression-handwritten-declaration/">thumb impression &amp; handwritten declaration</a></p>
  </section>
  <section class="card"><h2>All ${esc(short)} document sizes</h2>
    <div class="tbl-wrap"><table class="grid"><thead><tr><th>Document</th><th>Dimensions</th><th>File size</th><th></th></tr></thead><tbody>
      <tr><td>Photo</td><td class="m">${px(exam.photo)}px</td><td class="m">${kb(exam.photo)}</td><td><a href="/resizer/${slug}-photo-resize/">Resize →</a></td></tr>
      <tr><td>Signature</td><td class="m">${px(exam.sig)}px</td><td class="m">${kb(exam.sig)}</td><td><a href="/resizer/${slug}-signature-resize/">Resize →</a></td></tr>
      ${Object.entries(BANK_EXTRA_DOCS).map(([k, d]) => `<tr><td>${d.label}</td><td class="m">${d.w}×${d.h}px</td><td class="m">${d.min}–${d.max} KB</td><td>${k === key ? '<em>this page</em>' : `<a href="/resizer/${slug}-${k}-resize/">Resize →</a>`}</td></tr>`).join('')}
    </tbody></table></div>
  </section>
  <section style="margin:0 0 20px"><h2 style="font-size:19px;font-weight:800;margin:8px 0 12px">FAQs</h2>${S.faqHtml(faqs)}</section>
  <section class="card"><h2>${doc.label} for other bank exams</h2><ul class="links">${BANK_EXTRA_EXAMS.filter(s => s !== slug).map(s => `<li><a href="/resizer/${s}-${key}-resize/">${esc(seoOf(EXAMS.find(e => e.slug === s)).short)}</a></li>`).join('')}</ul></section>
  <p class="note">Standard IBPS-pattern specification. Always verify against the latest official notification.</p>
</main>
${S.footer([{ href: `/resizer/${cat.hub}/`, t: cat.title }])}`;
    write(`resizer/${dirName}`, html); pages++;
  }
}

// ─── 3b. NEET postcard-size photo ─────────────────────────────────────────────
{
  const doc = NEET_POSTCARD, exam = EXAMS.find(e => e.slug === doc.exam);
  const dirName = `${exam.slug}-${doc.key}-resize`;
  const canonical = `${SITE}/resizer/${dirName}/`;
  const cat = CATEGORIES[exam.cat];
  const title = `NEET Postcard Size Photo ${YEAR}: ${doc.inches}, ${doc.min}–${doc.max}KB | Resize Free`;
  const desc = `NEET ${YEAR} postcard size photo: ${doc.inches} (${doc.w}×${doc.h} px at 150 DPI), ${doc.min}–${doc.max} KB, JPG. Resize free online — no upload, works on mobile.`;
  const crumbs = [{ name: 'Home', url: `${SITE}/` }, { name: 'Exam Resizer', url: `${SITE}/resizer/` }, { name: cat.title, url: `${SITE}/resizer/${cat.hub}/` }, { name: 'NEET Postcard Photo', url: canonical }];
  const faqs = [
    { q: 'What is the NEET postcard size photo?', a: `A ${doc.inches} colour photo (width × height) uploaded as a JPG of ${doc.min}–${doc.max} KB, in addition to the passport-size photo.` },
    { q: 'How many pixels is a 4×6 inch photo?', a: '600×900 px at 150 DPI, 800×1200 px at 200 DPI or 1200×1800 px at 300 DPI. The NEET portal checks the file size (10–200 KB) and format; this tool uses 600×900 px so the file fits easily.' },
    { q: 'Is the NEET postcard photo different from the passport photo?', a: `Both should be the same recent photo. The passport-size photo is 3.5×4.5 cm (${px(exam.photo)} px, ${kb(exam.photo)}); the postcard photo is ${doc.inches}. <a href="/resizer/neet-ug-photo-resize/">Resize the passport-size photo</a>.` },
    { q: `What is the NEET signature size?`, a: `${px(exam.sig)} px, ${kb(exam.sig)}, JPG. <a href="/resizer/neet-ug-signature-resize/">Resize NEET signature</a>.` },
  ];
  const html = `${S.head({ title, desc, canonical, schema: [S.webPageSchema({ url: canonical, name: title, desc, crumbs }), S.appSchema({ url: canonical, name: 'NEET Postcard Photo Resizer', desc }), S.faqSchema(faqs)] })}
<header class="hero"><div class="hero-in">
  ${S.crumbsHtml(crumbs)}
  <h1>NEET Postcard Size Photo ${YEAR} &amp; Free Resizer</h1>
  <p class="lede">Resize your NEET postcard photo to <strong>${doc.inches}</strong> and <strong>${doc.min}–${doc.max} KB</strong> (JPG) — free, instant, private.</p>
  <div class="chips"><span class="chip">📐 ${doc.inches}</span><span class="chip">${doc.w}×${doc.h} px</span><span class="chip">💾 ${doc.min}–${doc.max} KB</span><span class="chip ok">✓ No upload</span></div>
</div></header>
<main class="wrap">
  <div class="answer"><p>The <strong>NEET-UG postcard size photo</strong> is <strong>${doc.inches}</strong> (${doc.w}×${doc.h} px at 150 DPI), uploaded as a <strong>JPG of ${doc.min}–${doc.max} KB</strong>. ${doc.tip}</p></div>
  ${S.toolFrame(presetURL({ slug: dirName, ...doc, title: 'NEET Postcard Size Photo (4×6 inch)', canon: canonical, unit: 'inch', dpi: 150 }), `NEET Postcard Photo Resizer — ${doc.inches}, ${doc.min}–${doc.max} KB`)}
  ${S.adSlot()}
  <section class="card"><h2>How to prepare the NEET postcard photo</h2>
    <ol style="margin:0;padding-left:20px">
      <li>Use the <strong>same recent photo</strong> as your passport-size upload — colour, white background, face clearly visible.</li>
      <li>Keep the <strong>portrait 4×6 shape</strong> (2:3). If your photo is wider, crop it in the tool rather than stretching it.</li>
      <li>Frame from the head to below the shoulders, face centred, with a little space above the head.</li>
      <li>Do not use filters, beauty mode or background blur — NTA asks for an unaltered photo.</li>
      <li>Keep a few printed postcard-size copies: you may be asked to bring them to the exam centre.</li>
    </ol>
    <p style="margin:12px 0 0;font-size:14px">📖 <a href="/resizer/guides/take-exam-photo-with-phone/">How to take an exam photo with your phone</a></p>
  </section>
  <section class="card"><h2>All NEET ${YEAR} upload sizes</h2>
    <div class="tbl-wrap"><table class="grid"><thead><tr><th>Document</th><th>Size</th><th>File size</th><th></th></tr></thead><tbody>
      <tr><td>Passport size photo</td><td class="m">3.5×4.5 cm (${px(exam.photo)}px)</td><td class="m">${kb(exam.photo)}</td><td><a href="/resizer/neet-ug-photo-resize/">Resize →</a></td></tr>
      <tr><td>Postcard size photo</td><td class="m">${doc.inches}</td><td class="m">${doc.min}–${doc.max} KB</td><td><em>this page</em></td></tr>
      <tr><td>Signature</td><td class="m">${px(exam.sig)}px</td><td class="m">${kb(exam.sig)}</td><td><a href="/resizer/neet-ug-signature-resize/">Resize →</a></td></tr>
    </tbody></table></div>
  </section>
  <section style="margin:0 0 20px"><h2 style="font-size:19px;font-weight:800;margin:8px 0 12px">FAQs</h2>${S.faqHtml(faqs)}</section>
  <p class="note">Based on the NTA NEET-UG information bulletin. Always verify against the latest bulletin.</p>
</main>
${S.footer([{ href: `/resizer/${cat.hub}/`, t: cat.title }])}`;
  write(`resizer/${dirName}`, html); pages++;
}

// ─── 3c. Generic postcard / "postal size" photo (search demand: "postal size photo", "postcard size photo") ─
{
  const dirName = 'postcard-size-photo-resize';
  const canonical = `${SITE}/resizer/${dirName}/`;
  const title = `Postcard Size Photo (4×6 inch, Postal Size) – Resize Online Free`;
  const desc = `Postcard size photo is 4×6 inch (10×15 cm): 600×900 px at 150 DPI or 1200×1800 px at 300 DPI. Resize your photo to postcard / postal size free — no upload.`;
  const crumbs = [{ name: 'Home', url: `${SITE}/` }, { name: 'Exam Resizer', url: `${SITE}/resizer/` }, { name: 'Postcard Size Photo', url: canonical }];
  const faqs = [
    { q: 'What is postcard size photo?', a: 'A postcard size photo is <strong>4×6 inches (about 10×15 cm)</strong>, portrait. In pixels that is 600×900 px at 150 DPI, 800×1200 px at 200 DPI or 1200×1800 px at 300 DPI.' },
    { q: 'Is postal size photo the same as postcard size?', a: 'Yes. “Postal size” and “postcard size” both mean the 4×6 inch photo. It is different from the small passport size photo (3.5×4.5 cm).' },
    { q: 'Which exams ask for a postcard size photo?', a: 'NEET-UG asks for a 4×6 inch postcard photo in addition to the passport-size photo. <a href="/resizer/neet-ug-postcard-photo-resize/">NEET postcard photo resizer</a>. Some recruitment forms and ID applications also ask for it — check your notification for the KB limit.' },
    { q: 'How do I make a postcard size photo under 200 KB?', a: 'Upload your photo in the tool on this page. It crops to the 4×6 (2:3) shape and saves a 600×900 px JPG within 10–200 KB. Change the KB box if your form has a different limit.' },
    { q: 'What is postcard size photo in cm?', a: 'About <strong>10.2 × 15.2 cm</strong> (exactly 10.16 × 15.24 cm), usually rounded to 10×15 cm. In mm it is 102 × 152 mm.' },
    { q: 'What is postcard size photo in inches?', a: '<strong>4 × 6 inches</strong> — 4 inches wide and 6 inches tall for a portrait photo.' },
    { q: 'How many passport size photos fit on one postcard size sheet?', a: 'Six. A 4×6 inch (10.2×15.2 cm) sheet holds 2 columns × 3 rows of 3.5×4.5 cm passport photos, with a little margin for cutting.' },
    { q: 'What is the passport size photo in pixels?', a: '3.5×4.5 cm — 413×531 px at 300 DPI, or 276×354 px at 200 DPI. <a href="/resizer/size/413x531-pixels/">Resize to 413×531 px</a> · <a href="/passport-size-photo-resize/">Passport size photo</a>.' },
  ];
  const html = `${S.head({ title, desc, canonical, schema: [S.webPageSchema({ url: canonical, name: title, desc, crumbs }), S.appSchema({ url: canonical, name: 'Postcard Size Photo Resizer', desc }), S.faqSchema(faqs)] })}
<header class="hero"><div class="hero-in">
  ${S.crumbsHtml(crumbs)}
  <h1>Postcard Size Photo (4×6 inch) — Free Resizer</h1>
  <p class="lede">Resize any photo to <strong>postcard / postal size: 4×6 inch</strong> (600×900 px) and <strong>10–200 KB</strong> JPG — free, instant, never uploaded.</p>
  <div class="chips"><span class="chip">📐 4×6 inch</span><span class="chip">10×15 cm</span><span class="chip">600×900 px</span><span class="chip ok">✓ No upload</span></div>
</div></header>
<main class="wrap">
  <div class="answer"><p><strong>Postcard size photo</strong> (also called <strong>postal size</strong>) is <strong>4×6 inches (10×15 cm)</strong>, portrait — <strong>600×900 px at 150 DPI</strong> or 1200×1800 px at 300 DPI. Upload your photo below to crop and compress it to that size.</p></div>
  ${S.toolFrame(presetURL({ slug: dirName, w: 600, h: 900, min: 10, max: 200, title: 'Postcard Size Photo (4×6 inch)', canon: canonical, unit: 'inch', dpi: 150 }), 'Postcard Size Photo Resizer — 4×6 inch, 600×900 px')}
  <section class="card"><h2>Postcard vs passport size photo</h2>
    <div class="tbl-wrap"><table class="grid" style="min-width:0"><thead><tr><th>Type</th><th>Physical size</th><th>Pixels</th></tr></thead><tbody>
      <tr><td>Postcard / postal size</td><td class="m">4×6 inch (10×15 cm)</td><td class="m">600×900 @150 DPI · 1200×1800 @300 DPI</td></tr>
      <tr><td>Passport size</td><td class="m">3.5×4.5 cm</td><td class="m"><a href="/resizer/size/413x531-pixels/">413×531</a> @300 DPI · 276×354 @200 DPI</td></tr>
      <tr><td>Stamp size</td><td class="m">2×2.5 cm</td><td class="m">236×295 @300 DPI</td></tr>
    </tbody></table></div>
  </section>
  <section class="card"><h2>Postcard size compared, to scale</h2>
    <svg viewBox="0 0 340 200" role="img" aria-label="To-scale comparison: postcard 4×6 inch, passport 3.5×4.5 cm and stamp 2×2.5 cm" style="width:100%;max-width:520px;display:block;margin:6px auto 0">
      <g font-family="system-ui,sans-serif" font-size="9" fill="#334155" text-anchor="middle">
      <rect x="10" y="10" width="101.6" height="152.4" rx="3" fill="#eef2ff" stroke="#6366f1" stroke-width="1.5"/><text x="60.8" y="88">Postcard</text><text x="60.8" y="100">4×6 in · 10.2×15.2 cm</text><text x="60.8" y="178">600×900 px @150 DPI</text>
      <rect x="128" y="117.4" width="35" height="45" rx="2" fill="#ecfdf5" stroke="#10b981" stroke-width="1.5"/><text x="142" y="178">Passport</text><text x="142" y="190">3.5×4.5 cm</text>
      <rect x="190" y="137.4" width="20" height="25" rx="2" fill="#fff7ed" stroke="#f97316" stroke-width="1.5"/><text x="200" y="178">Stamp</text><text x="200" y="190">2×2.5 cm</text>
      <rect x="228" y="10" width="101.6" height="152.4" rx="3" fill="none" stroke="#6366f1" stroke-dasharray="3 2"/><g stroke="#10b981" stroke-width=".8" fill="#ecfdf5"><rect x="240" y="15" width="35" height="45"/><rect x="240" y="64" width="35" height="45"/><rect x="240" y="113" width="35" height="45"/><rect x="282" y="15" width="35" height="45"/><rect x="282" y="64" width="35" height="45"/><rect x="282" y="113" width="35" height="45"/></g><text x="278.8" y="178">6 passport photos</text><text x="278.8" y="190">on one postcard sheet</text></g></svg>
    <p style="font-size:14px;margin:10px 0 0">All three boxes are drawn at the same scale (1 mm = 1 unit). A postcard photo is about <strong>3× taller</strong> than a passport photo, which is why forms ask for it separately.</p>
  </section>
  <section class="card"><h2>Postcard size in cm, mm, inches and pixels</h2>
    <div class="tbl-wrap"><table class="grid" style="min-width:0"><thead><tr><th>Unit</th><th>Width × height</th></tr></thead><tbody>
      <tr><td>Inches</td><td class="m">4 × 6 in</td></tr>
      <tr><td>Centimetres</td><td class="m">10.16 × 15.24 cm (≈ 10×15 cm)</td></tr>
      <tr><td>Millimetres</td><td class="m">102 × 152 mm</td></tr>
      <tr><td>Pixels @96 DPI (screen)</td><td class="m">384 × 576 px</td></tr>
      <tr><td>Pixels @150 DPI (online forms)</td><td class="m">600 × 900 px</td></tr>
      <tr><td>Pixels @200 DPI</td><td class="m">800 × 1200 px</td></tr>
      <tr><td>Pixels @300 DPI (photo print)</td><td class="m">1200 × 1800 px</td></tr>
    </tbody></table></div>
    <p style="font-size:14px;margin:10px 0 0"><strong>Upload online?</strong> Use 600×900 px — small enough for a 200 KB limit. <strong>Printing at a studio?</strong> Ask for a 4×6 print of the 1200×1800 px file.</p>
  </section>
  <section class="card"><h2>Printing postcard and passport photos at home or a studio</h2>
    <ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.7">
      <li>Make the postcard photo here, then the <a href="/passport-size-photo-resize/">passport size photo</a> from the same picture, so both match.</li>
      <li>Ask the shop for a <strong>4×6 inch (postcard) print</strong>. One 4×6 sheet also fits <strong>6 passport photos</strong> (2 × 3) — the cheapest way to get extra copies.</li>
      <li>Choose matte paper if the photo will be pasted on an admit card or form, so the glue holds and the stamp/sign shows.</li>
      <li>Keep 2–3 spare prints: NEET and some recruitment exams ask for the same photo at the centre.</li>
    </ol>
  </section>
  <section style="margin:0 0 20px"><h2 style="font-size:19px;font-weight:800;margin:8px 0 12px">FAQs</h2>${S.faqHtml(faqs)}</section>
</main>
${S.footer()}`;
  write(`resizer/${dirName}`, html); pages++;
}

// ─── 3d. Exam forms open now (rides the application-season search wave: "jee main 2027 form photo size") ─
{
  const dirName = 'exam-forms-open-now';
  const canonical = `${SITE}/resizer/${dirName}/`;
  const forms = D.OPEN_FORMS.map(f => ({ ...f, e: EXAMS.find(e => e.slug === f.slug) }));
  const names = forms.slice(0, 4).map(f => f.cycle.replace(/\s*\(.*\)/, '')).join(', ');
  // Full calendar: every exam once, at the month its form next usually opens, starting this month
  const { CAL } = require('./exam-calendar');
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const cur = new Date(S.ISO_DATE).getMonth() + 1;
  const ahead = m => (m - cur + 12) % 12;
  const cal = CAL.map(([name, body, months, slug, site]) => ({ name, body, months, site, e: slug && EXAMS.find(e => e.slug === slug), next: months.reduce((a, m) => ahead(m) < ahead(a) ? m : a) }))
    .sort((a, b) => ahead(a.next) - ahead(b.next) || a.name.localeCompare(b.name));
  const byMonth = [...new Set(cal.map(c => c.next))];
  const calRow = c => `<tr><td><strong>${esc(c.name)}</strong><br><small>${esc(c.body)}</small></td><td>${c.months.map(m => MON[m - 1].slice(0, 3)).join(', ')}</td><td class="m">${c.e ? `<a href="/resizer/${c.e.slug}-photo-resize/">${px(c.e.photo)}</a> <small>${kb(c.e.photo)}</small>` : '<a href="/jpg-resize/">Any size</a>'}</td><td class="m">${c.e ? `<a href="/resizer/${c.e.slug}-signature-resize/">${px(c.e.sig)}</a> <small>${kb(c.e.sig)}</small>` : '<a href="/resize-signature-to-20kb/">Signature</a>'}</td><td>${c.site ? `<a href="https://${c.site}" target="_blank" rel="noopener nofollow">${esc(c.site.split('/')[0])}</a>` : '—'}</td></tr>`;
  const calendarHtml = byMonth.map(m => `<section class="card" id="${MON[m - 1].toLowerCase()}"><h2>${m === cur ? `Usually open now — ${MON[m - 1]}` : `Usually opens in ${MON[m - 1]}`} (${cal.filter(c => c.next === m).length} exams)</h2>
    <div class="tbl-wrap"><table class="grid"><thead><tr><th>Exam</th><th>Usual form month</th><th>Photo</th><th>Signature</th><th>Official site</th></tr></thead><tbody>
      ${cal.filter(c => c.next === m).map(calRow).join('\n      ')}
    </tbody></table></div></section>`).join('\n  ');
  const title = `Exam Forms Open Now & Calendar: ${Math.floor(CAL.length / 10) * 10}+ Exams, Photo Size`;
  const desc = `Application forms open now: ${names} and more, plus the form calendar for ${CAL.length} Indian exams by month. Exact photo and signature size with a free resizer.`;
  const crumbs = [{ name: 'Home', url: `${SITE}/` }, { name: 'Exam Resizer', url: `${SITE}/resizer/` }, { name: 'Forms Open Now', url: canonical }];
  const faqs = [
    ...forms.slice(0, 5).map(f => ({ q: `What is the ${esc(f.cycle)} photo and signature size?`, a: `Photo ${px(f.e.photo)} px, ${kb(f.e.photo)}; signature ${px(f.e.sig)} px, ${kb(f.e.sig)}, JPG. <a href="/resizer/${f.slug}-photo-resize/">Resize ${esc(seoOf(f.e).short)} photo</a>.` })),
    { q: 'Why does the form reject my photo even though it looks fine?', a: 'Portals check exact pixels and a KB window. A phone photo is usually 3–5 MB and thousands of pixels wide — resize it to the exam size first. <a href="/resizer/guides/upload-error-messages-explained/">Upload errors explained</a>.' },
    { q: 'Are these dates official?', a: `Windows marked “expected” follow the previous cycles and news reports. Always confirm on the official website linked in the table before paying the fee.` },
  ];
  const html = `${S.head({ title, desc, canonical, schema: [S.webPageSchema({ url: canonical, name: title, desc, crumbs }), S.faqSchema(faqs)] })}
<header class="hero"><div class="hero-in">
  ${S.crumbsHtml(crumbs)}
  <h1>Exam Forms Open Now — Photo &amp; Signature Size</h1>
  <p class="lede">Filling a form this month? Get the <strong>exact photo and signature size</strong> for each open application and resize in one tap — free, nothing uploaded.</p>
</div></header>
<main class="wrap">
  <div class="answer"><p>Forms open or opening now: <strong>${forms.map(f => esc(f.cycle)).join(', ')}</strong>. Most reject a photo that is not the exact pixel size or is outside the KB range — pick your exam below.</p></div>
  <section class="card"><h2>Open applications and upload sizes</h2>
    <div class="tbl-wrap"><table class="grid"><thead><tr><th>Exam form</th><th>Application window</th><th>Photo</th><th>Signature</th><th>Apply at</th></tr></thead><tbody>
      ${forms.map(f => `<tr><td><strong>${esc(f.cycle)}</strong></td><td>${esc(f.window)}</td><td class="m"><a href="/resizer/${f.slug}-photo-resize/">${px(f.e.photo)} px</a><br><small>${kb(f.e.photo)}</small></td><td class="m"><a href="/resizer/${f.slug}-signature-resize/">${px(f.e.sig)} px</a><br><small>${kb(f.e.sig)}</small></td><td><a href="${f.url}" target="_blank" rel="noopener">${esc(f.site)}</a></td></tr>`).join('\n      ')}
    </tbody></table></div>
    <p class="note">Dates marked “expected” follow previous cycles. Confirm on the official site before paying the fee.</p>
  </section>
  <section class="card"><h2>Exam form calendar: ${CAL.length} Indian exams, in order</h2><p>Every major exam, listed by the month its application form <strong>usually</strong> opens (from previous cycles), starting this month. Jump to: ${byMonth.map(m => `<a href="#${MON[m - 1].toLowerCase()}">${MON[m - 1].slice(0, 3)}</a>`).join(' · ')}</p><p class="note">Months are patterns, not announcements — boards can shift dates. Exams without a size link: use the size printed in your notification with the <a href="/jpg-resize/">custom resizer</a>.</p></section>
  ${calendarHtml}
  <section class="card"><h2>Before you submit</h2><ul>
    <li><strong>Resize first, then upload.</strong> Use the exam’s own page so both pixels and KB match.</li>
    <li><strong>Use the same photo everywhere.</strong> The photo on the form is printed on your admit card and checked at the centre.</li>
    <li><strong>Check the preview.</strong> A face that is cut off or a blank signature can get the form rejected after the deadline. <a href="/resizer/guides/photo-upload-rejected-reasons/">Common rejection reasons</a>.</li>
  </ul></section>
  <section style="margin:0 0 20px"><h2 style="font-size:19px;font-weight:800;margin:8px 0 12px">FAQs</h2>${S.faqHtml(faqs)}</section>
  <section class="card"><h2>Other exams</h2><ul class="links"><li><a href="/resizer/photo-signature-size-chart/">Size chart for 90+ exams</a></li><li><a href="/resizer/">Pick any exam</a></li><li><a href="/compress-pdf-to-200kb/">Certificate PDF to 200 KB</a></li></ul></section>
</main>
${S.footer()}`;
  write(`resizer/${dirName}`, html); pages++;
}

// ─── 4. Pixel-size pages (no ad slots: short template pages — keep AdSense to content-rich pages) ──────────────────────────────────────────────────────
const sizes = new Map(); // "WxH" -> { w, h, users: [{exam, doc, spec}] }
const addSize = (w, h) => { const k = `${w}x${h}`; if (!sizes.has(k)) sizes.set(k, { w, h, users: [], extraMax: null }); return sizes.get(k); };
EXAMS.forEach(e => {
  addSize(e.photo.w, e.photo.h).users.push({ e, doc: 'photo', sp: e.photo });
  addSize(e.sig.w, e.sig.h).users.push({ e, doc: 'signature', sp: e.sig });
});
EXTRA_SIZES.forEach(x => { const s = addSize(x.w, x.h); if (!s.users.length) s.extraMax = x.max; });

const PHYSICAL = { '413x531': '3.5×4.5 cm', '350x450': '3.5×4.5 cm', '1200x1200': '4×4 inch', '600x600': '2×2 inch', '300x300': '1×1 inch', '600x900': '4×6 inch' };
const PHYS_DPI = { '413x531': 300, '350x450': 254, '1200x1200': 300, '600x600': 300, '300x300': 300, '600x900': 150 };
const sizeList = [...sizes.values()].sort((a, b) => a.w - b.w || a.h - b.h);
for (const s of sizeList) {
  const { w, h, users } = s;
  const slug = `${w}x${h}-pixels`;
  const canonical = `${SITE}/resizer/size/${slug}/`;
  const photoUse = users.filter(u => u.doc === 'photo').length, sigUse = users.length - photoUse;
  const noun = users.length ? (sigUse > photoUse ? 'Signature' : 'Photo') : (w >= h * 2 ? 'Signature' : 'Photo'); // wide extra sizes (140×40) are signatures
  const kbs = users.length ? users.map(u => `${u.sp.min}–${u.sp.max}`) : [`0–${s.extraMax}`];
  const [min, max] = mode(kbs).split('–').map(Number);
  const kbLabel = min ? `${min}–${max} KB` : `under ${max} KB`;
  // Common print sizes people search by (300 DPI unless noted) — shown in the title so the snippet answers "what size is this?"
  const phys = PHYSICAL[`${w}x${h}`];
  const title = w === h
    ? `${w} Pixel Width and Height ${noun} (${w}×${h}${phys ? `, ${phys}` : ''}) – ${max} KB, Free`
    : phys
      ? `${w}×${h} Pixels ${noun} (${phys}) – ${kbLabel}, Free Resizer`
      : `${w}×${h} ${noun} Size (${h}×${w} px, ${w}*${h}) – ${kbLabel}, Free`;
  const desc = `Resize any ${noun.toLowerCase()} to exactly ${w}×${h} px (${w}x${h}${w !== h ? `, also written ${h}×${w}` : ''}${phys ? `, ${phys}` : ''}) and ${kbLabel} in JPG, free and in your browser.${users.length ? ` Used by ${[...new Set(users.map(u => seoOf(u.e).short))].slice(0, 3).join(', ')} and more.` : ''}`;
  const crumbs = [{ name: 'Home', url: `${SITE}/` }, { name: 'Exam Resizer', url: `${SITE}/resizer/` }, { name: 'By Pixel Size', url: `${SITE}/resizer/size/` }, { name: `${w}×${h} px`, url: canonical }];
  const cm = d => `${S.toCm(w, d)} × ${S.toCm(h, d)} cm`;
  const faqs = [
    { q: `How do I resize a photo to ${w}×${h} pixels?`, a: `Upload it in the tool on this page. The crop box is locked to ${w}:${h}; tap Process and the image is saved as a ${w}×${h} px JPG within ${kbLabel}. You can change the KB range in the tool.` },
    { q: `What is ${w}×${h} pixels in cm?`, a: `It depends on DPI: ${cm(96)} at 96 DPI, ${cm(200)} at 200 DPI and ${cm(300)} at 300 DPI. Exam portals check pixels, not cm.` },
    { q: w === h ? `Is ${w}*${w}, ${w}x${w} and ${w}+${w} the same size?` : `Is ${w}×${h} the same as ${h}×${w} (${h}px ${w}px)?`,
      a: w === h ? `Yes — all mean ${w} pixels wide and ${w} pixels tall (a square image). Forms write it differently but ask for the same thing.`
                 : `Forms usually write width first: ${w} px wide and ${h} px tall${w < h ? ' (portrait)' : ' (landscape)'}. If a form says "${h}px ${w}px" or "${h}×${w}" for a ${noun.toLowerCase()}, it is the same ${w}×${h} size — this tool makes exactly that.` },
    ...(phys ? [{ q: `Is ${w}×${h} pixels the same as ${phys}?`, a: `Yes. ${w}×${h} px prints at ${phys}${PHYS_DPI[`${w}x${h}`] ? ` at ${PHYS_DPI[`${w}x${h}`]} DPI` : ''}. When a form asks for ${phys}, upload ${w}×${h} px.` }] : []),
    { q: `Can I make a ${w}×${h} ${noun.toLowerCase()} under 20 KB${max !== 50 ? ' or 50 KB' : ''}?`, a: `Yes. The tool is preset to ${kbLabel}; change the KB box to any limit (for example 20 KB or 50 KB) before tapping Process. If a form says “less than ${w} pixel width and height”, ${w}×${h} px is safe only if the limit is “up to”; otherwise pick a slightly smaller size with <a href="/jpg-resize/">JPG resize</a>.` },
    ...(w === 140 && h === 60 ? [
      { q: 'How do I resize a signature to 140×60 pixels in 40 KB?', a: 'Upload it above and set the KB box to 10–40, then tap Process. A 140×60 signature is usually far below 40 KB, so it is accepted wherever the limit is “up to 40 KB”.' },
      { q: 'Is 60px 140px signature the same as 140×60?', a: 'Yes. “60px 140px” lists height first. The signature is 140 px wide and 60 px tall in both cases.' },
    ] : []),
    ...(w === 150 && h === 200 ? [
      { q: 'What does Dimensions: 150px (width) x 200px (height) mean?', a: 'The photo must be exactly 150 pixels wide and 200 pixels tall. Upload it in the tool on this page to get that size within the KB limit.' },
    ] : []),
    ...(w === 250 && h === 250 ? [
      { q: 'What is 250 pixel width and height 50 KB?', a: 'It means the photo must be a square 250 px wide and 250 px tall, saved as a JPG no bigger than 50 KB. The tool on this page makes exactly that in one step.' },
      { q: 'What if the form says less than 250 pixel width and height?', a: 'Use 240×240 px (square) or 200×230 px (portrait) — both are under the limit and are accepted where exactly 250×250 is rejected.' },
    ] : []),
    ...(users.length ? [{ q: `Which exams need a ${w}×${h} ${noun.toLowerCase()}?`, a: users.slice(0, 12).map(u => `${esc(seoOf(u.e).short)} ${u.doc} (${u.sp.min}–${u.sp.max} KB)`).join(', ') + (users.length > 12 ? ` and ${users.length - 12} more.` : '.') }] : []),
  ];
  const html = `${S.head({ title, desc, canonical, schema: [S.webPageSchema({ url: canonical, name: title, desc, crumbs }), S.appSchema({ url: canonical, name: `${w}×${h} px Image Resizer`, desc }), S.faqSchema(faqs)] })}
<header class="hero"><div class="hero-in">
  ${S.crumbsHtml(crumbs)}
  <h1>Resize ${noun} to ${w}×${h} Pixels Online</h1>
  <p class="lede">Make any image exactly <strong>${w} px wide × ${h} px tall</strong>${phys ? ` (<strong>${phys}</strong>)` : ''} and <strong>${kbLabel}</strong> in JPG — free, instant, never uploaded.${w !== h ? ` Also written ${h}×${w} or ${w}*${h}.` : ` Also written ${w}*${w} or ${w}+${w}; any KB limit (20 KB, 50 KB).`}</p>
  <div class="chips"><span class="chip">📐 ${w}×${h} px</span><span class="chip">💾 ${kbLabel}</span><span class="chip">📏 ${cm(200)} @200 DPI</span></div>
</div></header>
<main class="wrap">
  <div class="answer"><p>To resize a ${noun.toLowerCase()} to <strong>${w}×${h} pixels</strong>, upload it below, crop to the locked ${S.ratio(w, h)} frame and tap Process — you get a ${w}×${h} px JPG ${min ? `between ${min} and ${max} KB` : `under ${max} KB`}. ${w}×${h} px equals <strong>${cm(200)}</strong> at 200 DPI.</p></div>
  ${S.toolFrame(presetURL({ slug: `size-${w}x${h}`, w, h, min, max, title: `Resize to ${w}×${h} px`, canon: canonical }), `${w}×${h} px Resizer`)}
  <section class="card"><h2>${w}×${h} pixels in cm and inches</h2>
    <div class="tbl-wrap"><table class="grid" style="min-width:0"><thead><tr><th>DPI</th><th>Centimetres</th><th>Inches</th></tr></thead><tbody>
      ${[96, 200, 300].map(d => `<tr><td>${d} DPI</td><td class="m">${cm(d)}</td><td class="m">${(w / d).toFixed(2)} × ${(h / d).toFixed(2)} in</td></tr>`).join('')}
    </tbody></table></div>
  </section>
  ${w === 250 && h === 250 ? `<section class="card"><h2>“Less than 250 pixel width and height” — which size to pick</h2>
    <p style="font-size:14px;margin:0 0 10px">Some forms say the photo must be <em>less than</em> 250 px wide and tall. If the portal rejects exactly 250×250, pick a size just under the limit:</p>
    <div class="tbl-wrap"><table class="grid" style="min-width:0"><thead><tr><th>Form says</th><th>Safe size</th><th>KB</th></tr></thead><tbody>
      <tr><td>Up to / maximum 250×250 px</td><td class="m">250×250 px</td><td class="m">20–50 KB</td></tr>
      <tr><td>Less than 250 px (square)</td><td class="m"><a href="/resizer/size/240x240-pixels/">240×240 px</a></td><td class="m">20–50 KB</td></tr>
      <tr><td>Less than 250 px (portrait photo)</td><td class="m"><a href="/resizer/size/200x230-pixels/">200×230 px</a></td><td class="m">20–50 KB</td></tr>
      <tr><td>Square, smaller file</td><td class="m"><a href="/resizer/size/200x200-pixels/">200×200 px</a></td><td class="m">10–30 KB</td></tr>
    </tbody></table></div>
    <p style="font-size:14px;margin:10px 0 0"><strong>250 pixel width and height, 50 KB:</strong> keep the KB box at 20–50 in the tool above. A 250×250 JPG is small, so it fits under 50 KB without visible loss of quality.</p>
  </section>
  <section class="card"><h2>How to check a photo is 250×250 before uploading</h2>
    <ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.7">
      <li><strong>Android:</strong> open the photo in Gallery or Google Photos → ⋮ or swipe up → Details shows the resolution (for example 250×250) and size in KB.</li>
      <li><strong>iPhone:</strong> open it in Photos and tap ⓘ — it shows the pixels (250 × 250) and file size.</li>
      <li><strong>Windows:</strong> right-click → Properties → Details → Dimensions.</li>
    </ul>
  </section>` : ''}
  ${w === 140 && h === 60 ? `<section class="card"><h2>140×60 signature in 40 KB, 20 KB or 10 KB</h2>
    <p style="font-size:14px;margin:0 0 10px">Many forms write the limit as “140×60 pixels, up to 40 KB”, while bank exams (SBI, IBPS, RBI) ask for <strong>10–20 KB</strong>. A 140×60 signature is a tiny image, so it fits all of these easily:</p>
    <div class="tbl-wrap"><table class="grid" style="min-width:0"><thead><tr><th>Form says</th><th>Set the KB box to</th></tr></thead><tbody>
      <tr><td>Bank exams: 10–20 KB</td><td class="m">10–20 KB (the default here)</td></tr>
      <tr><td>Maximum 40 KB</td><td class="m">10–40 KB — any file under 40 KB is accepted</td></tr>
      <tr><td>Maximum 20 KB</td><td class="m">10–20 KB</td></tr>
      <tr><td>Minimum 10 KB rejected as too small</td><td class="m">Raise the minimum to 12–15 KB</td></tr>
    </tbody></table></div>
    <p style="font-size:14px;margin:10px 0 0"><strong>“60px 140px”</strong> on a form is the same size written height-first: 140 px wide, 60 px tall. The tool makes it the right way round automatically.</p>
  </section>
  <section class="card"><h2>Getting a 140×60 signature accepted</h2>
    <ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.7">
      <li>Sign with a <strong>black or dark-blue pen</strong> on plain white paper; pencil and gel pens look faint once shrunk to 60 px tall.</li>
      <li>Sign a little larger than usual and <strong>crop tight</strong> around it, leaving only a small white margin — at 140×60 px, extra paper makes the signature unreadable.</li>
      <li>Take the photo in daylight with no shadow of your phone on the paper.</li>
      <li>Bank forms reject signatures in <strong>capital letters</strong>; sign the way you will sign at the exam centre.</li>
    </ul>
  </section>` : ''}
  ${w === 150 && h === 200 ? `<section class="card"><h2>“Dimensions: 150px (width) x 200px (height)” — what it means</h2>
    <p style="font-size:14px;margin:0 0 10px">If your form shows this line, the photo must be <strong>150 px wide and 200 px tall</strong> (portrait, 3:4). Forms also write it as 150*200, 150×200, 150+200 or 150/200 — all the same size.</p>
    <div class="tbl-wrap"><table class="grid" style="min-width:0"><thead><tr><th>You see</th><th>Means</th><th>Use</th></tr></thead><tbody>
      <tr><td>150×200, 150*200, 150px width 200px height</td><td>Portrait photo</td><td class="m">This page</td></tr>
      <tr><td>200×150 for a <em>photo</em></td><td>Usually the same portrait photo, written height-first</td><td class="m">This page</td></tr>
      <tr><td>150×100 or 100×150 for a <em>signature</em></td><td>Landscape signature</td><td class="m"><a href="/resizer/size/150x100-pixels/">150×100 px</a></td></tr>
      <tr><td>150 200 pixels, 30 KB</td><td>150×200 photo under 30 KB</td><td class="m">This page (20–30 KB preset)</td></tr>
    </tbody></table></div>
  </section>
  <section class="card"><h2>Getting a 150×200 photo accepted</h2>
    <ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.7">
      <li>Use a recent photo with a <strong>plain white or light background</strong>; face and both ears visible, no cap or dark glasses.</li>
      <li>Your face should fill about <strong>60–70%</strong> of the frame — at 150×200 px a far-away face becomes a blur.</li>
      <li>Check the KB limit on your form: Kerala PSC wants 20–30 KB, UKPSC 30–50 KB. Change the KB box in the tool if yours differs.</li>
    </ul>
  </section>` : ''}
  ${users.length ? `<section class="card"><h2>Exams that require ${w}×${h} px</h2>
    <div class="tbl-wrap"><table class="grid" style="min-width:0"><thead><tr><th>Exam</th><th>Document</th><th>File size</th></tr></thead><tbody>
      ${users.map(u => `<tr><td><a href="/resizer/${u.e.slug}-${u.doc}-resize/">${esc(seoOf(u.e).short)}</a></td><td>${u.doc === 'photo' ? 'Photo' : 'Signature'}</td><td class="m">${u.sp.min}–${u.sp.max} KB</td></tr>`).join('')}
    </tbody></table></div></section>` : ''}
  <section style="margin:0 0 20px"><h2 style="font-size:19px;font-weight:800;margin:8px 0 12px">FAQs</h2>${S.faqHtml(faqs)}</section>
  <section class="card"><h2>Other popular sizes</h2><p style="margin:0 0 10px;font-size:14px">Need a different size? Use <a href="/jpg-resize/">JPG resize</a> to set any width, height and KB.</p><ul class="links">${sizeList.filter(x => x !== s).slice(0, 40).map(x => `<li><a href="/resizer/size/${x.w}x${x.h}-pixels/">${x.w}×${x.h} px</a></li>`).join('')}</ul></section>
</main>
${S.footer()}`;
  write(`resizer/size/${slug}`, html); pages++;
}

// Size index
{
  const canonical = `${SITE}/resizer/size/`;
  const title = `Resize Photo & Signature by Pixel Size – ${sizeList.length} Exam Sizes (Free)`;
  const desc = `Resize photos and signatures to exact pixel sizes used by Indian exams — 200×230, 275×354, 150×200, 140×60 and more. Free, in your browser, with KB limits.`;
  const crumbs = [{ name: 'Home', url: `${SITE}/` }, { name: 'Exam Resizer', url: `${SITE}/resizer/` }, { name: 'By Pixel Size', url: canonical }];
  const html = `${S.head({ title, desc, canonical, schema: [S.webPageSchema({ url: canonical, name: title, desc, crumbs })] })}
<header class="hero"><div class="hero-in">${S.crumbsHtml(crumbs)}<h1>Resize by Pixel Size</h1><p class="lede">Pick the exact width × height you need. Each size shows which exams use it and its size in cm.</p></div></header>
<main class="wrap">
  <section class="card"><h2>Resize by file size (KB)</h2><ul class="links">${[10, 15, 20, 25, 30, 40, 50, 80, 100, 150, 200, 300, 500].map(k => `<li><a href="/resize-image-to-${k}kb/">${k} KB</a></li>`).join('')}<li><a href="/resize-image-to-1mb/">1 MB</a></li><li><a href="/resize-photo-to-50kb/">Photo to 50 KB</a></li><li><a href="/resize-photo-to-100kb/">Photo to 100 KB</a></li><li><a href="/resize-signature-to-10kb/">Signature to 10 KB</a></li><li><a href="/resize-signature-to-20kb/">Signature to 20 KB</a></li><li><a href="/jpg-resize/">Any size (JPG resize)</a></li></ul></section>
  <section class="card"><h2>All sizes (width × height)</h2><div class="tbl-wrap"><table class="grid" style="min-width:0"><thead><tr><th>Size</th><th>Used by</th></tr></thead><tbody>
  ${sizeList.map(x => `<tr><td class="m"><a href="/resizer/size/${x.w}x${x.h}-pixels/">${x.w}×${x.h} px</a></td><td>${x.users.length ? esc([...new Set(x.users.map(u => seoOf(u.e).short))].slice(0, 6).join(', ')) + (x.users.length > 6 ? '…' : '') : 'General use'}</td></tr>`).join('\n  ')}
  </tbody></table></div></section>
</main>
${S.footer()}`;
  write('resizer/size', html); pages++;
}

// ─── 5. Engine size table (resizer/index.html) from exams-data.js ────────────
{
  const START = '<!-- SIZE-TABLE:START (generated by generate-seo-hubs.js) -->';
  const END = '<!-- SIZE-TABLE:END -->';
  const ordered = Object.keys(CATEGORIES).flatMap(c => EXAMS.filter(e => e.cat === c));
  const rows = ordered.map((e, i) => `          <tr style="background:${i % 2 ? '#f8fafc' : '#fff'};border-bottom:1px solid #f1f5f9"><td style="padding:9px 14px;font-weight:600;color:#0f172a"><a href="/resizer/${e.slug}-photo-resize/" style="color:#0f172a;text-decoration:none">${esc(e.name)}</a></td><td style="padding:9px 14px;text-align:center;color:#475569;font-family:monospace">${px(e.photo)}</td><td style="padding:9px 14px;text-align:center;color:#475569">${kb(e.photo)}</td><td style="padding:9px 14px;text-align:center;color:#475569;font-family:monospace"><a href="/resizer/${e.slug}-signature-resize/" style="color:#475569">${px(e.sig)}</a></td><td style="padding:9px 14px;text-align:center;color:#475569">${kb(e.sig)}</td></tr>`).join('\n');
  const block = `${START}\n${rows}\n          ${END}`;
  if (engine.includes(START)) {
    engine = engine.slice(0, engine.indexOf(START)) + block + engine.slice(engine.indexOf(END) + END.length);
  } else {
    const sec = engine.indexOf('<section id="seo-specs"');
    const a = engine.indexOf('<tbody>', sec) + '<tbody>'.length;
    const b = engine.indexOf('</tbody>', a);
    engine = engine.slice(0, a) + '\n' + block + '\n        ' + engine.slice(b);
  }
  engine = engine.replace(
    /Click any exam name above to auto-load its specifications and start resizing instantly\.\s*All 80\+ exams supported — <a href="#exam-grid-section"[^>]*>browse the full list ↑<\/a>/,
    `Tap any exam for its full size guide and resizer. <a href="/resizer/photo-signature-size-chart/" style="color:#3b82f6;text-decoration:none">Printable size chart ${YEAR} →</a>`);
  engine = engine.replace(/(<title>Exam Photo &amp; Signature Resizer )\d{4}(?:-\d{4})?/, `$1${YEAR}`);
  fs.writeFileSync(enginePath, engine, 'utf8');
}

// ─── 5b. Engine FAQ (visible + FAQPage schema) generated from exams-data.js ──
{
  const pick = ['upsc', 'ssc-cgl', 'ssc-chsl', 'sbi-po', 'ibps-po', 'neet-ug', 'jee-main', 'cuet', 'gate', 'cat', 'rrb-alp', 'ssc-gd', 'uppsc', 'bpsc', 'upsc-nda', 'delhi-police', 'lic-aao', 'ibps-rrb-clerk', 'post-gds', 'ukpsc'];
  const faqs = pick.map(slug => EXAMS.find(e => e.slug === slug)).filter(Boolean).map(e => ({
    q: `What is the photo and signature size for ${seoOf(e).short}?`,
    a: `${esc(e.name)} photo: ${px(e.photo)} pixels, ${kb(e.photo)}, ${e.photo.fmt}. Signature: ${px(e.sig)} pixels, ${kb(e.sig)}, ${e.sig.fmt}. <a href="/resizer/${e.slug}-photo-resize/">Resize ${esc(seoOf(e).short)} photo</a>.`,
  })).concat([
    { q: 'Is my photo uploaded to any server?', a: 'No. The resizer runs entirely in your browser — your photo and signature never leave your device.' },
    { q: 'Can I remove the background from my exam photo?', a: 'Yes. After uploading, tap Remove BG to make the background plain white using on-device AI. The first use downloads the model, which takes a few seconds.' },
    { q: 'Can I change the dimensions or KB for my exam?', a: 'Yes. Every preset can be edited — change width, height, minimum and maximum KB, or switch to cm, mm or inches, if your notification differs.' },
    { q: 'How do I reduce my photo below 50 KB?', a: 'Pick your exam and tap Process — the tool lowers JPG quality automatically until the file fits the KB range. For any image, use <a href="/resize-image-to-50kb/">Resize image to 50 KB</a>.' },
    { q: 'Does ILoveExams work on mobile phones?', a: 'Yes — it works in Chrome and Safari on Android and iPhone, and HEIC photos from iPhones are converted automatically.' },
  ]);
  const START = '<!-- ENGINE-FAQ:START (generated by generate-seo-hubs.js) -->', END = '<!-- ENGINE-FAQ:END -->';
  const section = `${START}
<section id="engine-faq" style="background:#fff;border-top:1px solid #e2e8f0;padding:40px 0">
  <div class="max-w-5xl mx-auto px-4">
    <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:14px">Exam Photo &amp; Signature Size — FAQs</h2>
    ${faqs.map(f => `<details style="border:1px solid #e2e8f0;border-radius:12px;margin-bottom:8px;background:#fff"><summary style="cursor:pointer;padding:13px 16px;font-weight:700;font-size:14.5px;color:#0f172a">${esc(f.q)}</summary><div style="padding:0 16px 13px;font-size:14px;color:#475569;line-height:1.6">${f.a}</div></details>`).join('\n    ')}
  </div>
</section>
${END}`;
  if (engine.includes(START)) engine = engine.slice(0, engine.indexOf(START)) + section + engine.slice(engine.indexOf(END) + END.length);
  else {
    const anchor = '<!-- ═══════════════════════════ AD SLOT: ENGINE BOTTOM';
    if (!engine.includes(anchor)) throw new Error('engine anchor for FAQ not found');
    engine = engine.replace(anchor, section + '\n\n' + anchor);
  }
  // Replace the FAQPage JSON-LD with one that matches the visible FAQs
  const ld = S.jsonLd(S.faqSchema(faqs));
  engine = engine.replace(/<script type="application\/ld\+json">\s*\{\s*"@context":\s*"https:\/\/schema\.org",\s*"@type":\s*"FAQPage"[\s\S]*?<\/script>/, ld);
  if (!engine.includes(ld)) {
    // First run: the old block may have different whitespace — find it by content
    const m = [...engine.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].find(x => /"FAQPage"/.test(x[1]));
    if (m) engine = engine.replace(m[0], ld);
  }
  fs.writeFileSync(enginePath, engine, 'utf8');
}

// ─── 5c. Homepage search index (exams + hubs); tool cards are added client-side ─
{
  const homePath = path.join(ROOT, 'index.html');
  let home = fs.readFileSync(homePath, 'utf8');
  const items = [];
  for (const e of EXAMS) {
    const so = seoOf(e), k = [e.name, ...so.alt].join(' ');
    items.push({ t: `${so.short} photo size`, s: `${px(e.photo)} px · ${kb(e.photo)} · resize free`, u: `/resizer/${e.slug}-photo-resize/`, i: '📷', k });
    items.push({ t: `${so.short} signature size`, s: `${px(e.sig)} px · ${kb(e.sig)} · resize free`, u: `/resizer/${e.slug}-signature-resize/`, i: '✍️', k });
  }
  for (const slug of BANK_EXTRA_EXAMS) {
    const e = EXAMS.find(x => x.slug === slug), so = seoOf(e);
    items.push({ t: `${so.short} thumb impression`, s: '240×240 px · 20–50 KB', u: `/resizer/${slug}-thumb-impression-resize/`, i: '👍', k: e.name + ' left thumb' });
    items.push({ t: `${so.short} handwritten declaration`, s: '800×400 px · 50–100 KB · text included', u: `/resizer/${slug}-declaration-resize/`, i: '📝', k: e.name });
  }
  items.push({ t: 'NEET postcard size photo', s: '4×6 inch · 10–200 KB', u: '/resizer/neet-ug-postcard-photo-resize/', i: '🖼', k: 'neet ug postcard' });
  for (const c of Object.values(CATEGORIES)) items.push({ t: `${c.title} — photo & signature sizes`, s: 'Size chart for every exam in this category', u: `/resizer/${c.hub}/`, i: '📋', k: 'size chart list' });
  items.push({ t: `Exam photo & signature size chart ${YEAR}`, s: `All ${EXAMS.length}+ exams in one table`, u: '/resizer/photo-signature-size-chart/', i: '📊', k: 'all exams chart table' });
  items.push({ t: 'Exam forms open now', s: D.OPEN_FORMS.slice(0, 3).map(f => f.cycle).join(' · '), u: '/resizer/exam-forms-open-now/', i: '📝', k: 'application form open apply 2027 ' + D.OPEN_FORMS.map(f => f.cycle).join(' ').toLowerCase() });
  items.push({ t: 'Resize by pixel size', s: '150×200, 200×230, 275×354 and more', u: '/resizer/size/', i: '📐', k: 'pixels px dimension' });
  items.push({ t: 'Exam guides', s: 'Phone photo, signature scan, rejected uploads', u: '/resizer/guides/', i: '📖', k: 'guide help tips' });
  const json = JSON.stringify(items).replace(/</g, '\\u003c');
  const block = `<!-- SEARCH-DATA:START --><script type="application/json" id="ilx-search-data">${json}</script><!-- SEARCH-DATA:END -->`;
  home = home.replace(/<!-- SEARCH-DATA:START -->[\s\S]*?<!-- SEARCH-DATA:END -->/, block);
  fs.writeFileSync(homePath, home, 'utf8');
}

// ─── 6. llms.txt (answer-engine friendly summary) ─────────────────────────────
{
  const ordered = Object.keys(CATEGORIES).flatMap(c => EXAMS.filter(e => e.cat === c));
  const txt = `# ILoveExams

> Free, private (in-browser) photo and signature resizer for Indian government and entrance exams. Exact pixel and KB sizes for ${EXAMS.length}+ exams.

Images are processed in the user's browser and never uploaded. All tools are free with no sign-up.

## Key pages
- [Photo & signature size chart ${YEAR} (all exams)](${SITE}/resizer/photo-signature-size-chart/)
- [Exam photo & signature resizer](${SITE}/resizer/)
- [Resize by pixel size](${SITE}/resizer/size/)
${Object.values(CATEGORIES).map(c => `- [${c.title} photo & signature size](${SITE}/resizer/${c.hub}/)`).join('\n')}

## Exam photo and signature sizes (width×height px, KB, JPG)
${ordered.map(e => `- ${e.name}: photo ${px(e.photo)} px, ${kb(e.photo)}; signature ${px(e.sig)} px, ${kb(e.sig)} — ${SITE}/resizer/${e.slug}-photo-resize/`).join('\n')}

## Bank exam extra documents (IBPS pattern)
- Left thumb impression: 240×240 px, 20–50 KB, JPG
- Handwritten declaration: 800×400 px, 50–100 KB, JPG. Text: "${DECLARATION_TEXT}"

## Free tools (run in the browser, no upload)
- PDF: compress PDF to 100/200/300/500 KB, 1/2 MB (${SITE}/compress-pdf/), merge, split, rotate, organise pages, PDF to JPG, watermark, page numbers, PDF to text — ${SITE}/pdf-tools/
- Images: HEIC to JPG, WEBP to JPG, JPG resize, compress image, photo with name and date, join photo and signature
- Exam calculators with marking schemes: NEET (+4/−1), JEE Main (+4/−1), CUET (+5/−1), SSC CGL/CHSL Tier 1 (+2/−0.5), IBPS/SBI prelims (+1/−0.25), RRB NTPC (+1/−1/3), UPSC Prelims, CAT — ${SITE}/exam-calculators/
- JEE Main percentile to rank predictor, typing speed test (WPM, KDPH)

## NEET-UG postcard size photo
- ${NEET_POSTCARD.inches}, ${NEET_POSTCARD.min}–${NEET_POSTCARD.max} KB, JPG — ${SITE}/resizer/neet-ug-postcard-photo-resize/

## Common photo sizes (pixels ↔ print size)
- Postcard / postal size photo: 4×6 inch (10×15 cm) = 600×900 px at 150 DPI or 1200×1800 px at 300 DPI — ${SITE}/resizer/postcard-size-photo-resize/
- Passport size photo: 3.5×4.5 cm = 413×531 px at 300 DPI (350×450 px at 254 DPI, 276×354 px at 200 DPI) — ${SITE}/resizer/size/413x531-pixels/
- 2×2 inch photo = 600×600 px at 300 DPI — ${SITE}/resizer/size/600x600-pixels/
- 140×60 px signature (also written 60×140): the most common Indian exam signature size, 10–20 KB — ${SITE}/resizer/size/140x60-pixels/
- 250×250 px photo (250 pixel width and height), usually 20–50 KB — ${SITE}/resizer/size/250x250-pixels/

## Upload error messages
- "Must be at least 300px width and 100px height. Your file is 275px × 118px" and similar portal errors are explained, with fixes, at ${SITE}/resizer/guides/upload-error-messages-explained/

## Sister site
- [Padhle Beta: dark-to-light PDF converter](https://padhlebeta.live/tools/dark-to-light/): turns black-background coaching notes into white, A4-printable PDFs (up to 60% less ink). Free, no sign-up, files stay in the browser.

Sizes are compiled from official notifications; users should verify against the latest notification.
`;
  fs.writeFileSync(path.join(ROOT, 'llms.txt'), txt, 'utf8');
}

// ─── 7. Custom 404 (GitHub Pages serves /404.html with a 404 status) ─────────
{
  const popular = ['post-gds', 'ibps-rrb-clerk', 'ukpsc', 'cat', 'niacl', 'ssc-cgl', 'neet-ug', 'upsc'].map(s => EXAMS.find(e => e.slug === s)).filter(Boolean);
  const html = `${S.head({ title: 'Page not found | ILoveExams', desc: 'This page does not exist. Find your exam photo and signature resizer here.', canonical: `${SITE}/404.html` }).replace('content="index, follow, max-snippet:-1, max-image-preview:large"', 'content="noindex, follow"')}
<header class="hero"><div class="hero-in"><h1>Page not found</h1><p class="lede" style="display:block">This link may be old or mistyped. Find your exam below — every resizer is free and runs in your browser.</p></div></header>
<main class="wrap">
  <section class="card"><h2>Popular exam resizers</h2><ul class="links">${popular.map(e => `<li><a href="/resizer/${e.slug}-photo-resize/">${esc(seoOf(e).short)} Photo</a></li><li><a href="/resizer/${e.slug}-signature-resize/">${esc(seoOf(e).short)} Signature</a></li>`).join('')}</ul></section>
  <section class="card"><h2>Browse</h2><ul class="links"><li><a href="/resizer/">All 90+ exams</a></li><li><a href="/resizer/photo-signature-size-chart/">Size chart ${YEAR}</a></li><li><a href="/resizer/size/">Resize by pixels</a></li>${Object.values(CATEGORIES).map(c => `<li><a href="/resizer/${c.hub}/">${esc(c.title)}</a></li>`).join('')}<li><a href="/">All tools</a></li></ul></section>
</main>
${S.footer()}`;
  fs.writeFileSync(path.join(ROOT, '404.html'), html, 'utf8');
}

console.log(`✅ Generated ${pages} hub/size/document pages, updated engine size table, wrote llms.txt`);
console.log('ℹ️  Run "node generate-sitemap.js" next');
