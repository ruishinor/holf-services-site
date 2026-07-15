import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { imageSize } from 'image-size';

const slots = {
  'project-card': 16 / 10,
  'article-card': 4 / 3,
  'community-card': 4 / 3,
  hero: null,
  detail: null,
  natural: null
};

const [, , fileArg, slotArg = 'natural'] = process.argv;
if (!fileArg) {
  console.error('Usage: npm run media:advise -- <image-path> [project-card|article-card|community-card|hero|detail]');
  process.exit(2);
}
if (!(slotArg in slots)) {
  console.error(`Unknown slot: ${slotArg}`);
  process.exit(2);
}

const file = resolve(fileArg);
const dimensions = imageSize(await readFile(file));
if (!dimensions.width || !dimensions.height) throw new Error(`Could not read image dimensions: ${file}`);
const sourceRatio = dimensions.width / dimensions.height;
const targetRatio = slots[slotArg];
console.log(`Image: ${file}`);
console.log(`Dimensions: ${dimensions.width}x${dimensions.height}`);
console.log(`Aspect ratio: ${sourceRatio.toFixed(3)}`);
console.log(`Slot: ${slotArg}${targetRatio ? ` (${targetRatio.toFixed(3)})` : ' (natural ratio)'}`);

if (!targetRatio) {
  console.log('Recommendation: natural. The complete image will be shown without cropping.');
  process.exit(0);
}

const mismatch = Math.abs(sourceRatio - targetRatio) / targetRatio;
if (mismatch <= 0.08) {
  console.log('Recommendation: contain or natural. The image is close to the slot ratio and does not need a crop.');
  process.exit(0);
}

console.warn('The source and slot ratios differ materially. Automatic cropping is prohibited.');
console.warn('Use contain to show the complete image with neutral space, or create a separately reviewed crop file.');
if (!input.isTTY) process.exit(0);

const rl = createInterface({ input, output });
try {
  const answer = (await rl.question('Choose [C]ontain, [N]atural, or [R]eview a separate crop: ')).trim().toLowerCase();
  if (answer.startsWith('r')) {
    console.log('Create a separate derivative, preserve the original, register the derivative in media.json, and set presentation to crop with an explicit focalPoint.');
  } else if (answer.startsWith('n')) {
    console.log('Use presentation: natural. Card height may vary, but the image remains complete.');
  } else {
    console.log('Use presentation: contain. The card stays aligned and the complete image remains visible.');
  }
} finally {
  rl.close();
}
