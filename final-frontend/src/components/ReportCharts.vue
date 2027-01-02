<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { chartConfig, charts } from '../services/reportCharts.js'
import { loadReportChart } from '../services/loadReportChart.js'

const props = defineProps({ report: { type: Object, required: true } })
const grid = ref(null)
const status = ref('loading')
let disposed = false
let instances = []

function destroyCharts() {
  for (const chart of instances) chart.destroy()
  instances = []
}

async function renderCharts() {
  status.value = 'loading'
  const canvases = Array.from(grid.value.querySelectorAll('canvas'))
  let Chart
  try {
    Chart = await loadReportChart()
    if (disposed) return
    status.value = 'ready'
    await nextTick()
    if (disposed) return
    for (const [index, canvas] of canvases.entries()) {
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas is unavailable')
      instances.push(new Chart(context, chartConfig(props.report, charts[index])))
    }
  } catch {
    if (disposed) return
    // A constructor can register an instance before it throws.
    if (Chart) instances = canvases.map(canvas => Chart.getChart(canvas)).filter(Boolean)
    destroyCharts()
    status.value = 'failed'
  }
}

onMounted(renderCharts)
onBeforeUnmount(() => {
  disposed = true
  destroyCharts()
})
</script>

<template>
  <section class="report-charts" aria-labelledby="report-charts-title">
    <h2 id="report-charts-title">Biểu đồ theo tháng</h2>
    <p v-if="status === 'loading'" role="status">Đang tải biểu đồ…</p>
    <div v-else-if="status === 'failed'" class="banner banner--error" role="alert">
      Không thể hiển thị biểu đồ.
      <button type="button" @click="renderCharts">Thử lại biểu đồ</button>
    </div>
    <div ref="grid" v-show="status === 'ready'" class="chart-grid">
      <article v-for="(chart, index) in charts" :key="chart.title" class="panel chart-panel">
        <h3 :id="'report-chart-' + index">{{ chart.title }}</h3>
        <div class="chart-frame">
          <canvas role="img" :aria-labelledby="'report-chart-' + index"></canvas>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.report-charts { margin-top: 22px; }
.chart-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.chart-panel { padding: 16px; }
h2 { margin-bottom: 12px; }
h3 { font-size: 1rem; margin-bottom: 10px; }
.chart-frame { position: relative; min-width: 0; height: clamp(220px, 26vw, 285px); overflow: hidden; }
canvas { max-inline-size: 100%; }
@media (max-width: 900px) {
  .chart-grid { grid-template-columns: 1fr; }
}
</style>
