<template>
  <div class="preview-card">
    <h3 class="preview-title">
      <span class="title-icon">{{ icon }}</span>
      {{ title }}
    </h3>
    <div class="image-box">
      <img
        v-if="imageUrl"
        :src="imageUrl"
        :alt="title"
        class="preview-image"
      >
      <span v-else class="placeholder">{{ placeholder }}</span>
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  icon: {
    type: String,
    default: '🖼️'
  },
  imageUrl: {
    type: String,
    default: ''
  },
  placeholder: {
    type: String,
    default: '暂无图片'
  }
})
</script>

<style scoped>
.preview-card {
  flex: 1;
  min-width: 250px;
}

.preview-title {
  margin: 0 0 12px 0;
  color: #2c3e50;
  border-left: 4px solid #3498db;
  padding-left: 12px;
  font-size: 18px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.title-icon {
  font-size: 20px;
}

.image-box {
  background: #f8f9fa;
  border-radius: 12px;
  padding: 16px;
  text-align: center;
  min-height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #e9ecef;
}

.preview-image {
  max-width: 100%;
  max-height: 500px;
  object-fit: contain;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.placeholder {
  color: #aaa;
  font-size: 14px;
}
</style>
