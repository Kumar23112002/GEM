/**
 * One-time / idempotent migration script:
 * 1. Creates public Supabase Storage bucket ("product-images") if missing
 * 2. Reads all products from Supabase PostgreSQL
 * 3. Uploads both existing base64 (data:image/...) AND external HTTP images into the bucket
 *    preserving the exact same product image for every single product
 * 4. Updates products.img in PostgreSQL to the Supabase Storage public CDN URL
 *
 * Usage:
 *   SUPABASE_SERVICE_KEY=<your-service-role-key> node backend/migrate_images_to_supabase.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

function loadEnv() {
  const envPath = path.resolve('backend/.env');
  const vars = { ...process.env };
  if (fs.existsSync(envPath)) {
    for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#') || !line.includes('=')) continue;
      const idx = line.indexOf('=');
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim();
      if (!vars[k]) vars[k] = v;
    }
  }
  return vars;
}

const env = loadEnv();
const SUPABASE_URL = (env.SUPABASE_URL || 'https://hnlmhelhswjehgrtpabq.supabase.co').replace(/\/+$/, '');
const SERVICE_KEY = (env.SUPABASE_SERVICE_KEY || '').trim();
const BUCKET = (env.SUPABASE_STORAGE_BUCKET || 'product-images').trim();

if (!SERVICE_KEY) {
  console.error('ERROR: SUPABASE_SERVICE_KEY is required to create the bucket and upload images.');
  console.error('Set SUPABASE_SERVICE_KEY in backend/.env or pass it in the environment.');
  process.exit(1);
}

async function ensureBucket() {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket/${BUCKET}`, {
    headers: { Authorization: `Bearer ${SERVICE_KEY}`, apikey: SERVICE_KEY },
  });
  if (res.ok) {
    console.log(`Bucket "${BUCKET}" already exists.`);
    return;
  }
  const createRes = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
  });
  if (!createRes.ok) {
    throw new Error(`Failed to create bucket (${createRes.status}): ${await createRes.text()}`);
  }
  console.log(`Created public bucket "${BUCKET}".`);
}

function extFromMime(mime) {
  if (!mime) return 'webp';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('png')) return 'png';
  if (mime.includes('gif')) return 'gif';
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('svg')) return 'svg';
  return 'jpg';
}

async function uploadToBucket(objectName, buffer, contentType) {
  const url = `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${objectName}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
      'Content-Type': contentType,
      'x-upsert': 'true',
      'cache-control': 'public, max-age=31536000',
    },
    body: buffer,
  });
  if (!res.ok) {
    throw new Error(`Upload failed for ${objectName} (${res.status}): ${await res.text()}`);
  }
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${objectName}`;
}

async function main() {
  await ensureBucket();

  // Fetch all current products directly from Supabase PostgREST
  const res = await fetch(`${SUPABASE_URL}/rest/v1/products?select=id,title,img&order=id.asc`, {
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
    },
  });
  if (!res.ok) throw new Error(`Failed to fetch products: ${res.status} ${await res.text()}`);
  const products = await res.json();
  console.log(`Loaded ${products.length} products.`);

  const updates = [];
  const failed = [];
  for (const p of products) {
    const img = (p.img || '').trim();
    if (!img) continue;
    if (img.startsWith(`${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`)) {
      console.log(`[SKIP] #${p.id} ${p.title} already in Supabase bucket.`);
      continue;
    }

    try {
      let buffer;
      let contentType;

      if (img.startsWith('data:image/')) {
        const match = img.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
        if (!match) {
          console.warn(`[WARN] #${p.id} invalid data URI`);
          failed.push({ id: p.id, title: p.title, reason: 'invalid data URI' });
          continue;
        }
        contentType = match[1];
        buffer = Buffer.from(match[2], 'base64');
      } else if (img.startsWith('http://') || img.startsWith('https://')) {
        const imgRes = await fetch(img, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(15000),
        });
        if (!imgRes.ok) {
          console.warn(`[WARN] #${p.id} ${p.title} external URL returned ${imgRes.status}, keeping URL`);
          failed.push({ id: p.id, title: p.title, url: img, reason: `HTTP ${imgRes.status}` });
          continue;
        }
        const ct = imgRes.headers.get('content-type') || 'image/jpeg';
        if (!ct.startsWith('image/')) {
          console.warn(`[WARN] #${p.id} ${p.title} returned non-image (${ct}), keeping URL`);
          failed.push({ id: p.id, title: p.title, url: img, reason: `non-image: ${ct}` });
          continue;
        }
        contentType = ct.split(';')[0].trim();
        buffer = Buffer.from(await imgRes.arrayBuffer());
      } else {
        continue;
      }

      const ext = extFromMime(contentType);
      const fileName = `product-${p.id}.${ext}`;
      const publicUrl = await uploadToBucket(fileName, buffer, contentType);
      updates.push({ id: p.id, title: p.title, publicUrl, bytes: buffer.length });
      console.log(`[OK] #${p.id} ${p.title} -> ${publicUrl} (${buffer.length} bytes)`);
    } catch (err) {
      console.warn(`[ERR] #${p.id} ${p.title}: ${err.message}`);
      failed.push({ id: p.id, title: p.title, url: img.slice(0, 120), reason: err.message });
    }
  }

  if (updates.length > 0) {
    console.log(`Updating ${updates.length} products in Supabase PostgreSQL...`);
    for (const u of updates) {
      const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${u.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${SERVICE_KEY}`,
          apikey: SERVICE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ img: u.publicUrl }),
      });
      if (!patchRes.ok) {
        console.warn(`[DB WARN] #${u.id} update failed (${patchRes.status}): ${await patchRes.text()}`);
      }
    }
    console.log(`Migration complete! Updated ${updates.length} product images to Supabase Storage.`);
    if (failed.length > 0) {
      console.log(`Failed/skipped external images (${failed.length}):`, JSON.stringify(failed, null, 2));
    }
  } else {
    console.log('No products needed migration.');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
