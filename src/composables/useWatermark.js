/**
 * 水印处理 Composable - 增强版
 * 支持位置、大小、重复、旋转、阴影等自定义配置
 */
import { ref, reactive, computed } from 'vue'

// 水印位置枚举
export const WATERMARK_POSITIONS = {
  TOP_LEFT: 'top-left',
  TOP_CENTER: 'top-center',
  TOP_RIGHT: 'top-right',
  CENTER_LEFT: 'center-left',
  CENTER: 'center',
  CENTER_RIGHT: 'center-right',
  BOTTOM_LEFT: 'bottom-left',
  BOTTOM_CENTER: 'bottom-center',
  BOTTOM_RIGHT: 'bottom-right'
}

// 重复模式枚举
export const REPEAT_MODES = {
  NONE: 'none',
  HORIZONTAL: 'horizontal',
  VERTICAL: 'vertical',
  BOTH: 'both'
}

// 默认配置
const DEFAULT_CONFIG = {
  // 文字内容
  line1: '仿制呀',
  line2: 'www.pingping.top',

  // 样式
  color: '#ff0000',
  fontSize: 24,
  fontSizeRatio: 0,
  fontFamily: '"Microsoft YaHei", "PingFang SC", Arial, sans-serif',
  opacity: 1,

  // 位置
  position: WATERMARK_POSITIONS.BOTTOM_RIGHT,

  // 边距
  marginX: 20,
  marginY: 20,

  // 重复
  repeatMode: REPEAT_MODES.NONE,
  repeatSpacingX: 100,
  repeatSpacingY: 80,

  // 旋转
  rotation: 0,

  // 阴影配置
  shadowEnabled: false,
  shadowColor: '#000000',
  shadowBlur: 4,
  shadowOffsetX: 2,
  shadowOffsetY: 2,

  // 输出格式
  outputFormat: 'png'
}

