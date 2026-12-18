const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 5000;

function isPrivateOrLocalHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\.\d+\.\d+\.\d+$/.test(host)) return true;
  if (/^192\.168\.\d+\.\d+$/.test(host)) return true;
  if (/^169\.254\.\d+\.\d+$/.test(host)) return true;
  const m172 = host.match(/^172\.(\d+)\.\d+\.\d+$/);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

function isSupportedImageBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 8 || buf.length > MAX_IMAGE_BYTES) return false;
  // PNG: 89 50 4E 47
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  // JPEG: FF D8 FF
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  return isPng || isJpeg;
}

export async function resolveLogoBuffer(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  const dataMatch = trimmed.match(/^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/i);
  if (dataMatch) {
    try {
      const buf = Buffer.from(dataMatch[2], 'base64');
      return isSupportedImageBuffer(buf) ? buf : null;
    } catch {
      return null;
    }
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }
  if (isPrivateOrLocalHost(parsed.hostname)) {
    return null;
  }

  try {
    const res = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: 'image/png,image/jpeg,image/*;q=0.8' },
    });
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    return isSupportedImageBuffer(buf) ? buf : null;
  } catch {
    return null;
  }
}

export async function resolveImageBuffers(urls = []) {
  const unique = Array.from(new Set(urls.filter((u) => typeof u === 'string' && u.trim())));
  const entries = await Promise.all(
    unique.map(async (u) => [u, await resolveLogoBuffer(u)])
  );
  const map = new Map();
  entries.forEach(([u, buf]) => {
    if (buf) map.set(u, buf);
  });
  return map;
}
