# 第 2 章：封装为自定义指令 `v-watermark`

## 业务场景

第 1 章我们做了一个完整的图片水印工具，有上传、预览、下载，功能很全。但问题来了：**如果我在另一个项目里，只是想给某些图片简单加个水印，难道要把整个 WatermarkTool 搬过去吗？**

当然不用。Vue 提供了一个优雅的解决方案——**自定义指令**。

你应该对 `v-model`、`v-show`、`v-if` 这些内置指令不陌生吧？把水印功能封装成一个 `v-watermark` 指令，就能在任何 Vue 3 项目里像这样用了：

```vue
<img v-watermark="'仿制呀'" src="photo.jpg">
```

就这么简单！比复制粘贴一整个组件库优雅多了。

**传统方式 vs `v-watermark` 指令**：

| 方式 | 优点 | 缺点 |
|-----|------|------|
| 搬整个组件 | 功能全、有 UI | 代码冗余、侵入性强 |
| 复制 useWatermark.js | 逻辑复用 | 每个组件都要写一遍初始化代码 |
| `v-watermark` 指令 | 一行代码搞定、干净优雅 | 只适用于 `<img>` 标签，无 UI |

**核心流程**：

```
1️⃣ 创建指令 → 2️⃣ 注册到全局/局部 → 3️⃣ 在模板中使用 → 4️⃣ 图片自动加上水印
```

- **为什么这个流程有效？**  
  指令一旦注册，Vue 会在对应元素挂载时自动执行我们定义的逻辑——不需要手动调用，不需要写初始化代码，这是自定义指令最大的优势。

---

### 2.1 什么是自定义指令？

Vue 的自定义指令，本质上是一个**操作 DOM 的钩子函数集合**。

举个最经典的例子——`v-focus`：

```js
// 注册一个让输入框自动获得焦点的指令
app.directive('focus', {
  mounted(el) {
    el.focus()  // 元素挂载后自动聚焦
  }
})
```

```vue
<input v-focus>  <!-- 页面加载完输入框就自动获得焦点 -->
```

看到没有？指令就像给 DOM 元素下达一个"命令"——"你，给我聚焦！"、"你，给我加水印！"。这也是为什么咱们这节课叫"自定义命令"。

**自定义指令的生命周期钩子**：

| 钩子 | 触发时机 | 类比 |
|------|---------|------|
| `created` | 指令绑定到元素 | 接到命令 |
| `mounted` | 元素挂载到 DOM | 士兵就位 |
| `updated` | 指令所在组件更新 | 命令变了 |
| `unmounted` | 元素从 DOM 移除 | 任务取消 |

对于水印功能，我们最关心的是 `mounted`（图片出现 → 加水印）和 `updated`（参数变化 → 重新加）。

---

### 2.2 设计 v-watermark 指令

#### 想要什么效果？

先定个目标——我们希望 `v-watermark` 用起来像这样：

```vue
<!-- 用法一：啥也不传，用默认水印 -->
<img v-watermark src="photo.jpg">

<!-- 用法二：传个字符串，作为水印文字 -->
<img v-watermark="'仿制呀'" src="photo.jpg">

<!-- 用法三：传配置对象，定制水印样式 -->
<img v-watermark="{
  text: ['仿制呀', 'www.pingping.top'],
  color: '#ff0000',
  fontSize: 24,
  opacity: 0.8,
  position: 'bottom-right'
}" src="photo.jpg">
```

> 💡 **为什么设计成三种用法？**  
> 最简单的场景只需一行文字，传字符串就够了；复杂场景需要调颜色、位置，传对象才够灵活。设计 API 时记住一句话：**简单场景要简单，复杂场景要可能**。

#### 处理不同的传值方式

指令收到值之后，需要统一转成内部配置对象：

```js
// 标准化：不管外面怎么传，里面统一用对象处理
function normalizeBinding(value) {
  const opts = { ...DEFAULT_OPTIONS }

  if (!value) {
    // 情况一：v-watermark 无参数 → 全部默认
  } else if (typeof value === 'string') {
    // 情况二：传字符串 → 作为第一行文字
    opts.text = [value]
  } else if (typeof value === 'object') {
    // 情况三：传对象 → 合并配置
    if (value.text) {
      opts.text = typeof value.text === 'string' ? [value.text] : value.text
    }
    if (value.color) opts.color = value.color
    if (value.fontSize) opts.fontSize = value.fontSize
    // ... 其他参数同理
  }

  return opts
}
```

- **为什么要分三种情况？**  
  用 `v-watermark="'仿制呀'"` 比 `v-watermark="{ text: ['仿制呀'] }"` 简洁得多。Vue 的 `v-text`、`v-html` 也是这么设计的——传字符串就对了。

