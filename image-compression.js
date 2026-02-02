// 图片压缩处理模块
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

/**
 * 计算保持宽高比的新尺寸，并通过添加空白限制宽高比在1:3到3:1之间
 * @param {number} originalWidth - 原始宽度
 * @param {number} originalHeight - 原始高度
 * @param {number} maxPixels - 最大像素数
 * @param {number} maxWidth - 最大宽度，默认6000
 * @param {number} maxHeight - 最大高度，默认6000
 * @param {boolean} enforceAspectRatio - 是否强制宽高比限制，默认true
 * @returns {object} 新的宽度和高度，以及是否需要添加空白
 */
function calculateNewDimensions(originalWidth, originalHeight, maxPixels = 36000000, maxWidth = 6000, maxHeight = 6000, enforceAspectRatio = true) {
  const currentPixels = originalWidth * originalHeight;
  
  // 检查是否需要压缩
  const needsPixelReduction = currentPixels > maxPixels;
  const needsWidthReduction = originalWidth > maxWidth;
  const needsHeightReduction = originalHeight > maxHeight;
  
  let newWidth = originalWidth;
  let newHeight = originalHeight;
  let needsPadding = false;
  let paddingInfo = null;
  
  // 首先处理尺寸限制（宽度和高度）
  if (needsPixelReduction || needsWidthReduction || needsHeightReduction) {
    if (needsWidthReduction || needsHeightReduction) {
      const widthScale = maxWidth / originalWidth;
      const heightScale = maxHeight / originalHeight;
      
      // 选择更严格的缩放比例以确保两个维度都在限制内
      const dimensionScale = Math.min(widthScale, heightScale);
      
      newWidth = Math.round(originalWidth * dimensionScale);
      newHeight = Math.round(originalHeight * dimensionScale);
      
      console.log(`📏 尺寸限制压缩: ${originalWidth}x${originalHeight} → ${newWidth}x${newHeight} (缩放比例: ${dimensionScale.toFixed(3)})`);
    }
    
    // 然后检查像素数限制
    const newPixels = newWidth * newHeight;
    if (newPixels > maxPixels) {
      const pixelScale = Math.sqrt(maxPixels / newPixels);
      
      newWidth = Math.round(newWidth * pixelScale);
      newHeight = Math.round(newHeight * pixelScale);
      
      console.log(`🎯 像素数限制压缩: ${Math.round(originalWidth * (newWidth/originalWidth))}x${Math.round(originalHeight * (newHeight/originalHeight))} → ${newWidth}x${newHeight} (像素缩放比例: ${pixelScale.toFixed(3)})`);
    }
  }
  
  // 检查并调整宽高比（1:3 到 3:1）
  if (enforceAspectRatio) {
    const aspectRatio = newWidth / newHeight;
    const minAspectRatio = 11/25; // 1:3
    const maxAspectRatio = 25/11; // 3:1
    
    if (aspectRatio < minAspectRatio || aspectRatio > maxAspectRatio) {
      needsPadding = true;
      
      let finalWidth = newWidth;
      let finalHeight = newHeight;
      
      if (aspectRatio < minAspectRatio) {
        // 图片太高，需要在左右添加空白
        finalWidth = Math.round(newHeight * minAspectRatio);
        paddingInfo = {
          type: 'horizontal',
          originalAspectRatio: aspectRatio.toFixed(3),
          targetAspectRatio: minAspectRatio.toFixed(3),
          paddingWidth: finalWidth - newWidth,
          paddingHeight: 0
        };
        console.log(`📐 宽高比调整: ${aspectRatio.toFixed(3)} → ${minAspectRatio.toFixed(3)}, 添加水平空白 ${paddingInfo.paddingWidth}px`);
      } else if (aspectRatio > maxAspectRatio) {
        // 图片太宽，需要在上下添加空白
        finalHeight = Math.round(newWidth / maxAspectRatio);
        paddingInfo = {
          type: 'vertical',
          originalAspectRatio: aspectRatio.toFixed(3),
          targetAspectRatio: maxAspectRatio.toFixed(3),
          paddingWidth: 0,
          paddingHeight: finalHeight - newHeight
        };
        console.log(`📐 宽高比调整: ${aspectRatio.toFixed(3)} → ${maxAspectRatio.toFixed(3)}, 添加垂直空白 ${paddingInfo.paddingHeight}px`);
      }
      
      newWidth = finalWidth;
      newHeight = finalHeight;
    } else {
      console.log(`✅ 宽高比 ${aspectRatio.toFixed(3)} 在允许范围内 (${minAspectRatio.toFixed(3)} - ${maxAspectRatio.toFixed(3)})`);
    }
  }
  
  return {
    width: newWidth,
    height: newHeight,
    needsPadding,
    paddingInfo
  };
}

