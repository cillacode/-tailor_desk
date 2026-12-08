import { waPhone } from './format'

/**
 * Load a part of the app on demand. After an update, a phone still running the old
 * version asks for files that no longer exist: reload once to get the new version.
 */
export async function loadPart<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load()
  } catch (e) {
    if (reloadForUpdate()) throw new Error('Tailor Desk was updated. Reloading, then please try again.')
    throw e
  }
}

/** Reload at most once a minute, so a real network problem can't cause a reload loop. */
export function reloadForUpdate() {
  try {
    const last = Number(sessionStorage.getItem('td-update-reload') || 0)
    if (Date.now() - last < 60_000) return false
    sessionStorage.setItem('td-update-reload', String(Date.now()))
  } catch {
    // storage blocked: still reload once
  }
  window.location.reload()
  return true
}

/** Draw the invoice element onto a canvas (2× for sharp text on phones). */
async function renderCanvas(node: HTMLElement) {
  const { toCanvas } = await loadPart(() => import('html-to-image'))
  return toCanvas(node, { pixelRatio: 2, backgroundColor: '#ffffff', cacheBust: true })
}

/** Build the invoice as a PDF or image File, ready to share. Kept small for mobile data. */
export async function makeInvoiceFile(node: HTMLElement, kind: 'pdf' | 'image', baseName: string) {
  const canvas = await renderCanvas(node)
  if (kind === 'image') {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9))
    if (!blob) throw new Error('Could not create the invoice image')
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' })
  }
  // A4 width; the page is as tall as the invoice so nothing is cut off
  const w = 210
  const imgH = (canvas.height / canvas.width) * w
  const { jsPDF } = await loadPart(() => import('jspdf'))
  const pdf = new jsPDF({ unit: 'mm', format: [w, Math.max(297, imgH)], compress: true })
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, w, imgH)
  return new File([pdf.output('blob')], `${baseName}.pdf`, { type: 'application/pdf' })
}

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export type ShareResult = 'shared' | 'opened-whatsapp' | 'cancelled'

/**
 * Phone: opens the share sheet with the file (pick WhatsApp → the client).
 * Laptop / browsers without file sharing: downloads the file and opens
 * WhatsApp with the message ready, so the tailor attaches the file.
 */
export async function sendViaWhatsApp(file: File, text: string, phone: string): Promise<ShareResult> {
  try {
    await navigator.clipboard?.writeText(text)
  } catch {
    /* clipboard is a nice-to-have */
  }
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
      // fall through to the WhatsApp link
    }
  }
  downloadFile(file)
  const digits = waPhone(phone)
  const url = `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
  window.open(url, '_blank', 'noopener')
  return 'opened-whatsapp'
}

/** Text-only WhatsApp message (e.g. "your order is ready"). */
export function openWhatsAppText(phone: string, text: string) {
  window.open(`https://wa.me/${waPhone(phone)}?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
}