---

### 2.3 核心实现：指令钩子

#### 监听图片加载

指令的工作对象是 `<img>` 标签，但图片加载是**异步**的。你不能在 `mounted` 里直接操作图片——那时候图片可能还没下载完呢。

```js
// vWatermark.js - mounted 钩子
mounted(el, binding) {
  // 保存配置，后续更新时复用
  el.__watermarkOpts = normalizeBinding(binding.value)

  if (el.tagName !== 'IMG') {
    console.warn('[v-watermark] 指令仅支持 <img> 元素')
    return
  }

  if (el.complete && el.naturalWidth > 0) {
    // ✅ 图片已经加载完成（比如从缓存读取）
    applyWatermark(el, el.__watermarkOpts)
  } else {
    // ⏳ 图片还没加载完 → 等 load 事件
    el.addEventListener('load', () => {
      applyWatermark(el, el.__watermarkOpts)
    }, { once: true })
  }
}
```

- **为什么检查 `el.complete`？**  
  如果图片是从浏览器缓存加载的，`load` 事件可能已经触发过了，你等半天也等不到。`complete` 属性告诉你"这张图已经加载完毕"，这时候直接上手就行。

- **为什么用 `{ once: true }`？**  
  确保事件回调只执行一次，处理完自动销毁监听器，避免内存泄漏。

#### Canvas 绘制水印

水印的核心逻辑和第 1 章一样，还是 Canvas 画图三步走：

```js
function applyWatermark(img, options) {
  // 1️⃣ 创建画板（尺寸 = 图片尺寸）
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')

  // 2️⃣ 贴上原图
  ctx.drawImage(img, 0, 0)

  // 3️⃣ 设置水印参数
  ctx.font = `24px "Microsoft YaHei", sans-serif`
  ctx.fillStyle = options.color       // 文字颜色
  ctx.globalAlpha = options.opacity   // 透明度
  ctx.textBaseline = 'bottom'

  // 4️⃣ 计算位置
  const pos = calculatePosition(options, canvas)

  // 5️⃣ 写文字
  options.text.forEach((line, i) => {
    ctx.fillText(line, pos.x, pos.y - i * 30)
  })

  // 6️⃣ 替换图片
  img.src = canvas.toDataURL('image/png')
}
```

- **为什么不用 `<canvas>` 元素，而是用 `document.createElement('canvas')`？**  
  这个 canvas 是"离屏 canvas"——它存在于内存中，不会显示在页面上。画完之后把结果导出成 dataURL，然后直接替换 `img.src`，用户完全感知不到 canvas 的存在。

#### 9 宫格位置计算

第 1 章我们画过这个图，现在把它封装成数据结构，代码更整洁：

```js
// 9 宫格位置配置：文字对齐方式 + 坐标计算函数
const POSITIONS = {
  'top-left':      { align: 'left',   getXY: (w, h, mx, my) => ({ x: mx,    y: my }) },
  'top-center':    { align: 'center', getXY: (w, h, mx, my) => ({ x: w / 2, y: my }) },
  'top-right':     { align: 'right',  getXY: (w, h, mx, my) => ({ x: w - mx, y: my }) },
  'center-left':   { align: 'left',   getXY: (w, h, mx, my) => ({ x: mx,    y: h / 2 }) },
  'center':        { align: 'center', getXY: (w, h, mx, my) => ({ x: w / 2, y: h / 2 }) },
  'center-right':  { align: 'right',  getXY: (w, h, mx, my) => ({ x: w - mx, y: h / 2 }) },
  'bottom-left':   { align: 'left',   getXY: (w, h, mx, my) => ({ x: mx,    y: h - my }) },
  'bottom-center': { align: 'center', getXY: (w, h, mx, my) => ({ x: w / 2, y: h - my }) },
  'bottom-right':  { align: 'right',  getXY: (w, h, mx, my) => ({ x: w - mx, y: h - my }) }
}
```

- **为什么把位置信息写成配置对象而不是 if/else？**  
  你会发现每个位置的区别其实就是"坐标怎么算"和"文字怎么对齐"。提取成配置对象后，查表比写一长串 `if/else` 清晰得多，而且想加新位置加一条就行。

每个位置配置两个信息：
- **`align`**：文字对齐方式（`left` / `center` / `right`），决定 `ctx.textAlign`
- **`getXY`**：根据画布宽高和边距，计算坐标

这样一来，添加一个新位置只需要在 `POSITIONS` 里加一行：

```js
// 自定义位置：直接写坐标计算逻辑就行
'wherever-i-want': { align: 'left', getXY: (w, h, mx, my) => ({ x: 666, y: 888 }) },
```

