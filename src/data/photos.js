// Helpers that shrink a photo the Food Partner picked. They use the browser's canvas, so unlike rules.js
// they cannot be tested without a browser. The sizes come from getPhotoSize in rules.js.

import { getContrastRange, getLabelSize, getOtsuThreshold, getPhotoSize } from './rules'

// The longest side of a Listing photo, in pixels
const LISTING_PHOTO_SIZE = 800

// The longest side of a Label photo when the OCR reads it, in pixels. A smaller photo is made bigger so the text is large enough.
const LABEL_PHOTO_SIZE = 1800

// A Label photo is never made more than this many times bigger (a tiny photo only gets blurry if it is stretched more)
const LABEL_MAX_SCALE = 3

// Opens a picked photo file as an image. Rejects when the file is not a picture.
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const address = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(address)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(address)
      reject(new Error('Not a photo'))
    }
    image.src = address
  })
}

// Draws the image on a new canvas, scaled down to at most maxSize on its longest side
function drawImage(image, maxSize) {
  const size = getPhotoSize(image.naturalWidth, image.naturalHeight, maxSize)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  return { canvas: canvas, context: context, size: size }
}

// Shrinks an already opened image to 800 px and a JPEG at quality 0.7. Returns it as a data URL (about 100 KB).
function shrinkImage(image) {
  const drawing = drawImage(image, LISTING_PHOTO_SIZE)
  drawing.context.drawImage(image, 0, 0, drawing.size.width, drawing.size.height)
  return drawing.canvas.toDataURL('image/jpeg', 0.7)
}

// Shrinks a Listing photo to 800 px and a JPEG at quality 0.7. Returns it as a data URL (about 100 KB),
// small enough to be saved in the Listing document.
export async function shrinkListingPhoto(file) {
  const image = await loadImage(file)
  return shrinkImage(image)
}

// Counts how many pixels have each grey (0 to 255) in the red channel of a greyscale picture
function makeHistogram(pixels) {
  const histogram = new Array(256).fill(0)
  for (let i = 0; i < pixels.data.length; i += 4) {
    histogram[Math.round(pixels.data[i])] += 1
  }
  return histogram
}

// Makes a new canvas of the same size, drawn from the grey values in pixels
function makeCanvasFrom(width, height, pixels) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').putImageData(pixels, 0, 0)
  return canvas
}

// Makes a copy of a greyscale picture in pure black and white: pixels at or below the threshold become black, the rest white.
// With invert true it is the other way round (for light text on a dark label). The original stays as it is.
function makeBlackAndWhite(pixels, threshold, invert) {
  const copy = new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height)
  for (let i = 0; i < copy.data.length; i += 4) {
    let value = copy.data[i] > threshold ? 255 : 0
    if (invert) {
      value = 255 - value
    }
    copy.data[i] = value
    copy.data[i + 1] = value
    copy.data[i + 2] = value
  }
  return copy
}

// Gets a Label photo ready for the date check. It gives:
//   photo: a small JPEG data URL (like a Listing photo), which is only saved when the Listing is flagged
//   getCanvas(pass): the picture the OCR reads, for the pass 'grey' (greyscale, contrast stretched), 'blackwhite' (black and white)
//   or 'inverted' (black and white, swapped, for light text on a dark label)
// The big picture is made once and the black and white versions only when asked for. Nothing is uploaded here.
export async function prepareLabelPhoto(file) {
  const image = await loadImage(file)
  const photo = shrinkImage(image)

  // draw the photo at about 1800 px on its longest side (bigger when it was small)
  const size = getLabelSize(image.naturalWidth, image.naturalHeight, LABEL_PHOTO_SIZE, LABEL_MAX_SCALE)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0, size.width, size.height)

  // greyscale: every pixel gets the average of its red, green and blue
  const pixels = context.getImageData(0, 0, size.width, size.height)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grey = (pixels.data[i] + pixels.data[i + 1] + pixels.data[i + 2]) / 3
    pixels.data[i] = grey
    pixels.data[i + 1] = grey
    pixels.data[i + 2] = grey
  }

  // stretch the contrast: the darkest grey that is really there becomes black and the lightest becomes white
  const range = getContrastRange(makeHistogram(pixels))
  const spread = range.high - range.low
  for (let i = 0; i < pixels.data.length; i += 4) {
    let stretched = ((pixels.data[i] - range.low) / spread) * 255
    stretched = Math.max(0, Math.min(255, stretched))
    pixels.data[i] = stretched
    pixels.data[i + 1] = stretched
    pixels.data[i + 2] = stretched
  }
  const threshold = getOtsuThreshold(makeHistogram(pixels))

  function getCanvas(pass) {
    if (pass === 'blackwhite') {
      return makeCanvasFrom(size.width, size.height, makeBlackAndWhite(pixels, threshold, false))
    }
    if (pass === 'inverted') {
      return makeCanvasFrom(size.width, size.height, makeBlackAndWhite(pixels, threshold, true))
    }
    return makeCanvasFrom(size.width, size.height, pixels)
  }
  return { photo: photo, getCanvas: getCanvas }
}
