<template>
  <div class="settings-panel">
    <div class="settings-header" @click="isExpanded = !isExpanded">
      <h3>⚙️ 水印设置</h3>
      <span class="toggle-icon">{{ isExpanded ? '▼' : '▶' }}</span>
    </div>

    <div v-show="isExpanded" class="settings-content">
      <!-- 文字内容 -->
      <div class="settings-section">
        <h4>📝 文字内容</h4>
        <div class="form-group">
          <label>第一行文字</label>
          <input
            v-model="localConfig.line1"
            type="text"
            placeholder="第一行文字"
            @input="emitUpdate"
          >
        </div>
        <div class="form-group">
          <label>第二行文字</label>
          <input
            v-model="localConfig.line2"
            type="text"
            placeholder="第二行文字"
            @input="emitUpdate"
          >
        </div>
      </div>

      <!-- 样式设置 -->
      <div class="settings-section">
        <h4>🎨 样式</h4>
        <div class="form-row">
          <div class="form-group">
            <label>颜色</label>
            <div class="color-input">
              <input
                v-model="localConfig.color"
                type="color"
                @input="emitUpdate"
              >
              <span>{{ localConfig.color }}</span>
            </div>
          </div>
          <div class="form-group">
            <label>透明度</label>
            <input
              v-model.number="localConfig.opacity"
              type="range"
              min="0.1"
              max="1"
              step="0.1"
              @input="emitUpdate"
            >
            <span>{{ Math.round(localConfig.opacity * 100) }}%</span>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>字体大小 (px)</label>
            <input
              v-model.number="localConfig.fontSize"
              type="number"
              min="8"
              max="200"
              @input="emitUpdate"
            >
          </div>
          <div class="form-group">
            <label>旋转角度</label>
            <input
              v-model.number="localConfig.rotation"
              type="range"
              min="-180"
              max="180"
              @input="emitUpdate"
            >
            <span>{{ localConfig.rotation }}°</span>
          </div>
        </div>

        <!-- 阴影设置 -->
        <div class="shadow-section">
          <label class="checkbox-label">
            <input
              v-model="localConfig.shadowEnabled"
              type="checkbox"
              @change="emitUpdate"
            >
            <span>启用阴影效果</span>
          </label>
          <div v-if="localConfig.shadowEnabled" class="shadow-options">
            <div class="form-row">
              <div class="form-group">
                <label>阴影颜色</label>
                <div class="color-input">
                  <input
                    v-model="localConfig.shadowColor"
                    type="color"
                    @input="emitUpdate"
                  >
                  <span>{{ localConfig.shadowColor }}</span>
                </div>
              </div>
              <div class="form-group">
                <label>模糊程度</label>
                <input
                  v-model.number="localConfig.shadowBlur"
                  type="number"
                  min="0"
                  max="20"
                  @input="emitUpdate"
                >
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>X偏移</label>
                <input
                  v-model.number="localConfig.shadowOffsetX"
                  type="number"
                  min="-20"
                  max="20"
                  @input="emitUpdate"
                >
              </div>
              <div class="form-group">
                <label>Y偏移</label>
                <input
                  v-model.number="localConfig.shadowOffsetY"
                  type="number"
                  min="-20"
                  max="20"
                  @input="emitUpdate"
                >
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 位置设置 -->
      <div class="settings-section">
        <h4>📍 位置</h4>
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
        <div class="form-row">
          <div class="form-group">
            <label>水平边距</label>
            <input
              v-model.number="localConfig.marginX"
              type="number"
              min="0"
              max="200"
              @input="emitUpdate"
            >
          </div>
          <div class="form-group">
            <label>垂直边距</label>
            <input
              v-model.number="localConfig.marginY"
              type="number"
              min="0"
              max="200"
              @input="emitUpdate"
            >
          </div>
        </div>
      </div>

      <!-- 重复设置 -->
      <div class="settings-section">
        <h4>🔁 重复模式</h4>
        <div class="repeat-options">
          <label class="radio-label" v-for="mode in repeatModeOptions" :key="mode">
            <input
              v-model="localConfig.repeatMode"
              type="radio"
              :value="mode"
              @change="emitUpdate"
            >
            <span>{{ getRepeatLabel(mode) }}</span>
          </label>
        </div>
        <div v-if="localConfig.repeatMode !== 'none'" class="form-row">
          <div class="form-group">
            <label>水平间距</label>
            <input
              v-model.number="localConfig.repeatSpacingX"
              type="number"
              min="0"
              max="500"
              @input="emitUpdate"
            >
          </div>
          <div class="form-group">
            <label>垂直间距</label>
            <input
              v-model.number="localConfig.repeatSpacingY"
              type="number"
              min="0"
              max="500"
              @input="emitUpdate"
            >
          </div>
        </div>
      </div>

      <!-- 输出设置 -->
      <div class="settings-section">
        <h4>📤 输出格式</h4>
        <div class="format-options">
          <label class="radio-label">
            <input
              v-model="localConfig.outputFormat"
              type="radio"
              value="png"
              @change="emitUpdate"
            >
            <span>PNG (透明背景)</span>
          </label>
          <label class="radio-label">
            <input
              v-model="localConfig.outputFormat"
              type="radio"
              value="jpeg"
              @change="emitUpdate"
            >
            <span>JPEG (较小体积)</span>
          </label>
        </div>
      </div>

      <!-- 重置按钮 -->
      <div class="settings-actions">
        <button class="btn-reset" @click="handleReset">🔄 重置设置</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch } from 'vue'
