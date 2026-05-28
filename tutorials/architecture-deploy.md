# 第 4 章：项目架构与部署实战

## 业务场景

前面三章我们把水印工具的功能都讲完了。但如果你想：

- **理解整个项目是怎么组织的**——为什么用 Composable 而不是 Vuex？组件之间怎么通信？
- **把项目部署到线上**——让朋友也能直接用，不用 `npm run dev`
- **把水印功能搬到自己的项目里**——怎么复用？复制哪些文件？

这一章我们就从"全局视角"来看这个项目，然后手把手教你部署上线。

**核心流程**：

```
1️⃣ 理解架构 → 2️⃣ 掌握数据流 → 3️⃣ 构建打包 → 4️⃣ 部署上线 → 5️⃣ 复用到新项目
```

---

### 4.1 整体架构

#### 技术选型

| 技术 | 版本 | 为什么选它 |
|------|------|-----------|
| Vue 3 | 3.4+ | 组合式 API 让逻辑复用更自然 |
| Vite | 5+ | 开发时秒级热更新，构建速度极快 |
| Canvas API | 原生 | 浏览器自带，不需要引入任何图片处理库 |

**为什么不用第三方图片处理库（如 fabric.js、sharp）？**  
我们的需求就是"在图上画几行字"，用 Canvas 原生 API 几十行代码就搞定了。引入一个几百 KB 的库，就为了画两行字？不值得。简单场景用简单方案——这是工程实践的基本原则。

#### 分层架构

项目的代码分成四层，各层职责分明：

```
┌─────────────────────────────────────┐
│           表现层（Components）        │ ← 负责 UI 展示和用户交互
│  WatermarkTool / ImageUploader /    │
│  ImagePreview / WatermarkSettings   │
├─────────────────────────────────────┤
│           逻辑层（Composables）       │ ← 负责业务逻辑和状态管理
│          useWatermark.js            │
├─────────────────────────────────────┤
│           指令层（Directives）        │ ← 负责 DOM 级别的复用
│           vWatermark.js             │
├─────────────────────────────────────┤
│           基础层（Styles + Config）   │ ← 全局样式和构建配置
│       base.css / vite.config.js     │
└─────────────────────────────────────┘
```

---

### 4.2 组件通信——谁和谁说话？

#### 数据流图

```
                    App.vue
                      │
                WatermarkTool.vue ← 总指挥
                /     |       \
          Uploader  Settings  Preview(×2)
            │         │          │
            │ emit    │ emit     │ props
            │ file    │ config   │ imageUrl
            ↓         ↓          ↓
        ┌──────────────────────────────┐
        │   useWatermark() composable   │ ← 核心逻辑 + 状态
        └──────────────────────────────┘
```

#### 通信规则

| 方向 | 方式 | 示例 |
|------|------|------|
| 父 → 子 | Props | `:config="config"` |
| 子 → 父 | Emit 事件 | `emit('file-selected', file)` |
| 跨组件共享 | Composable | `useWatermark()` 返回状态和方法 |

**为什么用 Composable 而不是 Vuex / Pinia？**

这个项目的状态很简单——就是一张原图、一张水印图、一个配置对象。用 Vuex/Pinia 就像"用大炮打蚊子"。Composable 的优势在于：

1. **轻量**：就是一个普通函数，不需要安装任何额外依赖
2. **直觉**：调用 `useWatermark()` 拿到返回值直接用，跟 React Hooks 一样自然
3. **逻辑内聚**：水印相关的所有状态（图片、配置、加载中、错误）和方法（加载、绘制、下载）都封装在一起

```js
// 在组件中使用：
const {
  originalImageUrl,       // 原图 URL
  watermarkedImageUrl,    // 水印图 URL
  isProcessing,           // 加载状态
  error,                  // 错误信息
  config,                 // 水印配置
  processImage,           // 处理图片
  reapplyWatermark,       // 重新应用
  downloadWatermarkedImage // 下载
} = useWatermark()
```

一行代码就拿到了所有你需要的东西。如果用 Vuex，你得定义 state、mutations、actions、getters……代码量翻好几倍，可读性反而更差。

---

### 4.3 组件职责一览

#### ImageUploader：收件员

| 职责 | 不负责 |
|------|--------|
| 接收文件（点击/拖拽） | 处理图片 |
| 验证文件类型 | 存储状态 |
| 通知父组件 | 显示预览 |

