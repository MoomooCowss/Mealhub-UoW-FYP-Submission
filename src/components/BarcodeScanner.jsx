import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode'

// The barcode formats only (not QR codes): the product barcodes, and the ones shops print on their own labels
const barcodeFormats = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.ITF,
]

// The part of the camera picture that is read, worked out from the size of the picture: a wide box (85% of the width and
// 45% of the height), because a barcode is wide and thin. It is never smaller than 200 x 100 px, and never bigger than the picture.
function getReadingBox(viewfinderWidth, viewfinderHeight) {
  const width = Math.min(viewfinderWidth, Math.max(200, Math.floor(viewfinderWidth * 0.85)))
  const height = Math.min(viewfinderHeight, Math.max(100, Math.floor(viewfinderHeight * 0.45)))
  return { width: width, height: height }
}

// What is asked of the camera: the back camera, a sharp picture (up to 1920 x 1080), and continuous focus where the phone
// supports it (a phone that does not support it ignores that line)
const videoConstraints = {
  facingMode: 'environment',
  width: { ideal: 1920 },
  height: { ideal: 1080 },
  advanced: [{ focusMode: 'continuous' }],
}

// The camera view for scanning a product barcode, with a Cancel button.
// It starts when it appears and stops when the first code is read, or when it is closed.
// Under it, "Take a photo of the barcode instead" reads a still photo: on a phone whose browser has no BarcodeDetector the
// live reader is slow, and a close photo is often read at once. The photo option is there when the camera does not start too.
// onCode gets the number that was read. onCancel closes the scanner.
function BarcodeScanner({ onCode, onCancel }) {
  const [cameraError, setCameraError] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [readingPhoto, setReadingPhoto] = useState(false)
  // the live scanner and the promise of its start, kept so the photo reading can stop the camera first
  const liveScanner = useRef(null)
  const liveStarting = useRef(null)
  const photoInput = useRef(null)

  useEffect(() => {
    // the browser's own BarcodeDetector is used where it exists, otherwise the library's reader
    const scanner = new Html5Qrcode('barcode-camera', {
      formatsToSupport: barcodeFormats,
      experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      verbose: false,
    })
    // the camera can read the same code a few times before it has stopped, so only the first counts
    let codeRead = false
    function handleCode(code) {
      if (!codeRead) {
        codeRead = true
        onCode(code)
      }
    }
    liveScanner.current = scanner
    const starting = scanner
      .start({ facingMode: 'environment' }, { fps: 10, qrbox: getReadingBox, videoConstraints: videoConstraints }, handleCode, () => {})
      .catch(() => {
        setCameraError('Camera not available. Take a photo of the barcode instead, or type the number.')
      })
    liveStarting.current = starting
    return () => {
      // wait for the start to finish before stopping, otherwise there is nothing to stop yet
      starting
        .then(() => scanner.stop())
        .then(() => scanner.clear())
        .catch(() => {})
    }
    // started once: the scanner must not restart when the page draws again
  }, [])

  // Stops the live camera and waits until it has stopped (the library cannot read a photo while the camera runs).
  // Does nothing if the camera never started.
  async function stopLiveCamera() {
    try {
      await liveStarting.current
      await liveScanner.current.stop()
      liveScanner.current.clear()
    } catch (problem) {
      // it was not running, so there is nothing to stop
    }
  }

  // A photo of the barcode was taken: the camera is stopped and the photo is read with the same barcode formats.
  // A code gives onCode, like the live scan; anything else gives the sentence under the photo link.
  async function handlePhoto(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) {
      return
    }
    setReadingPhoto(true)
    setPhotoError('')
    await stopLiveCamera()
    // a reader on a hidden element, only for this photo
    const reader = new Html5Qrcode('barcode-photo-reader', { formatsToSupport: barcodeFormats, verbose: false })
    try {
      const code = await reader.scanFile(file, false)
      setReadingPhoto(false)
      onCode(code)
    } catch (problem) {
      setReadingPhoto(false)
      setPhotoError("Couldn't read a barcode in that photo. Try again closer, or type the number below.")
    }
    try {
      reader.clear()
    } catch (problem) {
      // nothing to clear
    }
  }

  return (
    <>
      <div id="barcode-camera" className="scan-camera" />
      <div id="barcode-photo-reader" hidden />
      <input ref={photoInput} type="file" accept="image/*" capture="environment" hidden onChange={handlePhoto} />
      {cameraError !== '' && <p className="error">{cameraError}</p>}
      <div className="scan-photo-link">
        <button type="button" className="link-button" onClick={() => photoInput.current.click()} disabled={readingPhoto}>
          Take a photo of the barcode instead
        </button>
      </div>
      {readingPhoto && <p className="muted">Reading the photo…</p>}
      {photoError !== '' && <p className="error">{photoError}</p>}
      <div className="button-pair">
        <button type="button" className="small-button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </>
  )
}

export default BarcodeScanner