import { WATERMARK_POSITIONS, REPEAT_MODES } from '../composables/useWatermark'

const props = defineProps({
  config: {
    type: Object,
    required: true
  },
  positionOptions: {
    type: Array,
    default: () => Object.values(WATERMARK_POSITIONS)
  },
  repeatModeOptions: {
    type: Array,
    default: () => Object.values(REPEAT_MODES)
  }
})

const emit = defineEmits(['update', 'reset'])

const isExpanded = ref(true)
const localConfig = reactive({ ...props.config })

// 监听外部配置变化
watch(() => props.config, (newConfig) => {
  Object.assign(localConfig, newConfig)
}, { deep: true })

function emitUpdate() {
  emit('update', { ...localConfig })
}

function selectPosition(position) {
  localConfig.position = position
  emitUpdate()
}

function handleReset() {
  emit('reset')
}

function getPositionIcon(position) {
  const icons = {
    'top-left': '↖',
    'top-center': '↑',
    'top-right': '↗',
    'center-left': '←',
    'center': '⊕',
    'center-right': '→',
    'bottom-left': '↙',
    'bottom-center': '↓',
    'bottom-right': '↘'
  }
  return icons[position] || '•'
}

function getPositionLabel(position) {
  const labels = {
    'top-left': '左上',
    'top-center': '上中',
    'top-right': '右上',
    'center-left': '左中',
    'center': '居中',
    'center-right': '右中',
    'bottom-left': '左下',
    'bottom-center': '下中',
    'bottom-right': '右下'
  }
  return labels[position] || position
}

function getRepeatLabel(mode) {
  const labels = {
    'none': '无重复',
    'horizontal': '水平重复',
    'vertical': '垂直重复',
    'both': '全屏重复'
  }
  return labels[mode] || mode
}
</script>

<style scoped>
.settings-panel {
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  margin-bottom: 20px;
  overflow: hidden;
}

.settings-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: #f8f9fa;
  cursor: pointer;
  user-select: none;
}

.settings-header:hover {
  background: #e9ecef;
}

.settings-header h3 {
  margin: 0;
  font-size: 16px;
  color: #2c3e50;
}

.toggle-icon {
  font-size: 12px;
  color: #666;
}

.settings-content {
  padding: 20px;
}

.settings-section {
  margin-bottom: 24px;
}

.settings-section:last-child {
  margin-bottom: 0;
}

.settings-section h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: #34495e;
  border-bottom: 1px solid #eee;
  padding-bottom: 8px;
}

.form-group {
  margin-bottom: 12px;
}

.form-group label {
  display: block;
  font-size: 12px;
  color: #666;
  margin-bottom: 4px;
}

.form-group input[type="text"],
.form-group input[type="number"] {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 14px;
  transition: border-color 0.2s;
}

.form-group input[type="text"]:focus,
.form-group input[type="number"]:focus {
  outline: none;
  border-color: #3498db;
}

.form-row {
  display: flex;
  gap: 16px;
}

.form-row .form-group {
  flex: 1;
}

.color-input {
  display: flex;
  align-items: center;
  gap: 8px;
}

.color-input input[type="color"] {
  width: 40px;
  height: 32px;
  padding: 0;
  border: 1px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
}

.color-input span {
  font-size: 12px;
  color: #666;
}

input[type="range"] {
  width: 100%;
  margin: 8px 0;
}

.position-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 12px;
}

.position-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px 8px;
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  background: white;
  cursor: pointer;
  transition: all 0.2s;
}

.position-btn:hover {
  border-color: #3498db;
  background: #f0f7ff;
}

.position-btn.active {
  border-color: #3498db;
  background: #e8f4fd;
}

.position-icon {
  font-size: 18px;
  margin-bottom: 4px;
}

.position-label {
  font-size: 11px;
  color: #666;
}

.repeat-options,
.format-options {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
}

.radio-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #333;
  cursor: pointer;
}

.radio-label input[type="radio"] {
  accent-color: #3498db;
}

/* 阴影设置样式 */
.shadow-section {
  margin-top: 16px;
  padding: 12px;
  background: #f8f9fa;
  border-radius: 8px;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #333;
  cursor: pointer;
  margin-bottom: 12px;
}

.checkbox-label input[type="checkbox"] {
  accent-color: #3498db;
  width: 16px;
  height: 16px;
}

.shadow-options {
  margin-top: 8px;
}

.settings-actions {
  padding-top: 16px;
  border-top: 1px solid #eee;
}

.btn-reset {
  padding: 8px 16px;
  border: 1px solid #ddd;
  border-radius: 6px;
  background: white;
  color: #666;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-reset:hover {
  background: #f8f9fa;
  border-color: #999;
}
</style>
