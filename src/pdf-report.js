'use strict';

const BRAND_RED = '#B21E35';
const PALE_RED = '#FBF3F4';
const MUTED = '#6D6263';

function pdfSafeText(value) {
  const replacements = {
    'ś':'sh','Ś':'Sh','ṣ':'sh','Ṣ':'Sh','ā':'a','Ā':'A','ī':'i','Ī':'I',
    'ū':'u','Ū':'U','ṛ':'ri','Ṛ':'Ri','ṃ':'m','Ṃ':'M','ṁ':'m','ṅ':'ng',
    'Ṅ':'Ng','ñ':'ny','Ñ':'Ny','ṭ':'t','Ṭ':'T','ḍ':'d','Ḍ':'D','ṇ':'n',
    'Ṇ':'N','ḥ':'h','Ḥ':'H','ḷ':'l','Ḷ':'L','ḹ':'l','Ḹ':'L',
    '’':"'",'‘':"'",'“':'"','”':'"','–':'-','—':'-','•':'-','…':'...'
  };
  let text = String(value ?? '');
  for (const [from, to] of Object.entries(replacements)) text = text.split(from).join(to);
  return text.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function cleanMarkdownInline(value) {
  return pdfSafeText(value)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/\x60([^\x60]+)\x60/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/_(.+?)_/g, '$1');
}

function ensureHeadingSpace(doc, required = 72) {
  if (doc.y > doc.page.height - doc.page.margins.bottom - required) doc.addPage();
}

function renderReportMarkdown(doc, markdown) {
  const lines = String(markdown || '').replace(/\r/g, '').split('\n');
  let i = 0;
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      doc.moveDown(0.28);
      i += 1;
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      ensureHeadingSpace(doc, 68);
      const level = heading[1].length;
      doc.moveDown(level === 1 ? 0.65 : 0.45);
      doc.font('Helvetica-Bold')
        .fontSize(level === 1 ? 19 : level === 2 ? 15 : 12)
        .fillColor(BRAND_RED)
        .text(cleanMarkdownInline(heading[2]), { width, lineGap: 2 });
      doc.moveDown(0.18);
      i += 1;
      continue;
    }

    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const current = lines[i].trim();
        if (!/^\|?\s*:?-{3,}/.test(current)) {
          rows.push(current.replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cleanMarkdownInline(cell.trim())));
        }
        i += 1;
      }
      if (rows.length) {
        ensureHeadingSpace(doc, Math.min(120, rows.length * 15 + 20));
        rows.forEach((cells, rowIndex) => {
          const rowText = cells.join('   |   ');
          doc.font(rowIndex === 0 ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(rowIndex === 0 ? 8.2 : 7.8)
            .fillColor(rowIndex === 0 ? BRAND_RED : '#252222')
            .text(rowText, { width, lineGap: 1 });
          if (rowIndex === 0) {
            const y = doc.y + 2;
            doc.moveTo(doc.page.margins.left, y)
              .lineTo(doc.page.width - doc.page.margins.right, y)
              .lineWidth(0.6)
              .strokeColor('#E6C9CE')
              .stroke();
          }
        });
        doc.moveDown(0.3);
      }
      continue;
    }

    if (/^[-*]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && (/^[-*]\s+/.test(lines[i].trim()) || /^\d+[.)]\s+/.test(lines[i].trim()))) {
        const value = lines[i].trim().replace(/^[-*]\s+/, '').replace(/^\d+[.)]\s+/, '');
        items.push(cleanMarkdownInline(value));
        i += 1;
      }
      items.forEach(item => {
        doc.font('Helvetica').fontSize(9.2).fillColor('#262222')
          .text('- ' + item, { width, indent: 8, hanging: 3, lineGap: 2 });
      });
      doc.moveDown(0.2);
      continue;
    }

    const paragraph = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('|') &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+[.)]\s+/.test(lines[i].trim())) {
      paragraph.push(lines[i].trim());
      i += 1;
    }
    doc.font('Helvetica').fontSize(9.25).fillColor('#262222')
      .text(cleanMarkdownInline(paragraph.join(' ')), { width, align: 'left', lineGap: 3, paragraphGap: 3 });
    doc.moveDown(0.22);
  }
}

