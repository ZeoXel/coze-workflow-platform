// 文件上传处理器 - 清理版本
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import config from './config.js';
import { uploadFileToCozeRaw } from './core-workflow-api.js';
import { compressImage, checkImageNeedsCompression } from './image-compression.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ==================== 存储配置 ====================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // 根据文件类型创建不同的子目录
    let subDir = 'others';
    if (file.mimetype.startsWith('image/')) {
      subDir = 'images';
    } else if (file.mimetype.startsWith('video/')) {
      subDir = 'videos';
    } else if (file.mimetype.startsWith('audio/')) {
      subDir = 'audios';
    }

    const uploadPath = path.join(__dirname, 'uploads', subDir);
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }

    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// ==================== 增强的上传处理中间件 ====================

/**
 * 创建增强的上传中间件，支持文件大小检查和Coze API上传
 * @param {object} multerConfig - multer配置
 * @param {string} fieldName - 表单字段名
 * @param {number} cozeUploadThreshold - Coze上传阈值（字节），默认1MB
 * @returns {function} 中间件函数
 */
function createEnhancedUploadMiddleware(multerConfig, fieldName, cozeUploadThreshold = 1 * 1024 * 1024) {
  const upload = multer(multerConfig);

  return (req, res, next) => {
    upload.single(fieldName)(req, res, async (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          error: err.message
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: '没有上传文件'
        });
      }

      try {
        // 处理文件上传（检查大小并决定是否上传到Coze）
        const processResult = await processFileUpload(
          req.file.path,
          req.file.originalname,
          cozeUploadThreshold
        );

        // 将处理结果添加到req对象中
        req.fileProcessResult = processResult;
        req.file.processResult = processResult;

        next();
      } catch (error) {
        console.error('文件处理失败:', error);

        // 清理已上传的本地文件
        if (req.file && req.file.path && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }

        return res.status(500).json({
          success: false,
          error: '文件处理失败: ' + error.message
        });
      }
    });
  };
}

// ==================== 文件类型过滤器 ====================

const imageFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp|bmp|tiff|svg/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('只支持图片文件 (jpeg, jpg, png, gif, webp, bmp, tiff, svg)'));
  }
};

const videoFilter = (req, file, cb) => {
  const allowedTypes = /mp4|mov|avi|wmv|flv|mkv|webm|m4v|3gp|ogv/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = file.mimetype.startsWith('video/');

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('只支持视频文件 (mp4, mov, avi, wmv, flv, mkv, webm, m4v, 3gp, ogv)'));
  }
};

const audioFilter = (req, file, cb) => {
  const allowedTypes = /mp3|wav|flac|aac|ogg|wma|m4a|opus|aiff/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = file.mimetype.startsWith('audio/');

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('只支持音频文件 (mp3, wav, flac, aac, ogg, wma, m4a, opus, aiff)'));
  }
};

const generalFilter = (req, file, cb) => {
  const allowedExtensions = /jpeg|jpg|png|gif|webp|bmp|tiff|svg|mp4|mov|avi|wmv|flv|mkv|webm|m4v|3gp|ogv|mp3|wav|flac|aac|ogg|wma|m4a|opus|aiff|pdf|doc|docx|txt|rtf|csv|xlsx|xls|ppt|pptx|zip|rar|7z|tar|gz/;
  const extname = allowedExtensions.test(path.extname(file.originalname).toLowerCase());

  if (extname) {
    return cb(null, true);
  } else {
    cb(new Error('不支持的文件类型'));
  }
};

// ==================== 上传配置 ====================

// 图片上传配置 - 增强版
export const imageUpload = createEnhancedUploadMiddleware({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1023 }, // 10MB
  fileFilter: imageFilter
}, 'image', 1 * 1 * 512); // 字段名: 'image', 0.5KB阈值

// 视频上传配置 - 增强版
export const videoUpload = createEnhancedUploadMiddleware({
  storage: storage,
  limits: { fileSize: 200 * 1024 * 1024 }, // 200MB
  fileFilter: videoFilter
}, 'video', 1 * 1024 * 1024); // 字段名: 'video', 1MB阈值

// 音频上传配置 - 增强版
export const audioUpload = createEnhancedUploadMiddleware({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: audioFilter
}, 'audio', 1 * 1024 * 1024); // 字段名: 'audio', 1MB阈值

