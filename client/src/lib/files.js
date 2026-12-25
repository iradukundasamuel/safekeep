// Only these types are previewed, so an uploaded web page can never run inside the app.
export const TYPES = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  avif: 'image/avif',
  txt: 'text/plain',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  mov: 'video/quicktime',
};

// Code is always shown as plain text, so it is never executed.
export const CODE =
  'js jsx ts tsx mjs cjs json css scss html htm xml svg md csv log yml yaml ini toml py java c h cpp hpp cs php rb go rs swift kt dart sql sh bat ps1 r vue'.split(
    ' ',
  );

export const typeOf = (name, explicit) => {
  if (explicit) return explicit;
  const ext = String(name || '').split('.').pop().toLowerCase();
  if (ext === 'docx') return 'word';
  if (CODE.includes(ext)) return 'text/plain';
  return TYPES[ext];
};

export const kindOf = type => {
  if (!type) return 'other';
  if (type === 'word') return 'word';
  if (type === 'application/pdf') return 'pdf';
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('text/')) return 'text';
  return 'other';
};

export const ICONS = {
  pdf: 'file-pdf',
  image: 'file-image',
  video: 'file-video',
  text: 'file-code',
  word: 'file-lines',
  other: 'file',
};

export const LABELS = {
  pdf: 'PDF',
  image: 'Image',
  video: 'Video',
  text: 'Text',
  word: 'Word',
  other: 'File',
};

export const LIMIT = 5 * 1024 * 1024; // the server enforces the same limit

// Makes photos smaller before upload; other files are sent exactly as they are.
export async function shrink(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
    const canvas = Object.assign(document.createElement('canvas'), {
      width: Math.round(image.width * scale),
      height: Math.round(image.height * scale),
    });
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const outputType = file.type === 'image/png' ? 'image/webp' : file.type;
    const blob = await new Promise(done => canvas.toBlob(done, outputType, 0.82));
    if (!blob || blob.size >= file.size) return file;
    const extension = outputType === 'image/webp' ? '.webp' : '';
    const name = extension ? file.name.replace(/\.[^.]+$/, '') + extension : file.name;
    return new File([blob], name, { type: blob.type });
  } catch {
    return file;
  }
}
