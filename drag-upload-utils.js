/**
 * 拖拽上传工具类
 * 提供增强的拖拽上传功能
 */

class DragUploadUtils {
    constructor() {
        this.activeDropZones = new Set();
        this.globalDragCounter = 0;
        this.setupGlobalDragEvents();
    }

    /**
     * 设置全局拖拽事件
     * 防止文件拖拽到页面其他区域时打开文件
     */
    setupGlobalDragEvents() {
        // 防止全局拖拽默认行为
        document.addEventListener('dragover', (e) => {
            e.preventDefault();
        });

        document.addEventListener('drop', (e) => {
            e.preventDefault();
        });

        // 全局拖拽进入/离开计数
        document.addEventListener('dragenter', (e) => {
            this.globalDragCounter++;
            this.showGlobalDragIndicator();
        });

        document.addEventListener('dragleave', (e) => {
            this.globalDragCounter--;
            if (this.globalDragCounter <= 0) {
                this.globalDragCounter = 0;
                this.hideGlobalDragIndicator();
            }
        });

        document.addEventListener('drop', (e) => {
            this.globalDragCounter = 0;
            this.hideGlobalDragIndicator();
        });
    }

    /**
     * 显示全局拖拽指示器
     */
    showGlobalDragIndicator() {
        if (!document.querySelector('.global-drag-indicator')) {
            const indicator = document.createElement('div');
            indicator.className = 'global-drag-indicator';
            indicator.innerHTML = `
                <div class="drag-indicator-content">
                    <i class="fas fa-cloud-upload-alt"></i>
                    <p>拖拽文件到上传区域</p>
                </div>
            `;
            document.body.appendChild(indicator);

            // 添加样式
            this.addGlobalDragStyles();
        }
    }

    /**
     * 隐藏全局拖拽指示器
     */
    hideGlobalDragIndicator() {
        const indicator = document.querySelector('.global-drag-indicator');
        if (indicator) {
            indicator.remove();
        }
    }

    /**
     * 添加全局拖拽样式
     */
    addGlobalDragStyles() {
        if (!document.querySelector('#drag-upload-styles')) {
            const style = document.createElement('style');
            style.id = 'drag-upload-styles';
            style.textContent = `
                .global-drag-indicator {
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: rgba(102, 126, 234, 0.1);
                    backdrop-filter: blur(2px);
                    z-index: 9999;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    pointer-events: none;
                    animation: dragIndicatorFadeIn 0.2s ease;
                }

                .drag-indicator-content {
                    background: rgba(255, 255, 255, 0.95);
                    border: 2px dashed #667eea;
                    border-radius: 16px;
                    padding: 40px;
                    text-align: center;
                    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
                }

                .drag-indicator-content i {
                    font-size: 48px;
                    color: #667eea;
                    margin-bottom: 16px;
                    display: block;
                }

                .drag-indicator-content p {
                    color: #333;
                    font-size: 18px;
                    font-weight: 600;
                    margin: 0;
                }

                @keyframes dragIndicatorFadeIn {
                    from {
                        opacity: 0;
                        transform: scale(0.9);
                    }
                    to {
                        opacity: 1;
                        transform: scale(1);
                    }
                }

                /* 高亮上传区域 */
                .file-upload-area.drag-highlight {
                    border-color: #667eea !important;
                    background: rgba(102, 126, 234, 0.2) !important;
                    box-shadow: 0 0 20px rgba(102, 126, 234, 0.4) !important;
                    transform: scale(1.05) !important;
                }
            `;
            document.head.appendChild(style);
        }
    }