// 通用文件上传配置 - 增强版
export const fileUpload = createEnhancedUploadMiddleware({
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: generalFilter
}, 'file', 1 * 1024 * 1024); // 字段名: 'file', 1MB阈值

// 导出处理函数供其他模块使用
export { processFileUpload, uploadToCozeAPI, generateJWTToken };

// ==================== 初始化函数 ====================

/**
 * 创建上传目录
 */
export function initializeUploadDirectories() {
  const uploadsDir = path.join(__dirname, 'uploads');
  const subDirs = ['images', 'videos', 'audios', 'others'];

  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  subDirs.forEach(subDir => {
    const subPath = path.join(uploadsDir, subDir);
    if (!fs.existsSync(subPath)) {
      fs.mkdirSync(subPath, { recursive: true });
    }
  });

  console.log('✅ 上传目录初始化完成');
}

// ==================== Coze API 相关函数 ====================

/**
 * 生成JWT token用于Coze API认证
 * @returns {string} JWT token
 */
async function generateJWTToken() {
  try {
    const jwt = await import('jsonwebtoken');

    // 读取私钥文件
    const privateKeyPath = path.join(__dirname, 'coze', 'coze_private_key.pem');
    const privateKey = fs.readFileSync(privateKeyPath, 'utf8');

    // JWT payload
    const payload = {
      iss: config.cn.auth.oauth_jwt.COZE_APP_ID,
      aud: config.cn.auth.oauth_jwt.COZE_AUD,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600, // 1小时过期
      jti: Date.now().toString()
    };

    // JWT header
    const header = {
      alg: 'RS256',
      typ: 'JWT',
      kid: config.cn.auth.oauth_jwt.COZE_KEY_ID
    };

    // 生成JWT token
    const token = jwt.default.sign(payload, privateKey, {
      algorithm: 'RS256',
      header: header
    });

    return token;
  } catch (error) {
    console.error('生成JWT token失败:', error);
    throw error;
  }
}

/**
 * 上传文件到Coze API
 * @param {string} filePath - 本地文件路径
 * @param {string} fileName - 文件名
 * @returns {Promise<string>} 返回file_id
 */
async function uploadToCozeAPI(filePath, fileName) {
  try {
    console.log(`📤 使用core-workflow-api上传文件: ${fileName}`);
    
    // 使用core-workflow-api.js中的上传功能
    const fileId = await uploadFileToCozeRaw(filePath, fileName);
    
    console.log('✅ 文件已上传到Coze API:', fileId);
    return fileId;

  } catch (error) {
    console.error('上传到Coze API失败:', error);
    throw error;
  }
}

/**
 * 检查文件大小并决定是否上传到Coze
 * @param {string} filePath - 文件路径
 * @param {string} fileName - 文件名
 * @param {number} sizeLimit - 大小限制（字节），默认1MB
 * @returns {Promise<object>} 返回文件信息和处理结果
 */
