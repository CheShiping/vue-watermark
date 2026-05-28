# 第 3 章：高级水印定制——重复平铺、旋转、阴影与设置面板

## 业务场景

前两章我们实现了基础的水印功能和可复用的 `v-watermark` 指令。但现实中你可能遇到这些需求：

- **整张图铺满水印**：像版权声明那样，密密麻麻地铺满整张图片，让人没法裁剪掉
- **水印要倾斜**：-30° 斜着排列的水印才有"官方版权"的感觉
- **水印要有立体感**：加个阴影，让文字在复杂背景上也清晰可辨
- **用户要自己调参数**：给一个设置面板，让人实时调整看效果

这些"高级需求"其实都是在 Canvas 绘制环节做文章。本章我们就一个个拆开来讲。

**核心流程**：

```
1️⃣ 理解重复模式 → 2️⃣ 掌握旋转原理 → 3️⃣ 加上阴影效果 → 4️⃣ 打造设置面板
```

---

### 3.1 重复模式——让水印铺满整张图

#### 为什么需要重复？

只在右下角放一个水印？人家截掉那个角就完事了。但如果整张图都铺满了水印……那就没那么容易去掉了。

```
  ┌───────────────────────────────────┐
  │ 仿制呀   仿制呀   仿制呀   仿制呀 │
  │ 仿制呀   仿制呀   仿制呀   仿制呀 │
  │ 仿制呀   仿制呀   仿制呀   仿制呀 │
  │ 仿制呀   仿制呀   仿制呀   仿制呀 │
  └───────────────────────────────────┘
        ↑ 全屏重复模式（both）
```

#### 四种重复模式

在 `useWatermark.js` 里定义了四种重复模式：

```js
// 重复模式枚举
export const REPEAT_MODES = {
  NONE: 'none',           // 不重复（默认）
  HORIZONTAL: 'horizontal', // 水平方向重复
  VERTICAL: 'vertical',     // 垂直方向重复
  BOTH: 'both'              // 水平 + 垂直，全屏平铺
}
```

- **none**：只画一个水印，放在指定位置
- **horizontal**：同一行横着重复，适合在图片顶部/底部加一排
- **vertical**：同一列竖着重复，适合在图片左侧/右侧加一列
- **both**：横竖都重复，铺满整张图——版权保护最佳选择

#### 重复的核心思路

重复水印的本质就是**循环**——在画布上按固定间距反复调用绘制函数。关键是计算"从哪开始画"和"每隔多远画一个"。

```js
// useWatermark.js - 重复水印绘制
function drawRepeatedWatermarks(ctx, canvas, fontSize, watermarkWidth, watermarkHeight) {
  // 1️⃣ 计算步长：水印宽度 + 间距
  let stepX, stepY
  switch (config.repeatMode) {
    case REPEAT_MODES.HORIZONTAL:
      stepX = watermarkWidth + config.repeatSpacingX   // 水平步长
      stepY = 0                                         // 垂直不重复
      break
    case REPEAT_MODES.VERTICAL:
      stepX = 0                                         // 水平不重复
      stepY = watermarkHeight + config.repeatSpacingY   // 垂直步长
      break
    case REPEAT_MODES.BOTH:
      stepX = watermarkWidth + config.repeatSpacingX    // 两个方向都有步长
      stepY = watermarkHeight + config.repeatSpacingY
      break
  }

  // 2️⃣ 从负偏移开始，确保边缘也有水印
  const maxX = canvas.width + watermarkWidth
  const maxY = canvas.height + watermarkHeight

  for (let y = -watermarkHeight; y < maxY; y += (stepY || maxY)) {
    for (let x = -watermarkWidth; x < maxX; x += (stepX || maxX)) {
      // 3️⃣ 每个位置都画一个水印
      drawSingleWatermark(ctx, drawX, drawY + watermarkHeight, fontSize)
    }
  }
}
```

- **为什么从 `-watermarkHeight` 开始？**  
  如果只从 `(0, 0)` 开始画，图片左上角可能会有一块空白。从负偏移开始，水印会"溢出"画布边界——反正溢出的部分看不到，但靠近边缘的部分能保证覆盖到。

- **`stepY || maxY` 是什么意思？**  
  当 `stepY = 0`（水平模式，垂直不重复）时，`0 || maxY` 的结果是 `maxY`，循环只执行一次——也就是只画一行。这个小技巧避免了无限循环。

- **间距参数有什么用？**  
  `repeatSpacingX` 和 `repeatSpacingY` 控制相邻水印之间的距离。间距越大水印越稀疏，间距为 0 则水印紧挨着排列。