function drawPlacementTable(doc, chart) {
  const left = doc.page.margins.left;
  const widths = [58, 76, 62, 42, 145, 112];
  const headings = ['Graha', 'Rashi', 'Degree', 'House', 'Nakshatra', 'Navamsha'];
  let y = doc.y;

  function row(values, header = false) {
    const height = header ? 24 : 22;
    let x = left;
    values.forEach((value, index) => {
      doc.rect(x, y, widths[index], height)
        .fillAndStroke(header ? PALE_RED : '#FFFFFF', header ? '#E6C9CE' : '#EEE8E8');
      doc.font(header ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(header ? 7.4 : 7.7)
        .fillColor(header ? BRAND_RED : '#252222')
        .text(pdfSafeText(value || '-'), x + 4, y + 6, {
          width: widths[index] - 8,
          height: height - 8,
          ellipsis: true
        });
      x += widths[index];
    });
    y += height;
  }

  row(headings, true);
  (chart.positions || []).forEach(item => row([
    item.planet,
    item.sign,
    item.degreeFormatted,
    item.house ? 'H' + item.house : '-',
    item.nakshatra,
    item.navamsaSign
  ]));
  doc.y = y + 14;
}

function panchangaRows(panchanga) {
  if (!panchanga) return [];
  const name = value => value && typeof value === 'object' ? value.name || value.label || '' : value;
  return [
    ['Tithi', name(panchanga.tithi)],
    ['Nakshatra at sunrise', name(panchanga.nakshatra)],
    ['Yoga', name(panchanga.yoga)],
    ['Karana', name(panchanga.karana)],
    ['Vara', name(panchanga.vara)],
    ['Paksha', name(panchanga.paksha)],
    ['Masa', name(panchanga.masa)],
    ['Sunrise', name(panchanga.sunrise)],
    ['Sunset', name(panchanga.sunset)]
  ].filter(([, value]) => value !== undefined && value !== null && String(value).trim());
}

async function generateReportPdf({ chart, report }) {
  const { PDFDocument } = await import('pdfkit');
  if (!chart || !Array.isArray(chart.positions) || typeof report !== 'string' || !report.trim()) {
    throw new TypeError('A calculated chart and a non-empty report are required.');
  }

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 54, bottom: 52, left: 48, right: 48 },
      bufferPages: true,
      info: {
        Title: 'Shresth Astro - Vedic Birth Chart Report',
        Author: 'Shresth Astro Reports & Chat',
        Subject: 'Chart-grounded Vedic Jyotisha report'
      }
    });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));

    try {
      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - doc.page.margins.left - doc.page.margins.right;
      const profile = chart.profile || {};
      const calculation = chart.calculation || {};

      doc.rect(0, 0, pageWidth, 11).fill(BRAND_RED);
      doc.font('Helvetica-Bold').fontSize(9).fillColor(BRAND_RED)
        .text('SHRESTH ASTRO REPORTS & CHAT', 48, 82, { characterSpacing: 1.5 });
      doc.font('Helvetica-Bold').fontSize(27).fillColor('#211B1C')
        .text('Vedic Birth Chart Report', 48, 144, { width: contentWidth });
      doc.moveDown(0.35);
      doc.font('Helvetica').fontSize(14).fillColor(MUTED)
        .text(pdfSafeText(profile.name || 'Personal chart'), { width: contentWidth });

      const cardY = 245;
      doc.roundedRect(48, cardY, contentWidth, 143, 9).fill(PALE_RED);
      const details = [
        ['Date of birth', profile.birthDate || '-'],
        ['Time of birth', profile.birthTime || 'Unknown'],
        ['Birth place', profile.place || '-'],
        ['Time zone', profile.timeZone || 'UTC offset fallback'],
        ['Ayanamsa', calculation.ayanamsa || 'Lahiri / Chitrapaksha'],
        ['House system', calculation.houseSystem || 'Whole-sign']
      ];
      details.forEach((item, index) => {
        const column = index % 2;
        const rowIndex = Math.floor(index / 2);
        const x = 64 + column * 238;
        const y = cardY + 18 + rowIndex * 39;
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor(MUTED)
          .text(pdfSafeText(item[0].toUpperCase()), x, y, { width: 215 });
        doc.font('Helvetica').fontSize(9.4).fillColor('#242020')
          .text(pdfSafeText(item[1]), x, y + 12, { width: 215 });
      });

      doc.font('Helvetica-Bold').fontSize(10).fillColor(BRAND_RED)
        .text('Calculation notes', 48, 425);
      const notes = [
        'Sidereal zodiac: ' + pdfSafeText(calculation.ayanamsa || 'Lahiri / Chitrapaksha'),
        'Node model: ' + pdfSafeText(calculation.nodeModel || 'Mean Rahu / Ketu'),
        'Birth-time accuracy: ' + pdfSafeText(profile.timeAccuracy || 'Not supplied'),
        'Traditional Jyotisha interpretations are symbolic. They are not empirical guarantees or certainties about future events.'
      ];
      notes.forEach(note => {
        doc.font('Helvetica').fontSize(8.5).fillColor('#4F4849')
          .text('- ' + note, 50, doc.y + 6, { width: contentWidth, lineGap: 2 });
      });

      doc.addPage();
      doc.font('Helvetica-Bold').fontSize(17).fillColor(BRAND_RED)
        .text('Computed chart summary', 48, 61, { width: contentWidth });
      doc.font('Helvetica').fontSize(8.5).fillColor(MUTED)
        .text('These placements are recalculated by the server from the submitted birth details.', { width: contentWidth });
      doc.moveDown(1.3);
      drawPlacementTable(doc, chart);

      const ascendant = chart.ascendant
        ? chart.ascendant.sign + ' ' + pdfSafeText(chart.ascendant.degreeFormatted || '')
        : 'Not calculated because birth time is unknown';
      doc.font('Helvetica-Bold').fontSize(9).fillColor(BRAND_RED).text('Ascendant', { continued: true });
      doc.font('Helvetica').fontSize(9).fillColor('#242020').text(': ' + pdfSafeText(ascendant));
      doc.moveDown(0.7);

      const pRows = panchangaRows(chart.birthPanchanga);
      if (pRows.length) {
        doc.font('Helvetica-Bold').fontSize(11).fillColor(BRAND_RED).text('Birth Panchanga');
        pRows.forEach(([label, value]) => {
          doc.font('Helvetica-Bold').fontSize(8).fillColor('#373131').text(pdfSafeText(label) + ': ', { continued: true });
          doc.font('Helvetica').fontSize(8).fillColor('#373131').text(pdfSafeText(value));
        });
      } else {
        doc.font('Helvetica').fontSize(8).fillColor(MUTED)
          .text('Birth Panchanga is unavailable or withheld for this birth-time input.');
      }

      doc.addPage();
      doc.font('Helvetica-Bold').fontSize(17).fillColor(BRAND_RED)
        .text('Personalized report', 48, 61, { width: contentWidth });
      doc.moveDown(0.6);
      renderReportMarkdown(doc, report);

      const pages = doc.bufferedPageRange();
      for (let page = pages.start; page < pages.start + pages.count; page += 1) {
        doc.switchToPage(page);
        const footerY = doc.page.height - 34;
        doc.moveTo(48, footerY - 8)
          .lineTo(doc.page.width - 48, footerY - 8)
          .lineWidth(0.5)
          .strokeColor('#E6DADB')
          .stroke();
        doc.font('Helvetica').fontSize(7).fillColor(MUTED)
          .text('SHRESTH ASTRO REPORTS & CHAT  |  Traditional interpretation, not a guarantee', 48, footerY, {
            width: contentWidth - 70,
            lineBreak: false
          });
        doc.font('Helvetica').fontSize(7).fillColor(MUTED)
          .text('Page ' + (page + 1), doc.page.width - 105, footerY, {
            width: 57,
            align: 'right',
            lineBreak: false
          });
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

module.exports = { pdfSafeText, generateReportPdf };