---

### 2.4 注册指令

指令写好了，怎么让它生效？有两种注册方式：

#### 全局注册（推荐）

在 `main.js` 中注册一次，所有组件都能用：

```js
// src/main.js
import { createApp } from 'vue'
import App from './App.vue'
import vWatermark from './directives/vWatermark.js'

const app = createApp(App)
app.directive('watermark', vWatermark)   // 👈 注册为全局指令
app.mount('#app')
```

注册后，任何组件的模板里都能用 `v-watermark`：

```vue
<template>
  <div class="gallery">
    <img v-watermark="'仿制呀'" src="work1.jpg">
    <img v-watermark src="work2.jpg">
    <img v-watermark="{ text: '版权所有', color: '#888', opacity: 0.5 }" src="work3.jpg">
  </div>
</template>
```

- **为什么推荐全局注册？**  
  水印功能是一个"全局通用"的能力，不是某个组件的专属功能。全局注册后，新写的组件不需要额外 import，拿来就用。

#### 局部注册

如果只在某个组件里用，也可以局部注册：

```vue
<script setup>
import vWatermark from '../directives/vWatermark.js'
</script>

<template>
  <img v-watermark="'局部使用'" src="photo.jpg">
</template>
```

---

### 2.5 在新项目中使用：三步走

把 `v-watermark` 指令用到新项目里，只需要三步：

#### 第一步：复制指令文件

把 `src/directives/vWatermark.js` 复制到你的项目里，建议放在 `src/directives/` 目录下。

#### 第二步：注册指令

在 `main.js` 中添加注册代码：

```js
// 导入指令
import vWatermark from './directives/vWatermark.js'
// 全局注册，所有组件都能用 v-watermark
app.directive('watermark', vWatermark)
```

- **为什么要用 `app.directive()` 注册？**  
  Vue 的 `app.directive('watermark', vWatermark)` 会告诉 Vue："在所有模板里遇到 `v-watermark` 属性时，调用我定义的逻辑来处理"。注册一次，全局生效。

#### 第三步：在模板中使用

```vue
<template>
  <div>
    <h2>作品展示</h2>
    <img
      v-watermark="{ text: '仿制呀', color: 'red', opacity: 0.6 }"
      src="https://example.com/photo.jpg"
    >
  </div>
</template>
```

搞定。就这三步，没有第四步。

> 💡 **小提示**：如果想在多个项目间共享，可以把 `vWatermark.js` 发布为 npm 包，然后 `npm install` 安装。不过对于学习和内部使用，复制文件是最直接的方式。

---

### 2.6 完整代码一览

把前面讲的拼起来，完整的指令实现也就 100 多行：

```js
/**
 * v-watermark 自定义指令
 */

const POSITIONS = {
  'top-left':      { align: 'left',   getXY: (w, h, mx, my) => ({ x: mx,    y: my }) },
  'top-center':    { align: 'center', getXY: (w, h, mx, my) => ({ x: w / 2, y: my }) },
  'top-right':     { align: 'right',  getXY: (w, h, mx, my) => ({ x: w - mx, y: my }) },
  'center-left':   { align: 'left',   getXY: (w, h, mx, my) => ({ x: mx,    y: h / 2 }) },
  'center':        { align: 'center', getXY: (w, h, mx, my) => ({ x: w / 2, y: h / 2 }) },
  'center-right':  { align: 'right',  getXY: (w, h, mx, my) => ({ x: w - mx, y: h / 2 }) },
  'bottom-left':   { align: 'left',   getXY: (w, h, mx, my) => ({ x: mx,    y: h - my }) },
  'bottom-center': { align: 'center', getXY: (w, h, mx, my) => ({ x: w / 2, y: h - my }) },
  'bottom-right':  { align: 'right',  getXY: (w, h, mx, my) => ({ x: w - mx, y: h - my }) }
}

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

function normalizeBinding(value) {
  const opts = { ...DEFAULT_OPTIONS }
  if (!value) {
    // 啥也不传 → 全默认
  } else if (typeof value === 'string') {
    opts.text = [value]
  } else if (typeof value === 'object') {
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

function applyWatermark(img, options) {
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')

  // 绘制原图
  ctx.drawImage(img, 0, 0)

  // 设置水印样式
  const fontSize = options.fontSize
  ctx.font = `${fontSize}px "Microsoft YaHei", "PingFang SC", Arial, sans-serif`
  ctx.fillStyle = options.color
  ctx.globalAlpha = options.opacity
  ctx.textBaseline = 'bottom'

  // 位置和对齐
  const posConfig = POSITIONS[options.position] || POSITIONS['bottom-right']
  ctx.textAlign = posConfig.align
  const pos = posConfig.getXY(canvas.width, canvas.height, options.marginX, options.marginY)

  // 处理旋转
  if (options.rotation !== 0) {
    const textWidths = options.text.map(t => ctx.measureText(t).width)
    const maxW = Math.max(...textWidths, 0)
    let cx = pos.x
    if (posConfig.align === 'left')   cx = pos.x + maxW / 2
    if (posConfig.align === 'right')  cx = pos.x - maxW / 2
    const cy = pos.y - (options.text.length * fontSize * 1.3) / 2 + (fontSize * 1.3) / 2
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate((options.rotation * Math.PI) / 180)
    ctx.translate(-cx, -cy)
  }

  // 逐行绘制文字
  const lineHeight = fontSize * 1.3
  options.text.forEach((line, i) => {
    ctx.fillText(line, pos.x, pos.y - (options.text.length - 1 - i) * lineHeight)
  })

  if (options.rotation !== 0) ctx.restore()

  // 替换图片
  img.src = canvas.toDataURL('image/png')
  canvas.remove()
}

export default {
  mounted(el, binding) {
    el.__watermarkOpts = normalizeBinding(binding.value)
    if (el.tagName !== 'IMG') {
      console.warn('[v-watermark] 仅支持 <img> 元素')
      return
    }
    if (el.complete && el.naturalWidth > 0) {
      applyWatermark(el, el.__watermarkOpts)
    } else {
      el.addEventListener('load', () => applyWatermark(el, el.__watermarkOpts), { once: true })
    }
  },
  updated(el, binding) {
    if (el.tagName !== 'IMG') return
    el.__watermarkOpts = normalizeBinding(binding.value)
    if (el.complete && el.naturalWidth > 0) {
      applyWatermark(el, el.__watermarkOpts)
    }
  }
}
```

