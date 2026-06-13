// Allow cross-origin requests (e.g. from the Capacitor barcode-scanner app,
// which runs under a localhost/capacitor:// origin) and answer the CORS
// preflight so the browser actually sends the POST.
export default defineEventHandler((event) => {
  setHeader(event, 'Access-Control-Allow-Origin', '*')
  setHeader(event, 'Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  setHeader(event, 'Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization')
  setHeader(event, 'Access-Control-Max-Age', '86400')

  if (event.method === 'OPTIONS') {
    setResponseStatus(event, 204)
    return ''
  }
})