/**
 * 压缩图片到指定像素数和尺寸限制内，并限制宽高比在1:3到3:1之间
 * @param {string} inputPath - 输入文件路径
 * @param {string} outputPath - 输出文件路径
 * @param {number} maxPixels - 最大像素数，默认36000000
 * @param {number} quality - 压缩质量 (1-100)，默认85
 * @param {number} maxWidth - 最大宽度，默认6000
 * @param {number} maxHeight - 最大高度，默认6000
 * @param {boolean} enforceAspectRatio - 是否强制宽高比限制，默认true
 * @param {string} paddingColor - 空白填充颜色，默认白色
 * @returns {Promise<object>} 压缩结果信息
 */
export async function compressImage(inputPath, outputPath, maxPixels = 36000000, quality = 85, maxWidth = 6000, maxHeight = 6000, enforceAspectRatio = true, paddingColor = '#ffffff') {
  try {
    console.log(`🖼️ 开始压缩图片: ${path.basename(inputPath)}`);
    
    // 获取图片信息
    const metadata = await sharp(inputPath).metadata();
    const { width: originalWidth, height: originalHeight, format, size: originalSize } = metadata;
    
    console.log(`📏 原始尺寸: ${originalWidth}x${originalHeight}, 像素数: ${originalWidth * originalHeight}`);
    console.log(`📦 原始大小: ${(originalSize / 1024 / 1024).toFixed(2)}MB`);
    
    // 计算新尺寸（考虑像素数、尺寸限制和宽高比）
    const dimensionResult = calculateNewDimensions(
      originalWidth, 
      originalHeight, 
      maxPixels,
      maxWidth,
      maxHeight,
      enforceAspectRatio
    );
    
    const { width: newWidth, height: newHeight, needsPadding, paddingInfo } = dimensionResult;
    const newPixels = newWidth * newHeight;
    console.log(`🎯 目标尺寸: ${newWidth}x${newHeight}, 像素数: ${newPixels}`);
    
    // 创建Sharp实例
    let sharpInstance = sharp(inputPath);
    
    // 首先调整图片尺寸（不考虑宽高比限制）
    const resizeWidth = needsPadding ? 
      (paddingInfo.type === 'horizontal' ? newWidth - paddingInfo.paddingWidth : newWidth) :
      newWidth;
    const resizeHeight = needsPadding ? 
      (paddingInfo.type === 'vertical' ? newHeight - paddingInfo.paddingHeight : newHeight) :
      newHeight;
    
    if (resizeWidth !== originalWidth || resizeHeight !== originalHeight) {
      sharpInstance = sharpInstance.resize(resizeWidth, resizeHeight, {
        fit: 'inside',
        withoutEnlargement: true
      });
    }
    
    // 如果需要添加空白来调整宽高比
    if (needsPadding && paddingInfo) {
      console.log(`🎨 添加${paddingInfo.type === 'horizontal' ? '水平' : '垂直'}空白: ${paddingInfo.type === 'horizontal' ? paddingInfo.paddingWidth : paddingInfo.paddingHeight}px`);
      
      sharpInstance = sharpInstance.extend({
        top: paddingInfo.type === 'vertical' ? Math.floor(paddingInfo.paddingHeight / 2) : 0,
        bottom: paddingInfo.type === 'vertical' ? Math.ceil(paddingInfo.paddingHeight / 2) : 0,
        left: paddingInfo.type === 'horizontal' ? Math.floor(paddingInfo.paddingWidth / 2) : 0,
        right: paddingInfo.type === 'horizontal' ? Math.ceil(paddingInfo.paddingWidth / 2) : 0,
        background: paddingColor
      });
    }
    
    // 根据格式设置压缩选项
    switch (format) {
      case 'jpeg':
      case 'jpg':
        sharpInstance = sharpInstance.jpeg({ quality, progressive: true });
        break;
      case 'png':
        sharpInstance = sharpInstance.png({ 
          quality, 
          compressionLevel: 9,
          progressive: true
        });
        break;
      case 'webp':
        sharpInstance = sharpInstance.webp({ quality });
        break;
      default:
        // 对于其他格式，转换为JPEG
        sharpInstance = sharpInstance.jpeg({ quality, progressive: true });
        // 更新输出路径扩展名
        outputPath = outputPath.replace(/\.[^.]+$/, '.jpg');
        break;
    }
    
    // 执行压缩
    await sharpInstance.toFile(outputPath);
    
    // 获取压缩后的文件信息
    const compressedStats = fs.statSync(outputPath);
    const compressedSize = compressedStats.size;
    const compressedMetadata = await sharp(outputPath).metadata();
    
    const compressionRatio = ((originalSize - compressedSize) / originalSize * 100).toFixed(2);
    const pixelReduction = ((originalWidth * originalHeight - newPixels) / (originalWidth * originalHeight) * 100).toFixed(2);
    
    console.log(`✅ 压缩完成:`);
    console.log(`   📏 尺寸变化: ${originalWidth}x${originalHeight} → ${compressedMetadata.width}x${compressedMetadata.height}`);
    console.log(`   📦 大小变化: ${(originalSize / 1024 / 1024).toFixed(2)}MB → ${(compressedSize / 1024 / 1024).toFixed(2)}MB`);
    console.log(`   📊 压缩率: ${compressionRatio}%`);
    console.log(`   🎯 像素减少: ${pixelReduction}%`);
    if (needsPadding) {
      console.log(`   🎨 宽高比调整: ${paddingInfo.originalAspectRatio} → ${paddingInfo.targetAspectRatio}`);
    }
    
    return {
      success: true,
      originalSize,
      compressedSize,
      originalDimensions: { width: originalWidth, height: originalHeight },
      compressedDimensions: { width: compressedMetadata.width, height: compressedMetadata.height },
      originalPixels: originalWidth * originalHeight,
      compressedPixels: compressedMetadata.width * compressedMetadata.height,
      compressionRatio: parseFloat(compressionRatio),
      pixelReduction: parseFloat(pixelReduction),
      outputPath,
      format: compressedMetadata.format,
      aspectRatioAdjusted: needsPadding,
      paddingInfo: paddingInfo
    };
    
  } catch (error) {
    console.error('图片压缩失败:', error);
    throw new Error(`图片压缩失败: ${error.message}`);
  }
}

