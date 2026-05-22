import { createApp } from 'vue'
import App from './App.vue'
import './styles/base.css'
import vWatermark from './directives/vWatermark.js'

const app = createApp(App)
app.directive('watermark', vWatermark)
app.mount('#app')