**关键设计**：
- 用 `@dragover.prevent` 阻止浏览器默认的"打开文件"行为
- 拖拽时 `isDragover` 状态切换高亮，给用户视觉反馈
- `emit('file-selected', file)` 把文件传出去后就不管了

#### WatermarkSettings：调参师

| 职责 | 不负责 |
|------|--------|
| 展示所有可调参数 | 应用水印 |
| 收集用户输入 | 处理图片 |
| 通知父组件配置变更 | 管理图片状态 |

**关键设计**：
- 用 `localConfig` 副本避免直接修改 props
- 用 `watch` 监听外部变化（重置时同步）
- 每次输入都 `emitUpdate`，实现实时预览

#### ImagePreview：展示窗

| 职责 | 不负责 |
|------|--------|
| 展示图片 | 任何逻辑 |
| 显示占位符 | 事件处理 |

**关键设计**：
- 纯展示组件，只接收 props，不 emit 任何事件
- 两个实例：一个展示原图，一个展示水印图

#### WatermarkTool：总指挥

| 职责 | 不负责 |
|------|--------|
| 调度各子组件 | 具体实现 |
| 连接 composable 和 UI | 样式细节 |
| 处理全局状态（加载中、错误） | — |

**关键设计**：
- 调用 `useWatermark()` 获取所有状态和方法
- 把子组件的事件转发给 composable 的方法
- 组件卸载时调用 `cleanup()` 释放资源

---

### 4.4 Vite 构建配置

项目的构建配置非常简洁：

```js
// vite.config.js
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    open: true    // 启动时自动打开浏览器
  }
})
```

- **为什么这么简单？**  
  Vite 的设计哲学就是"零配置"——Vue 3 项目只需要一个 `@vitejs/plugin-vue` 插件就够了。不需要配置 loader、babel、webpack 那一堆东西。

- **`open: true` 的作用？**  
  运行 `npm run dev` 后自动打开浏览器，省得你手动输入 `http://localhost:5173`。

---

### 4.5 构建与部署

#### 第一步：构建生产版本

```bash
npm run build
```

构建完成后，`dist/` 目录就是你要部署的所有文件：

```
dist/
├── index.html        # 入口页面
├── assets/
│   ├── index-xxx.js  # 打包后的 JS（含 Vue + 业务代码）
│   └── index-xxx.css # 打包后的样式
```

所有 `.vue` 组件、JS 模块都被 Vite 打包成了一个或几个文件，体积通常只有几十 KB（gzip 后）。

#### 第二步：本地预览

部署前先本地预览一下：

```bash
npm run preview
```

这会启动一个静态服务器（默认 `http://localhost:4173`），模拟生产环境。确保一切正常再部署。

#### 第三步：部署到平台

##### 方案一：GitHub Pages（免费）

1. 修改 `vite.config.js`，添加 `base` 路径：

```js
export default defineConfig({
  base: '/vue-watermark/',  // 你的仓库名
  plugins: [vue()],
})
```

2. 构建：

```bash
npm run build
```

3. 部署 `dist/` 目录。可以用 GitHub Actions 自动化，也可以手动推到 `gh-pages` 分支：

```bash
# 方法一：手动部署
cd dist
git init
git add -A
git commit -m 'deploy'
git push -f git@github.com:你的用户名/vue-watermark.git master:gh-pages
```

##### 方案二：Netlify / Vercel（推荐）

这两个平台支持自动部署，连接 GitHub 仓库后每次 push 自动构建：

