<template>
  <div class="watermark-tool">
    <header class="tool-header">
      <h1>🖼️ 图片水印工具</h1>
      <p class="tool-description">上传图片并添加自定义水印</p>
    </header>

    <!-- 上传区域 -->
    <ImageUploader @file-selected="handleFileSelected" />

    <!-- 设置面板 -->
    <WatermarkSettings
      :config="config"
      :position-options="positionOptions"
      :repeat-mode-options="repeatModeOptions"
      @update="handleConfigUpdate"
      @reset="handleResetConfig"
    />

    <!-- 预览区域 -->
    <div v-if="hasOriginalImage" class="preview-section">
      <div class="preview-row">
        <ImagePreview
          title="原图"
          icon="📷"
          :image-url="originalImageUrl"
          placeholder="尚未上传图片"
        />
        <ImagePreview
          title="添加水印后"
          icon="✨"
          :image-url="watermarkedImageUrl"
          placeholder="等待处理"
        />
      </div>
    </div>

    <!-- 操作按钮 -->
    <div v-if="hasWatermarkedImage" class="action-section">
      <button
        class="btn btn-download"
        :disabled="!canDownload"
        @click="handleDownload"
      >
        💾 下载带水印的图片
      </button>
    </div>

    <!-- 加载状态 -->
    <div v-if="isProcessing" class="loading-overlay">
      <div class="spinner"></div>
      <span>处理中...</span>
    </div>

    <!-- 错误提示 -->
    <div v-if="error" class="error-message" @click="error = null">
      ❌ {{ error }}
    </div>

    <!-- 功能说明 -->
    <footer class="tool-footer">
      <div class="feature-grid">
        <div class="feature-item">
          <span class="feature-icon">📍</span>
          <span>9宫格位置</span>
        </div>
        <div class="feature-item">
          <span class="feature-icon">🎨</span>
          <span>颜色/透明度</span>
        </div>
        <div class="feature-item">
          <span class="feature-icon">🔁</span>
          <span>平铺重复</span>
        </div>
        <div class="feature-item">
          <span class="feature-icon">🔄</span>
          <span>自由旋转</span>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { onUnmounted } from 'vue'
import ImageUploader from './ImageUploader.vue'
import ImagePreview from './ImagePreview.vue'
import WatermarkSettings from './WatermarkSettings.vue'
import { useWatermark } from '../composables/useWatermark'

// 使用水印 composable
const {
  originalImageUrl,
  watermarkedImageUrl,
  isProcessing,
  error,
  config,
  positionOptions,
  repeatModeOptions,
  hasOriginalImage,
  hasWatermarkedImage,
  canDownload,
  processImage,
  reapplyWatermark,
  downloadWatermarkedImage,
  resetConfig,
  cleanup
} = useWatermark()

// 处理文件选择
async function handleFileSelected(file) {
  error.value = null
  await processImage(file)
}

// 处理配置更新
function handleConfigUpdate(newConfig) {
  Object.assign(config, newConfig)
  reapplyWatermark()
}

// 处理重置配置
function handleResetConfig() {
  resetConfig()
  reapplyWatermark()
}

// 处理下载
function handleDownload() {
  const filename = config.outputFormat === 'jpeg' 
    ? 'watermarked_image.jpg' 
    : 'watermarked_image.png'
  downloadWatermarkedImage(filename)
}

// 组件卸载时清理资源
onUnmounted(() => {
  cleanup()
})
</script>

<style scoped>
.watermark-tool {
  max-width: 1000px;
  margin: 0 auto;
  background: white;
  border-radius: 16px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.05);
  padding: 24px;
  position: relative;
}

.tool-header {
  text-align: center;
  margin-bottom: 24px;
}

.tool-header h1 {
  margin: 0 0 8px 0;
  color: #2c3e50;
  font-size: 1.8rem;
}

.tool-description {
  margin: 0;
  color: #666;
  font-size: 14px;
}

.preview-section {
  margin-top: 20px;
}

.preview-row {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
}

.action-section {
  margin-top: 24px;
  text-align: center;
}

.btn {
  background: #3498db;
  border: none;
  color: white;
  padding: 12px 32px;
  border-radius: 40px;
  font-size: 1rem;
  cursor: pointer;
  transition: background 0.2s;
}

.btn:hover:not(:disabled) {
  background: #2980b9;
}

.btn:disabled {
  background: #bdc3c7;
  cursor: not-allowed;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.9);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  border-radius: 16px;
  z-index: 10;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #e0e0e0;
  border-top-color: #3498db;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.error-message {
  margin-top: 16px;
  padding: 12px 16px;
  background: #f8d7da;
  border: 1px solid #f5c6cb;
  border-radius: 8px;
  color: #721c24;
  cursor: pointer;
  text-align: center;
}

.tool-footer {
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid #eee;
}

.feature-grid {
  display: flex;
  justify-content: center;
  gap: 24px;
  flex-wrap: wrap;
}

.feature-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #888;
}

.feature-icon {
  font-size: 16px;
}

/* 响应式 */
@media (max-width: 768px) {
  .preview-row {
    flex-direction: column;
  }
  
  .feature-grid {
    gap: 16px;
  }
}
</style>