/**
 * 批量压缩图片
 * @param {Array<string>} inputPaths - 输入文件路径数组
 * @param {string} outputDir - 输出目录
 * @param {number} maxPixels - 最大像素数
 * @param {number} quality - 压缩质量
 * @param {number} maxWidth - 最大宽度，默认6000
 * @param {number} maxHeight - 最大高度，默认6000
 * @param {boolean} enforceAspectRatio - 是否强制宽高比限制，默认true
 * @param {string} paddingColor - 空白填充颜色，默认白色
 * @returns {Promise<Array>} 压缩结果数组
 */
export async function compressImages(inputPaths, outputDir, maxPixels = 36000000, quality = 85, maxWidth = 6000, maxHeight = 6000, enforceAspectRatio = true, paddingColor = '#ffffff') {
  const results = [];
  
  // 确保输出目录存在
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  for (const inputPath of inputPaths) {
    try {
      const fileName = path.basename(inputPath);
      const outputPath = path.join(outputDir, `compressed_${fileName}`);
      
      const result = await compressImage(inputPath, outputPath, maxPixels, quality, maxWidth, maxHeight, enforceAspectRatio, paddingColor);
      results.push({
        inputPath,
        ...result
      });
    } catch (error) {
      results.push({
        inputPath,
        success: false,
        error: error.message
      });
    }
  }
  
  return results;
}

/**
 * 检查图片是否需要压缩或宽高比调整
 * @param {string} imagePath - 图片路径
 * @param {number} maxPixels - 最大像素数
 * @param {number} maxWidth - 最大宽度，默认6000
 * @param {number} maxHeight - 最大高度，默认6000
 * @param {boolean} checkAspectRatio - 是否检查宽高比，默认true
 * @returns {Promise<object>} 检查结果
 */