1. 登录 [Netlify](https://netlify.com) 或 [Vercel](https://vercel.com)
2. 导入你的 GitHub 仓库
3. 设置构建命令：`npm run build`
4. 设置输出目录：`dist`
5. 点击部署——完成！

之后每次你往 GitHub push 代码，平台会自动重新构建并部署。

##### 方案三：自己的服务器（Nginx）

如果你有自己的服务器：

```nginx
server {
    listen 80;
    server_name watermark.yourdomain.com;
    root /var/www/vue-watermark/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

把 `dist/` 目录上传到服务器的 `/var/www/vue-watermark/dist`，重启 Nginx 即可。

> **重要提示**：这个项目是纯前端应用，不需要 Node.js 运行时。部署时只需要一个能提供静态文件的 Web 服务器（Nginx、Apache、CDN 都行）。

---

### 4.6 在新项目中复用水印功能

#### 方案一：只用 v-watermark 指令（最轻量）

如果你只想给 `<img>` 标签加水印，复制一个文件就行：

```
你的项目/
└── src/
    └── directives/
        └── vWatermark.js   ← 复制这个文件
```

然后在 `main.js` 中注册：

```js
import vWatermark from './directives/vWatermark.js'
app.directive('watermark', vWatermark)
```

模板中使用：

```vue
<img v-watermark="'版权所有'" src="photo.jpg">
```

**总共改动：1 个文件 + 2 行代码**。

#### 方案二：用 useWatermark composable（需要更多控制）

如果你需要上传、预览、下载的完整功能，但想自定义 UI：

```
你的项目/
└── src/
    └── composables/
        └── useWatermark.js  ← 复制这个文件
```

然后在你的组件中：

```vue
<script setup>
import { useWatermark } from '../composables/useWatermark'

const {
  originalImageUrl,
  watermarkedImageUrl,
  config,
  processImage,
  reapplyWatermark,
  downloadWatermarkedImage
} = useWatermark()

// 自定义你的上传逻辑
function handleFile(e) {
  const file = e.target.files[0]
  processImage(file)
}
</script>

<template>
  <input type="file" @change="handleFile">
  <img v-if="watermarkedImageUrl" :src="watermarkedImageUrl">
  <button @click="downloadWatermarkedImage()">下载</button>
</template>
```

你完全控制 UI，水印逻辑全部由 composable 搞定。

#### 方案三：搬整个组件（最快但最重）

如果你想要跟本项目一模一样的完整体验：

```
复制这些文件：
  src/components/WatermarkTool.vue
  src/components/ImageUploader.vue
  src/components/ImagePreview.vue
  src/components/WatermarkSettings.vue
  src/composables/useWatermark.js
  src/directives/vWatermark.js
```

然后在你的页面中引入 `<WatermarkTool />` 即可。

---

### 4.7 性能考量

#### Canvas 绘制性能

Canvas 绑制是**同步阻塞**的——在绘制完成之前，浏览器不会响应用户操作。对于一般尺寸的图片（< 4000px），这不是问题。但如果用户上传了一张 8000×6000 的高清原图：

- 创建 Canvas 需要分配 `8000 × 6000 × 4 bytes ≈ 183MB` 内存
- 绘制和导出可能需要 100ms 以上
- 全屏重复模式下，可能要画几百个水印

**优化建议**：
1. 在 `loadImageFromFile` 时检测图片尺寸，超过阈值提示用户
2. 考虑使用 `OffscreenCanvas` + Web Worker 把绘制移到后台线程
3. 重复模式下，先把一个水印画到小 Canvas 上，再用 `createPattern` 创建填充图案

#### 内存管理

项目中有两个地方需要注意内存管理：

```js
// 1. URL.createObjectURL 创建的 URL 要手动释放
if (originalImageUrl.value) {
  URL.revokeObjectURL(originalImageUrl.value)  // 释放旧的 URL
}

// 2. 组件卸载时清理所有资源
onUnmounted(() => {
  cleanup()  // 调用 composable 的 cleanup 方法
})
```

`URL.createObjectURL` 创建的 blob URL 不会自动释放——只要 URL 还在，浏览器就会把整个文件保留在内存中。如果用户反复上传图片但不释放旧的 URL，内存会一直涨。所以每次上传新图前，都要先 `revokeObjectURL` 释放旧的。

---

### 4.8 总结

**架构要点**：

1. **分层清晰**：表现层（组件）、逻辑层（composable）、指令层各司其职
2. **单向数据流**：数据通过 props 向下传，事件通过 emit 向上报
3. **Composable 复用**：`useWatermark` 封装了所有业务逻辑，组件只负责 UI
4. **零后端依赖**：纯前端应用，构建后只需要静态文件服务器

**部署要点**：

1. `npm run build` 生成 `dist/` 目录
2. `dist/` 可以部署到任何静态服务器（GitHub Pages、Netlify、Nginx 等）
3. 不需要 Node.js 运行时，任何能提供 HTML/JS/CSS 的服务都行

**复用要点**：

| 方案 | 需要复制的文件 | 适用场景 |
|------|-------------|---------|
| v-watermark 指令 | `vWatermark.js`（1 个文件） | 只需给 img 加水印 |
| useWatermark composable | `useWatermark.js`（1 个文件） | 需要完整逻辑但自定义 UI |
| 整套组件 | 4 个组件 + 2 个 JS（6 个文件） | 需要完整的交互体验 |

**一句话总结**：
> 架构的核心思想是"关注点分离"——组件管展示、composable 管逻辑、指令管复用、Vite 管构建。各做各的事，合起来就是一个完整的产品