    /**
     * 增强文件上传区域
     * @param {HTMLElement} uploadArea - 上传区域元素
     * @param {Object} options - 配置选项
     */
    enhanceUploadArea(uploadArea, options = {}) {
        const {
            onFileSelect,
            onDragEnter,
            onDragLeave,
            onDragOver,
            onDrop,
            acceptedTypes = [],
            maxFileSize = 10 * 1024 * 1024, // 10MB
            multiple = false
        } = options;

        // 注册活动的拖拽区域
        this.activeDropZones.add(uploadArea);

        // 文件验证
        const validateFile = (file) => {
            const errors = [];

            // 检查文件大小
            if (file.size > maxFileSize) {
                errors.push(`文件大小超出限制 (${(maxFileSize / 1024 / 1024).toFixed(1)}MB)`);
            }

            // 检查文件类型
            if (acceptedTypes.length > 0) {
                const isValidType = acceptedTypes.some(type => {
                    if (type.endsWith('/*')) {
                        return file.type.startsWith(type.slice(0, -1));
                    }
                    return file.type === type;
                });

                if (!isValidType) {
                    errors.push(`不支持的文件类型: ${file.type}`);
                }
            }

            return {
                valid: errors.length === 0,
                errors
            };
        };

        // 处理文件选择
        const handleFiles = (files) => {
            const fileArray = Array.from(files);
            
            if (!multiple && fileArray.length > 1) {
                Utils.showToast('只能选择一个文件', 'warning');
                return;
            }

            const validFiles = [];
            const invalidFiles = [];

            fileArray.forEach(file => {
                const validation = validateFile(file);
                if (validation.valid) {
                    validFiles.push(file);
                } else {
                    invalidFiles.push({
                        file,
                        errors: validation.errors
                    });
                }
            });

            // 显示验证错误
            if (invalidFiles.length > 0) {
                const errorMessages = invalidFiles.map(item => 
                    `${item.file.name}: ${item.errors.join(', ')}`
                ).join('\n');
                Utils.showToast(`文件验证失败:\n${errorMessages}`, 'error');
            }

            // 处理有效文件
            if (validFiles.length > 0) {
                if (onFileSelect) {
                    onFileSelect(multiple ? validFiles : validFiles[0]);
                }
            }
        };

        // 拖拽事件处理
        let dragCounter = 0;

        uploadArea.addEventListener('dragenter', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dragCounter++;
            
            uploadArea.classList.add('drag-over', 'drag-highlight');
            if (onDragEnter) onDragEnter(e);
        });

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (onDragOver) onDragOver(e);
        });

        uploadArea.addEventListener('dragleave', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dragCounter--;
            
            if (dragCounter <= 0) {
                dragCounter = 0;
                uploadArea.classList.remove('drag-over', 'drag-highlight');
                if (onDragLeave) onDragLeave(e);
            }
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dragCounter = 0;
            
            uploadArea.classList.remove('drag-over', 'drag-highlight');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                handleFiles(files);
            }
            
            if (onDrop) onDrop(e, files);
        });

        // 返回清理函数
        return () => {
            this.activeDropZones.delete(uploadArea);
        };
    }

    /**
     * 创建文件预览
     * @param {File} file - 文件对象
     * @returns {Promise<string>} 预览URL
     */
    async createFilePreview(file) {
        return new Promise((resolve, reject) => {
            if (file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            } else {
                // 非图片文件返回文件图标
                const iconMap = {
                    'video/': 'fas fa-video',
                    'audio/': 'fas fa-music',
                    'application/pdf': 'fas fa-file-pdf',
                    'text/': 'fas fa-file-text'
                };

                let icon = 'fas fa-file';
                for (const [type, iconClass] of Object.entries(iconMap)) {
                    if (file.type.startsWith(type) || file.type === type) {
                        icon = iconClass;
                        break;
                    }
                }

                resolve(`<i class="${icon}"></i>`);
            }
        });
    }

    /**
     * 格式化文件大小
     * @param {number} bytes - 字节数
     * @returns {string} 格式化的大小
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    /**
     * 获取文件类型图标
     * @param {string} mimeType - MIME类型
     * @returns {string} 图标类名
     */
    getFileIcon(mimeType) {
        const iconMap = {
            'image/': 'fas fa-image',
            'video/': 'fas fa-video',
            'audio/': 'fas fa-music',
            'application/pdf': 'fas fa-file-pdf',
            'application/msword': 'fas fa-file-word',
            'application/vnd.ms-excel': 'fas fa-file-excel',
            'application/vnd.ms-powerpoint': 'fas fa-file-powerpoint',
            'text/': 'fas fa-file-text',
            'application/zip': 'fas fa-file-archive',
            'application/x-rar': 'fas fa-file-archive'
        };

        for (const [type, icon] of Object.entries(iconMap)) {
            if (mimeType.startsWith(type) || mimeType === type) {
                return icon;
            }
        }

        return 'fas fa-file';
    }

    /**
     * 销毁工具类
     */
    destroy() {
        this.activeDropZones.clear();
        this.hideGlobalDragIndicator();
        
        const styles = document.querySelector('#drag-upload-styles');
        if (styles) {
            styles.remove();
        }
    }
}

// 创建全局实例
const dragUploadUtils = new DragUploadUtils();

// 导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DragUploadUtils;
} else if (typeof window !== 'undefined') {
    window.DragUploadUtils = DragUploadUtils;
    window.dragUploadUtils = dragUploadUtils;
}