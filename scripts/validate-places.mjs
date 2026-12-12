import { readFile, realpath } from 'node:fs/promises';
import https from 'node:https';
import path from 'node:path';

const root = process.cwd();
const errors = [];
const isText = value => typeof value === 'string' && value.trim().length > 0;
const inside = (base, target) => target.startsWith(base + path.sep);

function imageSignature(bytes) {
  return (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) ||
    (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
    (bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6))) ||
    (bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') ||
    (bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp' && /^(avif|avis)$/.test(bytes.toString('ascii', 8, 12)));
}

async function checkImage(value) {
  if (!isText(value)) return 'image는 비어 있지 않은 문자열이어야 합니다';
  if (value.startsWith('images/')) {
    if (value.includes('\\') || value.split('/').some(part => part === '..' || part === '.')) {
      return 'image 경로는 images/ 밖으로 벗어날 수 없습니다';
    }
    try {
      const base = await realpath(path.join(root, 'images'));
      const file = await realpath(path.join(root, value));
      if (base !== path.join(root, 'images') || !inside(base, file)) return 'image 경로는 images/ 밖으로 벗어날 수 없습니다';
      const bytes = await readFile(file);
      const validImage = path.extname(file).toLowerCase() === '.svg'
        ? /^<svg\b[^>]*\bxmlns=["']http:\/\/www\.w3\.org\/2000\/svg["'][\s\S]*<\/svg>$/.test(bytes.toString('utf8').trim())
        : imageSignature(bytes);
      return validImage ? null : 'image 파일 형식이 올바르지 않습니다';
    } catch {
      return 'image 파일을 읽을 수 없습니다';
    }
  }
  let url;
  try { url = new URL(value); } catch { return 'image는 images/ 경로 또는 허용된 HTTPS URL이어야 합니다'; }
  if (url.protocol !== 'https:' || url.hostname !== 'upload.wikimedia.org' || url.port || url.username || url.password) {
    return 'image URL은 https://upload.wikimedia.org만 허용합니다';
  }
  return new Promise(resolve => {
    const request = https.get(url, { signal: AbortSignal.timeout(8000) }, response => {
      const status = response.statusCode ?? 0;
      const type = response.headers['content-type'] ?? '';
      response.destroy();
      if (status >= 300 && status < 400) resolve('image URL 리다이렉트는 허용하지 않습니다');
      else if (status < 200 || status >= 300) resolve(`image URL 응답 상태가 ${status}입니다`);
      else if (!/^image\//i.test(type)) resolve('image URL의 Content-Type이 image/가 아닙니다');
      else resolve(null);
    });
    request.on('error', error => resolve(`image URL을 확인할 수 없습니다: ${error.message}`));
  });
}

async function main() {
  let data;
  try {
    data = JSON.parse(await readFile(path.join(root, 'data', 'places.json'), 'utf8'));
  } catch (error) {
    console.error(`FAIL: data/places.json을 읽거나 해석할 수 없습니다: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) errors.push('최상위 데이터는 객체여야 합니다');
  if (!Array.isArray(data?.regions)) errors.push('regions는 배열이어야 합니다');
  if (!Array.isArray(data?.places)) errors.push('places는 배열이어야 합니다');
  const regions = Array.isArray(data?.regions) ? data.regions : [];
  regions.forEach((region, index) => {
    if (!isText(region)) errors.push(`regions[${index}]: 지역은 비어 있지 않은 문자열이어야 합니다`);
  });
  const checks = (Array.isArray(data?.places) ? data.places : []).map(async (place, index) => {
    const label = `places[${index}] (지역: ${place?.region ?? '없음'}, 장소: ${place?.name ?? '없음'})`;
    if (!place || typeof place !== 'object' || Array.isArray(place)) {
      errors.push(`${label}: 장소는 객체여야 합니다`);
      return;
    }
    for (const key of ['region', 'name', 'desc']) {
      if (!isText(place[key])) errors.push(`${label}: ${key}은(는) 비어 있지 않은 문자열이어야 합니다`);
    }
    if (isText(place.region) && !regions.includes(place.region)) errors.push(`${label}: 등록되지 않은 지역입니다`);
    if (typeof place.indoor !== 'boolean') errors.push(`${label}: indoor는 boolean이어야 합니다`);
    const imageError = await checkImage(place.image);
    if (imageError) errors.push(`${label}: ${imageError}`);
  });
  await Promise.all(checks);
  if (errors.length) {
    console.error(`FAIL: 장소 데이터 검증 오류 ${errors.length}건`);
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log('PASS: 장소 데이터 검증을 통과했습니다');
  }
}

await main();