#### 主流程中的调用

在 `addWatermark` 方法里，根据 `repeatMode` 决定走哪条路：

```js
// useWatermark.js - 核心添加水印方法（简化版）
function addWatermark(sourceImage = null) {
  // ... 创建 canvas、画原图 ...

  if (config.repeatMode === REPEAT_MODES.NONE) {
    // 单个水印：计算位置 → 画一次
    const pos = getPositionCoordinates(canvas, watermarkSize.width, watermarkSize.height)
    drawSingleWatermark(ctx, pos.x, pos.y, fontSize)
  } else {
    // 重复水印：循环画满
    drawRepeatedWatermarks(ctx, canvas, fontSize, watermarkSize.width, watermarkSize.height)
  }

  // ... 导出 dataURL ...
}
```

**一句话总结**：单个水印画一次，重复水印画 N 次——区别就在于循环。

---

### 3.2 旋转——Canvas 坐标变换

#### 为什么水印要旋转？

斜着排列的水印有两个好处：
1. **更难去除**：斜着的水印覆盖面积更大，裁剪或 PS 去除的难度更高
2. **更专业**：你看那些银行的"样张"、合同的"作废"印章，都是斜着盖的

#### Canvas 旋转的原理

Canvas 的旋转不是"旋转某个元素"，而是**旋转整个坐标系**。想象一下：

```
旋转前：                    旋转后（-30°）：
  y                           y  /
  |                          | /
  |                          |/_____ x
  |_____ x                  /
                            （坐标轴歪了 -30°）
```

在旋转后的坐标系里画的东西，到屏幕上就是斜的。但要注意——旋转是**绕原点 (0,0) 旋转的**，而我们的水印不在原点。所以需要：

1. **平移坐标系原点到水印中心**（`translate`）
2. **旋转坐标系**（`rotate`）
3. **把原点移回去**（反向 `translate`）

```js
// drawSingleWatermark - 旋转处理
if (config.rotation !== 0) {
  ctx.save()     // 保存当前状态（很重要！画完要还原）

  // 计算水印的中心点
  const textWidth = Math.max(
    config.line1 ? ctx.measureText(config.line1).width : 0,
    config.line2 ? ctx.measureText(config.line2).width : 0
  )
  let centerX = startX
  if (align === 'left') centerX = startX + textWidth / 2
  else if (align === 'right') centerX = startX - textWidth / 2
  const centerY = startY - lineHeight / 2

  // 三步走：移过去 → 转 → 移回来
  ctx.translate(centerX, centerY)
  ctx.rotate((config.rotation * Math.PI) / 180)  // 角度转弧度
  ctx.translate(-centerX, -centerY)
}

// 正常画文字（此时坐标系已经是旋转的了）
ctx.fillText(config.line1, startX, startY - lineHeight)
ctx.fillText(config.line2, startX, startY)

if (config.rotation !== 0) {
  ctx.restore()  // 还原坐标系，不影响后续绘制
}
```

- **为什么用 `save()` 和 `restore()`？**  
  `translate` 和 `rotate` 会修改 Canvas 的坐标系状态。如果不还原，后面再画其他东西（比如下一个重复水印）坐标就全乱了。`save()` 是"拍照留档"，`restore()` 是"恢复到拍照时的状态"。

- **角度转弧度：`(度数 * Math.PI) / 180`**  
  Canvas 的 `rotate()` 接受的是弧度（radian），不是角度（degree）。180° = π 弧度，所以 `-30° = -30 × π / 180 ≈ -0.524 弧度`。

- **为什么要根据 `textAlign` 调整 `centerX`？**  
  `fillText(text, x, y)` 里的 `x` 含义取决于 `textAlign`：
  - `left`：x 是文字**左**边缘 → 中心 = x + 宽度/2
  - `center`：x 就是文字中心 → 不用调
  - `right`：x 是文字**右**边缘 → 中心 = x - 宽度/2

画个图就明白了：

```
textAlign = 'left':         textAlign = 'right':
  x                               x
  |仿制呀···|                      |···仿制呀|
  ↑ 左边缘                                  ↑ 右边缘
  中心 = x + width/2              中心 = x - width/2
```

---

### 3.3 阴影——让水印更立体

#### 为什么需要阴影？

水印文字是半透明的，如果原图背景颜色和水印颜色接近，水印就"消失"了。加上阴影后，文字有了立体感，在任何背景上都能看清。

#### Canvas 阴影 API

Canvas 提供了四个阴影属性：

