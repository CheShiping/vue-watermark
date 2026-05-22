# 第 1 章：上传图片并添加水印

## 业务场景

你有没有遇到过这种情况？辛辛苦苦做了一张图发到网上，结果被人直接拿走用了，连个出处都不标明。

给图片加上水印，就相当于在自己的作品上盖个章——宣示主权的同时，也不影响图片的正常浏览。本项目实现的就是这样一个功能：**上传图片 → 自动加文字水印 → 预览效果 → 一键下载**，全程都在浏览器里完成，不需要后端服务器。

**核心流程**：

```
1️⃣ 选择图片 → 2️⃣ 自动添加水印 → 3️⃣ 预览对比 → 4️⃣ 下载成品
```

---

### 1.1 项目结构一览

先搞清楚咱们的项目长啥样：

```
vue-watermark/
├── index.html                # 入口 HTML
├── package.json              # 依赖配置
├── vite.config.js            # Vite 构建配置
└── src/
    ├── main.js               # Vue 应用入口
    ├── App.vue               # 根组件
    ├── components/
    │   ├── WatermarkTool.vue       # 主容器组件（总指挥）
    │   ├── ImageUploader.vue       # 图片上传组件（入口）
    │   ├── ImagePreview.vue        # 图片预览组件（展示）
    │   └── WatermarkSettings.vue   # 水印设置面板（可选参数）
    ├── composables/
    │   └── useWatermark.js         # 水印核心逻辑（大脑）
    └── styles/
        └── base.css                # 全局基础样式
```

**一句话总结**：整个功能就像一条流水线——上传组件负责收原料，水印逻辑负责加工处理，预览组件展示成品，设置面板让你调整加工参数。

---

### 1.2 上传图片

想象一下：你要往一张照片上盖水印，第一步是啥？得先把照片拿过来对吧？

#### 两种上传方式

`ImageUploader.vue` 提供了两种上传姿势：

**点击上传**——就跟平时选文件一样，点一下打开文件选择器：

```vue
<!-- ImageUploader.vue - 点击上传逻辑 -->
<template>
  <div class="upload-area" @click="triggerFileInput">
    <input
      ref="fileInputRef"
      type="file"
      accept="image/jpeg,image/png,image/webp,image/bmp"
      @change="onFileChange"
    >
    <p>点击或拖拽图片至此区域</p>
</template>

<script setup>
function triggerFileInput() {
  fileInputRef.value?.click()         // 模拟点击隐藏的 file input
}

function onFileChange(event) {
  const file = event.target.files?.[0]
  if (file) {
    emit('file-selected', file)       // 把文件传给父组件
  }
  // 重置 input，这样再次选择同一个文件也能触发
  event.target.value = ''
}
</script>
```

**拖拽上传**——更酷的方式，直接把图片拖进来：

```vue
<script setup>
const isDragover = ref(false)

function onDragover(event) {
  isDragover.value = true             // 拖入时高亮区域
}

function onDragleave() {
  isDragover.value = false            // 拖出时取消高亮
}

function onDrop(event) {
  isDragover.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file && file.type.startsWith('image/')) {
    emit('file-selected', file)       // 拿到文件，发射事件！
  }
}
</script>
```

- **为什么用 `event.target.value = ''` 重置 input？**  
  如果你选了一张图处理完，想再选一次同一张图，不重置的话浏览器会认为"你已经选过了"，就不会触发 change 事件。重置一下 input 的值，每次都能重新触发。

上传组件就像一个接待员——只管收文件，收完就通过 `emit('file-selected', file)` 通知上级，自己不处理任何图片逻辑。这种"各司其职"的设计让代码更容易维护。

---

### 1.3 核心功能：添加水印（重点来了！）

#### 为什么用 Canvas？

给图片加文字水印，本质上就是在原图上画几行字。浏览器里能做到这件事的，就是 **Canvas** ——HTML5 的画布 API。

你可以把 Canvas 想象成一块**电子画板**：
1. 先把原图贴到画板上（`drawImage`）
2. 再在画板上写字（`fillText`）
3. 最后把画板上的内容导出为一张新图片（`toDataURL`）

全程在浏览器本地完成，**不需要上传到任何服务器**，图片隐私安全有保障。

#### 核心大脑：useWatermark.js

所有水印逻辑都封装在 `useWatermark.js` 这个 composable 里。来看看它做了什么：

**第一步：加载图片**

