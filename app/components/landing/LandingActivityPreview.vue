<script setup lang="ts">
import { ArrowUpRight, Bike, Footprints, Waves } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
const sports = [
  { name: 'Running', icon: Footprints, distance: '142.6', time: '14h 28m', sessions: 18, values: [24, 32, 38, 48.6], color: '#fc783f', unit: 'km' },
  { name: 'Cycling', icon: Bike, distance: '386.4', time: '16h 12m', sessions: 9, values: [72, 104, 86, 124.4], color: '#6ed4cb', unit: 'km' },
  { name: 'Swimming', icon: Waves, distance: '12.8', time: '5h 20m', sessions: 8, values: [2.4, 3.2, 3, 4.2], color: '#a6b7f5', unit: 'km' },
];
const selected = ref(0);
const current = computed(() => sports[selected.value]!);
const chartId = useId();
const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
</script>

<template>
  <div class="product-preview">
    <div class="preview-toolbar">
      <div class="preview-brand"><img src="/logo.png?v=2" alt="" width="26" height="26"><span>Activity overview</span></div>
      <span class="sample-tag">Interactive preview · Sample data</span>
    </div>
    <div class="preview-body">
      <div class="preview-heading"><div><span class="mini-label">THE BIGGER PICTURE</span><h3>Your effort, in perspective.</h3></div><span class="period-tag">4 weeks</span></div>
      <div class="sport-switch" role="group" aria-label="Preview sport">
        <Button v-for="(sport, index) in sports" :key="sport.name" variant="ghost" size="sm" :aria-pressed="selected === index" @click="selected = index"><component :is="sport.icon" aria-hidden="true" />{{ sport.name }}</Button>
      </div>
      <div class="preview-metrics" aria-live="polite" aria-atomic="true">
        <div><span>Total distance</span><strong>{{ current.distance }}<small> {{ current.unit }}</small></strong></div>
        <div><span>Moving time</span><strong>{{ current.time }}</strong></div>
        <div><span>Activities</span><strong>{{ current.sessions }}<small> sessions</small></strong></div>
      </div>
      <div class="preview-chart-heading"><span>Weekly distance</span><span class="chart-key"><i :style="{ background: current.color }" />{{ current.name }}</span></div>
      <svg class="distance-chart" viewBox="0 0 680 215" role="img" :aria-labelledby="chartId">
        <title :id="chartId">{{ current.name }} weekly distance: {{ current.values.map((v, i) => `${weeks[i]}: ${v} ${current.unit}`).join(', ') }}.</title>
        <g stroke="#ffffff12" stroke-dasharray="4 6"><path d="M45 25H665M45 65H665M45 105H665M45 145H665M45 185H665" /></g>
        <g fill="#81929f" font-size="11" font-family="inherit"><text x="0" y="30">{{ Math.ceil(Math.max(...current.values) * 1.2) }}</text><text x="0" y="110">{{ Math.ceil(Math.max(...current.values) * .6) }}</text><text x="12" y="190">0</text></g>
        <g v-for="(value, index) in current.values" :key="index">
          <rect :x="89 + index * 153" :y="185 - value / Math.max(...current.values) * 140" width="68" :height="value / Math.max(...current.values) * 140" rx="5" :fill="current.color" :opacity="index === 3 ? 1 : .35 + index * .13" />
          <text :x="123 + index * 153" :y="175 - value / Math.max(...current.values) * 140" text-anchor="middle" fill="#e5ebee" font-size="12" font-family="inherit">{{ value }}</text>
          <text :x="123 + index * 153" y="210" text-anchor="middle" fill="#81929f" font-size="11" font-family="inherit">{{ weeks[index] }}</text>
        </g>
      </svg>
      <div class="preview-bottom"><span><span class="status-dot" />A little consistency. A lot of possibility.</span><ArrowUpRight :size="17" aria-hidden="true" /></div>
    </div>
  </div>
</template>