```js
ctx.shadowColor = '#000000'    // 阴影颜色（黑色）
ctx.shadowBlur = 4             // 模糊程度（越大越柔和）
ctx.shadowOffsetX = 2          // 水平偏移（正值往右）
ctx.shadowOffsetY = 2          // 垂直偏移（正值往下）
```

视觉效果就像给文字加了一层"影子"：

```
不加阴影：          加阴影后：
  仿制呀              仿制呀
                       ░░░░  ← 阴影（偏移 + 模糊）
```

#### 在代码中的实现

```js
// drawSingleWatermark - 阴影处理
function drawSingleWatermark(ctx, startX, startY, fontSize) {
  // ... 设置字体、颜色 ...

  // 按需开启阴影
  if (config.shadowEnabled) {
    ctx.shadowColor = config.shadowColor       // 阴影颜色
    ctx.shadowBlur = config.shadowBlur         // 模糊半径
    ctx.shadowOffsetX = config.shadowOffsetX   // X 偏移
    ctx.shadowOffsetY = config.shadowOffsetY   // Y 偏移
  }

  // ... 绘制文字 ...

  // 画完要重置阴影，否则后续绘制都会带阴影
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 0

  ctx.globalAlpha = 1   // 透明度也要重置
}
```

- **为什么画完要重置阴影？**  
  Canvas 的状态是全局的。设置了 `shadowBlur = 4` 后，后续所有 `fillText`、`drawImage` 都会带阴影。必须手动清除，否则连原图都会变模糊。

> **实用技巧**：  
> 浅色背景用深色阴影（`#000000`），深色背景用浅色阴影（`#ffffff`），这样不管背景是什么颜色，水印都能看清。

---

### 3.4 字体大小——固定值 vs 自适应

#### 两种策略

水印的字体大小有两种设置方式：

1. **固定像素值**：不管图片多大，水印文字始终是 24px
2. **按比例自适应**：根据图片尺寸自动计算字体大小

```js
// useWatermark.js - 计算字体大小
function calculateFontSize(canvas) {
  if (config.fontSizeRatio > 0) {
    // 自适应模式：字体大小 = 图片高度 × 比例
    return Math.max(12, Math.floor(canvas.height * config.fontSizeRatio))
  }
  // 固定模式：直接用配置值
  return config.fontSize
}
```

- **`Math.max(12, ...)` 是什么意思？**  
  保底不低于 12px。如果图片很小（比如 100px 高），按比例算出来的字号可能只有 3-4px，那就根本看不见了。

- **什么时候用自适应？**  
  当你需要给不同尺寸的图片统一添加水印时，自适应模式能保证水印在大图和小图上看起来比例一致。比如设 `fontSizeRatio = 0.03`，意思是字体大小 = 图片高度的 3%。

---

### 3.5 9 宫格位置系统

#### 设计思路

水印要放在图片的哪个位置？最直觉的方式就是把图片划分成 9 宫格：

```
  ┌──────┬──────┬──────┐
  │ 左上  │ 上中  │ 右上  │
  ├──────┼──────┼──────┤
  │ 左中  │ 居中  │ 右中  │
  ├──────┼──────┼──────┤
  │ 左下  │ 下中  │ 右下  │
  └──────┴──────┴──────┘
```

每个位置对应的 Canvas 坐标都不一样，但逻辑是一致的：

```js
function getPositionCoordinates(canvas, watermarkWidth, watermarkHeight) {
  const x = config.marginX     // 水平边距
  const y = config.marginY     // 垂直边距
  const w = canvas.width       // 画布宽度
  const h = canvas.height      // 画布高度

  switch (config.position) {
    case 'top-left':
      posX = x                          // 靠左
      posY = y + watermarkHeight        // 靠上（加水印高度因为 textBaseline = 'bottom'）
      break
    case 'center':
      posX = w / 2                      // 水平居中
      posY = (h + watermarkHeight) / 2  // 垂直居中
      break
    case 'bottom-right':
      posX = w - x                      // 靠右
      posY = h - y                      // 靠下
      break
    // ... 其他 6 个位置同理
  }
}
```

- **为什么 top 类的位置要加 `watermarkHeight`？**  
  因为 Canvas 的 `textBaseline` 设成了 `'bottom'`，意味着 `fillText(text, x, y)` 里的 `y` 是文字的**底部**位置。如果 `posY = marginY`，文字底边贴在顶部，文字本身就跑到画布外面去了。加上 `watermarkHeight` 后，文字底边在 `marginY + watermarkHeight` 的位置，文字整体才完整显示在画布内。

