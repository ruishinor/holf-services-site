export const MEDIA_PRESENTATIONS = Object.freeze([
  'natural',
  'contain',
  'crop'
]);

export const MEDIA_IMAGE_CONTEXTS = Object.freeze([
  'card',
  'detail'
]);

export const MEDIA_FOCAL_POINTS = Object.freeze([
  '0% 0%',
  '50% 0%',
  '100% 0%',
  '0% 50%',
  '35% 50%',
  '50% 35%',
  '50% 42%',
  '50% 50%',
  '50% 65%',
  '65% 50%',
  '100% 50%',
  '0% 100%',
  '50% 100%',
  '100% 100%'
]);

export function isMediaFocalPoint(value) {
  return typeof value === 'string' && MEDIA_FOCAL_POINTS.includes(value);
}