```js
// useWatermark.js - 从 File 对象加载图片
async function loadImageFromFile(file) {
  // 安全检查：是不是图片？
  if (!file.type.startsWith('image/')) {
    error.value = '请选择图片文件'
    return false
  }

  // 把 File 对象转成浏览器可识别的 URL
  const imageUrl = URL.createObjectURL(file)

  // 等待图片加载完成（图片可能有几兆，需要时间）
  const img = await loadImage(imageUrl)
  originalImage.value = img   // 存起来备用

  return true
}
```

- **`URL.createObjectURL()` 是干嘛的？**  
  你选择的图片文件（File 对象）浏览器没法直接用在 `<img>` 标签或 Canvas 里。这个方法能生成一个临时的 URL（像 `blob:http://...` 这样的地址），让浏览器能读取这个文件。

**第二步：绘制水印**

这一步是整个功能的灵魂。来，我们一起看看水印是怎么"画"上去的：

```js
// useWatermark.js - 添加水印（核心方法）
function addWatermark(sourceImage = null) {
  const img = sourceImage || originalImage.value

  // 创建画板 —— 尺寸和原图一模一样
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')

  // 1️⃣ 贴原图：把原图完整地画到画板上
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  // 2️⃣ 设置水印样式：字体、颜色、透明度
  const fontSize = 24
  ctx.font = `24px "Microsoft YaHei", "PingFang SC", Arial, sans-serif`
  ctx.fillStyle = '#ff0000'           // 红色文字
  ctx.globalAlpha = 1                 // 完全不透明
  ctx.textBaseline = 'bottom'         // 文字基准线

  // 3️⃣ 计算位置：放在右下角，距离边缘 20px
  const marginX = 20
  const marginY = 20
  const posX = canvas.width - marginX   // 靠右
  const posY = canvas.height - marginY  // 靠下
  ctx.textAlign = 'right'               // 右对齐

  // 4️⃣ 写字！第一行在上方，第二行在下方
  ctx.fillText('仿制呀', posX, posY - 30)            // 第一行
  ctx.fillText('www.pingping.top', posX, posY)       // 第二行

  // 5️⃣ 导出：画板内容 → 图片数据
  const dataUrl = canvas.toDataURL('image/png')
  watermarkedImageUrl.value = dataUrl   // 存起来，给预览用

  return dataUrl
}
```

看不懂上面的坐标计算？别慌，画个图就明白了：

```
  ┌──────────────────────────────┐
  │                              │
  │        原图区域               │
  │                              │
  │                              │
  │                              │
  │                     ┌───────┤
  │                     │水印   │ ← 右下角 (posX, posY)
  │                     │文字   │
  │                     └───────┤
  │←—— marginX ——→|← marginY →│
  └──────────────────────────────┘
```

`posX = canvas.width - marginX` 就是"从右边往左数 20 像素"，`posY = canvas.height - marginY` 就是"从下边往上数 20 像素"。这样水印就安安稳稳地待在右下角了。

**为什么这样设计？**
- 使用 `ctx.textAlign = 'right'` 配合 `canvas.width - marginX`，不管图片多宽，水印始终离右边 20px
- 两行文字用 `lineHeight` 拉开间距，不会挤在一起
- 用 Canvas 而不是 DOM 元素叠加，导出时水印天然就在图片上，不会被别人轻易去掉

#### 完整流程串起来

`WatermarkTool.vue` 作为总指挥，把上面几步串起来：

```vue
<!-- WatermarkTool.vue - 完整流程 -->
<script setup>
// 上传组件说"有文件来了"
async function handleFileSelected(file) {
  error.value = null
  await processImage(file)     // 统一处理：加载 + 加水印
}

// 用 useWatermark 提供的 methods
const { processImage, reapplyWatermark, downloadWatermarkedImage } = useWatermark()
</script>
```

`processImage` 在 composable 里的实现很简单：

```js
// useWatermark.js - 完整处理流程
async function processImage(file) {
  const loaded = await loadImageFromFile(file)  // 第一步：加载图片
  if (loaded) {
    addWatermark()                               // 第二步：添加水印
  }
}
```

---

### 1.4 预览与下载

#### 双栏对比预览

处理完后，`ImagePreview.vue` 组件把原图和加水印后的图并列展示：

```vue
<!-- WatermarkTool.vue 模板中的预览区域 -->
<div class="preview-row">
  <ImagePreview
    title="原图"
    icon="📷"
    :image-url="originalImageUrl"
  />
  <ImagePreview
    title="添加水印后"
    icon="✨"
    :image-url="watermarkedImageUrl"
  />
</div>
```

两厢一对比，效果一目了然。

#### 一键下载

看到效果满意了，点一下按钮就能下载：

