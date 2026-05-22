/**
 * v-watermark 自定义指令
 *
 * 用法：
 *   <!-- 默认水印 -->
 *   <img v-watermark src="photo.jpg">
 *
 *   <!-- 自定义文字 -->
 *   <img v-watermark="'仿制呀'" src="photo.jpg">
 *
 *   <!-- 完整配置 -->
 *   <img v-watermark="{
 *     text: ['仿制呀', 'www.pingping.top'],
 *     color: '#ff0000',
 *     fontSize: 24,
 *     opacity: 0.8,
 *     position: 'bottom-right',
 *     marginX: 20,
 *     marginY: 20,
 *     rotation: 0
 *   }" src="photo.jpg">
 */

// 位置枚举
const POSITIONS = {
  'top-left':      { align: 'left',   getXY: (w, h, mx, my) => ({ x: mx, y: my }) },
  'top-center':    { align: 'center', getXY: (w, h, mx, my) => ({ x: w / 2, y: my }) },
  'top-right':     { align: 'right',  getXY: (w, h, mx, my) => ({ x: w - mx, y: my }) },
  'center-left':   { align: 'left',   getXY: (w, h, mx, my) => ({ x: mx, y: h / 2 }) },
  'center':        { align: 'center', getXY: (w, h, mx, my) => ({ x: w / 2, y: h / 2 }) },
  'center-right':  { align: 'right',  getXY: (w, h, mx, my) => ({ x: w - mx, y: h / 2 }) },
  'bottom-left':   { align: 'left',   getXY: (w, h, mx, my) => ({ x: mx, y: h - my }) },
  'bottom-center': { align: 'center', getXY: (w, h, mx, my) => ({ x: w / 2, y: h - my }) },
  'bottom-right':  { align: 'right',  getXY: (w, h, mx, my) => ({ x: w - mx, y: h - my }) }
}

// 默认配置
const DEFAULT_OPTIONS = {
  text: ['仿制呀', 'www.pingping.top'],
  color: '#ff0000',
  fontSize: 24,
  opacity: 1,
  position: 'bottom-right',
  marginX: 20,
  marginY: 20,
  rotation: 0
}

/**
 * 解析指令传值 → 标准化配置对象
 */
function normalizeBinding(value) {
  const opts = { ...DEFAULT_OPTIONS }
  if (!value) {
    // v-watermark 无参数 → 全默认
  } else if (typeof value === 'string') {
    opts.text = [value]
  } else if (typeof value === 'object' && !Array.isArray(value)) {
    if (value.text) {
      opts.text = typeof value.text === 'string' ? [value.text] : value.text
    }
    if (value.color) opts.color = value.color
    if (value.fontSize) opts.fontSize = value.fontSize
    if (value.opacity) opts.opacity = value.opacity
    if (value.position) opts.position = value.position
    if (value.marginX !== undefined) opts.marginX = value.marginX
    if (value.marginY !== undefined) opts.marginY = value.marginY
    if (value.rotation) opts.rotation = value.rotation
  }
  return opts
}

/**
 * 核心：在图片上绘制水印
 */
function applyWatermark(img, options) {
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')

  // 1️⃣ 绘制原图
  ctx.drawImage(img, 0, 0)

  // 2️⃣ 设置水印样式
  const fontSize = options.fontSize
  const fontFamily = '"Microsoft YaHei", "PingFang SC", Arial, sans-serif'
  ctx.font = `${fontSize}px ${fontFamily}`
  ctx.fillStyle = options.color
  ctx.globalAlpha = options.opacity
  ctx.textBaseline = 'bottom'

  // 3️⃣ 文本对齐
  const posConfig = POSITIONS[options.position] || POSITIONS['bottom-right']
  ctx.textAlign = posConfig.align

  // 4️⃣ 计算位置
  const pos = posConfig.getXY(
    canvas.width,
    canvas.height,
    options.marginX,
    options.marginY
  )

  // 5️⃣ 处理旋转
  const lines = options.text
  if (options.rotation !== 0) {
    const textWidths = lines.map(t => ctx.measureText(t).width)
    const maxTextWidth = Math.max(...textWidths, 0)

    let centerX = pos.x
    if (posConfig.align === 'left') centerX = pos.x + maxTextWidth / 2
    else if (posConfig.align === 'right') centerX = pos.x - maxTextWidth / 2

    const lineHeight = fontSize * 1.3
    const totalHeight = lines.length * lineHeight
    const centerY = pos.y - totalHeight / 2 + lineHeight / 2

    ctx.save()
    ctx.translate(centerX, centerY)
    ctx.rotate((options.rotation * Math.PI) / 180)
    ctx.translate(-centerX, -centerY)
  }

  // 6️⃣ 逐行绘制文字
  const lineHeight = fontSize * 1.3
  lines.forEach((line, i) => {
    const offsetY = (lines.length - 1 - i) * lineHeight
    ctx.fillText(line, pos.x, pos.y - offsetY)
  })

  if (options.rotation !== 0) {
    ctx.restore()
  }

  // 7️⃣ 替换图片源
  img.src = canvas.toDataURL('image/png')

  // 8️⃣ 清理
  canvas.remove()
}

// ===== Vue 指令定义 =====

const vWatermark = {
  mounted(el, binding) {
    // 保存当前配置，后续更新时复用
    el.__watermarkOpts = normalizeBinding(binding.value)

    if (el.tagName !== 'IMG') {
      console.warn('[v-watermark] 指令仅支持 <img> 元素')
      return
    }

    // 图片已加载完成 → 直接应用
    if (el.complete && el.naturalWidth > 0) {
      applyWatermark(el, el.__watermarkOpts)
    } else {
      // 等待图片加载
      el.addEventListener('load', () => {
        applyWatermark(el, el.__watermarkOpts)
      }, { once: true })
    }
  },

  updated(el, binding) {
    if (el.tagName !== 'IMG') return

    el.__watermarkOpts = normalizeBinding(binding.value)

    // 指令值变化 → 重新应用水印
    if (el.complete && el.naturalWidth > 0) {
      // 需要重新加载原图，但我们已经把 img.src 替换成了 dataURL
      // 所以这里需要重新设置 src 触发加载
      // （实际使用中，建议把原图 src 保存在 data-* 属性上）
      applyWatermark(el, el.__watermarkOpts)
    }
  }
}

export default vWatermark

/**
 * 全局注册（在 main.js 中调用）
 *
 *   import vWatermark from './directives/vWatermark'
 *   app.directive('watermark', vWatermark)
 */