- **为什么指令内部用 `export default` 导出一个对象？**  
  Vue 的自定义指令就是接收一个包含生命周期钩子的对象。`mounted` 负责初始化，`updated` 负责响应变化，Vue 在合适的时机自动调用它们。我们只需要告诉 Vue "什么时候做什么事"。

---

### 2.7 试一下

在这个项目里我们已经注册好了 `v-watermark`，可以打开 `App.vue` 试试效果。

比如在 `WatermarkTool` 组件下面加几张带水印的图：

```vue
<template>
  <div id="app">
    <WatermarkTool />

    <!-- 👇 试试 v-watermark 指令 -->
    <div class="demo-gallery">
      <h2>📸 指令演示</h2>
      <div class="demo-images">
        <img v-watermark src="https://picsum.photos/300/200?1">
        <img v-watermark="'仿制呀'" src="https://picsum.photos/300/200?2">
        <img v-watermark="{
          text: ['版权所有', '仿制呀'],
          color: '#e74c3c',
          opacity: 0.5,
          position: 'center',
          rotation: -15
        }" src="https://picsum.photos/300/200?3">
      </div>
    </div>
  </div>
</template>
```

启动项目看看效果：

```bash
npm run dev
```

你会看到第三张图的水印是旋转了 -15 度、半透明红色、居中显示的——只用了一个属性对象就搞定了所有配置。

---

### 2.8 总结

**关键要点**：

1. **自定义指令 = DOM 命令**：`v-watermark` 就是告诉 `<img>` 元素"给我加上水印"，和 `v-focus` 告诉输入框"给我聚焦"是一个道理
2. **统一接口，三种用法**：无参数 / 字符串 / 对象，适应从简单到复杂的各种场景
3. **离屏 Canvas**：`document.createElement('canvas')` 在内存中处理图片，不污染页面 DOM
4. **三步复用**：复制文件 → 注册指令 → 模板中使用，在任何 Vue 3 项目都能快速接入

**一句话总结**：
> 把水印功能封装成 `v-watermark` 指令，就像把印章做成了"快捷键"——之前要打开工具、上传、调节、导出，现在一行代码 `v-watermark` 就搞定 🎯

| 场景 | 第 1 章（WatermarkTool） | 第 2 章（v-watermark 指令） |
|------|------------------------|---------------------------|
| 适用场景 | 独立的图片水印工具 | 在现有项目中快速加印 |
| 使用成本 | 打开页面 → 上传 → 下载 | 一行指令属性 |
| 交互体验 | 完整的 UI 操作界面 | 无 UI，加载即完成 |
| 批量处理 | 一次一张 | 所有带指令的图片自动处理 |
| 代码侵入性 | 需引入整个组件 | 一条注册语句 + 一个属性 |
