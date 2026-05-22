<template>
  <div
    class="upload-area"
    :class="{ 'is-dragover': isDragover }"
    @click="triggerFileInput"
    @dragover.prevent="onDragover"
    @dragleave="onDragleave"
    @drop.prevent="onDrop"
  >
    <input
      ref="fileInputRef"
      type="file"
      :accept="acceptTypes"
      class="upload-input"
      @change="onFileChange"
    >
    <div class="upload-content">
      <div class="upload-icon">📸</div>
      <p class="upload-text">点击或拖拽图片至此区域</p>
      <p class="upload-hint">支持 {{ supportedFormats.join('、') }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  acceptTypes: {
    type: String,
    default: 'image/jpeg,image/png,image/webp,image/bmp'
  }
})

const emit = defineEmits(['file-selected'])

const fileInputRef = ref(null)
const isDragover = ref(false)

const supportedFormats = ['JPG', 'PNG', 'WebP', 'BMP']

function triggerFileInput() {
  fileInputRef.value?.click()
}

function onFileChange(event) {
  const file = event.target.files?.[0]
  if (file) {
    emitFile(file)
  }
  // 重置 input 以允许选择相同文件
  event.target.value = ''
}

function onDragover(event) {
  isDragover.value = true
}

function onDragleave() {
  isDragover.value = false
}

function onDrop(event) {
  isDragover.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file && file.type.startsWith('image/')) {
    emitFile(file)
  }
}

function emitFile(file) {
  emit('file-selected', file)
}
</script>

<style scoped>
.upload-area {
  border: 2px dashed #3498db;
  border-radius: 12px;
  padding: 40px 20px;
  text-align: center;
  cursor: pointer;
  background: #f8faff;
  transition: all 0.2s ease;
}

.upload-area:hover,
.upload-area.is-dragover {
  background: #eef2ff;
  border-color: #2980b9;
}

.upload-input {
  display: none;
}

.upload-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.upload-icon {
  font-size: 48px;
  line-height: 1;
}

.upload-text {
  margin: 0;
  font-size: 16px;
  color: #2c3e50;
}

.upload-hint {
  margin: 0;
  font-size: 12px;
  color: #888;
}
</style>