#### WatermarkSettings 中的交互

在设置面板中，9 宫格位置用一个 3×3 的网格按钮来展示：

```vue
<!-- WatermarkSettings.vue - 位置选择器 -->
<div class="position-grid">
  <button
    v-for="pos in positionOptions"
    :key="pos"
    class="position-btn"
    :class="{ active: localConfig.position === pos }"
    @click="selectPosition(pos)"
  >
    <span class="position-icon">{{ getPositionIcon(pos) }}</span>
    <span class="position-label">{{ getPositionLabel(pos) }}</span>
  </button>
</div>
```

```css
/* 3×3 网格布局 */
.position-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
```

点击任意一个格子，就触发 `selectPosition`，更新配置后重新生成水印。整个过程的数据流是：

```
按钮点击 → selectPosition(pos) → emitUpdate() → 父组件 handleConfigUpdate()
  → config.position = pos → reapplyWatermark() → Canvas 重新绘制
```

---

### 3.6 设置面板——WatermarkSettings 组件详解

#### 组件设计

`WatermarkSettings.vue` 是整个工具中最复杂的 UI 组件，但它的职责很清晰：**展示配置表单 + 把用户的修改传出去**。

```
WatermarkSettings 的角色：
  ┌─────────────────────────────────┐
  │         设置面板                  │
  │  ┌─────────────────────────┐    │
  │  │ 文字内容：[仿制呀]        │    │
  │  │ 颜色：   [#ff0000]       │    │
  │  │ 透明度： ────●──── 100%  │    │
  │  │ 字号：   [24]            │    │
  │  │ 旋转：   ──●────── 0°    │    │
  │  │ 阴影：   [ ] 启用        │    │
  │  │ 位置：   [9 宫格按钮组]   │    │
  │  │ 重复：   ○无 ○水平 ○垂直  │    │
  │  │ 输出：   ○PNG  ○JPEG     │    │
  │  └─────────────────────────┘    │
  │            [🔄 重置设置]          │
  └─────────────────────────────────┘
           ↕ emit('update', config)
      WatermarkTool 收到后重新生成水印
```

#### 关键设计模式：localConfig 副本

`WatermarkSettings` 接收父组件的 `config` 作为 props，但不能直接修改 props（Vue 单向数据流原则）。所以它先**复制一份**到本地：

```js
// WatermarkSettings.vue
const props = defineProps({
  config: { type: Object, required: true }
})

// 把 props.config 复制一份到本地
const localConfig = reactive({ ...props.config })

// 监听外部变化（比如重置时），同步到本地
watch(() => props.config, (newConfig) => {
  Object.assign(localConfig, newConfig)
}, { deep: true })

// 用户修改时，把本地配置发给父组件
function emitUpdate() {
  emit('update', { ...localConfig })
}
```

- **为什么不直接修改 props？**  
  Vue 的单向数据流原则：数据从父组件流向子组件，子组件要修改数据只能通过 `emit` 事件通知父组件。这样做的好处是：数据来源清晰，不会出现子组件偷偷改了父组件数据但父组件不知道的情况。

- **为什么用 `{ ...localConfig }` 传出去？**  
  `localConfig` 是一个 `reactive` 对象。如果直接传引用（`emit('update', localConfig)`），父组件拿到的就是同一个对象，修改会互相影响。用展开运算符创建一个浅拷贝，确保父子之间数据隔离。

#### 各类表单控件

设置面板用了多种 HTML 表单控件，每种都有其适用场景：

| 控件 | 用途 | 代码示例 |
|------|------|---------|
| `<input type="text">` | 文字内容 | `v-model="localConfig.line1"` |
| `<input type="color">` | 颜色选择 | `v-model="localConfig.color"` |
| `<input type="range">` | 滑块调节（透明度、角度） | `v-model.number="localConfig.opacity"` |
| `<input type="number">` | 精确数值（字号、边距） | `v-model.number="localConfig.fontSize"` |
| `<input type="checkbox">` | 开关（阴影启用） | `v-model="localConfig.shadowEnabled"` |
| `<input type="radio">` | 单选（重复模式、输出格式） | `v-model="localConfig.repeatMode"` |
| `<button>` | 位置选择 | `@click="selectPosition(pos)"` |

注意 `v-model.number` 修饰符——对于 `range` 和 `number` 类型的 input，默认拿到的值是**字符串**。加上 `.number` 修饰符后，Vue 会自动转成数字类型，避免 `'24' + 1 = '241'` 这种 bug。

#### 可折叠设计

