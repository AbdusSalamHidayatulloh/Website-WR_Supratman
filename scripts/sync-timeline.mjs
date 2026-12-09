import fs from 'node:fs/promises';
import path from 'node:path';

const DRAFT_DIR = path.resolve('src/content/_archive-draft');
const TIMELINE_DIR = path.resolve('src/content/timeline');

// Pemetaan 1-ke-1 dari file draf E-Arsip ke file timeline proyek
const FILE_MAP = {
  'archive-01.json': '1903.json',
  'archive-02.json': '1914.json',
  'archive-03.json': '1921.json',
  'archive-04.json': '1924.json',
  'archive-05.json': '1925.json',
  'archive-06.json': '1926.json',
  'archive-07.json': '1928.json',
  'archive-08.json': '1930.json',
  'archive-09.json': '1934.json',
  'archive-10.json': '1936.json',
  'archive-11.json': '1937.json',
  'archive-12.json': '1938.json',
  'archive-13.json': 'indonesia-raya.json'
};

// Deteksi sederhana apakah paragraf berbahasa Inggris
function isEnglishParagraph(text) {
  const enMarkers = /\b(the|was|were|his|her|with|from|which|when|after|before|in|on|at|to|and|of)\b/gi;
  const idMarkers = /\b(yang|dan|di|ke|dari|pada|untuk|dengan|saat|ia|oleh|sebagai|tahun|kemudian)\b/gi;
  const enCount = (text.match(enMarkers) || []).length;
  const idCount = (text.match(idMarkers) || []).length;
  return enCount > idCount;
}

async function main() {
  for (const [draftName, targetName] of Object.entries(FILE_MAP)) {
    const draftPath = path.join(DRAFT_DIR, draftName);
    const targetPath = path.join(TIMELINE_DIR, targetName);

    const draft = JSON.parse(await fs.readFile(draftPath, 'utf8'));
    const existing = JSON.parse(await fs.readFile(targetPath, 'utf8'));

    // Pisahkan paragraf bahasa Indonesia & Inggris dari draf E-Arsip
    const rawParagraphs = draft.body.id
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    const idParagraphs = [];
    const enParagraphs = [];

    for (const p of rawParagraphs) {
      if (isEnglishParagraph(p)) {
        enParagraphs.push(p);
      } else {
        idParagraphs.push(p);
      }
    }

    // Hapus duplikasi gambar & abaikan foto sampul umum (00-01 s.d. 00-03) kecuali di entri utama
    const uniqueImages = [];
    const seenFiles = new Set();

    for (const img of draft.images) {
      if (seenFiles.has(img.file)) continue;
      if (draftName !== 'archive-01.json' && img.file.startsWith('00-')) continue;
      seenFiles.add(img.file);

      uniqueImages.push({
        file: img.file,
        alt: {
          id: `${existing.title.id} — Dokumentasi Arsip (${img.file})`,
          en: `${existing.title.en} — Archival Documentation (${img.file})`
        },
        caption: {
          id: `Dokumentasi koleksi E-Arsip untuk ${existing.title.id}`,
          en: `E-Archive collection documentation for ${existing.title.en}`
        },
        credit: 'e-ARSIP Dispusip Kota Surabaya',
        permission: 'dokumentasi arsip publik'
      });
    }

    // Gabungkan ke struktur existing tanpa merusak year, order, title, summary, dan sources
    const updated = {
      ...existing,
      body: {
        id: idParagraphs.length > 0 ? idParagraphs.join('\n\n') : existing.body.id,
        en: enParagraphs.length > 0 ? enParagraphs.join('\n\n') : existing.body.en
      },
      images: uniqueImages.length > 0 ? uniqueImages : existing.images
    };

    await fs.writeFile(targetPath, JSON.stringify(updated, null, 2), 'utf8');
    console.log(
      `✓ ${targetName}: ${idParagraphs.length} paragraf ID, ${enParagraphs.length} paragraf EN, ${uniqueImages.length} gambar unik`
    );
  }

  console.log('\nSelesai! Seluruh file di src/content/timeline/ telah diperbarui.');
}

main().catch((err) => {
  console.error('Gagal menyinkronkan timeline:', err);
  process.exit(1);
});