import { useEffect, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'

// The camera view of the Scan page and the van driver's drop-off page. It starts when the page opens and stops when the page closes.
// Every code it reads is passed to onCode. If the camera cannot start (for example it was denied),
// it shows a short message and the typed-code box on the page still works.
function ScanCamera({ onCode }) {
  const [cameraError, setCameraError] = useState('')

  useEffect(() => {
    const scanner = new Html5Qrcode('scan-camera')
    const starting = scanner
      .start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, onCode, () => {})
      .catch(() => {
        setCameraError('The camera could not be opened. Type the code instead.')
      })
    return () => {
      // wait for the start to finish before stopping, otherwise there is nothing to stop yet
      starting
        .then(() => scanner.stop())
        .then(() => scanner.clear())
        .catch(() => {})
    }
  }, [onCode])

  return (
    <>
      <div id="scan-camera" className="scan-camera" />
      {cameraError !== '' && <p className="error">{cameraError}</p>}
    </>
  )
}

export default ScanCamera