设置面板默认展开，但可以点击标题收起来：

```vue
<div class="settings-header" @click="isExpanded = !isExpanded">
  <h3>⚙️ 水印设置</h3>
  <span>{{ isExpanded ? '▼' : '▶' }}</span>
</div>

<div v-show="isExpanded" class="settings-content">
  <!-- 所有设置项 -->
</div>
```

这里用 `v-show` 而不是 `v-if`，因为：
- **`v-show`**：DOM 元素始终存在，只是切换 `display: none`，展开时速度快
- **`v-if`**：收起时 DOM 元素被销毁，展开时要重新创建，有闪烁感

对于频繁切换的场景（用户反复展开/收起设置面板），`v-show` 是更好的选择。

---

### 3.7 配置变更 → 实时预览的完整链路

前面讲了很多细节，这里把完整的数据流串一遍：

```
用户拖动透明度滑块
  ↓
WatermarkSettings: localConfig.opacity = 0.6
  ↓
@input="emitUpdate" 触发
  ↓
emit('update', { ...localConfig })
  ↓
WatermarkTool: handleConfigUpdate(newConfig)
  ↓
Object.assign(config, newConfig)  ← 更新 composable 里的配置
  ↓
reapplyWatermark()
  ↓
useWatermark: addWatermark()
  ↓
Canvas 重新绘制：drawImage + fillText（用新的 opacity）
  ↓
watermarkedImageUrl.value = canvas.toDataURL()
  ↓
ImagePreview 组件的 :image-url 自动更新
  ↓
用户看到新的预览效果 ✅
```

整个链路从用户操作到视觉反馈，响应时间通常在 50ms 以内——因为 Canvas 绑制是同步的、在内存中完成的，不需要等待网络或后端处理。

---

### 3.8 输出格式：PNG vs JPEG

最后一个设置项是输出格式。两种格式各有优劣：

```js
// useWatermark.js - 导出时根据格式选择
const format = config.outputFormat === 'jpeg' ? 'image/jpeg' : 'image/png'
const quality = config.outputFormat === 'jpeg' ? 0.92 : undefined
const dataUrl = canvas.toDataURL(format, quality)
```

| 特性 | PNG | JPEG |
|------|-----|------|
| 文件大小 | 较大 | 较小（约 1/3 ~ 1/2） |
| 透明背景 | 支持 | 不支持 |
| 画质 | 无损 | 有损（quality 0.92） |
| 适用场景 | Logo、截图、需要透明度 | 照片、风景、人像 |

- **为什么 JPEG 的 quality 是 0.92？**  
  0.92 是一个经验值——在画质和文件大小之间取得了不错的平衡。1.0 是最高画质但文件很大，0.8 以下肉眼能看出模糊。0.92 在大多数场景下足够好。

- **为什么 PNG 不需要 quality？**  
  PNG 是无损格式，没有画质参数。`toDataURL('image/png')` 的第二个参数会被忽略。

---

### 3.9 总结

**关键要点**：

1. **重复模式**：本质是循环调用 `drawSingleWatermark`，通过 `stepX/stepY` 控制间距。全屏平铺是最强版权保护
2. **旋转原理**：Canvas 旋转的是坐标系，需要 `translate → rotate → translate` 三步走，画完用 `restore` 还原
3. **阴影效果**：四个属性（color/blur/offsetX/offsetY）控制，画完必须重置，否则污染后续绘制
4. **设置面板**：通过 `localConfig` 副本 + `emit('update')` 实现单向数据流，`v-model.number` 保证数据类型正确
5. **实时预览**：用户操作 → emit → 更新配置 → Canvas 重绘 → 自动刷新预览，全程 < 50ms

**一句话总结**：
> 高级水印功能的核心就是用好 Canvas API——重复是循环画，旋转是变坐标系，阴影是加特效，最后用设置面板把这些参数暴露给用户，让人随心调整

| 功能 | Canvas API | 对应配置项 |
|------|-----------|-----------|
| 重复平铺 | 循环调用 `fillText` | `repeatMode`, `repeatSpacingX/Y` |
| 旋转 | `translate` + `rotate` | `rotation` |
| 阴影 | `shadowColor` / `shadowBlur` / `shadowOffset` | `shadowEnabled`, `shadowColor`, `shadowBlur`, `shadowOffsetX/Y` |
| 透明度 | `globalAlpha` | `opacity` |
| 字体大小 | `ctx.font` | `fontSize`, `fontSizeRatio` |
| 输出格式 | `toDataURL(format, quality)` | `outputFormat` |
