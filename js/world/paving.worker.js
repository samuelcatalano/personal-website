import { makePavingPixels } from './paving-pixels.js';
const pixels = makePavingPixels();
postMessage(pixels, [pixels.buffer]);