```js
// useWatermark.js - 下载水印图片
function downloadWatermarkedImage(filename = 'watermarked_image.png') {
  if (!watermarkedImageUrl.value) {
    error.value = '没有可下载的图片'
    return
  }

  // 创建一个隐藏的下载链接，模拟点击
  const link = document.createElement('a')
  link.download = filename
  link.href = watermarkedImageUrl.value   // 就是 canvas 导出的 dataUrl
  link.click()                            // 浏览器自动下载！
}
```

- **为什么不用后端？**  
  dataUrl 本身就包含了完整的图片数据（base64 编码），浏览器可以直接识别并下载，不需要后端配合。

---

### 1.5 可选参数功能（简要介绍）

默认的水印是红字、右下角、24px。但你可能想换个颜色、换个位置，甚至让水印铺满整张图？这就是 `WatermarkSettings.vue` 和 `useWatermark.js` 中的**配置系统**做的事。

整个配置体系的核心就是一个配置对象，默认长这样：

```js
const DEFAULT_CONFIG = {
  line1: '仿制呀',                        // 第一行文字
  line2: 'www.pingping.top',              // 第二行文字
  color: '#ff0000',                       // 文字颜色
  fontSize: 24,                           // 字体大小
  opacity: 1,                             // 透明度 (0~1)
  position: 'bottom-right',               // 9 宫格位置
  marginX: 20, marginY: 20,               // 边距
  repeatMode: 'none',                     // 重复模式
  rotation: 0,                            // 旋转角度
  shadowEnabled: false,                   // 阴影开关
  outputFormat: 'png'                     // 输出格式
}
```

**设置面板提供了以下可调参数：**

| 参数 | 说明 | 就像... |
|------|------|---------|
| 📝 文字内容 | 修改水印文案 | 换印章上的字 |
| 🎨 颜色 | 水印文字颜色 | 选印泥的颜色 |
| 🔍 透明度 | 文字透明程度 | 印泥沾多沾少 |
| 📏 字体大小 | 文字尺寸 | 印章大小 |
| 📍 位置 | 9 宫格任意位置 | 把章盖在哪 |
| 🔁 重复模式 | 单次/水平/垂直/全屏 | 盖一个章还是盖满纸 |
| 🔄 旋转角度 | 文字旋转 | 把章摆歪一点 |
| 💡 阴影 | 文字阴影效果 | 立体浮雕感 |
| 📤 输出格式 | PNG 或 JPEG | 用普通纸还是相纸 |

当你修改任何一个参数时，`WatermarkSettings.vue` 会触发 `update` 事件，`WatermarkTool.vue` 收到后更新配置并**重新生成水印**：

```js
// WatermarkTool.vue - 配置改变时重新生成
function handleConfigUpdate(newConfig) {
  Object.assign(config, newConfig)   // 更新配置
  reapplyWatermark()                 // 重新画水印！
}
```

这就实现了"改参数 → 立刻看到效果"的实时预览体验。每一个参数最终都对应到 Canvas 绘制时的某个属性——改颜色就是改 `ctx.fillStyle`，改旋转就是调用 `ctx.rotate()`，改重复就是在画布上循环绘制。

> 💡 **小提示**：想要水印不明显但又不想去掉？把透明度调到 30%，颜色选灰色，既不影响图片观看，又能起到版权保护作用。

---

### 1.6 总结

**关键要点**：

1. **纯前端实现**：整个水印功能不依赖后端，图片不上传服务器，隐私安全有保障
2. **Canvas 核心**：通过 `drawImage` 贴原图 + `fillText` 写文字 + `toDataURL` 导出，三步完成水印添加
3. **组件化设计**：上传（ImageUploader）、设置（WatermarkSettings）、预览（ImagePreview）各司其职，通过 WatermarkTool 统一调度
4. **实时预览**：修改参数立刻看到效果，所见即所得

**一句话总结**：
> 整个功能就像一条自动化流水线——你把图片丢进去，它负责盖章，盖完给你看效果，满意了直接拿走，不满意调调参数再来一次。全程不用找后端帮忙，浏览器自己全搞定 🎉

| 场景 | 以前的做法 | 用这个工具 |
|------|-----------|-----------|
| 给图片加水印 | 打开 PS → 打字 → 调整 → 导出 | 拖进去 → 下载 |
| 修改水印内容 | 重新 P 图 | 改文字 → 自动生成 |
| 批量不同设置 | 逐张处理 | 调参数 → 重新生成 |
| 隐私敏感图片 | 担心上传到第三方 | 浏览器本地处理 |
