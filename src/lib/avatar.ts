export const AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function validateAvatar(file: File) {
  if (!AVATAR_MIME_TYPES.includes(file.type)) {
    throw new Error('Use JPG, PNG, WebP, or GIF.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Image must be 2 MB or smaller.');
  }
}
