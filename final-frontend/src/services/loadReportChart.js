import source from '../assets/chartjs/chart.umd.js?url&no-inline'

let pending
const available = () => window.Chart?.version === '4.4.1'

export function loadReportChart() {
  if (available()) return Promise.resolve(window.Chart)
  if (!pending) {
    pending = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      const finish = () => {
        clearTimeout(timeout)
        script.remove()
        if (available()) resolve(window.Chart)
        else reject(new Error('Chart.js is unavailable'))
      }
      const timeout = setTimeout(finish, 10000)
      script.onload = finish
      script.onerror = finish
      script.src = source
      document.head.append(script)
    }).finally(() => { pending = undefined })
  }
  return pending
}