export async function checkImageNeedsCompression(imagePath, maxPixels = 36000000, maxWidth = 6000, maxHeight = 6000, checkAspectRatio = true) {
  try {
    const metadata = await sharp(imagePath).metadata();
    const { width, height, size } = metadata;
    const currentPixels = width * height;
    const aspectRatio = width / height;
    
    const exceedsPixels = currentPixels > maxPixels;
    const exceedsWidth = width > maxWidth;
    const exceedsHeight = height > maxHeight;
    
    // 检查宽高比是否在1:3到3:1范围内
    const minAspectRatio = 1/3;
    const maxAspectRatio = 3/1;
    const aspectRatioOutOfRange = checkAspectRatio && (aspectRatio < minAspectRatio || aspectRatio > maxAspectRatio);
    
    const needsCompression = exceedsPixels || exceedsWidth || exceedsHeight || aspectRatioOutOfRange;
    
    let reasons = [];
    if (exceedsPixels) reasons.push(`像素数超限 (${currentPixels.toLocaleString()} > ${maxPixels.toLocaleString()})`);
    if (exceedsWidth) reasons.push(`宽度超限 (${width} > ${maxWidth})`);
    if (exceedsHeight) reasons.push(`高度超限 (${height} > ${maxHeight})`);
    if (aspectRatioOutOfRange) {
      if (aspectRatio < minAspectRatio) {
        reasons.push(`宽高比过小 (${aspectRatio.toFixed(3)} < ${minAspectRatio.toFixed(3)})，需要添加水平空白`);
      } else if (aspectRatio > maxAspectRatio) {
        reasons.push(`宽高比过大 (${aspectRatio.toFixed(3)} > ${maxAspectRatio.toFixed(3)})，需要添加垂直空白`);
      }
    }
    
    return {
      needsCompression,
      currentPixels,
      maxPixels,
      currentSize: size,
      dimensions: { width, height },
      aspectRatio: parseFloat(aspectRatio.toFixed(3)),
      limits: { maxWidth, maxHeight, maxPixels, minAspectRatio, maxAspectRatio },
      exceedsBy: exceedsPixels ? currentPixels - maxPixels : 0,
      exceedsWidth,
      exceedsHeight,
      exceedsPixels,
      aspectRatioOutOfRange,
      reasons
    };
  } catch (error) {
    throw new Error(`检查图片失败: ${error.message}`);
  }
}

/**
 * 获取推荐的压缩设置
 * @param {string} imagePath - 图片路径
 * @param {number} maxPixels - 最大像素数
 * @param {number} maxWidth - 最大宽度，默认6000
 * @param {number} maxHeight - 最大高度，默认6000
 * @param {boolean} checkAspectRatio - 是否检查宽高比，默认true
 * @returns {Promise<object>} 推荐设置
 */
export async function getRecommendedCompressionSettings(imagePath, maxPixels = 36000000, maxWidth = 6000, maxHeight = 6000, checkAspectRatio = true) {
  try {
    const metadata = await sharp(imagePath).metadata();
    const { width, height, format, size } = metadata;
    const currentPixels = width * height;
    
    const compressionCheck = await checkImageNeedsCompression(imagePath, maxPixels, maxWidth, maxHeight, checkAspectRatio);
    
    if (!compressionCheck.needsCompression) {
      return {
        needsCompression: false,
        message: '图片无需压缩或调整'
      };
    }
    
    const dimensionResult = calculateNewDimensions(width, height, maxPixels, maxWidth, maxHeight, checkAspectRatio);
    const { width: newWidth, height: newHeight, needsPadding, paddingInfo } = dimensionResult;
    const scale = (newWidth * newHeight) / (width * height);
    
    // 根据压缩程度推荐质量设置
    let recommendedQuality;
    if (scale > 0.8) {
      recommendedQuality = 90; // 轻微压缩，高质量
    } else if (scale > 0.6) {
      recommendedQuality = 85; // 中等压缩，平衡质量
    } else if (scale > 0.4) {
      recommendedQuality = 80; // 较大压缩，中等质量
    } else {
      recommendedQuality = 75; // 大幅压缩，较低质量
    }
    
    return {
      needsCompression: true,
      currentDimensions: { width, height },
      recommendedDimensions: { width: newWidth, height: newHeight },
      scale: parseFloat(scale.toFixed(3)),
      recommendedQuality,
      currentPixels,
      targetPixels: newWidth * newHeight,
      currentSize: size,
      format,
      aspectRatio: compressionCheck.aspectRatio,
      needsPadding,
      paddingInfo,
      compressionReasons: compressionCheck.reasons
    };
  } catch (error) {
    throw new Error(`获取推荐设置失败: ${error.message}`);
  }
}

// 导出内部函数供测试使用
export { calculateNewDimensions };