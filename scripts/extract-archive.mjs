import AdmZip from 'adm-zip';
import * as cheerio from 'cheerio';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ZIP_PATH = path.resolve('wr.zip');
const OUT_JSON_DIR = path.resolve('src/content/_archive-draft');
const OUT_IMG_DIR = path.resolve('public/images');

const IGNORED_IMAGES = new Set(['logo.png', 'eng.png', 'ina.png']);

async function main() {
  await fs.mkdir(OUT_JSON_DIR, { recursive: true });
  await fs.mkdir(OUT_IMG_DIR, { recursive: true });

  const zip = new AdmZip(ZIP_PATH);
  const entries = zip.getEntries();

  const imageEntries = new Map();
  for (const entry of entries) {
    if (!entry.isDirectory && /\.(jpe?g|png)$/i.test(entry.entryName)) {
      const baseName = path.basename(entry.entryName);
      if (!IGNORED_IMAGES.has(baseName.toLowerCase())) {
        imageEntries.set(baseName, entry);
      }
    }
  }

  const htmlEntries = entries
    .filter((e) => !e.isDirectory && e.entryName.endsWith('.html'))
    .sort((a, b) => a.entryName.localeCompare(b.entryName, undefined, { numeric: true }));

  const processedImages = new Set();

  for (let i = 0; i < htmlEntries.length; i++) {
    const htmlEntry = htmlEntries[i];
    const rawHtml = htmlEntry.getData().toString('utf8');
    const $ = cheerio.load(rawHtml);

    $('script, style, nav, header, footer, .sidebar, .breadcrumb').remove();

    const rawTitle =
      $('h1, h2, h3, .page-header')
        .first()
        .text()
        .replace(/\s+/g, ' ')
        .trim() || path.basename(htmlEntry.entryName, '.html');

    const yearMatch = $.text().match(/\b(19\d{2})\b/);
    const detectedYear = yearMatch ? Number(yearMatch[1]) : 1900;

    const paragraphs = [];
    $('p, li, td').each((_, el) => {
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      if (text.length > 25 && !paragraphs.includes(text)) {
        paragraphs.push(text);
      }
    });

    const images = [];
    for (const imgEl of $('img').toArray()) {
      const src = $(imgEl).attr('src') || '';
      const altText = $(imgEl).attr('alt')?.trim() || '';
      const originalName = path.basename(decodeURIComponent(src));

      if (IGNORED_IMAGES.has(originalName.toLowerCase()) || !imageEntries.has(originalName)) {
        continue;
      }

      const webpName = `${path.parse(originalName).name}.webp`;
      const outImgPath = path.join(OUT_IMG_DIR, webpName);

      if (!processedImages.has(originalName)) {
        const imgBuffer = imageEntries.get(originalName).getData();
        await sharp(imgBuffer)
          .resize({ width: 1200, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toFile(outImgPath);

        processedImages.add(originalName);
      }

      const captionId = altText || `Dokumentasi arsip (${originalName})`;

      images.push({
        file: webpName,
        alt: {
          id: captionId,
          en: `TRANSLATE: ${captionId}`
        },
        caption: {
          id: captionId,
          en: `TRANSLATE: ${captionId}`
        },
        credit: 'e-ARSIP Dispusip Surabaya',
        permission: 'belum diminta'
      });
    }

    const matchNum = htmlEntry.entryName.match(/EARSIP\s*(\d+)/i);
    const numLabel = matchNum ? matchNum[1].padStart(2, '0') : '01';
    const outJsonName = `archive-${numLabel}.json`;

    const summaryId = paragraphs[0] || '';
    const bodyId = paragraphs.join('\n\n');

    const timelineDraft = {
      year: detectedYear,
      order: i + 1,
      title: {
        id: rawTitle,
        en: `TRANSLATE: ${rawTitle}`
      },
      summary: {
        id: summaryId,
        en: `TRANSLATE: ${summaryId}`
      },
      body: {
        id: bodyId,
        en: `TRANSLATE: ${bodyId}`
      },
      images,
      sources: [
        'e-ARSIP Dispusip Surabaya',
        'ISI: sumber kedua (wajib)'
      ],
      verified: false
    };

    await fs.writeFile(
      path.join(OUT_JSON_DIR, outJsonName),
      JSON.stringify(timelineDraft, null, 2),
      'utf8'
    );

    console.log(`✓ ${outJsonName} (year ~${detectedYear}, ${paragraphs.length} paragraphs, ${images.length} images)`);
  }

  console.log(`\nDone! Draft JSON saved in ${OUT_JSON_DIR} and WebP images in ${OUT_IMG_DIR}`);
}

main().catch((err) => {
  console.error('Failed to extract wr.zip:', err);
  process.exit(1);
});