async function processFileUpload(filePath, fileName, sizeLimit = 1 * 1024 * 1024) {
  try {
    const stats = fs.statSync(filePath);
    let fileSize = stats.size;
    let processedFilePath = filePath;
    let compressionInfo = null;

    console.log(`📁 处理文件: ${fileName}, 大小: ${(fileSize / 1024 / 1024).toFixed(2)}MB`);

    // 检查是否为图片文件
    const isImage = /\.(jpg|jpeg|png|gif|webp|bmp|tiff)$/i.test(fileName);
    
    if (isImage) {
      try {
        // 检查图片是否需要压缩（像素数超过36000000，宽度超过6000px，高度超过6000px）
        const compressionCheck = await checkImageNeedsCompression(filePath, 36000000, 6000, 6000);
        
        if (compressionCheck.needsCompression) {
          console.log(`🖼️ 图片需要压缩，原因: ${compressionCheck.reasons.join(', ')}`);
          console.log(`📏 原始尺寸: ${compressionCheck.dimensions.width}x${compressionCheck.dimensions.height}`);
          
          // 创建压缩后的文件路径
          const compressedFileName = `compressed_${fileName}`;
          const compressedFilePath = path.join(path.dirname(filePath), compressedFileName);
          
          // 压缩图片（限制宽度6000px，高度6000px）
          const compressionResult = await compressImage(filePath, compressedFilePath, 36000000, 85, 6000, 6000);
          
          if (compressionResult.success) {
            // 删除原始文件
            fs.unlinkSync(filePath);
            
            // 使用压缩后的文件
            processedFilePath = compressedFilePath;
            fileSize = compressionResult.compressedSize;
            compressionInfo = {
              compressed: true,
              originalPixels: compressionResult.originalPixels,
              compressedPixels: compressionResult.compressedPixels,
              originalSize: compressionResult.originalSize,
              compressedSize: compressionResult.compressedSize,
              compressionRatio: compressionResult.compressionRatio,
              pixelReduction: compressionResult.pixelReduction
            };
            
            console.log(`✅ 图片压缩完成，尺寸: ${compressionResult.originalDimensions.width}x${compressionResult.originalDimensions.height} → ${compressionResult.compressedDimensions.width}x${compressionResult.compressedDimensions.height}`);
          }
        } else {
          console.log(`✅ 图片尺寸 ${compressionCheck.dimensions.width}x${compressionCheck.dimensions.height} 和像素数 ${compressionCheck.currentPixels.toLocaleString()} 均在限制范围内，无需压缩`);
          compressionInfo = {
            compressed: false,
            currentPixels: compressionCheck.currentPixels,
            currentDimensions: compressionCheck.dimensions,
            message: '图片无需压缩'
          };
        }
      } catch (compressionError) {
        console.warn('图片压缩失败，继续使用原文件:', compressionError.message);
        compressionInfo = {
          compressed: false,
          error: compressionError.message
        };
      }
    }

    if (fileSize > sizeLimit) {
      console.log('📤 文件大于1MB，上传到Coze API...');

      // 上传到Coze API
      const fileId = await uploadToCozeAPI(processedFilePath, fileName);

      return {
        useCozeAPI: true,
        fileId: fileId,
        originalPath: processedFilePath,
        fileName: fileName,
        fileSize: fileSize,
        compressionInfo: compressionInfo,
        message: `文件已上传到Coze API，file_id: ${fileId}`
      };
    } else {
      console.log('📁 文件小于1MB，使用本地路径');

      return {
        useCozeAPI: false,
        localPath: getRelativePath(processedFilePath),
        fileName: fileName,
        fileSize: fileSize,
        compressionInfo: compressionInfo,
        message: '文件使用本地存储'
      };
    }
  } catch (error) {
    console.error('处理文件上传失败:', error);
    throw error;
  }
}

// ==================== 工具函数 ====================

/**
 * 获取文件的相对路径
 * @param {string} filePath - 文件绝对路径
 * @returns {string} 相对路径
 */
export function getRelativePath(filePath) {
  const uploadsDir = path.join(__dirname, 'uploads');
  return filePath.replace(uploadsDir, '/uploads').replace(/\\/g, '/');
}

/**
 * 删除文件
 * @param {string} filePath - 文件路径
 * @returns {boolean} 是否删除成功
 */
export function deleteFile(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  } catch (error) {
    console.error('删除文件失败:', error);
    return false;
  }
}

/**
 * 获取文件信息
 * @param {string} filePath - 文件路径
 * @returns {object|null} 文件信息
 */
export function getFileInfo(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      const stats = fs.statSync(filePath);
      return {
        size: stats.size,
        created: stats.birthtime,
        modified: stats.mtime,
        isFile: stats.isFile(),
        isDirectory: stats.isDirectory()
      };
    }
    return null;
  } catch (error) {
    console.error('获取文件信息失败:', error);
    return null;
  }
}

/**
 * 清理过期文件
 * @param {number} maxAge - 最大保存时间（毫秒）
 * @returns {number} 清理的文件数量
 */
export function cleanupOldFiles(maxAge = 24 * 60 * 60 * 1000) { // 默认24小时
  const uploadsDir = path.join(__dirname, 'uploads');
  const subDirs = ['images', 'videos', 'audios', 'others'];
  let cleanedCount = 0;

  subDirs.forEach(subDir => {
    const subPath = path.join(uploadsDir, subDir);
    if (fs.existsSync(subPath)) {
      const files = fs.readdirSync(subPath);
      files.forEach(file => {
        const filePath = path.join(subPath, file);
        const stats = fs.statSync(filePath);
        const age = Date.now() - stats.mtime.getTime();

        if (age > maxAge) {
          try {
            fs.unlinkSync(filePath);
            cleanedCount++;
            console.log(`🗑️ 清理过期文件: ${file}`);
          } catch (error) {
            console.error(`清理文件失败: ${file}`, error);
          }
        }
      });
    }
  });

  return cleanedCount;
}