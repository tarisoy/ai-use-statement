// Just enough of the ZIP format to open an export or a .docx, and to write a .docx.
const name = new TextDecoder(), bytes = new TextEncoder();

/** The files of a zip: [{name, text()}]. Only the files that are asked for are unpacked. */
export async function unzip(blob) {
  const tail = new DataView(await blob.slice(-65557).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  const start = tail.getUint32(end + 16, true);
  const list = new DataView(await blob.slice(start, start + tail.getUint32(end + 12, true)).arrayBuffer());
  const files = [];
  for (let at = 0; at + 46 <= list.byteLength;) {
    const [method, size, long, extra, comment, offset] = [
      list.getUint16(at + 10, true), list.getUint32(at + 20, true), list.getUint16(at + 28, true),
      list.getUint16(at + 30, true), list.getUint16(at + 32, true), list.getUint32(at + 42, true)];
    files.push({
      name: name.decode(new Uint8Array(list.buffer, at + 46, long)),
      async text() {
        const head = new DataView(await blob.slice(offset, offset + 30).arrayBuffer());
        const from = offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
        const data = blob.slice(from, from + size);
        return new Response(method ? data.stream().pipeThrough(new DecompressionStream("deflate-raw")) : data).text();
      },
    });
    at += 46 + long + extra + comment;
  }
  return files;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
const crc = (data) => ~data.reduce((c, b) => CRC[(c ^ b) & 255] ^ (c >>> 8), -1) >>> 0;

/** files: {name: text}. Stored without compression: a statement is a few pages. */
export function zip(files) {
  const parts = [], list = [];
  let offset = 0;
  const record = (length, fields) => {
    const view = new DataView(new ArrayBuffer(length));
    for (const [at, value, short] of fields) short ? view.setUint16(at, value, true) : view.setUint32(at, value, true);
    return view;
  };
  for (const [file, text] of Object.entries(files)) {
    const path = bytes.encode(file), data = bytes.encode(text), sum = crc(data);
    // version 2.0, UTF-8 names, date 1980-01-01
    const common = (at) => [[at, 20, 1], [at + 2, 0x800, 1], [at + 8, 33, 1], [at + 10, sum], [at + 14, data.length], [at + 18, data.length], [at + 22, path.length, 1]];
    parts.push(record(30, [[0, 0x04034b50], ...common(4)]), path, data);
    list.push(record(46, [[0, 0x02014b50], [4, 20, 1], ...common(6), [42, offset]]), path);
    offset += 30 + path.length + data.length;
  }
  const size = list.reduce((sum, part) => sum + part.byteLength, 0), count = list.length / 2;
  const end = record(22, [[0, 0x06054b50], [8, count, 1], [10, count, 1], [12, size], [16, offset]]);
  return new Blob([...parts, ...list, end], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
