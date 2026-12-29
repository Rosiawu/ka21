import { getCloudflareContext } from '@opennextjs/cloudflare';

export const dynamic = 'force-dynamic';

// The ASSETS binding can omit Content-Length for streamed files.
// Regenerate from public/rosia when replacing a film.
const sizes: Record<string,number> = {
  'cat-lite.mp4': 10301570,
  'cat.mp4': 15538802,
  'eye-lite.mp4': 1817515,
  'eye.mp4': 5033506,
  'rosia-lite.mp4': 4128645,
  'rosia.mp4': 6672713,
  'seeds-lite.mp4': 11883975,
  'seeds.mp4': 20966608,
  'yanbo-lite.mp4': 2519739,
  'yanbo.mp4': 2951543,
};

// Workers Static Assets sometimes ignores Range. Stream just the requested bytes.
export async function GET(request: Request) {
  const file = new URL(request.url).searchParams.get('file') || '';
  if (!/^(rosia|eye|cat|yanbo|seeds)(-lite)?\.mp4$/.test(file)) {
    return new Response(null, {status: 404});
  }
  const url = new URL('/rosia/' + file, request.url);
  const { env } = getCloudflareContext();
  const { ASSETS } = env as unknown as { ASSETS: {fetch(r: Request): Promise<Response>} };
  const asset = await ASSETS.fetch(new Request(url));
  const size = Number(asset.headers.get('Content-Length')) || sizes[file];
  if (!asset.ok || !asset.body || !(size > 0)) return Response.redirect(url, 307);
  const headers = new Headers({
    'Content-Type': 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=86400, no-transform',
    'Content-Length': String(size),
  });
  const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('range') || '');
  if (request.method === 'HEAD') {
    await asset.body.cancel();
    return new Response(null, {headers});
  }
  if (!range || (!range[1] && !range[2])) return new Response(asset.body, {headers});
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (start > end) {
    await asset.body.cancel();
    return new Response(null, {status: 416, headers: {'Content-Range': 'bytes */' + size}});
  }
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  headers.set('Content-Length', String(end - start + 1));
  if (!start && end === size - 1) return new Response(asset.body, {status: 206, headers});
  const reader = asset.body.getReader();
  let pos = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      while (pos <= end) {
        const {value, done} = await reader.read();
        if (done) { controller.error(new Error('Truncated video')); return; }
        const from = pos;
        pos += value.length;
        if (pos <= start) continue;
        controller.enqueue(value.subarray(Math.max(0, start - from), end + 1 - from));
        if (pos > end) {
          controller.close();
          await reader.cancel();
        }
        return;
      }
    },
    cancel() { return reader.cancel(); },
  });
  return new Response(body, {status: 206, headers});
}

export const HEAD = GET;