export function useWatermark() {
  // 状态
  const originalImage = ref(null)
  const originalImageUrl = ref('')
  const watermarkedImageUrl = ref('')
  const isProcessing = ref(false)
  const error = ref(null)

  // 配置
  const config = reactive({ ...DEFAULT_CONFIG })

  // 计算属性
  const hasOriginalImage = computed(() => !!originalImage.value)
  const hasWatermarkedImage = computed(() => !!watermarkedImageUrl.value)
  const canDownload = computed(() => hasWatermarkedImage.value)

  // 可用的位置列表
  const positionOptions = Object.values(WATERMARK_POSITIONS)
  const repeatModeOptions = Object.values(REPEAT_MODES)

  /**
   * 加载图片
   */
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('图片加载失败'))
      img.src = src
    })
  }

  /**
   * 从文件加载图片
   */
  async function loadImageFromFile(file) {
    if (!file.type.startsWith('image/')) {
      error.value = '请选择图片文件'
      return false
    }

    try {
      isProcessing.value = true
      error.value = null

      const imageUrl = URL.createObjectURL(file)

      if (originalImageUrl.value) {
        URL.revokeObjectURL(originalImageUrl.value)
      }
      originalImageUrl.value = imageUrl

      const img = await loadImage(imageUrl)
      originalImage.value = img

      return true
    } catch (err) {
      error.value = `图片加载失败: ${err.message}`
      return false
    } finally {
      isProcessing.value = false
    }
  }

  /**
   * 计算字体大小
   */
  function calculateFontSize(canvas) {
    if (config.fontSizeRatio > 0) {
      return Math.max(12, Math.floor(canvas.height * config.fontSizeRatio))
    }
    return config.fontSize
  }

  /**
   * 根据位置获取文字对齐方式
   */
  function getTextAlign() {
    if (config.position.includes('center')) return 'center'
    if (config.position.includes('right')) return 'right'
    return 'left'
  }

  /**
   * 获取位置坐标
   * 返回的 x 根据 textAlign 含义：
   *   - left: x 是文字左边缘
   *   - center: x 是文字中心点
   *   - right: x 是文字右边缘
   */
  function getPositionCoordinates(canvas, watermarkWidth, watermarkHeight) {
    const x = config.marginX
    const y = config.marginY
    const w = canvas.width
    const h = canvas.height

    let posX = 0
    let posY = 0

    switch (config.position) {
      case WATERMARK_POSITIONS.TOP_LEFT:
        posX = x
        posY = y + watermarkHeight
        break
      case WATERMARK_POSITIONS.TOP_CENTER:
        posX = w / 2
        posY = y + watermarkHeight
        break
      case WATERMARK_POSITIONS.TOP_RIGHT:
        posX = w - x
        posY = y + watermarkHeight
        break
      case WATERMARK_POSITIONS.CENTER_LEFT:
        posX = x
        posY = (h + watermarkHeight) / 2
        break
      case WATERMARK_POSITIONS.CENTER:
        posX = w / 2
        posY = (h + watermarkHeight) / 2
        break
      case WATERMARK_POSITIONS.CENTER_RIGHT:
        posX = w - x
        posY = (h + watermarkHeight) / 2
        break
      case WATERMARK_POSITIONS.BOTTOM_LEFT:
        posX = x
        posY = h - y
        break
      case WATERMARK_POSITIONS.BOTTOM_CENTER:
        posX = w / 2
        posY = h - y
        break
      case WATERMARK_POSITIONS.BOTTOM_RIGHT:
      default:
        posX = w - x
        posY = h - y
        break
    }

    return { x: posX, y: posY }
  }

  /**
   * 测量水印文字尺寸
   */
  function measureWatermark(ctx, fontSize) {
    ctx.font = `${fontSize}px ${config.fontFamily}`
    const line1Width = ctx.measureText(config.line1).width
    const line2Width = config.line2 ? ctx.measureText(config.line2).width : 0
    const width = Math.max(line1Width, line2Width)
    const height = fontSize * 2.2
    return { width, height }
  }

  /**
   * 绘制单条水印（带旋转和阴影支持）
   */
  function drawSingleWatermark(ctx, startX, startY, fontSize) {
    ctx.font = `${fontSize}px ${config.fontFamily}`
    ctx.fillStyle = config.color
    ctx.globalAlpha = config.opacity
    ctx.textBaseline = 'bottom'

    // 设置阴影
    if (config.shadowEnabled) {
      ctx.shadowColor = config.shadowColor
      ctx.shadowBlur = config.shadowBlur
      ctx.shadowOffsetX = config.shadowOffsetX
      ctx.shadowOffsetY = config.shadowOffsetY
    }

    const lineHeight = fontSize * 1.3
    const align = getTextAlign()
    ctx.textAlign = align

    // 旋转中心点
    if (config.rotation !== 0) {
      ctx.save()
      const textWidth = Math.max(
        config.line1 ? ctx.measureText(config.line1).width : 0,
        config.line2 ? ctx.measureText(config.line2).width : 0
      )
      let centerX = startX
      if (align === 'left') centerX = startX + textWidth / 2
      else if (align === 'right') centerX = startX - textWidth / 2
      const centerY = startY - lineHeight / 2
      ctx.translate(centerX, centerY)
      ctx.rotate((config.rotation * Math.PI) / 180)
      ctx.translate(-centerX, -centerY)
    }

    // 绘制第一行（仿制呀）- 在上方
    if (config.line1) {
      ctx.fillText(config.line1, startX, startY - lineHeight)
    }

    // 绘制第二行（www.pingping.top）- 在下方
    if (config.line2) {
      ctx.fillText(config.line2, startX, startY)
    }

    if (config.rotation !== 0) {
      ctx.restore()
    }

    // 重置阴影
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 0

    ctx.globalAlpha = 1
  }

  /**
   * 绘制重复水印
   */
  function drawRepeatedWatermarks(ctx, canvas, fontSize, watermarkWidth, watermarkHeight) {
    const positions = []
    const align = getTextAlign()

    // 计算重复范围
    let stepX, stepY
    switch (config.repeatMode) {
      case REPEAT_MODES.HORIZONTAL:
        stepX = watermarkWidth + config.repeatSpacingX
        stepY = 0
        break
      case REPEAT_MODES.VERTICAL:
        stepX = 0
        stepY = watermarkHeight + config.repeatSpacingY
        break
      case REPEAT_MODES.BOTH:
        stepX = watermarkWidth + config.repeatSpacingX
        stepY = watermarkHeight + config.repeatSpacingY
        break
      default:
        return
    }

    // 生成所有位置
    const maxX = canvas.width + watermarkWidth
    const maxY = canvas.height + watermarkHeight

    for (let y = -watermarkHeight; y < maxY; y += (stepY || maxY)) {
      for (let x = -watermarkWidth; x < maxX; x += (stepX || maxX)) {
        let drawX = x
        let drawY = y

        // 根据对齐方式调整 X 坐标
        if (align === 'center') {
          drawX = x + watermarkWidth / 2
        } else if (align === 'right') {
          drawX = x + watermarkWidth
        }

        positions.push({ x: drawX, y: drawY + watermarkHeight })
      }
    }

    // 绘制所有水印
    for (const pos of positions) {
      if (pos.x >= -watermarkWidth && pos.x <= canvas.width + watermarkWidth &&
          pos.y >= 0 && pos.y <= canvas.height + watermarkHeight) {
        drawSingleWatermark(ctx, pos.x, pos.y, fontSize)
      }
    }
  }

  /**
   * 添加水印
   */
  function addWatermark(sourceImage = null) {
    const img = sourceImage || originalImage.value
    if (!img) {
      error.value = '没有可处理的图片'
      return null
    }

    try {
      isProcessing.value = true
      error.value = null

      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')

      // 绘制原图
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

      // 计算字体大小
      const fontSize = calculateFontSize(canvas)

      // 测量水印尺寸
      ctx.font = `${fontSize}px ${config.fontFamily}`
      const watermarkSize = measureWatermark(ctx, fontSize)

      // 根据重复模式绘制水印
      if (config.repeatMode === REPEAT_MODES.NONE) {
        // 单个水印
        const pos = getPositionCoordinates(canvas, watermarkSize.width, watermarkSize.height)
        drawSingleWatermark(ctx, pos.x, pos.y, fontSize)
      } else {
        // 重复水印
        drawRepeatedWatermarks(ctx, canvas, fontSize, watermarkSize.width, watermarkSize.height)
      }

      // 导出
      const format = config.outputFormat === 'jpeg' ? 'image/jpeg' : 'image/png'
      const quality = config.outputFormat === 'jpeg' ? 0.92 : undefined
      const dataUrl = canvas.toDataURL(format, quality)

      if (watermarkedImageUrl.value) {
        URL.revokeObjectURL(watermarkedImageUrl.value)
      }
      watermarkedImageUrl.value = dataUrl

      return dataUrl
    } catch (err) {
      error.value = `水印处理失败: ${err.message}`
      return null
    } finally {
      isProcessing.value = false
    }
  }

  /**
   * 处理图片（完整流程）
   */
  async function processImage(file) {
    const loaded = await loadImageFromFile(file)
    if (loaded) {
      addWatermark()
    }
  }

  /**
   * 重新应用水印（当配置改变时）
   */
  function reapplyWatermark() {
    if (hasOriginalImage.value) {
      addWatermark()
    }
  }

  /**
   * 下载
   */
  function downloadWatermarkedImage(filename = 'watermarked_image.png') {
    if (!watermarkedImageUrl.value) {
      error.value = '没有可下载的图片'
      return
    }

    const link = document.createElement('a')
    link.download = filename
    link.href = watermarkedImageUrl.value
    link.click()
  }

  /**
   * 重置
   */
  function reset() {
    if (originalImageUrl.value) {
      URL.revokeObjectURL(originalImageUrl.value)
    }
    if (watermarkedImageUrl.value) {
      URL.revokeObjectURL(watermarkedImageUrl.value)
    }
    originalImage.value = null
    originalImageUrl.value = ''
    watermarkedImageUrl.value = ''
    error.value = null
  }

  /**
   * 重置配置到默认值
   */
  function resetConfig() {
    Object.assign(config, DEFAULT_CONFIG)
  }

  /**
   * 清理
   */
  function cleanup() {
    reset()
  }

  return {
    // 状态
    originalImage,
    originalImageUrl,
    watermarkedImageUrl,
    isProcessing,
    error,
    // 配置
    config,
    // 选项
    positionOptions,
    repeatModeOptions,
    WATERMARK_POSITIONS,
    REPEAT_MODES,
    // 计算属性
    hasOriginalImage,
    hasWatermarkedImage,
    canDownload,
    // 方法
    loadImageFromFile,
    processImage,
    addWatermark,
    reapplyWatermark,
    downloadWatermarkedImage,
    reset,
    resetConfig,
    cleanup
  }
}
