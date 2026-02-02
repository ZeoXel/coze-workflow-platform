// 全局状态管理
const AppState = {
    workflows: [],
    selectedWorkflow: null,
    currentPage: 'store',
    executionHistory: JSON.parse(localStorage.getItem('executionHistory') || '[]'),
    isExecuting: false,
    apiMode: 'production', // 'test' 或 'production'
    cozeConfigured: false,
    hasBalance: 0,
    uuid: null,
    pagination: {
        currentPage: 1,
        pageSize: 12,
        totalItems: 0,
        totalPages: 0
    }
};

// DOM 元素引用
const DOM = {
    // 导航
    navItems: document.querySelectorAll('.nav-item'),
    pages: document.querySelectorAll('.page'),

    // 工作流商店
    searchInput: document.getElementById('search-input'),
    get filterTabs() { return document.querySelectorAll('.filter-tab'); },
    workflowsGrid: document.getElementById('workflows-grid'),

    // 分页控件
    paginationContainer: document.getElementById('pagination-container'),
    get pageSizeSelect() { return document.getElementById('page-size-select'); },
    get paginationStatsText() { return document.getElementById('pagination-stats-text'); },
    get firstPageBtn() { return document.getElementById('first-page-btn'); },
    get prevPageBtn() { return document.getElementById('prev-page-btn'); },
    get nextPageBtn() { return document.getElementById('next-page-btn'); },
    get lastPageBtn() { return document.getElementById('last-page-btn'); },
    get paginationPages() { return document.getElementById('pagination-pages'); },

    // 工作流运行
    selectedWorkflowName: document.getElementById('selected-workflow-name'),
    selectedWorkflowDesc: document.getElementById('selected-workflow-desc'),
    parametersForm: document.getElementById('parameters-form'),
    runSyncBtn: document.getElementById('run-sync-btn'),
    runAsyncBtn: document.getElementById('run-async-btn'),
    executionStatus: document.getElementById('execution-status'),
    resultsContent: document.getElementById('results-content'),

    // 执行历史
    historyList: document.getElementById('history-list'),
    batchQueryBtn: document.getElementById('batch-query-btn'),
    refreshHistoryBtn: document.getElementById('refresh-history-btn'),
    clearHistoryBtn: document.getElementById('clear-history-btn'),

    // 模态框
    workflowModal: document.getElementById('workflow-modal'),
    modalClose: document.getElementById('modal-close'),
    modalCancel: document.getElementById('modal-cancel'),
    modalUseWorkflow: document.getElementById('modal-use-workflow'),
    modalWorkflowName: document.getElementById('modal-workflow-name'),
    modalWorkflowIcon: document.getElementById('modal-workflow-icon'),
    modalWorkflowTitle: document.getElementById('modal-workflow-title'),
    modalWorkflowDescription: document.getElementById('modal-workflow-description'),
    modalWorkflowCategory: document.getElementById('modal-workflow-category'),
    modalWorkflowOutput: document.getElementById('modal-workflow-output'),
    modalInputsList: document.getElementById('modal-inputs-list'),

    // 其他
    loading: document.getElementById('loading'),
    balanceWarning: document.getElementById("balance-warning"),
    toastContainer: document.getElementById('toast-container'),

    // 定制工作流相关
    floatingCustomBtn: document.getElementById('floating-custom-btn'),
    customWorkflowModal: document.getElementById('custom-workflow-modal'),
    customModalClose: document.getElementById('custom-modal-close'),
    customCancelBtn: document.getElementById('custom-cancel-btn'),
    customSubmitBtn: document.getElementById('custom-submit-btn'),
    customWorkflowForm: document.getElementById('custom-workflow-form'),
};

// 工具函数
const Utils = {
    // 显示加载状态
    showLoading() {
        DOM.loading.classList.remove('hidden');
    },

    // 隐藏加载状态
    hideLoading() {
        DOM.loading.classList.add('hidden');
    },

    // 更新API状态指示器
    updateApiStatus(status, text) {
        const statusIndicator = document.getElementById('status-indicator');
        const statusText = document.getElementById('status-text');

        if (statusIndicator) {
            statusIndicator.className = `status-indicator ${status}`;
        }
        if (statusText) {
            statusText.textContent = text;
        }

        // 记录状态变化
        console.log(`🔄 API状态更新: ${status} - ${text}`);
    },

    // 显示Toast通知
    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icon = type === 'success' ? 'check-circle' :
            type === 'error' ? 'exclamation-circle' : 'info-circle';

        toast.innerHTML = `
            <i class="fas fa-${icon}"></i>
            <span>${message}</span>
        `;

        DOM.toastContainer.appendChild(toast);

        // 3秒后自动移除
        setTimeout(() => {
            toast.remove();
        }, 3000);
    },

    // 仅展示密钥的前缀，避免完整泄露
    getKeyPreview(key) {
        if (!key || typeof key !== "string") return "";
        return `${key.slice(0, 8)}...`;
    },

    // 将文本中的Coze URL转换为可点击的链接
    convertCozeUrlsToLinks(text) {
        if (!text || typeof text !== 'string') return text;

        // 先处理视频链接
        text = this.convertVideoLinksToClickable(text);

        // 再处理Coze URL
        const cozeUrlRegex = /(https:\/\/s\.coze\.cn\/[a-zA-Z0-9_\-\/]+\/?)/g;

        return text.replace(cozeUrlRegex, (url) => {
            // 对URL进行HTML转义以防止XSS
            const escapedUrl = url.replace(/'/g, '&#39;').replace(/"/g, '&quot;');

            // 检查是否可能是图片链接，如果是则直接显示图片
            if (this.isPotentialImageUrl(url)) {
                return `
                    <div class="inline-image-container">
                        <img src="${escapedUrl}" alt="图片" class="result-image-clickable" onclick="Utils.showImageModal('${escapedUrl}')" style="max-width: 100%; max-height: 300px; border-radius: 8px; cursor: pointer; transition: transform 0.2s ease; margin: 8px 0;" onmouseover="this.style.transform='scale(1.02)'" onmouseout="this.style.transform='scale(1)'" onerror="this.parentElement.innerHTML='<a href=&quot;${escapedUrl}&quot; target=&quot;_blank&quot; class=&quot;coze-url-link&quot;>${url}</a>'">
                        <div class="image-url-link">
                            <a href="${escapedUrl}" target="_blank" title="在新窗口打开">${url}</a>
                        </div>
                    </div>
                `;
            } else {
                return `<a href="#" class="coze-url-link" data-url="${escapedUrl}" onclick="Utils.handleCozeUrlClick(event, '${escapedUrl}')">${url}</a>`;
            }
        });
    },

    // 将视频链接转换为可点击的链接
    convertVideoLinksToClickable(text) {
        if (!text || typeof text !== 'string') return text;

        // 匹配 https://ark-content-generation 开头的视频链接
        const videoUrlRegex = /(https:\/\/ark-content-generation[^\s"'<>]+)/g;

        return text.replace(videoUrlRegex, (url) => {
            // 对URL进行HTML转义以防止XSS
            const escapedUrl = url.replace(/'/g, '&#39;').replace(/"/g, '&quot;');
            // 显示简化的链接文本
            const displayText = 'https://ark-content-generation...（点击播放视频）';
            return `<a href="#" class="video-url-link" data-url="${escapedUrl}" onclick="Utils.handleVideoUrlClick(event, '${escapedUrl}')" title="${url}">${displayText}</a>`;
        });
    },

    // 处理Coze URL点击事件
    handleCozeUrlClick(event, url) {
        event.preventDefault();

        // 解码HTML转义的URL
        const decodedUrl = url.replace(/&#39;/g, "'").replace(/&quot;/g, '"');

        // 检查URL是否为图片
        if (this.isImageUrl(decodedUrl)) {
            this.showImageModal(decodedUrl);
        } else {
            // 如果不是图片，在新窗口打开
            window.open(decodedUrl, '_blank');
        }
    },

    // 处理视频URL点击事件
    handleVideoUrlClick(event, url) {
        event.preventDefault();

        // 解码HTML转义的URL
        const decodedUrl = url.replace(/&#39;/g, "'").replace(/&quot;/g, '"');

        // 显示视频播放模态框
        this.showVideoModal(decodedUrl);
    },

    // 检查URL是否为图片
    isImageUrl(url) {
        // 对于Coze的URL，我们可以尝试加载来判断是否为图片
        // 或者根据URL模式判断，这里先假设都可能是图片
        return true; // 暂时返回true，让所有Coze URL都尝试作为图片加载
    },

    // 检查URL是否可能是图片链接
    isPotentialImageUrl(url) {
        // 检查URL是否包含图片相关的路径或参数
        const imageIndicators = [
            '/image/',
            '/img/',
            '/pic/',
            '/photo/',
            'image',
            'picture',
            'photo'
        ];

        const lowerUrl = url.toLowerCase();

        // 直接的图片文件扩展名
        if (lowerUrl.match(/\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?|$)/i)) {
            return true;
        }

        // Coze链接通常都可能是图片
        if (lowerUrl.includes('coze.cn') || lowerUrl.includes('coze.com')) {
            return true;
        }

        // 包含图片相关关键词
        if (imageIndicators.some(indicator => lowerUrl.includes(indicator))) {
            return true;
        }

        // 其他可能的图片服务域名
        const imageDomains = [
            'imgur.com',
            'cloudinary.com',
            'amazonaws.com',
            'qiniu.com',
            'aliyuncs.com',
        ];

        return imageDomains.some(domain => lowerUrl.includes(domain));
    },

    // 显示图片预览模态框
    showImageModal(imageUrl) {
        // 创建图片预览模态框
        const modal = document.createElement('div');
        modal.className = 'image-preview-modal';
        modal.innerHTML = `
            <div class="image-preview-overlay" onclick="Utils.closeImageModal()"></div>
            <div class="image-preview-container">
                <div class="image-preview-header">
                    <h3>图片预览</h3>
                    <div class="image-preview-controls">
                        <button class="zoom-hint" title="点击图片可放大查看">
                            <i class="fas fa-search-plus"></i>
                            点击放大
                        </button>
                        <button class="image-preview-close" onclick="Utils.closeImageModal()">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                </div>
                <div class="image-preview-body" onclick="Utils.toggleImageZoom(event)">
                    <div class="image-loading">
                        <i class="fas fa-spinner fa-spin"></i>
                        <p>加载中...</p>
                    </div>
                    <img class="preview-image" style="display: none;" onload="Utils.onImageLoad(this)" onerror="Utils.onImageError(this)" onclick="Utils.toggleImageZoom(event)" ondblclick="Utils.toggleImageZoom(event)" />
                </div>
                <div class="image-preview-footer">
                    <button class="btn-secondary" onclick="Utils.copyImageUrl('${imageUrl.replace(/'/g, "\\'")}')">
                        <i class="fas fa-copy"></i>
                        复制链接
                    </button>
                    <button class="btn-primary" onclick="Utils.openImageInNewTab('${imageUrl.replace(/'/g, "\\'")}')">
                        <i class="fas fa-external-link-alt"></i>
                        新窗口打开
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 开始加载图片
        const img = modal.querySelector('.preview-image');
        img.src = imageUrl;

        // 添加ESC键关闭功能
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                this.closeImageModal();
                document.removeEventListener('keydown', handleEsc);
            }
        };
        document.addEventListener('keydown', handleEsc);
    },

    // 图片加载成功回调
    onImageLoad(img) {
        const modal = img.closest('.image-preview-modal');
        const loading = modal.querySelector('.image-loading');

        loading.style.display = 'none';
        img.style.display = 'block';

        // 添加缩放提示
        img.style.cursor = 'zoom-in';
        img.title = '点击放大图片';
    },

    // 切换图片缩放状态
    toggleImageZoom(event) {
        event.stopPropagation();

        const modal = document.querySelector('.image-preview-modal');
        const img = modal.querySelector('.preview-image');

        if (!img || img.style.display === 'none') return;

        const isZoomed = modal.classList.contains('zoomed');

        // 添加过渡效果
        modal.style.transition = 'all 0.3s ease';
        img.style.transition = 'all 0.3s ease';

        if (isZoomed) {
            // 缩小回正常大小
            modal.classList.remove('zoomed');
            img.style.cursor = 'zoom-in';
            img.title = '点击放大图片';

            // 更新提示按钮
            const zoomHint = modal.querySelector('.zoom-hint');
            if (zoomHint) {
                zoomHint.innerHTML = '<i class="fas fa-search-plus"></i> 点击放大';
                zoomHint.title = '点击图片可放大查看';
            }

            // 添加缩小动画类
            img.classList.add('zooming-out');
            setTimeout(() => {
                img.classList.remove('zooming-out');
            }, 300);

        } else {
            // 放大图片
            modal.classList.add('zoomed');
            img.style.cursor = 'zoom-out';
            img.title = '点击缩小图片';

            // 更新提示按钮
            const zoomHint = modal.querySelector('.zoom-hint');
            if (zoomHint) {
                zoomHint.innerHTML = '<i class="fas fa-search-minus"></i> 点击缩小';
                zoomHint.title = '点击图片可缩小查看';
            }

            // 添加放大动画类
            img.classList.add('zooming-in');
            setTimeout(() => {
                img.classList.remove('zooming-in');
            }, 300);
        }
    },

    // 图片加载失败回调
    onImageError(img) {
        const modal = img.closest('.image-preview-modal');
        const loading = modal.querySelector('.image-loading');

        loading.innerHTML = `
            <i class="fas fa-exclamation-triangle"></i>
            <p>图片加载失败</p>
            <p class="error-detail">可能不是有效的图片链接</p>
        `;
    },

    // 关闭图片预览模态框
    closeImageModal() {
        const modal = document.querySelector('.image-preview-modal');
        if (modal) {
            document.body.removeChild(modal);
        }
    },

    // 复制图片URL
    copyImageUrl(url) {
        navigator.clipboard.writeText(url).then(() => {
            this.showToast('链接已复制到剪贴板', 'success');
        }).catch(() => {
            this.showToast('复制失败', 'error');
        });
    },

    // 在新窗口打开图片
    openImageInNewTab(url) {
        window.open(url, '_blank');
    },

    // 显示视频播放模态框
    showVideoModal(videoUrl) {
        // 创建视频播放模态框
        const modal = document.createElement('div');
        modal.className = 'video-preview-modal';
        modal.innerHTML = `
            <div class="video-preview-overlay" onclick="Utils.closeVideoModal()"></div>
            <div class="video-preview-container">
                <div class="video-preview-header">
                    <h3>视频播放</h3>
                    <button class="video-preview-close" onclick="Utils.closeVideoModal()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="video-preview-body">
                    <div class="video-loading">
                        <i class="fas fa-spinner fa-spin"></i>
                        <p>加载中...</p>
                    </div>
                    <video class="preview-video" style="display: none;" controls onloadeddata="Utils.onVideoLoad(this)" onerror="Utils.onVideoError(this)">
                        <source src="${videoUrl}" type="video/mp4">
                        您的浏览器不支持视频播放。
                    </video>
                </div>
                <div class="video-preview-footer">
                    <button class="btn-secondary" onclick="Utils.copyVideoUrl('${videoUrl.replace(/'/g, "\\'")}')">
                        <i class="fas fa-copy"></i>
                        复制链接
                    </button>
                    <button class="btn-primary" onclick="Utils.openVideoInNewTab('${videoUrl.replace(/'/g, "\\'")}')">
                        <i class="fas fa-external-link-alt"></i>
                        新窗口打开
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 开始加载视频
        const video = modal.querySelector('.preview-video');
        video.src = videoUrl;

        // 添加ESC键关闭功能
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                this.closeVideoModal();
                document.removeEventListener('keydown', handleEsc);
            }
        };
        document.addEventListener('keydown', handleEsc);
    },

    // 视频加载成功回调
    onVideoLoad(video) {
        const modal = video.closest('.video-preview-modal');
        const loading = modal.querySelector('.video-loading');

        loading.style.display = 'none';
        video.style.display = 'block';
    },

    // 视频加载失败回调
    onVideoError(video) {
        const modal = video.closest('.video-preview-modal');
        const loading = modal.querySelector('.video-loading');

        loading.innerHTML = `
            <i class="fas fa-exclamation-triangle"></i>
            <p>视频加载失败</p>
            <p class="error-detail">可能是网络问题或视频链接已过期</p>
        `;
    },

    // 关闭视频预览模态框
    closeVideoModal() {
        const modal = document.querySelector('.video-preview-modal');
        if (modal) {
            // 停止视频播放
            const video = modal.querySelector('.preview-video');
            if (video) {
                video.pause();
                video.currentTime = 0;
            }
            document.body.removeChild(modal);
        }
    },

    // 复制视频URL
    copyVideoUrl(url) {
        navigator.clipboard.writeText(url).then(() => {
            this.showToast('视频链接已复制到剪贴板', 'success');
        }).catch(() => {
            this.showToast('复制失败', 'error');
        });
    },

    // 在新窗口打开视频
    openVideoInNewTab(url) {
        window.open(url, '_blank');
    },

    // 格式化时间
    formatTime(timestamp) {
        return new Date(timestamp).toLocaleString('zh-CN');
    },

    // 格式化持续时间
    formatDuration(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        if (hours > 0) {
            return `${hours}小时${minutes % 60}分钟`;
        } else if (minutes > 0) {
            return `${minutes}分钟${seconds % 60}秒`;
        } else {
            return `${seconds}秒`;
        }
    },

    // 生成唯一ID
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    },

    // 下载视频
    downloadVideo(url) {
        try {
            // 创建一个临时的 a 标签来触发下载
            const link = document.createElement('a');
            link.href = url;

            // 从URL中提取文件名，如果没有则使用默认名称
            const urlParts = url.split('/');
            const fileName = urlParts[urlParts.length - 1] || `video_${Date.now()}.mp4`;

            // 设置下载属性
            link.download = fileName;
            link.target = '_blank';

            // 添加到DOM，点击，然后移除
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            this.showToast('开始下载视频...', 'success');
        } catch (error) {
            console.error('下载视频失败:', error);
            this.showToast('下载失败，请尝试右键保存', 'error');

            // 如果下载失败，在新窗口打开视频
            window.open(url, '_blank');
        }
    }
};

// API 调用
const API = {
    // 检查配置状态
    async checkConfigStatus() {
        try {
            const response = await fetch('/api/config/status');
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('检查配置状态失败:', error);
            return { configured: false, mode: 'test' };
        }
    },

    // 获取工作流列表
    async getWorkflows(category = 'all') {
        try {
            const response = await fetch(`/api/workflows/list?category=${category}`);
            const data = await response.json();

            if (data.success) {
                return data.workflows;
            } else {
                throw new Error(data.error || '获取工作流列表失败');
            }
        } catch (error) {
            console.error('获取工作流列表失败:', error);
            Utils.showToast('获取工作流列表失败', 'error');
            return [];
        }
    },

    // 执行工作流（同步）
    async runWorkflowSync(workflowId, parameters, signal = null) {
        try {
            const response = await fetch(`/api/workflows/${workflowId}/run`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(parameters),
                signal: signal, // 支持取消请求
                // 添加超时和重试配置
                keepalive: true
            });

            if (!response.ok) {
                let errorData = {};
                try {
                    errorData = await response.json();
                } catch (parseError) {
                    console.warn('无法解析错误响应:', parseError);
                }

                const errorMessage = errorData.error || `HTTP ${response.status}: ${response.statusText}`;
                throw new Error(errorMessage);
            }

            return response;
        } catch (error) {
            console.error('❌ 执行工作流失败:', error);

            // 提供更友好的错误信息
            if (error.name === 'AbortError') {
                throw new Error('请求被取消');
            } else if (error.message?.includes('Failed to fetch')) {
                throw new Error('网络连接失败，请检查网络连接');
            } else if (error.message?.includes('ECONNRESET')) {
                throw new Error('连接被重置，请重试');
            }

            throw error;
        }
    },

    // 查询工作流执行历史
    async getWorkflowHistory(workflowId, executeId) {
        try {
            const response = await fetch(`/api/workflows/${workflowId}/history/${executeId}`);
            const data = await response.json();

            if (data.success) {
                return data.history;
            } else {
                throw new Error(data.error || '查询历史失败');
            }
        } catch (error) {
            console.error('查询工作流历史失败:', error);
            throw error;
        }
    },

    // 执行工作流（异步）
    async runWorkflowAsync(workflowId, parameters) {
        try {
            const response = await fetch(`/api/workflows/${workflowId}/run-async`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(parameters)
            });

            const data = await response.json();

            if (data.success) {
                return data;
            } else {
                throw new Error(data.error || '异步执行失败');
            }
        } catch (error) {
            console.error('异步执行工作流失败:', error);
            throw error;
        }
    },

    // 上传文件
    async uploadFile(file, type = 'file') {
        try {
            const formData = new FormData();
            formData.append(type, file);

            const response = await fetch(`/api/upload/${type}`, {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (data.success) {
                return data;
            } else {
                throw new Error(data.error || '文件上传失败');
            }
        } catch (error) {
            console.error('文件上传失败:', error);
            throw error;
        }
    }
};

// 页面管理
const PageManager = {
    // 切换页面
    switchPage(pageId) {
        // 更新导航状态
        DOM.navItems.forEach(item => {
            item.classList.remove('active');
            if (item.dataset.page === pageId) {
                item.classList.add('active');
            }
        });

        // 更新页面显示
        DOM.pages.forEach(page => {
            page.classList.remove('active');
            if (page.id === `${pageId}-page`) {
                page.classList.add('active');
            }
        });

        AppState.currentPage = pageId;

        // 控制悬浮按钮显示
        if (DOM.floatingCustomBtn) {
            DOM.floatingCustomBtn.style.display = pageId === 'store' ? 'flex' : 'none';
        }

        // 页面特定的初始化
        if (pageId === 'store') {
            WorkflowStore.init();
        } else if (pageId === 'history') {
            HistoryManager.init();
        } else if (pageId === 'gallery') {
            GalleryManager.init();
        }
    }
};

// 工作流分类管理
const CategoryManager = {
    // 从workflows.js中提取所有分类
    async extractCategories() {
        try {
            const response = await fetch('/workflows.js');
            const text = await response.text();

            // 使用正则表达式提取所有分类
            const categoryMatches = text.match(/category:\s*['"`]([^'"`]+)['"`]/g);
            const categories = new Set();

            if (categoryMatches) {
                categoryMatches.forEach(match => {
                    const category = match.match(/category:\s*['"`]([^'"`]+)['"`]/)[1];
                    categories.add(category);
                });
            }

            return Array.from(categories).sort();
        } catch (error) {
            console.error('提取分类失败:', error);
            // 返回默认分类
            return ['功能', '文案策划', '电商内容', '品宣制作', '自媒体运营', '娱乐', '测试', '其他'];
        }
    },

    // 统计每个分类的工作流数量
    async getCategoryStats() {
        try {
            const allWorkflows = await API.getWorkflows('all');
            const stats = {};

            allWorkflows.forEach(workflow => {
                const category = workflow.category || '其他';
                stats[category] = (stats[category] || 0) + 1;
            });

            return stats;
        } catch (error) {
            console.error('统计分类失败:', error);
            return {};
        }
    },

    // 获取分类图标
    getCategoryIcon(category) {
        const iconMap = {
            '全部': 'fas fa-th',
            '功能': 'fas fa-cog',
            '文案策划': 'fas fa-palette',
            '电商内容': 'fas fa-chart-bar',
            '品宣制作': 'fas fa-paint-brush',
            '自媒体运营': 'fas fa-cut',
            '娱乐': 'fas fa-gamepad',
            '测试': 'fas fa-flask',
            '其他': 'fas fa-ellipsis-h'
        };
        return iconMap[category] || 'fas fa-folder';
    },

    // 动态生成分类按钮
    async generateCategoryButtons() {
        const categories = await this.extractCategories();
        const stats = await this.getCategoryStats();
        const filterTabs = document.querySelector('.filter-tabs');

        if (!filterTabs) return;

        // 清空现有按钮
        filterTabs.innerHTML = '';

        // 添加"全部"按钮
        const totalCount = Object.values(stats).reduce((sum, count) => sum + count, 0);
        const allButton = document.createElement('button');
        allButton.className = 'filter-tab active';
        allButton.dataset.category = 'all';
        allButton.innerHTML = `
            <i class="${this.getCategoryIcon('全部')}"></i>
            全部
            <span class="category-count">${totalCount}</span>
        `;
        filterTabs.appendChild(allButton);

        // 添加各分类按钮
        categories.forEach(category => {
            const count = stats[category] || 0;
            if (count > 0) { // 只显示有工作流的分类
                const button = document.createElement('button');
                button.className = 'filter-tab';
                button.dataset.category = category;
                button.innerHTML = `
                    <i class="${this.getCategoryIcon(category)}"></i>
                    ${category}
                    <span class="category-count">${count}</span>
                `;
                filterTabs.appendChild(button);
            }
        });

        // 重新绑定事件
        WorkflowStore.bindCategoryEvents();
    },

    // 测试函数 - 输出分类统计信息
    async testCategoryExtraction() {
        console.log('=== 分类提取测试 ===');

        const categories = await this.extractCategories();
        console.log('提取到的分类:', categories);

        const stats = await this.getCategoryStats();
        console.log('分类统计:', stats);

        console.log('=== 测试完成 ===');
        return { categories, stats };
    }
};

// 工作流商店管理
const WorkflowStore = {
    currentCategory: 'all',
    paginationEventsbound: false, // 防止重复绑定事件

    // 初始化
    async init() {
        await CategoryManager.generateCategoryButtons();
        await this.loadWorkflows();
        this.bindEvents();
        this.bindPaginationEvents();
    },

    // 加载工作流
    async loadWorkflows(category = 'all') {
        Utils.showLoading();
        AppState.workflows = await API.getWorkflows(category);
        this.currentCategory = category;
        AppState.pagination.currentPage = 1; // 重置到第一页
        this.render();
        Utils.hideLoading();
    },

    // 渲染工作流卡片
    render() {
        const filteredWorkflows = this.filterWorkflows();

        // 更新分页状态
        AppState.pagination.totalItems = filteredWorkflows.length;
        AppState.pagination.totalPages = Math.ceil(filteredWorkflows.length / AppState.pagination.pageSize);

        // 确保当前页不超出范围
        if (AppState.pagination.currentPage > AppState.pagination.totalPages && AppState.pagination.totalPages > 0) {
            AppState.pagination.currentPage = AppState.pagination.totalPages;
        }
        if (AppState.pagination.currentPage < 1) {
            AppState.pagination.currentPage = 1;
        }

        // 获取当前页的工作流
        const startIndex = (AppState.pagination.currentPage - 1) * AppState.pagination.pageSize;
        const endIndex = startIndex + AppState.pagination.pageSize;
        const currentPageWorkflows = filteredWorkflows.slice(startIndex, endIndex);

        if (filteredWorkflows.length === 0) {
            DOM.workflowsGrid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 60px 20px;">
                    <i class="fas fa-search" style="font-size: 48px; color: #ccc; margin-bottom: 16px;"></i>
                    <p style="color: #999;">没有找到匹配的工作流</p>
                </div>
            `;
            DOM.paginationContainer.style.display = 'none';
            return;
        }

        DOM.workflowsGrid.innerHTML = currentPageWorkflows.map(workflow => `
            <div class="workflow-card" data-workflow-id="${workflow.id}">
                <!-- 顶部：视频封面 + 播放按钮 + 价格标签 -->
                <div class="workflow-card-header">
                    ${workflow.coverVideo ? `
                        <video class="workflow-cover-video" muted loop preload="metadata">
                            <source src="${workflow.coverVideo}" type="video/mp4">
                        </video>
                        <div class="video-overlay">
                            <div class="play-button">
                                <i class="fas fa-play"></i>
                            </div>
                        </div>
                    ` : `
                        <div class="workflow-icon">${workflow.icon}</div>
                    `}
                    ${workflow.balanceCost ? `
                        <div class="balance-cost-badge">
                            <i class="fas fa-coins"></i>
                            ${workflow.balanceCost}零素
                        </div>
                    ` : `
                        <div class="free-badge">
                            <i class="fas fa-gift"></i>
                            免费
                        </div>
                    `}
                </div>
                
                <!-- 中部：工作流标题 -->
                <div class="workflow-card-title">
                    <h3 class="workflow-title">${workflow.name}</h3>
                </div>
                
                <!-- 底部：描述 + 分类标签 + 预计时间 -->
                <div class="workflow-card-footer">
                    <p class="workflow-description">${workflow.description}</p>
                    <div class="workflow-meta">
                        <span class="category-tag">${workflow.category}</span>
                        ${workflow.duration ? `
                            <span class="duration-tag">
                                <i class="fas fa-clock"></i>
                                ${workflow.duration}分钟
                            </span>
                        ` : ''}
                    </div>
                </div>
            </div>
        `).join('');

        // 显示分页控件并更新
        DOM.paginationContainer.style.display = 'flex';
        this.updatePaginationControls();

        // 绑定卡片点击事件
        this.bindCardEvents();
    },

    // 过滤工作流
    filterWorkflows() {
        let filtered = AppState.workflows;

        // 按分类过滤
        if (this.currentCategory !== 'all') {
            filtered = filtered.filter(w => w.category === this.currentCategory);
        }

        // 按搜索关键词过滤
        const searchTerm = DOM.searchInput.value.toLowerCase().trim();
        if (searchTerm) {
            filtered = filtered.filter(w =>
                w.name.toLowerCase().includes(searchTerm) ||
                w.description.toLowerCase().includes(searchTerm)
            );
        }

        return filtered;
    },

    // 绑定事件
    bindEvents() {
        // 搜索输入
        DOM.searchInput.addEventListener('input', () => {
            AppState.pagination.currentPage = 1; // 搜索时重置到第一页
            this.render();
        });

        // 分类筛选
        this.bindCategoryEvents();
    },

    // 绑定分类按钮事件
    bindCategoryEvents() {
        const filterTabs = document.querySelectorAll('.filter-tab');
        filterTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                filterTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                AppState.pagination.currentPage = 1; // 切换分类时重置到第一页
                this.loadWorkflows(tab.dataset.category);
            });
        });
    },

    // 绑定分页事件
    bindPaginationEvents() {
        // 防止重复绑定
        if (this.paginationEventsbound) return;
        this.paginationEventsbound = true;

        // 验证DOM元素是否存在
        if (!DOM.firstPageBtn || !DOM.prevPageBtn || !DOM.nextPageBtn || !DOM.lastPageBtn) {
            console.error('分页按钮DOM元素未找到:', {
                firstPageBtn: DOM.firstPageBtn,
                prevPageBtn: DOM.prevPageBtn,
                nextPageBtn: DOM.nextPageBtn,
                lastPageBtn: DOM.lastPageBtn
            });
            return;
        }

        // 每页显示数量选择
        DOM.pageSizeSelect.addEventListener('change', (e) => {
            this.showPageTransition();
            AppState.pagination.pageSize = parseInt(e.target.value);
            AppState.pagination.currentPage = 1; // 重置到第一页
            setTimeout(() => this.render(), 150);
        });

        // 键盘导航支持
        document.addEventListener('keydown', (e) => {
            // 只在工作流商店页面且没有焦点在输入框时响应
            if (AppState.currentPage === 'store' &&
                !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {

                if (e.key === 'ArrowLeft' && AppState.pagination.currentPage > 1) {
                    e.preventDefault();
                    this.showPageTransition();
                    AppState.pagination.currentPage--;
                    setTimeout(() => this.render(), 150);
                } else if (e.key === 'ArrowRight' && AppState.pagination.currentPage < AppState.pagination.totalPages) {
                    e.preventDefault();
                    this.showPageTransition();
                    AppState.pagination.currentPage++;
                    setTimeout(() => this.render(), 150);
                }
            }
        });

        // 触摸滑动支持（移动设备）
        this.touchStartX = 0;
        this.touchEndX = 0;

        DOM.workflowsGrid.addEventListener('touchstart', (e) => {
            this.touchStartX = e.changedTouches[0].screenX;
        });

        DOM.workflowsGrid.addEventListener('touchend', (e) => {
            this.touchEndX = e.changedTouches[0].screenX;
            this.handleSwipe();
        });

        // 分页按钮事件绑定
        // 首页按钮
        DOM.firstPageBtn.addEventListener('click', (e) => {
            console.log('首页按钮被点击');
            e.preventDefault();
            if (AppState.pagination.currentPage > 1) {
                this.showPageTransition();
                AppState.pagination.currentPage = 1;
                setTimeout(() => this.render(), 150);
            }
        });

        // 上一页按钮
        DOM.prevPageBtn.addEventListener('click', (e) => {
            console.log('上一页按钮被点击');
            e.preventDefault();
            if (AppState.pagination.currentPage > 1) {
                this.showPageTransition();
                AppState.pagination.currentPage--;
                setTimeout(() => this.render(), 150);
            }
        });

        // 下一页按钮
        DOM.nextPageBtn.addEventListener('click', (e) => {
            console.log('下一页按钮被点击');
            e.preventDefault();
            if (AppState.pagination.currentPage < AppState.pagination.totalPages) {
                this.showPageTransition();
                AppState.pagination.currentPage++;
                setTimeout(() => this.render(), 150);
            }
        });

        // 末页按钮
        DOM.lastPageBtn.addEventListener('click', (e) => {
            console.log('末页按钮被点击');
            e.preventDefault();
            if (AppState.pagination.currentPage < AppState.pagination.totalPages) {
                this.showPageTransition();
                AppState.pagination.currentPage = AppState.pagination.totalPages;
                setTimeout(() => this.render(), 150);
            }
        });
    },

    // 处理滑动手势
    handleSwipe() {
        const swipeThreshold = 50; // 最小滑动距离
        const swipeDistance = this.touchEndX - this.touchStartX;

        if (Math.abs(swipeDistance) > swipeThreshold) {
            if (swipeDistance > 0 && AppState.pagination.currentPage > 1) {
                // 向右滑动，上一页
                this.showPageTransition();
                AppState.pagination.currentPage--;
                setTimeout(() => this.render(), 150);
            } else if (swipeDistance < 0 && AppState.pagination.currentPage < AppState.pagination.totalPages) {
                // 向左滑动，下一页
                this.showPageTransition();
                AppState.pagination.currentPage++;
                setTimeout(() => this.render(), 150);
            }
        }
    },

    // 更新分页控件
    updatePaginationControls() {
        const { currentPage, totalPages, totalItems, pageSize } = AppState.pagination;

        // 更新统计信息
        const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
        const endItem = Math.min(currentPage * pageSize, totalItems);
        DOM.paginationStatsText.textContent = `显示 ${startItem}-${endItem} / 共 ${totalItems} 个工作流`;

        // 更新按钮状态
        DOM.firstPageBtn.disabled = currentPage <= 1;
        DOM.prevPageBtn.disabled = currentPage <= 1;
        DOM.nextPageBtn.disabled = currentPage >= totalPages;
        DOM.lastPageBtn.disabled = currentPage >= totalPages;

        // 生成页码按钮
        this.generatePageButtons();
    },

    // 生成页码按钮
    generatePageButtons() {
        const { currentPage, totalPages } = AppState.pagination;
        DOM.paginationPages.innerHTML = '';

        if (totalPages <= 1) return;

        // 计算显示的页码范围
        let startPage = Math.max(1, currentPage - 2);
        let endPage = Math.min(totalPages, currentPage + 2);

        // 确保显示至少5个页码（如果总页数足够）
        if (endPage - startPage < 4) {
            if (startPage === 1) {
                endPage = Math.min(totalPages, startPage + 4);
            } else if (endPage === totalPages) {
                startPage = Math.max(1, endPage - 4);
            }
        }

        // 添加第一页和省略号
        if (startPage > 1) {
            this.createPageButton(1);
            if (startPage > 2) {
                this.createEllipsis();
            }
        }

        // 添加页码按钮
        for (let i = startPage; i <= endPage; i++) {
            this.createPageButton(i);
        }

        // 添加省略号和最后一页
        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                this.createEllipsis();
            }
            this.createPageButton(totalPages);
        }
    },

    // 创建页码按钮
    createPageButton(pageNum) {
        const button = document.createElement('button');
        button.className = `page-btn ${pageNum === AppState.pagination.currentPage ? 'active' : ''}`;
        button.textContent = pageNum;
        button.addEventListener('click', () => {
            if (pageNum !== AppState.pagination.currentPage) {
                this.showPageTransition();
                AppState.pagination.currentPage = pageNum;
                setTimeout(() => {
                    this.render();
                }, 150);
            }
        });
        DOM.paginationPages.appendChild(button);
    },

    // 显示页面切换过渡效果
    showPageTransition() {
        DOM.workflowsGrid.classList.add('loading');
        setTimeout(() => {
            DOM.workflowsGrid.classList.remove('loading');
        }, 300);
    },

    // 创建省略号
    createEllipsis() {
        const ellipsis = document.createElement('span');
        ellipsis.className = 'page-btn ellipsis';
        ellipsis.textContent = '...';
        DOM.paginationPages.appendChild(ellipsis);
    },

    // 绑定卡片事件
    bindCardEvents() {
        const cards = document.querySelectorAll('.workflow-card');
        cards.forEach(card => {
            const video = card.querySelector('.workflow-cover-video');
            const playButton = card.querySelector('.play-button');
            const videoHeader = card.querySelector('.workflow-card-header');
            const cardTitle = card.querySelector('.workflow-card-title');
            const cardFooter = card.querySelector('.workflow-card-footer');

            // 鼠标悬停时播放视频
            if (video) {
                card.addEventListener('mouseenter', () => {
                    video.currentTime = 0;
                    video.play().catch(e => console.log('视频播放失败:', e));
                    if (playButton) {
                        playButton.style.opacity = '0';
                    }
                });

                card.addEventListener('mouseleave', () => {
                    video.pause();
                    video.currentTime = 0;
                    if (playButton) {
                        playButton.style.opacity = '1';
                    }
                });
            }

            // 点击视频封面区域播放示例视频
            if (videoHeader) {
                videoHeader.addEventListener('click', (e) => {
                    e.stopPropagation(); // 阻止事件冒泡
                    const workflowId = card.dataset.workflowId;
                    const workflow = AppState.workflows.find(w => w.id === workflowId);
                    if (workflow && workflow.coverVideo) {
                        this.playVideoModal(workflow);
                    }
                });
            }

            // 点击卡片标题区域直接跳转到运行界面
            if (cardTitle) {
                cardTitle.addEventListener('click', (e) => {
                    e.stopPropagation(); // 阻止事件冒泡
                    const workflowId = card.dataset.workflowId;
                    const workflow = AppState.workflows.find(w => w.id === workflowId);
                    if (workflow) {
                        this.runWorkflowDirectly(workflow);
                    }
                });
            }

            // 点击卡片底部区域直接跳转到运行界面
            if (cardFooter) {
                cardFooter.addEventListener('click', (e) => {
                    e.stopPropagation(); // 阻止事件冒泡
                    const workflowId = card.dataset.workflowId;
                    const workflow = AppState.workflows.find(w => w.id === workflowId);
                    if (workflow) {
                        this.runWorkflowDirectly(workflow);
                    }
                });
            }
        });
    },

    // 播放视频模态框
    playVideoModal(workflow) {
        // 创建视频播放模态框
        const modal = document.createElement('div');
        modal.className = 'video-modal';
        modal.innerHTML = `
            <div class="video-modal-content">
                <div class="video-modal-header">
                    <h3>${workflow.name} - 示例视频</h3>
                    <button class="video-modal-close">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="video-modal-body">
                    <video class="modal-video" controls autoplay>
                        <source src="${workflow.coverVideo}" type="video/mp4">
                        您的浏览器不支持视频播放。
                    </video>
                </div>
                <div class="video-modal-footer">
                    <p class="video-description">${workflow.description}</p>
                    <div class="video-modal-actions">
                        <button class="btn-secondary video-modal-close-btn">关闭预览</button>
                        <button class="btn-primary video-modal-run-btn" data-workflow-id="${workflow.id}">
                            <i class="fas fa-play"></i>
                            立即运行
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 绑定关闭事件
        const closeModal = () => {
            const video = modal.querySelector('.modal-video');
            if (video) {
                video.pause();
            }
            document.body.removeChild(modal);
        };

        modal.querySelector('.video-modal-close').addEventListener('click', closeModal);
        modal.querySelector('.video-modal-close-btn').addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeModal();
            }
        });

        // 绑定运行按钮事件
        modal.querySelector('.video-modal-run-btn').addEventListener('click', () => {
            closeModal();
            this.runWorkflowDirectly(workflow);
        });

        // ESC键关闭
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                closeModal();
                document.removeEventListener('keydown', handleEsc);
            }
        };
        document.addEventListener('keydown', handleEsc);
    },

    // 直接运行工作流
    runWorkflowDirectly(workflow) {
        // 设置当前工作流
        AppState.selectedWorkflow = workflow;

        // 切换到工作流运行页面
        PageManager.switchPage('runner');

        // 渲染工作流运行界面
        WorkflowRunner.selectWorkflow(workflow);

        console.log(`🚀 直接运行工作流: ${workflow.name}`);
        Utils.showToast(`已选择工作流: ${workflow.name}`, 'success');
    },

    // 显示工作流详情模态框
    showWorkflowModal(workflow) {
        DOM.modalWorkflowName.textContent = workflow.name;
        DOM.modalWorkflowIcon.textContent = workflow.icon;
        DOM.modalWorkflowTitle.textContent = workflow.name;
        DOM.modalWorkflowDescription.textContent = workflow.description;
        DOM.modalWorkflowCategory.textContent = workflow.category;
        DOM.modalWorkflowOutput.textContent = workflow.outputFormat === 'mixed' ? '多媒体' :
            workflow.outputFormat === 'text' ? '文本' :
                workflow.outputFormat === 'image' ? '图片' : '文件';

        // 渲染输入参数预览
        DOM.modalInputsList.innerHTML = workflow.inputs.map(input => `
            <div class="input-preview-item">
                <div class="input-preview-label">
                    ${input.label}
                    ${input.required ? '<span style="color: #ff6b6b;">*</span>' : ''}
                </div>
                <span class="input-preview-type">${this.getInputTypeLabel(input.type)}</span>
            </div>
        `).join('');

        // 绑定使用按钮事件
        DOM.modalUseWorkflow.onclick = () => {
            WorkflowRunner.selectWorkflow(workflow);
            this.hideWorkflowModal();
            PageManager.switchPage('runner');
        };

        DOM.workflowModal.classList.add('show');
    },

    // 隐藏工作流详情模态框
    hideWorkflowModal() {
        DOM.workflowModal.classList.remove('show');
    },

    // 获取输入类型标签
    getInputTypeLabel(type) {
        const labels = {
            'text': '文本',
            'textarea': '多行文本',
            'option': '选项',
            'image': '图片',
            'video': '视频',
            'audio': '音频',
            'file': '文件'
        };
        return labels[type] || type;
    }
};

// 工作流运行器
const WorkflowRunner = {
    currentExecution: null, // 当前执行的控制器

    // 选择工作流
    selectWorkflow(workflow) {
        AppState.selectedWorkflow = workflow;
        this.updateWorkflowInfo();
        this.renderParametersForm();
        this.enableExecutionButtons();
        this.resetExecutionState();
        // 重置按钮文本为初始状态
        this.updateExecutionButtonText('执行工作流');
    },

    // 重置执行状态
    resetExecutionState() {
        this.currentExecution = null;
        this.updateExecutionStatus('idle', '等待执行');
        this.clearResults();
        // 重置按钮文本
        this.updateExecutionButtonText('执行工作流');
    },

    // 更新工作流信息显示
    updateWorkflowInfo() {
        const workflow = AppState.selectedWorkflow;
        DOM.selectedWorkflowName.textContent = workflow.name;
        DOM.selectedWorkflowDesc.textContent = workflow.description;

        const iconElement = document.querySelector('.workflow-header .workflow-icon');
        iconElement.innerHTML = workflow.icon;
    },

    // 渲染参数表单
    renderParametersForm() {
        const workflow = AppState.selectedWorkflow;

        if (!workflow.inputs || workflow.inputs.length === 0) {
            DOM.parametersForm.innerHTML = `
                <div class="no-parameters">
                    <i class="fas fa-info-circle"></i>
                    <p>此工作流无需输入参数</p>
                </div>
            `;
            return;
        }

        DOM.parametersForm.innerHTML = workflow.inputs.map(input => `
            <div class="parameter-group">
                <label class="parameter-label">
                    ${input.label}
                    ${input.required ? '<span class="required">*</span>' : ''}
                </label>
                ${this.renderParameterInput(input)}
            </div>
        `).join('');

        // 绑定文件上传事件
        this.bindFileUploadEvents();
    },

    // 渲染参数输入控件
    renderParameterInput(input) {
        switch (input.type) {
            case 'text':
                return `<input type="text" class="parameter-input" name="${input.key}" 
                        placeholder="${input.placeholder || ''}" 
                        value="${input.defaultValue || ''}" 
                        ${input.required ? 'required' : ''}>`;

            case 'textarea':
                return `<textarea class="parameter-input textarea" name="${input.key}" 
                        placeholder="${input.placeholder || ''}" 
                        rows="${input.rows || 3}"
                        ${input.required ? 'required' : ''}>${input.defaultValue || ''}</textarea>`;

            case 'option':
                const options = input.options || [];
                const optionsHtml = options.map(option =>
                    `<option value="${option.value}" ${option.value === input.defaultValue ? 'selected' : ''}>
                        ${option.label}
                    </option>`
                ).join('');

                return `
                    <select class="parameter-input parameter-select" name="${input.key}" 
                            ${input.required ? 'required' : ''}>
                        ${optionsHtml}
                    </select>
                `;

            case 'image':
            case 'video':
            case 'audio':
            case 'file':
                return `
                    <div class="file-upload-area" data-type="${input.type}" data-name="${input.key}">
                        <div class="upload-icon">
                            <i class="fas fa-${input.type === 'image' ? 'image' :
                        input.type === 'video' ? 'video' :
                            input.type === 'audio' ? 'music' : 'file'}"></i>
                        </div>
                        <div class="upload-text">
                            点击选择${WorkflowStore.getInputTypeLabel(input.type)}文件
                        </div>
                        <div class="upload-hint">
                            或拖拽文件到此处
                        </div>
                        <input type="file" style="display: none;" 
                               accept="${this.getFileAccept(input.type)}"
                               ${input.required ? 'required' : ''}>
                        <input type="hidden" name="${input.key}" value="">
                    </div>
                `;

            default:
                return `<input type="text" class="parameter-input" name="${input.key}" 
                        placeholder="${input.placeholder || ''}" 
                        value="${input.defaultValue || ''}"
                        ${input.required ? 'required' : ''}>`;
        }
    },

    // 获取文件类型accept属性
    getFileAccept(type) {
        const accepts = {
            'image': 'image/*',
            'video': 'video/*',
            'audio': 'audio/*',
            'file': '*/*'
        };
        return accepts[type] || '*/*';
    },

    // 绑定文件上传事件
    bindFileUploadEvents() {
        const uploadAreas = document.querySelectorAll('.file-upload-area');
        uploadAreas.forEach(area => {
            const fileInput = area.querySelector('input[type="file"]');
            const hiddenInput = area.querySelector('input[type="hidden"]');
            const uploadText = area.querySelector('.upload-text');
            const type = area.dataset.type;

            // 点击上传
            area.addEventListener('click', () => {
                fileInput.click();
            });

            // 文件选择上传
            fileInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (file) {
                    await this.handleFileUpload(file, area, uploadText, hiddenInput, type);
                }
            });

            // 拖拽上传功能
            this.setupDragAndDrop(area, uploadText, hiddenInput, type);
        });
    },

    // 设置拖拽上传
    setupDragAndDrop(area, uploadText, hiddenInput, type) {
        // 获取允许的文件类型
        const acceptedTypes = this.getAcceptedTypes(type);
        const maxFileSize = 10 * 1024 * 1024; // 10MB

        // 使用增强的拖拽工具
        const cleanup = dragUploadUtils.enhanceUploadArea(area, {
            acceptedTypes: acceptedTypes,
            maxFileSize: maxFileSize,
            multiple: false,

            onFileSelect: async (file) => {
                await this.handleFileUpload(file, area, uploadText, hiddenInput, type);
            },

            onDragEnter: () => {
                this.updateUploadText(uploadText, type, 'drag-enter');
            },

            onDragLeave: () => {
                this.updateUploadText(uploadText, type, 'drag-leave');
            },

            onDragOver: () => {
                this.updateUploadText(uploadText, type, 'drag-over');
            }
        });

        // 存储清理函数，以便后续清理
        area._dragCleanup = cleanup;
    },

    // 获取接受的文件类型数组
    getAcceptedTypes(type) {
        const typeMap = {
            'image': ['image/*'],
            'video': ['video/*'],
            'audio': ['audio/*'],
            'file': [] // 允许所有类型
        };
        return typeMap[type] || [];
    },

    // 处理文件上传
    async handleFileUpload(file, area, uploadText, hiddenInput, type) {
        try {
            uploadText.textContent = '上传中...';
            area.classList.add('uploading');
            area.classList.remove('drag-over', 'has-file');

            const uploadedFile = await API.uploadFile(file, type);

            // 根据上传结果设置正确的值
            if (uploadedFile.useCozeAPI && uploadedFile.fileId) {
                // 如果使用Coze API，设置fileId
                hiddenInput.value = uploadedFile.fileId;
                console.log(`📎 文件已上传到Coze API，fileId: ${uploadedFile.fileId}`);
            } else if (uploadedFile.localPath) {
                // 如果使用本地存储，设置路径
                hiddenInput.value = uploadedFile.localPath;
                console.log(`📁 文件使用本地存储，路径: ${uploadedFile.localPath}`);
            } else {
                throw new Error('上传结果无效');
            }

            // 显示文件信息
            const fileSize = (file.size / 1024).toFixed(1);
            uploadText.innerHTML = `
                <div class="file-info">
                    <i class="fas fa-check-circle"></i>
                    <span class="file-name">${file.name}</span>
                    <span class="file-size">(${fileSize} KB)</span>
                </div>
            `;

            area.classList.remove('uploading');
            area.classList.add('has-file');

            Utils.showToast('文件上传成功', 'success');

        } catch (error) {
            console.error('文件上传失败:', error);
            uploadText.textContent = `上传失败: ${error.message}`;
            area.classList.remove('uploading');
            Utils.showToast('文件上传失败，请检查网络环境后重试', 'error');
        }
    },

    // 验证文件类型
    validateFileType(file, expectedType) {
        const typeMap = {
            'image': ['image/'],
            'video': ['video/'],
            'audio': ['audio/'],
            'file': [] // 文件类型允许所有
        };

        if (expectedType === 'file') return true;

        const allowedPrefixes = typeMap[expectedType] || [];
        return allowedPrefixes.some(prefix => file.type.startsWith(prefix));
    },

    // 获取文件类型标签
    getFileTypeLabel(type) {
        const labels = {
            'image': '图片',
            'video': '视频',
            'audio': '音频',
            'file': '文件'
        };
        return labels[type] || '文件';
    },

    // 更新上传文本
    updateUploadText(uploadText, type, state) {
        const typeLabel = this.getFileTypeLabel(type);

        const messages = {
            'default': `点击选择${typeLabel}文件`,
            'drag-enter': `拖拽${typeLabel}文件到此处`,
            'drag-over': `松开鼠标上传${typeLabel}文件`,
            'drag-leave': `点击选择${typeLabel}文件`
        };

        uploadText.textContent = messages[state] || messages['default'];
    },

    // 启用执行按钮
    enableExecutionButtons() {
        const hasWorkflow = !!AppState.selectedWorkflow;
        const canExecute = hasWorkflow && AppState.hasBalance;
        DOM.runSyncBtn.disabled = true;
        DOM.runAsyncBtn.disabled = false;
    },

    // 收集表单参数
    collectParameters() {
        const parameters = {};

        // 查找所有输入元素
        const inputs = DOM.parametersForm.querySelectorAll('input, textarea, select');

        inputs.forEach(input => {
            const key = input.name || input.id;
            let value = input.value;

            // 处理不同类型的输入
            if (input.type === 'checkbox') {
                value = input.checked;
            } else if (input.type === 'file') {
                value = input.files[0] ? input.files[0].name : '';
            }

            // 只添加非空值
            if (key && value !== '' && value !== null && value !== undefined) {
                parameters[key] = value;
            }
        });

        return parameters;
    },

    // 验证参数
    validateParameters() {
        const workflow = AppState.selectedWorkflow;
        const parameters = this.collectParameters();
        const errors = [];

        workflow.inputs.forEach(input => {
            if (input.required && !parameters[input.key]) {
                errors.push(`${input.label}是必填项`);
            }
        });

        return { valid: errors.length === 0, errors };
    },

    // 同步执行工作流
    async runSync() {
        if (AppState.isExecuting) return;

        const validation = this.validateParameters();
        if (!validation.valid) {
            Utils.showToast(validation.errors.join(', '), 'error');
            return;
        }

        const parameters = this.collectParameters();
        const workflow = AppState.selectedWorkflow;

        if (!BalanceGuard.assertHasBalance(workflow.balanceCost)) return;

        AppState.isExecuting = true;
        this.updateExecutionStatus('running', '连接中...');
        Utils.updateApiStatus('test', '执行中...');
        this.clearResults();
        this.showExecutionControls(true);

        const executionRecord = {
            id: Utils.generateId(),
            workflowId: workflow.id,
            workflowName: workflow.name,
            parameters,
            startTime: Date.now(),
            type: 'sync',
            status: 'running',
            messages: [],
            progress: {
                current: 0,
                total: 0,
                stage: 'initializing'
            }
        };

        // 创建AbortController用于取消执行
        const abortController = new AbortController();
        this.currentExecution = {
            id: executionRecord.id,
            controller: abortController,
            record: executionRecord
        };

        try {
            // 启动基于时间的进度条
            if (workflow.duration && window.TimeBasedProgress) {
                TimeBasedProgress.start(workflow.duration);
            }

            this.updateExecutionStatus('running', '开始执行...');
            this.addResultMessage('🚀 开始执行工作流...', 'info');

            const response = await API.runWorkflowSync(workflow.id, parameters, abortController.signal);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            this.updateExecutionStatus('running', '处理响应流...');

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let hasReceivedData = false;
            let lastActivityTime = Date.now();

            // 设置超时检测
            const timeoutCheck = setInterval(() => {
                const now = Date.now();
                if (now - lastActivityTime > 60000) { // 60秒无活动
                    console.warn('⚠️ 流响应超时，可能连接已断开');
                    clearInterval(timeoutCheck);
                    if (reader) {
                        reader.cancel('timeout');
                    }
                }
            }, 10000); // 每10秒检查一次

            try {
                while (true) {
                    const { done, value } = await reader.read();

                    if (done) {
                        console.log('📡 流读取完成');
                        // 处理缓冲区中剩余的数据（只有在确实有内容时才处理）
                        if (buffer.trim()) {
                            this.processSSELine(buffer.trim(), executionRecord);
                        }
                        break;
                    }

                    hasReceivedData = true;
                    lastActivityTime = Date.now();

                    buffer += decoder.decode(value, { stream: true });

                    // 按行处理SSE数据
                    const lines = buffer.split('\n');
                    buffer = lines.pop() || ''; // 保留最后一行（可能不完整）

                    // 只处理完整的行
                    for (const line of lines) {
                        const trimmedLine = line.trim();
                        if (trimmedLine) { // 只处理非空行
                            this.processSSELine(trimmedLine, executionRecord);
                        }
                    }
                }
            } catch (streamError) {
                console.error('❌ 流读取错误:', streamError);

                // 检查是否是连接重置错误
                const isConnectionReset = (
                    streamError.name === 'AbortError' ||
                    streamError.message?.includes('aborted') ||
                    streamError.message?.includes('network') ||
                    streamError.message?.includes('fetch')
                );

                if (isConnectionReset && hasReceivedData) {
                    console.log('✅ 连接中断但已接收到数据，视为正常完成');
                    // 如果已经接收到数据，视为正常完成
                } else {
                    throw streamError;
                }
            } finally {
                clearInterval(timeoutCheck);
            }

            // 如果执行完成但没有收到done事件，标记为完成
            if (executionRecord.status === 'running') {
                executionRecord.status = 'success';
                executionRecord.endTime = Date.now();

                // 完成进度条
                if (window.TimeBasedProgress) {
                    TimeBasedProgress.complete();
                }

                this.updateExecutionStatus('success', '执行完成');
                Utils.updateApiStatus('production', '执行成功');
                this.addResultMessage('✅ 工作流执行完成', 'success');
                Utils.showToast('工作流执行完成', 'success');
            }

        } catch (error) {
            console.error('❌ 执行失败:', error);

            // 停止进度条
            if (window.TimeBasedProgress) {
                TimeBasedProgress.stop();
            }

            // 检查错误类型
            const isConnectionError = (
                error.name === 'AbortError' ||
                error.message?.includes('aborted') ||
                error.message?.includes('network') ||
                error.message?.includes('fetch') ||
                error.message?.includes('ECONNRESET')
            );

            if (error.name === 'AbortError' && this.currentExecution?.controller?.signal?.aborted) {
                // 用户主动取消
                executionRecord.status = 'cancelled';
                executionRecord.error = '用户取消执行';
                executionRecord.endTime = Date.now();

                this.updateExecutionStatus('error', '执行已取消');
                Utils.updateApiStatus('warning', '执行已取消');
                this.addResultMessage('⚠️ 执行已被用户取消', 'warning');
                Utils.showToast('执行已取消', 'info');
            } else if (isConnectionError && executionRecord.messages.length > 0) {
                // 连接错误但已有结果，视为部分成功
                executionRecord.status = 'partial_success';
                executionRecord.error = '连接中断，但已获得部分结果';
                executionRecord.endTime = Date.now();

                this.updateExecutionStatus('warning', '连接中断');
                Utils.updateApiStatus('warning', '连接中断');
                this.addResultMessage('⚠️ 连接中断，但已获得部分结果', 'warning');
                Utils.showToast('连接中断，已获得部分结果', 'warning');
            } else {
                // 其他错误
                executionRecord.status = 'error';
                executionRecord.error = error.message;
                executionRecord.endTime = Date.now();

                this.updateExecutionStatus('error', '执行失败');
                Utils.updateApiStatus('error', '执行失败');
                this.addResultMessage(`❌ 执行失败: ${error.message}`, 'error');
                Utils.showToast('执行失败', 'error');
            }
        } finally {
            AppState.isExecuting = false;
            this.currentExecution = null;
            this.showExecutionControls(false);
            await HistoryManager.addRecord(executionRecord);

            // 延迟恢复API状态到正常状态
            setTimeout(() => {
                if (AppState.cozeConfigured) {
                    Utils.updateApiStatus('production', '已连接');
                } else {
                    Utils.updateApiStatus('test', '测试模式');
                }
            }, 2000);
        }
    },

    // 处理SSE缓冲区
    processSSEBuffer(buffer, executionRecord) {
        const lines = buffer.split('\n');
        for (const line of lines) {
            this.processSSELine(line.trim(), executionRecord);
        }
    },

    // 处理单行SSE数据
    processSSELine(line, executionRecord) {
        if (!line) return;

        if (line.startsWith('event: ')) {
            // 处理事件类型
            const eventType = line.slice(7);
            console.log('SSE事件类型:', eventType);
        } else if (line.startsWith('data: ')) {
            try {
                const dataStr = line.slice(6);
                if (dataStr.trim() === '') return;

                // 检查是否是重复的数据（简单的重复检测）
                if (!executionRecord.processedLines) {
                    executionRecord.processedLines = new Set();
                }

                // 使用数据内容的哈希作为唯一标识
                const dataHash = this.hashString(dataStr);
                if (executionRecord.processedLines.has(dataHash)) {
                    console.log('🔄 跳过重复的SSE数据 (hash:', dataHash, '):', dataStr.substring(0, 100));
                    return;
                }

                console.log('✅ 处理新的SSE数据 (hash:', dataHash, '):', dataStr.substring(0, 100));
                executionRecord.processedLines.add(dataHash);

                const data = JSON.parse(dataStr);
                this.handleSSEMessage(data, executionRecord);
            } catch (e) {
                console.error('解析SSE数据失败:', e, '原始数据:', line);
                // 尝试作为纯文本处理
                const content = line.slice(6);
                if (content.trim()) {
                    this.addResultMessage(content, 'message');
                }
            }
        } else if (line.startsWith('id: ')) {
            // 处理消息ID
            const messageId = line.slice(4);
            console.log('SSE消息ID:', messageId);
        } else if (line.startsWith('retry: ')) {
            // 处理重试间隔
            const retryMs = parseInt(line.slice(7));
            console.log('SSE重试间隔:', retryMs);
        }
    },

    // 异步执行工作流
    async runAsync() {

        if (AppState.isExecuting) return;

        const validation = this.validateParameters();
        if (!validation.valid) {
            Utils.showToast(validation.errors.join(', '), 'error');
            return;
        }

        const parameters = this.collectParameters();
        const workflow = AppState.selectedWorkflow;

        if (!BalanceGuard.assertHasBalance(workflow.balanceCost)) return;

        this.updateExecutionStatus('running', '提交异步任务...');
        Utils.updateApiStatus('test', '提交异步任务...');
        this.clearResults();

        const executionRecord = {
            id: Utils.generateId(),
            workflowId: workflow.id,
            workflowName: workflow.name,
            parameters,
            startTime: Date.now(),
            type: 'async',
            status: 'submitted',
            messages: [],
            polling: {
                interval: null,
                attempts: 0,
                maxAttempts: 40 // 最多轮询30分钟（每30秒一次）
            }
        };

        try {
            // 启动基于时间的进度条
            if (workflow.duration && window.TimeBasedProgress) {
                TimeBasedProgress.start(workflow.duration);
            }

            this.addResultMessage('📤 提交异步执行请求...', 'info');

            const result = await API.runWorkflowAsync(workflow.id, parameters);

            executionRecord.executeId = result.executeId;
            executionRecord.status = 'running';

            this.addResultMessage(`✅ 异步任务已提交，执行ID: ${result.executeId}`, 'success');
            this.addResultMessage(`提示：工作流的运行时间不固定，本界面将为您自动周期性查询结果，离开本界面后您也可前往执行历史界面手动查询`, 'success');
            this.updateExecutionStatus('running', '异步执行中...');
            Utils.updateApiStatus('test', '异步执行中...');
            AppState.hasBalance -= workflow.balanceCost;

            // 开始轮询任务状态
            this.startAsyncPolling(executionRecord);

            await HistoryManager.addRecord(executionRecord);
            Utils.showToast('工作流已提交异步执行，正在轮询状态...', 'success');

        } catch (error) {
            console.error('异步执行失败:', error);

            // 停止进度条
            if (window.TimeBasedProgress) {
                TimeBasedProgress.stop();
            }

            executionRecord.status = 'error';
            executionRecord.error = error.message;
            executionRecord.endTime = Date.now();

            this.updateExecutionStatus('error', '提交失败');
            Utils.updateApiStatus('error', '异步提交失败');
            this.addResultMessage(`❌ 异步执行失败，余额已返还。失败原因： ${error.message}`, 'error');
            this.addResultMessage(`请检查网络环境后重试`, 'message');
            Utils.showToast('异步执行失败: ' + error.message, 'error');
            AppState.hasBalance += workflow.balanceCost;

            // 延迟恢复API状态
            setTimeout(() => {
                if (AppState.cozeConfigured) {
                    Utils.updateApiStatus('production', '已连接');
                } else {
                    Utils.updateApiStatus('test', '测试模式');
                }
            }, 2000);

            await HistoryManager.addRecord(executionRecord);
        }
    },

    // 开始异步轮询
    startAsyncPolling(executionRecord) {
        if (!executionRecord.executeId) return;

        const pollStatus = async () => {
            try {
                executionRecord.polling.attempts++;

                // 轮询状态（仅在浏览器控制台显示，不在前端UI显示）
                console.log(`🔍 轮询执行状态 (${executionRecord.polling.attempts}/${executionRecord.polling.maxAttempts})`);

                const history = await API.getWorkflowHistory(executionRecord.workflowId, executionRecord.executeId);

                // 网关模式：直接检查 history.status
                // 直连模式：检查 history.data[0].execute_status
                let apiStatus = null;
                let executionData = null;

                if (history) {
                    if (history.status) {
                        // 网关模式：状态在顶层
                        apiStatus = history.status;
                        executionData = history;
                        console.log('🌐 网关模式响应:', { status: apiStatus, progress: history.progress });
                    } else if (history.data && history.data.length > 0) {
                        // 直连模式：状态在 data[0].execute_status
                        executionData = history.data[0];
                        apiStatus = executionData.execute_status;
                        console.log('🔗 直连模式响应:', { execute_status: apiStatus });
                    }
                }

                if (apiStatus) {


                    // 更新执行记录
                    const oldStatus = executionRecord.status;
                    executionRecord.status = this.mapAsyncStatus(apiStatus);

                    this.addResultMessage(`轮询中${executionRecord.polling.attempts}/${executionRecord.polling.maxAttempts}`, 'info');

                    if (oldStatus !== executionRecord.status) {
                        this.addResultMessage(`📊 状态更新: ${this.getStatusLabel(executionRecord.status)}`, 'info');
                    }

                    // 检查是否完成
                    if (this.isAsyncExecutionComplete(executionRecord.status)) {
                        this.stopAsyncPolling(executionRecord);

                        executionRecord.endTime = Date.now();

                        if (executionRecord.status === 'success') {
                            // 完成进度条
                            if (window.TimeBasedProgress) {
                                TimeBasedProgress.complete();
                            }

                            this.updateExecutionStatus('success', '异步执行完成');
                            Utils.updateApiStatus('production', '异步执行成功');
                            this.addResultMessage('✅ 异步工作流执行完成', 'success');
                            Utils.showToast('异步工作流执行完成', 'success');
                            HistoryManager.queryStatus(executionRecord.id);

                            // 尝试获取执行结果
                            if (executionData && executionData.output) {
                                this.addResultMessage('📋 执行结果:', 'info');
                                this.addResultMessage(executionData.output, 'message');
                                //executionRecord.messages = executionData.output;
                            }

                        } else if (executionRecord.status === 'error') {
                            // 停止进度条
                            if (window.TimeBasedProgress) {
                                TimeBasedProgress.stop();
                            }

                            // 提取错误信息
                            const errorMessage = this.extractExecutionError(executionData) || '异步执行失败';
                            executionRecord.error = errorMessage;

                            this.updateExecutionStatus('error', '异步执行失败');
                            Utils.updateApiStatus('error', '异步执行失败');
                            this.addResultMessage(`❌ 异步执行失败: ${errorMessage}`, 'error');
                            Utils.showToast(`异步执行失败: ${errorMessage}`, 'error');

                            console.log('🔴 检测到工作流执行失败:', {
                                executeId: executionRecord.executeId,
                                status: apiStatus,
                                errorMessage: errorMessage
                            });
                        } else if (executionRecord.status === 'cancelled') {
                            // 停止进度条
                            if (window.TimeBasedProgress) {
                                TimeBasedProgress.stop();
                            }

                            executionRecord.error = '任务已取消';
                            this.updateExecutionStatus('error', '任务已取消');
                            Utils.updateApiStatus('warning', '任务已取消');
                            this.addResultMessage('⚠️ 任务已被取消', 'warning');
                            Utils.showToast('任务已被取消', 'warning');
                        }

                        // 更新历史记录
                        await HistoryManager.updateRecord(executionRecord);
                        return;
                    }
                }

                // 检查是否超过最大轮询次数
                if (executionRecord.polling.attempts >= executionRecord.polling.maxAttempts) {
                    this.stopAsyncPolling(executionRecord);

                    executionRecord.status = 'unknown';
                    executionRecord.error = '轮询次数达到上限，请手动查看执行状态';
                    // 不设置 endTime，因为任务可能仍在执行

                    this.updateExecutionStatus('error', '轮询超时');
                    Utils.updateApiStatus('warning', '轮询超时');
                    this.addResultMessage('⏰ 轮询次数达到上限，请在历史记录中手动查询执行状态', 'warning');
                    Utils.showToast('轮询次数达到上限，请手动查询执行状态', 'warning');

                    await HistoryManager.updateRecord(executionRecord);
                }

            } catch (error) {
                console.error('轮询状态失败:', error);

                // 检查是否为致命错误（不应重试的错误）
                const isFatalError = error.message && (
                    error.message.includes('不支持') ||
                    error.message.includes('not support') ||
                    error.message.includes('认证失败') ||
                    error.message.includes('权限不足') ||
                    error.message.includes('接口不存在') ||
                    error.message.includes('401') ||
                    error.message.includes('403') ||
                    error.message.includes('404')
                );

                if (isFatalError) {
                    // 致命错误，立即停止轮询
                    this.stopAsyncPolling(executionRecord);

                    executionRecord.status = 'error';
                    executionRecord.error = error.message;
                    executionRecord.endTime = Date.now();

                    this.updateExecutionStatus('error', '查询失败');
                    this.addResultMessage(`❌ 致命错误，停止轮询: ${error.message}`, 'error');
                    Utils.showToast('无法查询执行状态: ' + error.message, 'error');

                    await HistoryManager.updateRecord(executionRecord);
                } else {
                    // 临时性错误，记录警告但继续重试
                    this.addResultMessage(`此次查询执行状态超时，不影响后续查询。请检查网络环境: ${error.message}`, 'warning');

                    // 如果连续失败多次，停止轮询
                    if (executionRecord.polling.attempts >= 10) {
                        this.stopAsyncPolling(executionRecord);

                        executionRecord.status = 'unknown';
                        executionRecord.error = '状态查询失败次数过多';

                        this.updateExecutionStatus('error', '查询超时');
                        Utils.showToast('状态查询失败次数过多，已停止轮询', 'warning');

                        await HistoryManager.updateRecord(executionRecord);
                    }
                }
            }
        };

        // 立即执行一次，然后每60秒轮询一次
        pollStatus();
        executionRecord.polling.interval = setInterval(pollStatus, 60000);
    },

    // 停止异步轮询
    stopAsyncPolling(executionRecord) {
        if (executionRecord.polling.interval) {
            clearInterval(executionRecord.polling.interval);
            executionRecord.polling.interval = null;
        }
    },

    // 映射异步状态
    mapAsyncStatus(apiStatus) {
        const statusMap = {
            // 网关模式（大写）
            'SUCCESS': 'success',
            'FAILURE': 'error',
            'FAILED': 'error',
            'ERROR': 'error',
            'RUNNING': 'running',
            'IN_PROGRESS': 'running',
            'SUBMITTED': 'running',
            'PENDING': 'running',
            'CANCELLED': 'cancelled',
            'CANCELED': 'cancelled',
            'TIMEOUT': 'unknown',

            // 直连模式（首字母大写）
            'Success': 'success',
            'Failed': 'error',
            'Fail': 'error',
            'Error': 'error',
            'Running': 'running',
            'Pending': 'running',
            'Cancelled': 'cancelled',
            'Canceled': 'cancelled',
            'Timeout': 'unknown'
        };

        const mappedStatus = statusMap[apiStatus];
        if (mappedStatus) {
            console.log(`📊 状态映射: ${apiStatus} → ${mappedStatus}`);
            return mappedStatus;
        }

        // 如果没有找到映射，记录日志并返回小写形式
        console.warn(`⚠️ 未知状态: ${apiStatus}，使用小写形式`);
        return apiStatus.toLowerCase();
    },

    // 从执行记录中提取友好的错误信息
    extractExecutionError(executionData) {
        if (!executionData) return null;

        const normalizeError = (value) => {
            if (!value) return null;
            if (typeof value === "string") return value;
            if (typeof value === "object") {
                if (value.message) return value.message;
                if (value.error) return value.error;
                try {
                    return JSON.stringify(value);
                } catch (e) {
                    return String(value);
                }
            }
            return String(value);
        };

        const candidateErrors = [
            executionData.error,
            executionData.error_message,
            executionData.errorMessage,
            executionData.message,
            executionData.fail_reason,
            executionData.failReason,
            executionData.error_detail,
            executionData.details?.error,
            executionData.details?.message,
            executionData.progress?.error,
        ];

        for (const candidate of candidateErrors) {
            const normalized = normalizeError(candidate);
            if (normalized) {
                return normalized;
            }
        }

        if (Array.isArray(executionData.tasks)) {
            for (const task of executionData.tasks) {
                const taskError = normalizeError(
                    task?.fail_reason ||
                    task?.failReason ||
                    task?.error ||
                    task?.error_message ||
                    task?.message,
                );
                if (taskError) {
                    const prefix =
                        task?.node_name || task?.task_name || task?.name || task?.id;
                    return prefix ? `${prefix}: ${taskError}` : taskError;
                }
            }
        }

        return null;
    },

    // 检查异步执行是否完成
    isAsyncExecutionComplete(status) {
        return ['success', 'error', 'cancelled'].includes(status);
    },

    // 获取状态标签
    getStatusLabel(status) {
        const labels = {
            'running': '执行中',
            'success': '成功',
            'error': '失败',
            'submitted': '已提交',
            'cancelled': '已取消',
            'timeout': '状态未知',
            'unknown': '状态未知',
            'pending': '待查询'
        };
        return labels[status] || status;
    },

    // 取消当前执行
    cancelExecution() {
        if (this.currentExecution) {
            this.currentExecution.controller.abort();
            this.addResultMessage('🛑 用户取消执行', 'warning');
        }

        // 停止所有异步轮询
        AppState.executionHistory.forEach(record => {
            if (record.polling && record.polling.interval) {
                this.stopAsyncPolling(record);
            }
        });
    },

    // 处理SSE消息
    handleSSEMessage(data, executionRecord) {
        const messageRecord = {
            timestamp: Date.now(),
            type: data.event || data.type || 'message',
            content: data
        };

        executionRecord.messages.push(messageRecord);

        // 根据消息类型处理
        switch (messageRecord.type) {
            case 'message':
                this.handleMessageEvent(data, executionRecord);
                break;
            case 'error':
                this.handleErrorEvent(data, executionRecord);
                break;
            case 'done':
                this.handleDoneEvent(data, executionRecord);
                break;
            case 'interrupt':
                this.handleInterruptEvent(data, executionRecord);
                break;
            case 'progress':
                this.handleProgressEvent(data, executionRecord);
                break;
            default:
                // 默认作为消息处理
                const content = data.content || JSON.stringify(data, null, 2);
                this.addResultMessage(content, 'message');
        }
    },

    // 处理消息事件
    handleMessageEvent(data, executionRecord) {
        const content = data.content || data.data || data.message;
        if (content) {
            // 直接添加原始内容，让 addResultMessage 中的 formatContent 来处理格式化
            // 避免重复解析导致重复显示
            this.addResultMessage(content, 'message');

            // 更新进度
            if (data.node_name) {
                this.updateExecutionStatus('running', `执行节点: ${data.node_name}`);
            }
        }
    },

    // 处理错误事件
    handleErrorEvent(data, executionRecord) {
        executionRecord.status = 'error';
        executionRecord.error = data.error_message || data.message || '执行出错';
        executionRecord.endTime = Date.now();

        // 停止进度条
        if (window.TimeBasedProgress) {
            TimeBasedProgress.stop();
        }

        this.updateExecutionStatus('error', '执行失败');
        this.addResultMessage(`❌ ${executionRecord.error}`, 'error');

        // 显示详细错误信息
        if (data.error_code) {
            this.addResultMessage(`错误代码: ${data.error_code}`, 'error');
        }
        if (data.node_name) {
            this.addResultMessage(`错误节点: ${data.node_name}`, 'error');
        }
    },

    // 处理完成事件
    handleDoneEvent(data, executionRecord) {
        executionRecord.status = 'success';
        executionRecord.endTime = Date.now();

        // 完成进度条
        if (window.TimeBasedProgress) {
            TimeBasedProgress.complete();
        }

        this.updateExecutionStatus('success', '执行完成');
        this.addResultMessage('✅ 工作流执行完成', 'success');

        // 显示执行统计
        const duration = executionRecord.endTime - executionRecord.startTime;
        this.addResultMessage(`⏱️ 执行耗时: ${Utils.formatDuration(duration)}`, 'info');
        this.addResultMessage(`📊 消息数量: ${executionRecord.messages.length}`, 'info');

        Utils.showToast('工作流执行完成', 'success');
    },

    // 处理中断事件
    handleInterruptEvent(data, executionRecord) {
        this.updateExecutionStatus('running', '等待用户输入');
        this.addResultMessage('⚠️ 工作流需要用户输入，请查看扣子平台', 'warning');

        if (data.interrupt_data) {
            const interruptInfo = JSON.stringify(data.interrupt_data, null, 2);
            this.addResultMessage(`中断信息: ${interruptInfo}`, 'info');
        }
    },

    // 处理进度事件
    handleProgressEvent(data, executionRecord) {
        if (data.current !== undefined && data.total !== undefined) {
            executionRecord.progress = {
                current: data.current,
                total: data.total,
                stage: data.stage || 'processing'
            };

            const percentage = data.total > 0 ? Math.round((data.current / data.total) * 100) : 0;
            this.updateExecutionStatus('running', `执行中... ${percentage}%`);
            this.addResultMessage(`📈 进度: ${data.current}/${data.total} (${percentage}%)`, 'info');
        }
    },

    // 解析消息内容
    parseMessageContent(content) {
        if (typeof content === 'string') {
            // 尝试解析JSON
            try {
                const parsed = JSON.parse(content);
                if (parsed.type && parsed.content) {
                    return {
                        type: parsed.type,
                        content: parsed.content
                    };
                }
            } catch (e) {
                // 不是JSON，继续处理
            }

            // 检查是否是特殊格式的内容
            if (content.startsWith('http') && content.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
                return { type: 'image', content: content };
            }
            if (content.startsWith('http') && content.match(/\.(mp4|mov|avi|webm)$/i)) {
                return { type: 'video', content: content };
            }

            return { type: 'message', content: content };
        }

        const jsonString = JSON.stringify(content, null, 2);
        return { type: 'message', content: jsonString };
    },

    // 更新执行状态
    updateExecutionStatus(status, text) {
        const statusIndicator = DOM.executionStatus.querySelector('.status-indicator');
        const statusText = DOM.executionStatus.querySelector('.status-text');

        statusIndicator.className = `status-indicator ${status}`;
        statusText.textContent = text;

        // 如果执行完成，更新按钮文本为"再次执行工作流"
        if (status === 'success' || status === 'error') {
            this.updateExecutionButtonText('再次执行工作流');
        }
    },

    // 更新执行按钮文本
    updateExecutionButtonText(text) {
        if (DOM.runAsyncBtn) {
            const icon = DOM.runAsyncBtn.querySelector('i');
            const iconHtml = icon ? icon.outerHTML : '<i class="fas fa-play"></i>';
            DOM.runAsyncBtn.innerHTML = `${iconHtml} ${text}`;
        }
    },

    // 清空结果
    clearResults() {
        DOM.resultsContent.innerHTML = '';
    },

    // 添加结果消息
    addResultMessage(content, type = 'message') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `result-message ${type}`;

        // 根据类型添加图标
        const icons = {
            'message': 'fas fa-comment',
            'error': 'fas fa-exclamation-circle',
            'success': 'fas fa-check-circle',
            'warning': 'fas fa-exclamation-triangle',
            'info': 'fas fa-info-circle',
            'image': 'fas fa-image',
            'video': 'fas fa-video'
        };

        const icon = icons[type] || icons['message'];

        messageDiv.innerHTML = `
            <div class="result-header">
                <i class="${icon}"></i>
                <div class="result-timestamp">${Utils.formatTime(Date.now())}</div>
            </div>
            <div class="result-content">${this.formatContent(content)}</div>
        `;

        DOM.resultsContent.appendChild(messageDiv);
        DOM.resultsContent.scrollTop = DOM.resultsContent.scrollHeight;

        // 添加动画效果
        messageDiv.style.opacity = '0';
        messageDiv.style.transform = 'translateY(20px)';

        requestAnimationFrame(() => {
            messageDiv.style.transition = 'all 0.3s ease';
            messageDiv.style.opacity = '1';
            messageDiv.style.transform = 'translateY(0)';
        });
    },

    // 格式化内容
    formatContent(content) {
        // 首先检查是否是包含parsed_content的对象
        if (typeof content === 'object' && content !== null && content.parsed_content) {
            //return HistoryManager.formatParsedContent(content.parsed_content, content);
        }

        if (typeof content === 'string') {
            // 检查是否已经是HTML内容（包含HTML标签）
            if (this.isHtmlContent(content)) {
                console.log('检测到HTML内容，直接返回:', content.substring(0, 100));
                return content; // 直接返回，不再处理
            }

            // 检查是否是图片URL
            if (content.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
                return `<img src="${content}" alt="生成的图片" class="result-image-clickable" onclick="Utils.showImageModal('${content.replace(/'/g, "\\'")}')" style="max-width: 100%; border-radius: 8px; cursor: pointer; transition: transform 0.2s ease;">`;
            }
            // 检查是否是视频URL
            if (content.match(/\.(mp4|mov|avi|webm)$/i)) {
                return `<video controls style="max-width: 100%; border-radius: 8px;">
                    <source src="${content}" type="video/mp4">
                    您的浏览器不支持视频播放。
                </video>`;
            }

            // 尝试解析JSON字符串
            try {
                const parsed = JSON.parse(content);
                return this.formatJsonContent(parsed);
            } catch (e) {
                // 不是JSON，按普通文本处理
                return this.formatTextContent(content);
            }
        }

        // 对象类型，格式化为JSON
        return this.formatJsonContent(content);
    },

    // 格式化JSON内容
    formatJsonContent(jsonObj) {
        // 特殊处理工作流执行结果
        if (jsonObj && typeof jsonObj === 'object') {
            // 检查是否是工作流节点状态
            if (jsonObj.node_status || jsonObj.node_id) {
                return this.formatWorkflowResult(jsonObj);
            }

            // 检查是否是包含多个输出的结果
            if (jsonObj.输出 || jsonObj.Output) {
                return this.formatWorkflowOutput(jsonObj);
            }
        }

        // 默认JSON格式化 - 处理URL转换和图片显示
        let html = '<div class="json-result">';

        // 检查是否包含图片链接
        if (jsonObj && typeof jsonObj === 'object') {
            const allImageUrls = [];
            const processedFields = new Set();

            // 遍历所有字段，查找可能的图片和视频链接
            const allVideoUrls = [];
            Object.keys(jsonObj).forEach(field => {
                const value = jsonObj[field];
                if (typeof value === 'string' && value.match(/^https?:\/\//)) {
                    // 检查是否是明显的图片链接（以图片扩展名结尾）
                    if (value.match(/\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?|$)/i)) {
                        allImageUrls.push({ field, url: value, type: 'direct' });
                        processedFields.add(field);
                    }
                    // 检查是否是视频链接（以视频扩展名结尾）
                    else if (Utils.isPotentialVideoUrl(value)) {
                        allVideoUrls.push({ field, url: value, type: 'direct' });
                        processedFields.add(field);
                    }
                    // 检查是否是可能的图片链接（Coze链接或包含image关键词）
                    else if (Utils.isPotentialImageUrl(value)) {
                        allImageUrls.push({ field, url: value, type: 'potential' });
                        processedFields.add(field);
                    }
                }
            });

            // 如果找到图片或视频链接，分别显示
            if (allImageUrls.length > 0 || allVideoUrls.length > 0) {
                // 显示所有图片
                allImageUrls.forEach(({ field, url, type }) => {
                    const fieldIcon = this.getFieldIcon(field);
                    html += `
                        <div class="json-image-field">
                            <div class="field-label">${fieldIcon} ${field}:</div>
                            <div class="inline-image-container">
                                <img src="${url}" alt="生成的图片" class="result-image-clickable" onclick="Utils.showImageModal('${url.replace(/'/g, "\\'")}')" style="max-width: 100%; border-radius: 8px; margin: 8px 0; cursor: pointer; transition: transform 0.2s ease;" onmouseover="this.style.transform='scale(1.02)'" onmouseout="this.style.transform='scale(1)'" onerror="this.parentElement.innerHTML='<div class=&quot;image-load-error&quot;><a href=&quot;${url}&quot; target=&quot;_blank&quot;>${url}</a></div>'">
                                <div class="image-url-link">
                                    <a href="${url}" target="_blank" title="在新窗口打开原图">${url}</a>
                                </div>
                            </div>
                        </div>
                    `;
                });

                // 显示所有视频
                allVideoUrls.forEach(({ field, url, type }) => {
                    const fieldIcon = this.getFieldIcon(field);
                    html += `
                        <div class="json-video-field">
                            <div class="field-label">${fieldIcon} ${field}:</div>
                            <div class="inline-video-container">
                                <video controls style="max-width: 100%; border-radius: 8px; margin: 8px 0;" preload="metadata">
                                    <source src="${url}" type="video/${url.match(/\.(mov|mp4)(\?|$)/i)[1]}">
                                    您的浏览器不支持视频播放。
                                </video>
                                <div class="video-controls">
                                    <button onclick="Utils.downloadVideo('${url.replace(/'/g, "\\'")}')" class="download-btn" title="下载视频">📥 下载</button>
                                    <a href="${url}" target="_blank" class="video-url-link" title="在新窗口打开视频">${url}</a>
                                </div>
                            </div>
                        </div>
                    `;
                });

                // 显示其他字段
                const otherFields = Object.keys(jsonObj).filter(key => !processedFields.has(key));

                if (otherFields.length > 0) {
                    const otherData = {};
                    otherFields.forEach(key => {
                        otherData[key] = jsonObj[key];
                    });

                    const jsonString = JSON.stringify(otherData, null, 2);
                    const escapedJson = this.escapeHtml(jsonString);
                    // 先处理Coze链接，再处理其他https链接
                    let withLinks = Utils.convertCozeUrlsToLinks(escapedJson);
                    //withLinks = HistoryManager.convertHttpsLinksToClickable(withLinks);
                    html += `<div class="json-other-fields"><pre class="json-content">${withLinks}</pre></div>`;
                }

                html += '</div>';
                return html;
            }
        }

        // 没有图片，使用默认格式化
        const jsonString = JSON.stringify(jsonObj, null, 2);
        const escapedJson = this.escapeHtml(jsonString);
        // 先处理Coze链接，再处理其他https链接
        let withLinks = Utils.convertCozeUrlsToLinks(escapedJson);
        //withLinks = HistoryManager.convertHttpsLinksToClickable(withLinks);
        html += `<pre class="json-content">${withLinks}</pre></div>`;
        return html;
    },

    // 格式化工作流结果
    formatWorkflowResult(result) {
        let html = '<div class="workflow-result">';

        // 解析节点状态信息
        if (typeof result === 'string') {
            try {
                result = JSON.parse(result);
            } catch (e) {
                return `<pre class="json-content">${this.escapeHtml(result)}</pre>`;
            }
        }

        // 提取关键信息
        const sections = [];

        // 节点状态
        if (result.node_status) {
            sections.push({
                title: '📊 节点状态',
                content: result.node_status
            });
        }

        // 输出内容
        const outputs = [];
        Object.keys(result).forEach(key => {
            if (key.startsWith('输出') || key === 'Output') {
                outputs.push({
                    name: key,
                    value: result[key]
                });
            }
        });

        if (outputs.length > 0) {
            sections.push({
                title: '📤 输出结果',
                content: outputs
            });
        }

        // 渲染各个部分
        sections.forEach(section => {
            html += `<div class="result-section">`;
            html += `<h4 class="section-title">${section.title}</h4>`;

            if (Array.isArray(section.content)) {
                section.content.forEach(output => {
                    html += `<div class="output-item">`;
                    html += `<strong class="output-name">${output.name}:</strong>`;
                    html += `<div class="output-value">${this.formatOutputValue(output.value)}</div>`;
                    html += `</div>`;
                });
            } else {
                html += `<div class="section-content">${this.escapeHtml(section.content)}</div>`;
            }

            html += `</div>`;
        });

        html += '</div>';
        return html;
    },

    // 格式化工作流输出
    formatWorkflowOutput(result) {
        let html = '<div class="workflow-output">';

        Object.keys(result).forEach(key => {
            if (key.startsWith('输出') || key === 'Output') {
                html += `<div class="output-section">`;
                html += `<h4 class="output-title">📤 ${key}</h4>`;

                // 特殊处理Output对象
                if (key === 'Output' && typeof result[key] === 'object' && result[key] !== null) {
                    html += `<div class="output-content">${this.formatOutputObject(result[key])}</div>`;
                } else {
                    html += `<div class="output-content">${this.formatOutputValue(result[key])}</div>`;
                }

                html += `</div>`;
            }
        });

        html += '</div>';
        return html;
    },

    // 格式化Output对象
    formatOutputObject(outputObj) {
        let html = '<div class="output-object">';

        // 定义字段的显示优先级和图标
        const fieldConfig = {
            'data': { icon: '🔗', label: '数据链接', priority: 1 },
            'image': { icon: '🖼️', label: '图片', priority: 2 },
            'video': { icon: '🎥', label: '视频', priority: 3 },
            'audio': { icon: '🎵', label: '音频', priority: 4 },
            'file': { icon: '📁', label: '文件', priority: 5 },
            'url': { icon: '🌐', label: '链接', priority: 6 },
            'text': { icon: '📝', label: '文本', priority: 7 },
            'out': { icon: '💬', label: '输出内容', priority: 8 },
            'result': { icon: '✅', label: '结果', priority: 9 },
            'message': { icon: '💭', label: '消息', priority: 10 }
        };

        // 按优先级排序字段
        const sortedKeys = Object.keys(outputObj).sort((a, b) => {
            const priorityA = fieldConfig[a]?.priority || 999;
            const priorityB = fieldConfig[b]?.priority || 999;
            return priorityA - priorityB;
        });

        sortedKeys.forEach(key => {
            const value = outputObj[key];
            const config = fieldConfig[key] || { icon: '📋', label: key };

            html += `<div class="output-field">`;
            html += `<div class="field-header">`;
            html += `<span class="field-icon">${config.icon}</span>`;
            html += `<span class="field-label">${config.label}</span>`;
            html += `</div>`;
            html += `<div class="field-content">${this.formatFieldValue(key, value)}</div>`;
            html += `</div>`;
        });

        html += '</div>';
        return html;
    },

    // 格式化字段值
    formatFieldValue(fieldName, value) {
        // 处理数组
        if (Array.isArray(value)) {
            return this.formatArrayValue(fieldName, value);
        }

        // 处理对象
        if (typeof value === 'object' && value !== null) {
            return this.formatNestedObject(value);
        }

        // 处理字符串
        if (typeof value === 'string') {
            // 根据字段名称和内容判断类型
            if (fieldName === 'image' || value.match(/\.(jpg|jpeg|png|gif|webp)(\?|$)/i)) {
                return `
                    <div class="inline-image-container">
                        <img src="${value}" alt="生成的图片" class="result-image-clickable output-image" onclick="Utils.showImageModal('${value.replace(/'/g, "\\'")}')" style="max-width: 100%; border-radius: 8px; margin: 8px 0; box-shadow: 0 4px 12px rgba(0,0,0,0.1); cursor: pointer; transition: transform 0.2s ease;" onmouseover="this.style.transform='scale(1.02)'" onmouseout="this.style.transform='scale(1)'">
                        <div class="image-url-link">
                            <a href="${value}" target="_blank" title="在新窗口打开原图">${value}</a>
                        </div>
                    </div>
                `;
            }

            if (fieldName === 'video' || value.match(/\.(mp4|mov|avi|webm)(\?|$)/i)) {
                return `<video controls class="output-video" style="max-width: 100%; border-radius: 8px; margin: 8px 0; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
                    <source src="${value}" type="video/mp4">
                    您的浏览器不支持视频播放。
                </video>`;
            }

            if (fieldName === 'audio' || value.match(/\.(mp3|wav|ogg|m4a)(\?|$)/i)) {
                return `<audio controls class="output-audio" style="width: 100%; margin: 8px 0;">
                    <source src="${value}" type="audio/mpeg">
                    您的浏览器不支持音频播放。
                </audio>`;
            }

            // URL链接
            if (value.match(/^https?:\/\//)) {
                return `<a href="${value}" target="_blank" class="output-link" title="点击打开链接">${value}</a>`;
            }

            // 普通文本
            return this.formatTextContent(value);
        }

        // 其他类型
        return `<span class="field-value">${this.escapeHtml(String(value))}</span>`;
    },

    // 格式化数组值
    formatArrayValue(fieldName, array) {
        let html = '<div class="array-content">';

        array.forEach((item, index) => {
            html += `<div class="array-item">`;
            html += `<div class="array-index">项目 ${index + 1}:</div>`;
            html += `<div class="array-value">${this.formatFieldValue(fieldName, item)}</div>`;
            html += `</div>`;
        });

        html += '</div>';
        return html;
    },

    // 格式化嵌套对象
    formatNestedObject(obj) {
        let html = '<div class="nested-object">';

        Object.keys(obj).forEach(key => {
            html += `<div class="nested-field">`;
            html += `<span class="nested-key">${key}:</span>`;
            html += `<span class="nested-value">${this.formatFieldValue(key, obj[key])}</span>`;
            html += `</div>`;
        });

        html += '</div>';
        return html;
    },

    // 格式化输出值
    formatOutputValue(value) {
        if (typeof value === 'string') {
            // 检查是否是URL
            if (value.match(/^https?:\/\//)) {
                // 检查是否是图片
                if (value.match(/\.(jpg|jpeg|png|gif|webp)(\?|$)/i)) {
                    return `<img src="${value}" alt="生成的图片" style="max-width: 100%; border-radius: 8px; margin: 8px 0;">`;
                }
                // 检查是否是视频
                if (value.match(/\.(mp4|mov|avi|webm)(\?|$)/i)) {
                    return `<video controls style="max-width: 100%; border-radius: 8px; margin: 8px 0;">
                        <source src="${value}" type="video/mp4">
                        您的浏览器不支持视频播放。
                    </video>`;
                }
                // 普通链接
                return `<a href="${value}" target="_blank" class="output-link">${value}</a>`;
            }

            // 普通文本
            return this.formatTextContent(value);
        }

        // 对象或数组
        const jsonString = JSON.stringify(value, null, 2);
        const escapedJson = this.escapeHtml(jsonString);
        // 先处理Coze链接，再处理其他https链接
        let withLinks = Utils.convertCozeUrlsToLinks(escapedJson);
        withLinks = HistoryManager.convertHttpsLinksToClickable(withLinks);
        return `<pre class="json-content">${withLinks}</pre>`;
    },

    // 格式化文本内容
    formatTextContent(text) {
        // 如果已经是HTML内容，直接返回
        if (this.isHtmlContent(text)) {
            console.log('跳过HTML内容的文本格式化:', text.substring(0, 100));
            return text;
        }

        // 转义HTML
        const escaped = this.escapeHtml(text);

        // 转换图片链接为可点击的图片
        const withImages = this.convertImageLinksToImages(escaped);

        // 转换Coze URL为可点击链接，然后处理其他https链接
        //let withLinks = Utils.convertCozeUrlsToLinks(withImages);

        let withLinks = HistoryManager.convertHttpsLinksToClickable(escaped);

        // 保持换行
        const withBreaks = withLinks.replace(/\n/g, '<br>');

        // 如果文本很长，添加展开/收起功能
        if (text.length > 500) {
            let preview = Utils.convertCozeUrlsToLinks(this.convertImageLinksToImages(this.escapeHtml(text.substring(0, 500))));
            preview = HistoryManager.convertHttpsLinksToClickable(preview);
            const full = withBreaks;

            return `
                <div class="long-text">
                    <div class="text-preview">${preview.replace(/\n/g, '<br>')}...</div>
                    <div class="text-full" style="display: none;">${full}</div>
                    <button class="toggle-text-btn" onclick="this.parentElement.querySelector('.text-preview').style.display = this.parentElement.querySelector('.text-preview').style.display === 'none' ? 'block' : 'none'; this.parentElement.querySelector('.text-full').style.display = this.parentElement.querySelector('.text-full').style.display === 'none' ? 'block' : 'none'; this.textContent = this.textContent === '展开' ? '收起' : '展开';">展开</button>
                </div>
            `;
        }

        return withBreaks;
    },

    // 将图片链接转换为可点击的图片
    convertImageLinksToImages(text) {
        if (!text || typeof text !== 'string') return text;

        // 如果文本已经包含HTML标签，不再处理
        if (this.isHtmlContent(text)) {
            console.log('跳过HTML内容的图片链接转换:', text.substring(0, 100));
            return text;
        }

        // 匹配各种图片URL格式，包括可能的图片链接
        const potentialImageUrls = [];

        // 1. 匹配明确的图片文件链接
        const directImageRegex = /(https?:\/\/[^\s<>"']+\.(?:jpg|jpeg|png|gif|webp|bmp|svg)(?:\?[^\s<>"']*)?)/gi;
        let match;
        while ((match = directImageRegex.exec(text)) !== null) {
            potentialImageUrls.push({
                url: match[1],
                start: match.index,
                end: match.index + match[0].length,
                type: 'direct'
            });
        }

        // 2. 匹配可能的图片链接（Coze等）
        const potentialImageRegex = /(https?:\/\/s\.coze\.cn[^\s<>"']+)/gi;
        directImageRegex.lastIndex = 0; // 重置正则表达式
        while ((match = potentialImageRegex.exec(text)) !== null) {
            const url = match[1];
            // 避免重复处理已经匹配的直接图片链接
            const isAlreadyMatched = potentialImageUrls.some(existing =>
                existing.start <= match.index && existing.end >= match.index + match[0].length
            );

            if (!isAlreadyMatched && Utils.isPotentialImageUrl(url)) {
                potentialImageUrls.push({
                    url: url,
                    start: match.index,
                    end: match.index + match[0].length,
                    type: 'potential'
                });
            }
        }

        // 按位置倒序排序，从后往前替换，避免位置偏移
        potentialImageUrls.sort((a, b) => b.start - a.start);

        let result = text;
        potentialImageUrls.forEach(({ url, start, end, type }) => {
            const escapedUrl = url.replace(/'/g, '&#39;').replace(/"/g, '&quot;');
            const imageHtml = `
                <div class="inline-image-container">
                    <img src="${escapedUrl}" alt="图片" class="result-image-clickable" onclick="Utils.showImageModal('${escapedUrl}')" style="max-width: 100%; max-height: 300px; border-radius: 8px; cursor: pointer; transition: transform 0.2s ease; margin: 8px 0;" onmouseover="this.style.transform='scale(1.02)'" onmouseout="this.style.transform='scale(1)'" onerror="this.parentElement.innerHTML='<div class=&quot;image-load-error&quot;><a href=&quot;${escapedUrl}&quot; target=&quot;_blank&quot;>${url}</a></div>'">
                    <div class="image-url-link">
                        <a href="${escapedUrl}" target="_blank" title="在新窗口打开原图">${url}</a>
                    </div>
                </div>
            `;

            result = result.substring(0, start) + imageHtml + result.substring(end);
        });

        return result;
    },

    // 生成字符串哈希值（简单的哈希函数）
    hashString(str) {
        let hash = 0;
        if (str.length === 0) return hash;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // 转换为32位整数
        }
        return hash.toString();
    },

    // 检测是否为HTML内容
    isHtmlContent(content) {
        if (!content || typeof content !== 'string') return false;

        // 检查是否包含HTML标签
        const htmlTagRegex = /<[^>]+>/;
        if (htmlTagRegex.test(content)) {
            console.log('检测到HTML标签:', content.match(htmlTagRegex)?.[0]);
            return true;
        }

        // 检查是否包含HTML实体
        const htmlEntityRegex = /&[a-zA-Z0-9#]+;/;
        if (htmlEntityRegex.test(content)) {
            console.log('检测到HTML实体:', content.match(htmlEntityRegex)?.[0]);
            return true;
        }

        return false;
    },

    // 获取字段图标
    getFieldIcon(fieldName) {
        const iconMap = {
            'image': '🖼️',
            'img': '🖼️',
            'picture': '🖼️',
            'photo': '📷',
            'data': '🔗',
            'url': '🌐',
            'link': '🔗',
            'file': '📁',
            'video': '🎥',
            'audio': '🎵',
            'result': '✅',
            'output': '📤',
            'content': '📝'
        };

        const lowerField = fieldName.toLowerCase();
        return iconMap[lowerField] || '📋';
    },

    // HTML转义
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    // 显示/隐藏执行控制
    showExecutionControls(isExecuting) {
        const runSyncBtn = document.getElementById('run-sync-btn');
        const runAsyncBtn = document.getElementById('run-async-btn');
        const cancelBtn = document.getElementById('cancel-execution-btn');
        const progressDiv = document.getElementById('execution-progress');

        if (isExecuting) {
            runSyncBtn.style.display = 'none';
            runAsyncBtn.style.display = 'none';
            cancelBtn.style.display = 'flex';
            progressDiv.style.display = 'block';
        } else {
            runSyncBtn.style.display = 'flex';
            runAsyncBtn.style.display = 'flex';
            cancelBtn.style.display = 'none';
            progressDiv.style.display = 'none';
        }
    },

    // 更新进度条
    updateProgress(current, total) {
        const progressFill = document.getElementById('progress-fill');
        const progressText = document.getElementById('progress-text');

        if (progressFill && progressText) {
            const percentage = total > 0 ? Math.round((current / total) * 100) : 0;
            progressFill.style.width = `${percentage}%`;
            progressText.textContent = `${percentage}% (${current}/${total})`;
        }
    }
};

// 历史记录管理
const HistoryManager = {
    currentFilters: {
        status: 'all',
        type: 'all'
    },
    pagination: {
        currentPage: 1,
        itemsPerPage: 10,
        totalPages: 1
    },
    viewMode: 'normal', // 'normal' 或 'compact'

    // 添加记录
    async addRecord(record) {
        // 先添加到本地状态
        AppState.executionHistory.unshift(record);
        // 限制历史记录数量
        if (AppState.executionHistory.length > 100) {
            AppState.executionHistory = AppState.executionHistory.slice(0, 100);
        }

        // 保存到服务端
        await this.saveToServer(record);

        // 备份到本地存储
        this.saveToStorage();

        // 如果当前在历史页面，更新显示
        if (AppState.currentPage === 'history') {
            this.render();
            this.updateStats();
        }
    },

    // 保存到服务端
    async saveToServer(record) {
        try {

            // 转换为服务端格式
            const serverRecord = this.convertToServerFormat(record);

            const response = await fetch('/api/user/history/add', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-API-Key': AppState.uuid,
                },
                body: JSON.stringify(serverRecord)
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();
            if (!result.success) {
                throw new Error(result.error || '保存失败');
            }

            console.log('✅ 执行记录已保存到服务端');
        } catch (error) {
            console.error('❌ 保存执行记录到服务端失败:', error);
            // 失败时不影响本地功能
        }
    },

    // 保存到本地存储（备份）
    saveToStorage() {
        localStorage.setItem('executionHistory', JSON.stringify(AppState.executionHistory));
    },

    // 更新记录
    async updateRecord(updatedRecord) {
        const index = AppState.executionHistory.findIndex(r => r.id === updatedRecord.id);
        if (index !== -1) {
            AppState.executionHistory[index] = updatedRecord;
            //this.queryStatus(updatedRecord.id);

            // 更新到服务端
            await this.updateToServer(updatedRecord);

            // 备份到本地存储
            this.saveToStorage();

            // 如果当前在历史页面，更新显示
            if (AppState.currentPage === 'history') {
                this.render();
                this.updateStats();
            }
        }
    },

    // 更新到服务端
    async updateToServer(record) {
        try {

            const serverRecord = this.convertToServerFormat(record);

            const response = await fetch(`/api/user/history/${record.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'X-API-Key': AppState.uuid,
                },
                body: JSON.stringify(serverRecord)
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();
            if (!result.success) {
                throw new Error(result.error || '更新失败');
            }

            console.log('✅ 执行记录已更新到服务端');
        } catch (error) {
            console.error('❌ 更新执行记录到服务端失败:', error);
        }
    },

    // 获取API密钥
    getApiKey() {
        // 从URL参数、sessionStorage或其他地方获取API密钥

        return AppState.uuid;
    },

    // 转换为服务端格式
    convertToServerFormat(record) {
        return {
            id: record.id,
            workflowId: record.workflowId,
            workflowName: record.workflowName,
            parameters: record.parameters,
            startTime: new Date(record.startTime).toISOString(),
            endTime: record.endTime ? new Date(record.endTime).toISOString() : null,
            status: record.status,
            type: record.type || 'sync',
            messages: record.messages || record.output || [],
            result: record.result || null,
            error: record.error || null,
            executeId: record.executeId || null,
            duration: record.duration || null,
            progress: record.progress || null,
            polling: record.polling || null
        };
    },

    // 从服务端格式转换
    convertFromServerFormat(serverRecord) {
        return {
            id: serverRecord.id,
            workflowId: serverRecord.workflowId,
            workflowName: serverRecord.workflowName,
            parameters: serverRecord.parameters,
            startTime: new Date(serverRecord.startTime).getTime(),
            endTime: serverRecord.endTime ? new Date(serverRecord.endTime).getTime() : null,
            status: serverRecord.status,
            type: serverRecord.type || 'sync',
            messages: serverRecord.messages || [],
            result: serverRecord.result || null,
            error: serverRecord.error || null,
            executeId: serverRecord.executeId || null,
            duration: serverRecord.duration || null,
            progress: serverRecord.progress || null,
            polling: serverRecord.polling || null
        };
    },

    // 初始化历史页面
    async init() {
        this.pagination.currentPage = 1; // 重置到第一页
        await this.loadFromServer(); // 从服务端加载历史记录

        // 智能查询待查询的历史记录
        await this.smartQueryPendingRecords();

        this.bindEvents();
        this.render();
        this.updateStats();
    },

    // 智能查询待查询的历史记录
    async smartQueryPendingRecords() {
        if (!AppState.executionHistory || AppState.executionHistory.length === 0) {
            return;
        }

        // 查找需要查询状态的记录
        const pendingRecords = this.findPendingRecords();
        if (pendingRecords.length === 0) {
            return;
        }
        else if (pendingRecords.length === 1) {
            // 如果没有待查询记录，查询第一项作为默认行为
            if (pendingRecords[0]) {
                this.queryStatus(pendingRecords[0].id);
            }
            return;
        }

        // 显示待查询记录数量
        const message = `您有 ${pendingRecords.length} 个待查询的历史记录，将为您批量查询。`;
        Utils.showToast(message, 'info');
        console.log(`🔍 发现 ${pendingRecords.length} 个待查询的历史记录:`, pendingRecords.map(r => ({
            id: r.id,
            workflowName: r.workflowName,
            status: r.status,
            executeId: r.executeId
        })));

        // 批量查询状态
        await this.batchQueryStatus(pendingRecords);
    },

    // 查找需要查询状态的记录
    findPendingRecords() {
        return AppState.executionHistory.filter(record => this.needsStatusQuery(record));
    },

    // 批量查询状态
    async batchQueryStatus(records) {
        const maxConcurrent = 3; // 最大并发查询数
        const delay = 1000; // 查询间隔（毫秒）

        let completed = 0;
        let successful = 0;
        let failed = 0;

        // 分批处理，避免过多并发请求
        for (let i = 0; i < records.length; i += maxConcurrent) {
            const batch = records.slice(i, i + maxConcurrent);

            // 并发查询当前批次
            const promises = batch.map(async (record, index) => {
                try {
                    // 添加延迟，避免请求过于密集
                    if (index > 0) {
                        await new Promise(resolve => setTimeout(resolve, delay * index));
                    }

                    console.log(`🔍 查询记录状态: ${record.workflowName} (${record.id})`);
                    await this.queryStatusSilent(record.id);
                    successful++;

                } catch (error) {
                    console.error(`❌ 查询记录 ${record.id} 失败:`, error);
                    failed++;
                }

                completed++;

                // 更新进度（每5个记录更新一次UI，避免过于频繁）
                if (completed % 5 === 0 || completed === records.length) {
                    this.render(); // 更新历史记录显示
                }
            });

            // 等待当前批次完成
            await Promise.all(promises);

            // 批次间稍作延迟
            if (i + maxConcurrent < records.length) {
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }

        // 显示查询结果
        const resultMessage = `批量查询完成: 成功 ${successful} 个，失败 ${failed} 个`;
        console.log(`✅ ${resultMessage}`);

        if (successful > 0) {
            Utils.showToast(`已更新 ${successful} 个历史记录的状态`, 'success');
        }

        if (failed > 0) {
            Utils.showToast(`${failed} 个记录查询失败`, 'warning');
        }

        // 最终更新统计和显示
        this.updateStats();
    },

    // 静默查询状态（不显示toast提示）
    async queryStatusSilent(recordId) {
        const record = AppState.executionHistory.find(r => r.id === recordId);
        if (!record || !record.executeId) {
            throw new Error('无法查询：缺少执行ID');
        }

        try {
            // 更新记录状态为查询中
            const originalStatus = record.status;
            record.status = 'pending';

            const history = await API.getWorkflowHistory(record.workflowId, record.executeId);

            if ((history && history.data && history.data.length > 0) || (history && history.status)) {
                var historyData;
                var newStatus;

                if (history.status) {
                    historyData = history;
                    newStatus = this.mapApiStatusToLocal(historyData.status);
                } else {
                    historyData = history.data[0];
                    newStatus = this.mapApiStatusToLocal(historyData.execute_status);
                }

                record.status = newStatus;
                record.lastUpdateTime = historyData.update_time ? historyData.update_time * 1000 : Date.now();

                if (newStatus == 'success' && originalStatus != 'success') {
                    record.endTime = record.lastUpdateTime;
                }
                // 如果任务已完成，更新结束时间和结果
                if (['success', 'error', 'cancelled'].includes(newStatus)) {

                    if (newStatus === 'success') {
                        record.error = null;
                    }

                    // 解析输出结果（简化版，只处理基本情况）
                    if (historyData.output && historyData.output.trim()) {
                        try {
                            const outputData = JSON.parse(historyData.output);
                            if (outputData.output || outputData.Output) {
                                record.result = outputData.output || outputData.Output;
                            }
                        } catch (e) {
                            console.warn(`解析输出失败 (${recordId}):`, e.message);
                            record.result = historyData.output;
                        }
                    }

                    // 处理错误信息
                    if (newStatus === 'error' && historyData.error_message) {
                        record.error = historyData.error_message;
                    }
                }

                // 更新记录
                this.updateRecord(record);

                console.log(`✅ 记录 ${recordId} 状态更新: ${originalStatus} → ${newStatus}`);

            } else {
                // 恢复原状态
                record.status = originalStatus;
                throw new Error('查询结果为空');
            }

        } catch (error) {
            // 恢复原状态
            record.status = originalStatus;
            throw error;
        }
    },

    // 从服务端加载历史记录
    async loadFromServer() {
        try {

            console.log('📥 从服务端加载执行历史...');

            const response = await fetch('/api/user/history?limit=100', {
                method: 'GET',
                headers: {
                    'X-API-Key': AppState.uuid,
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();
            if (!result.success) {
                throw new Error(result.error || '加载失败');
            }

            // 转换服务端格式到客户端格式
            const serverHistory = result.executions || [];
            AppState.executionHistory = serverHistory.map(record =>
                this.convertFromServerFormat(record)
            );

            console.log(`✅ 已从服务端加载 ${AppState.executionHistory.length} 条执行记录`);

            // 备份到本地存储
            //this.saveToStorage();

        } catch (error) {
            console.error('❌ 从服务端加载执行历史失败:', error);
            console.log('📁 回退到本地存储');
            this.loadFromStorage();
        }
    },

    // 从本地存储加载（备份方案）
    loadFromStorage() {
        try {
            const stored = localStorage.getItem('executionHistory');
            if (stored) {
                AppState.executionHistory = JSON.parse(stored);
                console.log(`📁 已从本地存储加载 ${AppState.executionHistory.length} 条执行记录`);
            } else {
                AppState.executionHistory = [];
            }
        } catch (error) {
            console.error('❌ 从本地存储加载执行历史失败:', error);
            AppState.executionHistory = [];
        }
    },

    // 绑定事件
    bindEvents() {
        // 状态筛选
        const statusFilter = document.getElementById('history-status-filter');
        const typeFilter = document.getElementById('history-type-filter');

        if (statusFilter) {
            statusFilter.addEventListener('change', (e) => {
                this.currentFilters.status = e.target.value;
                this.pagination.currentPage = 1; // 重置到第一页
                this.render();
            });
        }

        if (typeFilter) {
            typeFilter.addEventListener('change', (e) => {
                this.currentFilters.type = e.target.value;
                this.pagination.currentPage = 1; // 重置到第一页
                this.render();
            });
        }

        // 导出历史
        const exportBtn = document.getElementById('export-history-btn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportHistory());
        }
    },

    // 过滤历史记录
    getFilteredHistory() {
        let filtered = [...AppState.executionHistory];

        // 按状态筛选
        if (this.currentFilters.status !== 'all') {
            filtered = filtered.filter(record => record.status === this.currentFilters.status);
        }

        // 按类型筛选
        if (this.currentFilters.type !== 'all') {
            filtered = filtered.filter(record => record.type === this.currentFilters.type);
        }

        return filtered;
    },

    // 更新统计信息
    updateStats() {
        const history = AppState.executionHistory;
        const successCount = history.filter(r => r.status === 'success').length;
        const errorCount = history.filter(r => r.status === 'error').length;
        const totalTime = history
            .filter(r => r.endTime)
            .reduce((sum, r) => sum + (r.endTime - r.startTime), 0);

        // 更新统计显示
        const successEl = document.getElementById('success-count');
        const errorEl = document.getElementById('error-count');
        const totalTimeEl = document.getElementById('total-time');
        const totalCountEl = document.getElementById('total-count');

        if (successEl) successEl.textContent = successCount;
        if (errorEl) errorEl.textContent = errorCount;
        if (totalTimeEl) totalTimeEl.textContent = Utils.formatDuration(totalTime);
        if (totalCountEl) totalCountEl.textContent = history.length;
    },

    // 渲染历史记录
    render() {
        const filteredHistory = this.getFilteredHistory();

        if (filteredHistory.length === 0) {
            DOM.historyList.innerHTML = `
                <div class="empty-state" style="text-align: center; padding: 60px 20px;">
                    <i class="fas fa-history" style="font-size: 48px; color: #ccc; margin-bottom: 16px;"></i>
                    <p style="color: #999;">${AppState.executionHistory.length === 0 ? '暂无执行历史' : '没有符合条件的记录'}</p>
                </div>
            `;
            return;
        }

        // 计算分页
        this.pagination.totalPages = Math.ceil(filteredHistory.length / this.pagination.itemsPerPage);
        const startIndex = (this.pagination.currentPage - 1) * this.pagination.itemsPerPage;
        const endIndex = startIndex + this.pagination.itemsPerPage;
        const paginatedHistory = filteredHistory.slice(startIndex, endIndex);

        // 渲染记录
        const historyHTML = paginatedHistory.map(record => this.renderHistoryItem(record)).join('');

        // 渲染分页控件
        const paginationHTML = this.renderPagination(filteredHistory.length);

        DOM.historyList.innerHTML = `
            <div class="history-controls-bar">
                <div class="view-controls">
                    <button class="btn-small ${this.viewMode === 'normal' ? 'active' : ''}" onclick="HistoryManager.setViewMode('normal')">
                        <i class="fas fa-list"></i> 详细
                    </button>
                    <button class="btn-small ${this.viewMode === 'compact' ? 'active' : ''}" onclick="HistoryManager.setViewMode('compact')">
                        <i class="fas fa-th-list"></i> 紧凑
                    </button>
                </div>
                <div class="items-info">
                    显示 ${startIndex + 1}-${Math.min(endIndex, filteredHistory.length)} 项，共 ${filteredHistory.length} 项
                </div>
            </div>
            <div class="history-items ${this.viewMode}">
                ${historyHTML}
            </div>
            ${paginationHTML}
        `;
    },

    // 渲染单个历史记录项
    renderHistoryItem(record) {
        if (this.viewMode === 'compact') {
            return `
                <div class="history-item compact">
                    <div class="history-item-compact-content">
                        <div class="compact-main">
                            <span class="history-workflow-name">${record.workflowName}</span>
                            <span class="history-status ${record.status}">${this.getStatusLabel(record.status)}</span>
                        </div>
                        <div class="compact-meta">
                            <span class="compact-time">${Utils.formatTime(record.startTime)}</span>
                            <span class="compact-type">${record.type === 'sync' ? '同步' : '异步'}</span>
                            ${record.endTime ? `<span class="compact-duration">${Utils.formatDuration(record.endTime - record.startTime)}</span>` : ''}
                        </div>
                    </div>
                    <div class="history-item-actions compact">
                        <button class="btn-icon" onclick="HistoryManager.viewDetails('${record.id}')" title="查看详情">
                            <i class="fas fa-eye"></i>
                        </button>
                        ${record.executeId ?
                    `<button class="btn-icon" onclick="HistoryManager.queryStatus('${record.id}')" title="${record.status === 'running' ? '刷新状态' : '查询结果'}">
                                <i class="fas fa-search"></i>
                            </button>` :
                    `<button class="btn-icon" onclick="HistoryManager.rerunWorkflow('${record.id}')" title="重新执行">
                                <i class="fas fa-redo"></i>
                            </button>`
                }
                        <button class="btn-icon btn-danger" onclick="HistoryManager.deleteRecord('${record.id}')" title="删除">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        } else {
            return `
                <div class="history-item">
                    <div class="history-item-header">
                        <span class="history-workflow-name">${record.workflowName}</span>
                        <span class="history-status ${record.status}">${this.getStatusLabel(record.status)}</span>
                    </div>
                    <div class="history-item-meta">
                        <span><i class="fas fa-clock"></i> ${Utils.formatTime(record.startTime)}</span>
                        <span><i class="fas fa-${record.type === 'sync' ? 'play' : 'clock'}"></i> ${record.type === 'sync' ? '同步' : '异步'}</span>
                        ${record.endTime ? `<span><i class="fas fa-stopwatch"></i> ${Utils.formatDuration(record.endTime - record.startTime)}</span>` : ''}
                        ${record.error ? `<span class="error-indicator"><i class="fas fa-exclamation-triangle"></i> 有错误</span>` : ''}
                    </div>
                    <div class="history-item-actions">
                        <button class="btn-small btn-secondary" onclick="HistoryManager.viewDetails('${record.id}')">
                            <i class="fas fa-eye"></i> 查看详情
                        </button>
                        ${record.executeId ?
                    `<button class="btn-small btn-primary" onclick="HistoryManager.queryStatus('${record.id}')">
                                <i class="fas fa-search"></i> ${record.status === 'running' ? '刷新状态' : '查询结果'}
                            </button>` :
                    `<button class="btn-small btn-primary" onclick="HistoryManager.rerunWorkflow('${record.id}')">
                                <i class="fas fa-redo"></i> 重新执行
                            </button>`
                }
                        <button class="btn-small btn-danger" onclick="HistoryManager.deleteRecord('${record.id}')">
                            <i class="fas fa-trash"></i> 删除
                        </button>
                    </div>
                </div>
            `;
        }
    },

    // 渲染分页控件
    renderPagination(totalItems) {
        if (this.pagination.totalPages <= 1) return '';

        const currentPage = this.pagination.currentPage;
        const totalPages = this.pagination.totalPages;

        let paginationHTML = '<div class="pagination">';

        // 上一页按钮
        paginationHTML += `
            <button class="pagination-btn ${currentPage === 1 ? 'disabled' : ''}" 
                    onclick="HistoryManager.goToPage(${currentPage - 1})" 
                    ${currentPage === 1 ? 'disabled' : ''}>
                <i class="fas fa-chevron-left"></i>
            </button>
        `;

        // 页码按钮
        const startPage = Math.max(1, currentPage - 2);
        const endPage = Math.min(totalPages, currentPage + 2);

        if (startPage > 1) {
            paginationHTML += `<button class="pagination-btn" onclick="HistoryManager.goToPage(1)">1</button>`;
            if (startPage > 2) {
                paginationHTML += `<span class="pagination-ellipsis">...</span>`;
            }
        }

        for (let i = startPage; i <= endPage; i++) {
            paginationHTML += `
                <button class="pagination-btn ${i === currentPage ? 'active' : ''}" 
                        onclick="HistoryManager.goToPage(${i})">
                    ${i}
                </button>
            `;
        }

        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                paginationHTML += `<span class="pagination-ellipsis">...</span>`;
            }
            paginationHTML += `<button class="pagination-btn" onclick="HistoryManager.goToPage(${totalPages})">${totalPages}</button>`;
        }

        // 下一页按钮
        paginationHTML += `
            <button class="pagination-btn ${currentPage === totalPages ? 'disabled' : ''}" 
                    onclick="HistoryManager.goToPage(${currentPage + 1})" 
                    ${currentPage === totalPages ? 'disabled' : ''}>
                <i class="fas fa-chevron-right"></i>
            </button>
        `;

        paginationHTML += '</div>';
        return paginationHTML;
    },

    // 设置视图模式
    setViewMode(mode) {
        this.viewMode = mode;
        this.render();
    },

    // 跳转到指定页面
    goToPage(page) {
        if (page < 1 || page > this.pagination.totalPages) return;
        this.pagination.currentPage = page;
        this.render();
    },

    // 获取状态标签
    getStatusLabel(status) {
        const labels = {
            'running': '执行中',
            'success': '成功',
            'error': '失败',
            'submitted': '已提交',
            'cancelled': '已取消',
            'timeout': '状态未知',
            'unknown': '状态未知',
            'pending': '待查询'
        };
        return labels[status] || status;
    },

    // 查看详情
    viewDetails(recordId) {
        const record = AppState.executionHistory.find(r => r.id === recordId);
        if (!record) return;

        this.showDetailModal(record);
    },

    // 显示详情模态框
    showDetailModal(record) {
        const modal = document.getElementById('history-detail-modal');

        // 填充基本信息
        document.getElementById('detail-workflow-name').textContent = record.workflowName;
        document.getElementById('detail-status').textContent = this.getStatusLabel(record.status);
        document.getElementById('detail-status').className = `status-badge ${record.status}`;
        document.getElementById('detail-type').textContent = record.type === 'sync' ? '同步执行' : '异步执行';
        document.getElementById('detail-start-time').textContent = Utils.formatTime(record.startTime);
        document.getElementById('detail-end-time').textContent = record.endTime ? Utils.formatTime(record.endTime) : '未完成';
        document.getElementById('detail-duration').textContent = record.endTime ? Utils.formatDuration(record.endTime - record.startTime) : '计算中...';

        // 填充参数信息
        const parametersEl = document.getElementById('detail-parameters');
        if (record.parameters && Object.keys(record.parameters).length > 0) {
            parametersEl.innerHTML = Object.entries(record.parameters).map(([key, value]) => `
                <div class="parameter-item">
                    <span class="parameter-key">${key}:</span>
                    <span class="parameter-value">${this.formatParameterValue(value)}</span>
                </div>
            `).join('');
        } else {
            parametersEl.innerHTML = '<p style="color: #999; text-align: center;">无参数</p>';
        }

        // 填充结果信息
        const resultsEl = document.getElementById('detail-results');
        if (record.messages && record.messages.length > 0) {
            resultsEl.innerHTML = record.messages.map(msg => `
                <div class="result-item">
                    <div class="result-timestamp">${Utils.formatTime(msg.timestamp)}</div>
                    <div class="result-content">${this.formatMessageContent(msg.content)}</div>
                </div>
            `).join('');
        } else {
            resultsEl.innerHTML = '<p style="color: #999; text-align: center;">无执行结果</p>';
        }

        // 填充错误信息
        const errorSection = document.getElementById('error-section');
        const errorEl = document.getElementById('detail-error');
        if (record.error) {
            errorSection.style.display = 'block';
            errorEl.textContent = record.error;
        } else {
            errorSection.style.display = 'none';
        }

        // 绑定按钮事件
        document.getElementById('copy-details-btn').onclick = () => this.copyDetails(record);

        // 根据记录状态决定按钮功能
        const actionBtn = document.getElementById('rerun-workflow-btn');
        if ((record.status === 'timeout' || record.status === 'unknown' || record.status === 'pending' || record.status === 'running') && record.executeId) {
            // 显示查询结果按钮
            actionBtn.innerHTML = '<i class="fas fa-search"></i> 查询结果';
            actionBtn.onclick = () => {
                this.hideDetailModal();
                this.queryStatus(record.id);
            };
        } else {
            // 显示重新执行按钮
            actionBtn.innerHTML = '<i class="fas fa-redo"></i> 重新执行';
            actionBtn.onclick = () => {
                this.hideDetailModal();
                this.rerunWorkflow(record.id);
            };
        }

        // 存储当前显示的记录ID，用于查询后刷新判断
        modal.dataset.currentRecordId = record.id;
        modal.classList.add('show');
    },

    // 隐藏详情模态框
    hideDetailModal() {
        const modal = document.getElementById('history-detail-modal');
        modal.classList.remove('show');
        // 清除记录ID
        delete modal.dataset.currentRecordId;
    },

    // 格式化参数值
    formatParameterValue(value) {
        if (typeof value === 'string' && value.length > 50) {
            return value.substring(0, 50) + '...';
        }
        if (typeof value === 'object') {
            return JSON.stringify(value);
        }
        return String(value);
    },

    // 格式化消息内容
    formatMessageContent(content) {
        if (typeof content === 'string') {
            // 检查是否是图片URL
            if (content.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
                return `<img src="${content}" alt="生成的图片" style="max-width: 200px; border-radius: 8px;">`;
            }
            // 检查是否是视频URL
            if (content.match(/\.(mp4|mov|avi|webm)$/i)) {
                return `<video controls style="max-width: 200px; border-radius: 8px;">
                    <source src="${content}" type="video/mp4">
                </video>`;
            }

            // 将换行符转换为<br>
            let formattedContent = content.replace(/\n/g, '<br>');

            // 将所有https链接转换为可点击的链接
            formattedContent = this.convertHttpsLinksToClickable(formattedContent);

            return formattedContent;
        }

        // 处理对象类型的内容
        if (typeof content === 'object' && content !== null) {
            // 如果有parsed_content，优先处理parsed_content
            if (content.parsed_content) {
                return this.formatParsedContent(content.parsed_content, content);
            }

            // 如果直接包含content字段，处理content字段
            if (content.content) {
                let formattedContent = this.formatMessageContent(content.content);

                // 如果还有其他有用的字段，也显示出来
                let additionalInfo = '';
                if (content.timestamp) {
                    additionalInfo += `<div class="message-timestamp" style="font-size: 12px; color: #666; margin-top: 4px;">时间: ${new Date(content.timestamp).toLocaleString()}</div>`;
                }

                return formattedContent + additionalInfo;
            }

            // 对于其他对象，格式化JSON但处理其中的链接
            return this.formatJsonWithLinks(content);
        }

        return JSON.stringify(content, null, 2);
    },

    // 格式化parsed_content
    formatParsedContent(parsedContent, originalContent = null) {
        if (!parsedContent) return '';

        let result = '';

        // 处理不同类型的parsed_content
        if (parsedContent.type === 'image' && parsedContent.content) {
            const imageUrl = parsedContent.content;
            result = `
                <div class="parsed-image-content" style="margin: 12px 0;">
                    <div class="content-type-label" style="font-size: 12px; color: #666; margin-bottom: 8px;">
                        <i class="fas fa-image"></i> 图片内容
                    </div>
                    ${this.isPotentialImageUrl(imageUrl) ? `
                        <div class="inline-link-container">
                            <a href="${imageUrl}" target="_blank" class="https-link" title="点击在新窗口打开">${imageUrl}</a>
                            <button class="preview-btn" onclick="Utils.showImageModal('${imageUrl.replace(/'/g, "\\'")}');" title="预览图片" style="background: #007bff; color: white;">
                                <i class="fas fa-eye"></i> 预览
                            </button>
                        </div>
                    ` : `
                        <a href="${imageUrl}" target="_blank" class="https-link">${imageUrl}</a>
                    `}
                </div>
            `;
        }
        else if (parsedContent.type === 'video' && parsedContent.content) {
            const videoUrl = parsedContent.content;
            result = `
                <div class="parsed-video-content" style="margin: 12px 0;">
                    <div class="content-type-label" style="font-size: 12px; color: #666; margin-bottom: 8px;">
                        <i class="fas fa-video"></i> 视频内容
                    </div>
                    <div class="inline-link-container">
                        <a href="${videoUrl}" target="_blank" class="https-link" title="点击在新窗口打开">${videoUrl}</a>
                        <button class="preview-btn" onclick="Utils.showVideoModal('${videoUrl.replace(/'/g, "\\'")}');" title="播放视频" style="background: #28a745; color: white;">
                            <i class="fas fa-play"></i> 播放
                        </button>
                    </div>
                </div>
            `;
        }
        else if (parsedContent.type === 'text' && parsedContent.content) {
            result = `
                <div class="parsed-text-content" style="margin: 12px 0;">
                    <div class="content-type-label" style="font-size: 12px; color: #666; margin-bottom: 8px;">
                        <i class="fas fa-file-text"></i> 文本内容
                    </div>
                    <div class="text-content">
                        ${this.convertHttpsLinksToClickable(parsedContent.content.replace(/\n/g, '<br>'))}
                    </div>
                </div>
            `;
        }
        else if (parsedContent.content) {
            // 通用内容处理
            result = `
                <div class="parsed-generic-content" style="margin: 12px 0;">
                    <div class="content-type-label" style="font-size: 12px; color: #666; margin-bottom: 8px;">
                        <i class="fas fa-file"></i> ${parsedContent.type || '内容'}
                    </div>
                    <div class="generic-content">
                        ${this.formatMessageContent(parsedContent.content)}
                    </div>
                </div>
            `;
        }
        else {
            // 如果parsed_content结构不符合预期，显示原始JSON
            result = `
                <div class="parsed-raw-content" style="margin: 12px 0;">
                    <div class="content-type-label" style="font-size: 12px; color: #666; margin-bottom: 8px;">
                        <i class="fas fa-code"></i> 解析内容
                    </div>
                    <pre style="background: #f8f9fa; padding: 12px; border-radius: 6px; font-size: 13px; overflow-x: auto;">
                        ${this.formatJsonWithLinks(parsedContent)}
                    </pre>
                </div>
            `;
        }

        // 如果原始内容还有其他有用信息，也显示
        if (originalContent && originalContent.timestamp) {
            result += `<div class="message-timestamp" style="font-size: 12px; color: #666; margin-top: 8px;">时间: ${new Date(originalContent.timestamp).toLocaleString()}</div>`;
        }

        return result;
    },

    // 格式化JSON内容并处理其中的链接
    formatJsonWithLinks(obj) {
        let jsonStr = JSON.stringify(obj, null, 2);

        // 将JSON中的https链接转换为可点击的链接
        jsonStr = this.convertHttpsLinksToClickable(jsonStr);

        return `<pre style="background: #f8f9fa; padding: 12px; border-radius: 6px; font-size: 13px; overflow-x: auto; white-space: pre-wrap;">${jsonStr}</pre>`;
    },

    // 将https链接转换为可点击的链接
    convertHttpsLinksToClickable(text) {
        if (!text || typeof text !== 'string') return text;

        // 匹配所有https链接的正则表达式
        const httpsUrlRegex = /(https:\/\/[^\s<>"'\[\],\}\\]+)/g;

        return text.replace(httpsUrlRegex, (url) => {
            // 对URL进行HTML转义以防止XSS
            const escapedUrl = url.replace(/'/g, '&#39;').replace(/"/g, '&quot;').replace(/\\+$/g, '');

            // 检查是否是图片链接
            if (this.isPotentialImageUrl(url)) {
                return `
                    <div class="inline-link-container" style="margin: 8px 0;">
                    <img src="${escapedUrl}" alt="图片" class="result-image-clickable" onclick="Utils.showImageModal('${escapedUrl}')" style="max-width: 100%; max-height: 300px; border-radius: 8px; cursor: pointer; transition: transform 0.2s ease; margin: 8px 0;" onmouseover="this.style.transform='scale(1.02)'" onmouseout="this.style.transform='scale(1)'" onerror="this.parentElement.innerHTML='<div class=&quot;image-load-error&quot;><a href=&quot;${escapedUrl}&quot; target=&quot;_blank&quot;>${url}</a></div>'">
                        <a href="${escapedUrl}" target="_blank" class="https-link" title="点击在新窗口打开">${url}</a>
                        <button class="preview-btn" onclick="Utils.showImageModal('${escapedUrl}')" title="预览图片" style="margin-left: 8px; padding: 2px 6px; font-size: 12px; background: #007bff; color: white; border: none; border-radius: 3px; cursor: pointer;">
                            <i class="fas fa-eye"></i> 预览
                        </button>
                    </div>
                `;
            }
            // 检查是否是视频链接
            else if (this.isPotentialVideoUrl(url)) {
                return `
                    <div class="inline-link-container" style="margin: 8px 0;">
                    <video controls style="max-width: 100%; border-radius: 8px; margin: 8px 0;" preload="metadata">
                                    <source src="${escapedUrl}" type="video/mp4">
                                    您的浏览器不支持视频播放。
                                </video>
                                <div class="video-controls">
                                    <button onclick="Utils.downloadVideo('${url.replace(/'/g, "\\'")}')" class="download-btn" title="下载视频">📥 下载</button>
                                    <a href="${escapedUrl}" target="_blank" class="video-url-link" title="在新窗口打开视频">${escapedUrl}</a>
                                </div>
                        <a href="${escapedUrl}" target="_blank" class="https-link" title="点击在新窗口打开">${escapedUrl}</a>
                        <button class="preview-btn" onclick="Utils.showVideoModal('${escapedUrl}')" title="播放视频" style="margin-left: 8px; padding: 2px 6px; font-size: 12px; background: #28a745; color: white; border: none; border-radius: 3px; cursor: pointer;">
                            <i class="fas fa-play"></i> 播放
                        </button>
                    </div>
                `;
            }
            // 普通链接
            else {
                return `<a href="${escapedUrl}" target="_blank" class="https-link" title="点击在新窗口打开">${url}</a>`;
            }
        });
    },

    // 检查URL是否可能是图片链接
    isPotentialImageUrl(url) {
        const lowerUrl = url.toLowerCase();

        // 直接的图片文件扩展名
        if (lowerUrl.match(/\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?|$|#)/i)) {
            return true;
        }

        // 常见图片服务域名或路径
        const imageIndicators = [
            's.coze.cn',
            's.coze.com',
            '/image/',
            '/img/',
            '/pic/',
            '/photo/',
            'image',
            'picture',
            'photo',
            'imgur.com',
            '.jpg',
            '.jpeg',
            '.png',
        ];

        return imageIndicators.some(indicator => lowerUrl.includes(indicator));
    },

    // 检查URL是否可能是视频链接
    isPotentialVideoUrl(url) {
        const lowerUrl = url.toLowerCase();

        // 直接的视频文件扩展名
        if (lowerUrl.match(/\.(mp4|mov|avi|webm|mkv|flv|wmv|m4v|3gp)(\?|$|#)/i)) {
            return true;
        }

        // 常见视频服务域名或路径
        const videoIndicators = [
            'ark-content-generation',
            '/video/',
            '/vid/',
            '/movie/',
            'video',
            'youtube.com',
            'youtu.be',
            'vimeo.com',
            'bilibili.com',
            'douyin.com',
            'sign.coze.cn',
            '.mp4',
            '.mov',
        ];

        return videoIndicators.some(indicator => lowerUrl.includes(indicator));
    },

    // 复制详情
    copyDetails(record) {
        const details = {
            workflowName: record.workflowName,
            status: record.status,
            type: record.type,
            startTime: Utils.formatTime(record.startTime),
            endTime: record.endTime ? Utils.formatTime(record.endTime) : null,
            duration: record.endTime ? Utils.formatDuration(record.endTime - record.startTime) : null,
            parameters: record.parameters,
            error: record.error
        };

        navigator.clipboard.writeText(JSON.stringify(details, null, 2)).then(() => {
            Utils.showToast('详情已复制到剪贴板', 'success');
        }).catch(() => {
            Utils.showToast('复制失败', 'error');
        });
    },

    // 重新执行工作流
    rerunWorkflow(recordId) {
        const record = AppState.executionHistory.find(r => r.id === recordId);
        if (!record) return;

        // 查找对应的工作流
        const workflow = AppState.workflows.find(w => w.id === record.workflowId);
        if (!workflow) {
            Utils.showToast('工作流不存在，无法重新执行', 'error');
            return;
        }

        // 切换到运行页面并设置工作流
        WorkflowRunner.selectWorkflow(workflow);

        // 填充之前的参数
        if (record.parameters) {
            setTimeout(() => {
                Object.entries(record.parameters).forEach(([key, value]) => {
                    const input = document.querySelector(`[name="${key}"]`);
                    if (input) {
                        input.value = value;
                    }
                });
            }, 100);
        }

        PageManager.switchPage('runner');
        Utils.showToast('已切换到运行页面，参数已自动填充', 'success');
    },

    // 删除记录
    async deleteRecord(recordId) {
        if (confirm('确定要删除这条执行记录吗？')) {
            // 先从本地删除
            AppState.executionHistory = AppState.executionHistory.filter(r => r.id !== recordId);

            // 从服务端删除
            await this.deleteFromServer(recordId);

            // 备份到本地存储
            this.saveToStorage();
            this.render();
            this.updateStats();
            Utils.showToast('记录已删除', 'success');
        }
    },

    // 从服务端删除记录
    async deleteFromServer(recordId) {
        try {

            const response = await fetch(`/api/user/history/${recordId}`, {
                method: 'DELETE',
                headers: {
                    'X-API-Key': AppState.uuid,
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();
            if (!result.success) {
                throw new Error(result.error || '删除失败');
            }

            console.log('✅ 执行记录已从服务端删除');
        } catch (error) {
            console.error('❌ 从服务端删除执行记录失败:', error);
        }
    },

    // 清空所有历史
    async clearAll() {
        if (confirm('确定要清空所有执行历史吗？此操作不可恢复。')) {
            // 先清空本地
            AppState.executionHistory = [];

            // 清空服务端
            await this.clearFromServer();

            // 备份到本地存储
            this.saveToStorage();
            this.render();
            this.updateStats();
            Utils.showToast('历史记录已清空', 'success');
        }
    },

    // 从服务端清空历史记录
    async clearFromServer() {
        try {

            const response = await fetch('/api/user/history', {
                method: 'DELETE',
                headers: {
                    'X-API-Key': AppState.uuid,
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();
            if (!result.success) {
                throw new Error(result.error || '清空失败');
            }

            console.log('✅ 服务端历史记录已清空');
        } catch (error) {
            console.error('❌ 清空服务端历史记录失败:', error);
        }
    },

    // 导出历史记录
    exportHistory() {
        if (AppState.executionHistory.length === 0) {
            Utils.showToast('没有历史记录可导出', 'info');
            return;
        }

        const data = {
            exportTime: new Date().toISOString(),
            totalRecords: AppState.executionHistory.length,
            records: AppState.executionHistory
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `workflow-history-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        Utils.showToast('历史记录已导出', 'success');
    },

    // 查询异步任务状态
    async queryStatus(recordId) {
        const record = AppState.executionHistory.find(r => r.id === recordId);
        if (!record || !record.executeId) {
            Utils.showToast('无法查询：缺少执行ID', 'error');
            return;
        }

        try {
            Utils.showToast('正在查询任务状态...', 'info');

            // 更新记录状态为查询中
            const originalStatus = record.status;
            record.status = 'pending';
            this.updateRecord(record);

            const history = await API.getWorkflowHistory(record.workflowId, record.executeId);


            if ((history && history.data && history.data.length > 0) || (history && history.status)) {
                var historyData;
                var newStatus
                if (history.status) {
                    historyData = history;
                    newStatus = this.mapApiStatusToLocal(historyData.status);
                }
                else {
                    historyData = history.data[0];
                    // 更新记录状态
                    newStatus = this.mapApiStatusToLocal(historyData.execute_status);
                }

                // 更新任务的最后更新时间
                record.lastUpdateTime = historyData.update_time ? historyData.update_time * 1000 : Date.now();
                if (newStatus == 'success' && originalStatus != 'success') {
                    record.endTime = record.lastUpdateTime;
                }

                record.status = newStatus;

                // 如果任务已完成，更新结束时间和结果
                if (['success', 'error', 'cancelled'].includes(newStatus)) {


                    // 清除之前的错误信息（如轮询超时等），因为现在已经成功查询到结果
                    if (newStatus === 'success') {
                        record.error = null;
                    }

                    // 解析输出结果
                    if (historyData.output && historyData.output.trim()) {
                        try {
                            const outputData = JSON.parse(historyData.output);
                            if (outputData.output) {
                                // 尝试解析最终输出，如果失败则使用原始内容
                                let finalOutput;
                                try {
                                    // 先尝试修复各种引号问题
                                    let cleanOutput = outputData.Output
                                        .replace(/"/g, '"')  // 替换中文左引号
                                        .replace(/"/g, '"')  // 替换中文右引号
                                        .replace(/'/g, "'")  // 替换中文左单引号
                                        .replace(/'/g, "'"); // 替换中文右单引号
                                    finalOutput = JSON.parse(cleanOutput);
                                } catch (innerE) {
                                    console.warn('JSON解析失败，使用原始内容:', innerE.message);
                                    // 如果还是失败，尝试提取关键信息
                                    const outputString = outputData.Output;
                                    finalOutput = {};

                                    // 尝试提取 "output" 字段（新格式）
                                    const outputMatch = outputString.match(/"output":\s*"([^"]*(?:\\.[^"]*)*)"/);
                                    if (outputMatch) {
                                        finalOutput.out = outputMatch[1].replace(/\\"/g, '"');
                                    }

                                    // 尝试提取 "out" 字段（旧格式）
                                    const outMatch = outputString.match(/"out":\s*"([^"]*(?:\\.[^"]*)*)"/);
                                    if (outMatch) {
                                        finalOutput.out = outMatch[1].replace(/\\"/g, '"');
                                    }

                                    // 尝试提取图片链接
                                    const imageMatch = outputString.match(/"image":\s*"([^"]*(?:\\.[^"]*)*)"/);
                                    if (imageMatch) {
                                        finalOutput.image = imageMatch[1];
                                    }

                                    // 尝试提取数据链接
                                    const dataMatch = outputString.match(/"data":\s*"([^"]*(?:\\.[^"]*)*)"/);
                                    if (dataMatch) {
                                        finalOutput.data = dataMatch[1];
                                    }

                                    // 尝试提取视频链接
                                    const videoMatch = outputString.match(/"video":\s*"([^"]*(?:\\.[^"]*)*)"/);
                                    if (videoMatch) {
                                        finalOutput.video = videoMatch[1];
                                    }

                                    // 如果没有提取到任何内容，使用原始字符串
                                    if (Object.keys(finalOutput).length === 0) {
                                        finalOutput.out = outputString;
                                    }
                                }

                                // 构建结果消息
                                const messages = [];

                                if (finalOutput.out) {
                                    messages.push({
                                        timestamp: record.endTime,
                                        content: finalOutput.out,
                                        type: 'message'
                                    });
                                }

                                if (finalOutput.image) {
                                    messages.push({
                                        timestamp: record.endTime,
                                        content: finalOutput.image,
                                        type: 'image'
                                    });
                                }

                                if (finalOutput.data) {
                                    messages.push({
                                        timestamp: record.endTime,
                                        content: `数据链接: ${finalOutput.data}`,
                                        type: 'message'
                                    });
                                }

                                if (finalOutput.video) {
                                    messages.push({
                                        timestamp: record.endTime,
                                        content: finalOutput.video,
                                        type: 'video'
                                    });
                                }

                                record.messages = messages;

                                // 如果没有任何消息，添加一个默认消息
                                if (messages.length === 0) {
                                    record.messages = [{
                                        timestamp: record.endTime,
                                        content: '任务执行完成，但没有输出结果',
                                        type: 'info'
                                    }];
                                }
                            } else {
                                // 如果没有 Output 字段，直接使用原始输出
                                record.messages = [{
                                    timestamp: record.endTime,
                                    content: historyData.output,
                                    type: 'message'
                                }];
                            }
                        } catch (e) {
                            console.error('解析输出结果失败:', e);
                            record.messages = [{
                                timestamp: record.endTime,
                                content: historyData.output || '任务执行完成，但输出结果解析失败',
                                type: 'message'
                            }];
                        }
                    } else {
                        // 没有输出结果，但任务已完成
                        record.messages = [{
                            timestamp: record.endTime,
                            content: '任务执行完成，但没有输出结果',
                            type: 'info'
                        }];
                    }

                    // 如果是错误状态，记录错误信息
                    if (newStatus === "error") {
                        const historyError =
                            WorkflowRunner.extractExecutionError(historyData);
                        if (historyError) {
                            record.error = historyError;
                            record.messages = record.messages || [];
                            const alreadyHasErrorMessage = record.messages.some(
                                (msg) => msg.type === "error" && msg.content === historyError,
                            );
                            if (!alreadyHasErrorMessage) {
                                record.messages.push({
                                    timestamp: record.endTime,
                                    content: historyError,
                                    type: "error",
                                });
                            }
                        } else if (!record.error) {
                            record.error = "任务执行失败";
                        }
                    } else if (newStatus === 'success') {
                        // 成功状态下确保清除错误信息
                        record.error = null;
                    }
                } else if (newStatus === 'running') {
                    // 对于正在运行的任务，添加状态更新消息
                    if (!record.messages) {
                        record.messages = [];
                    }

                    // 添加状态更新消息
                    record.messages.push({
                        timestamp: record.lastUpdateTime,
                        content: `任务仍在执行中... (最后更新: ${new Date(record.lastUpdateTime).toLocaleString()})`,
                        type: 'info'
                    });

                    // 如果有部分输出，也显示出来
                    if (historyData.output) {
                        try {
                            const outputData = JSON.parse(historyData.output);
                            if (outputData.Output && outputData.Output.trim()) {
                                record.messages.push({
                                    timestamp: record.lastUpdateTime,
                                    content: `部分输出: ${outputData.Output}`,
                                    type: 'message'
                                });
                            }
                        } catch (e) {
                            // 忽略解析错误
                        }
                    }
                }

                this.updateRecord(record);

                // 根据状态提供不同的提示信息
                if (newStatus === 'running') {
                    Utils.showToast(`任务仍在执行中，状态已更新`, 'info');
                } else if (newStatus === 'success') {
                    Utils.showToast(`查询成功！任务已完成，结果已更新`, 'success');
                    // 显示执行结果窗口
                    this.showQueryResultModal(record);
                } else if (newStatus === 'error') {
                    Utils.showToast(`查询完成：任务执行失败`, 'warning');
                } else {
                    Utils.showToast(`任务状态已更新：${this.getStatusLabel(newStatus)}`, 'success');
                }

                // 重新渲染历史列表以更新显示
                this.render();

                // 如果执行详情模态框是打开的，并且是当前记录，则刷新模态框内容
                const modal = document.getElementById('history-detail-modal');
                if (modal && modal.classList.contains('show')) {
                    // 检查当前显示的是否是这个记录（通过存储的记录ID）
                    if (modal.dataset.currentRecordId === record.id) {
                        console.log('🔄 刷新执行详情模态框内容');
                        this.showDetailModal(record);
                    }
                }
            } else {
                // 查询结果为空，保持未知状态
                record.status = 'unknown';
                this.updateRecord(record);
                Utils.showToast('查询完成，但未获取到状态信息', 'warning');
            }

        } catch (error) {
            console.error('查询任务状态失败:', error);

            // 恢复为未知状态
            record.status = 'unknown';
            this.updateRecord(record);

            Utils.showToast('查询失败：' + error.message, 'error');
        }
    },

    // 映射API状态到本地状态
    mapApiStatusToLocal(apiStatus) {
        const statusMap = {
            'SUCCESS': 'success',
            'FAILURE': 'error',
            'FAILED': 'error',
            'ERROR': 'error',
            'RUNNING': 'running',
            'IN_PROGRESS': 'running',
            'SUBMITTED': 'running',
            'PENDING': 'running',
            'CANCELLED': 'cancelled',
            'CANCELED': 'cancelled',
            'TIMEOUT': 'unknown',

            'Success': 'success',
            'Failed': 'error',
            'Fail': 'error',
            'Running': 'running',
            'Pending': 'running',
            'Cancelled': 'cancelled',
            'Timeout': 'unknown'
        };
        return statusMap[apiStatus] || 'unknown';
    },

    // 获取状态的中文描述
    getStatusDescription(status) {
        const descriptions = {
            'running': '执行中',
            'success': '成功',
            'error': '失败',
            'cancelled': '已取消',
            'pending': '等待中',
            'submitted': '已提交',
            'unknown': '状态未知'
        };
        return descriptions[status] || status;
    },

    // 检查记录是否需要查询
    needsStatusQuery(record) {
        if (!record.executeId) return false;

        const pendingStatuses = ['running', 'submitted', 'pending', 'unknown'];

        // 最近的记录可能状态有变化
        const recentTime = Date.now() - 24 * 60 * 60 * 1000; // 24小时内
        if (record.startTime > recentTime && !record.result && record.status !== 'error') {
            // 状态为待查询状态
            if (pendingStatuses.includes(record.status)) {
                return true;
            }

            // 异步任务且没有结果
            if (record.type === 'async' && record.status === 'success' && !record.messages) {
                return true;
            }
        }

        return false;
    },

    // 获取待查询记录的统计信息
    getPendingQueryStats() {
        if (!AppState.executionHistory) return null;

        const pendingRecords = AppState.executionHistory.filter(record => this.needsStatusQuery(record));

        if (pendingRecords.length === 0) return null;

        const statusCounts = {};
        pendingRecords.forEach(record => {
            statusCounts[record.status] = (statusCounts[record.status] || 0) + 1;
        });

        return {
            total: pendingRecords.length,
            records: pendingRecords,
            statusCounts: statusCounts
        };
    },

    // 显示查询结果模态框
    showQueryResultModal(record) {
        // 创建模态框
        const modal = document.createElement('div');
        modal.className = 'query-result-modal';
        modal.innerHTML = `
            <div class="query-result-modal-content">
                <div class="query-result-modal-header">
                    <h3>
                        <i class="fas fa-check-circle" style="color: #4caf50; margin-right: 8px;"></i>
                        执行结果
                    </h3>
                    <button class="query-result-modal-close">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="query-result-modal-body">
                    <div class="result-info">
                        <div class="result-info-item">
                            <label>工作流名称:</label>
                            <span>${record.workflowName}</span>
                        </div>
                        <div class="result-info-item">
                            <label>执行状态:</label>
                            <span class="status-success">
                                <i class="fas fa-check-circle"></i>
                                执行成功
                            </span>
                        </div>
                        <div class="result-info-item">
                            <label>完成时间:</label>
                            <span>${Utils.formatTime(record.endTime)}</span>
                        </div>
                    </div>
                    <div class="result-content">
                        <h4>执行结果:</h4>
                        <div class="result-messages">
                            ${this.formatQueryResultMessages(record.messages)}
                        </div>
                    </div>
                </div>
                <div class="query-result-modal-footer">
                    <button class="btn-secondary query-result-close-btn">
                        <i class="fas fa-times"></i>
                        关闭
                    </button>
                    <button class="btn-primary query-result-detail-btn" data-record-id="${record.id}">
                        <i class="fas fa-eye"></i>
                        查看详情
                    </button>
                    <button class="btn-primary query-result-copy-btn">
                        <i class="fas fa-copy"></i>
                        复制结果
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 绑定关闭事件
        const closeModal = () => {
            document.body.removeChild(modal);
        };

        modal.querySelector('.query-result-modal-close').addEventListener('click', closeModal);
        modal.querySelector('.query-result-close-btn').addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeModal();
            }
        });

        // 绑定查看详情按钮
        modal.querySelector('.query-result-detail-btn').addEventListener('click', () => {
            closeModal();
            this.viewDetails(record.id);
        });

        // 绑定复制结果按钮
        modal.querySelector('.query-result-copy-btn').addEventListener('click', () => {
            this.copyQueryResult(record);
        });

        // ESC键关闭
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                closeModal();
                document.removeEventListener('keydown', handleEsc);
            }
        };
        document.addEventListener('keydown', handleEsc);

        // 显示模态框
        setTimeout(() => {
            modal.classList.add('show');
        }, 10);

        console.log('🎉 显示查询结果窗口:', record.workflowName);
    },

    // 格式化查询结果消息
    formatQueryResultMessages(messages) {
        if (!messages || messages.length === 0) {
            return '<p class="no-result">无执行结果</p>';
        }

        return messages.map(msg => {
            let content = '';

            if (msg.type === 'image') {
                content = `
                    <div class="result-message result-image">
                        <div class="result-message-header">
                            <i class="fas fa-image"></i>
                            <span>图片结果</span>
                            <span class="result-timestamp">${Utils.formatTime(msg.timestamp)}</span>
                        </div>
                        <div class="result-message-content">
                            <img src="${msg.content}" alt="执行结果图片" class="result-image-preview" onclick="Utils.showImageModal('${msg.content.replace(/'/g, "\\'")}')">
                            <p class="image-link">
                                <a href="${msg.content}" target="_blank">${msg.content}</a>
                            </p>
                        </div>
                    </div>
                `;
            } else if (msg.type === 'video') {
                content = `
                    <div class="result-message result-video">
                        <div class="result-message-header">
                            <i class="fas fa-video"></i>
                            <span>视频结果</span>
                            <span class="result-timestamp">${Utils.formatTime(msg.timestamp)}</span>
                        </div>
                        <div class="result-message-content">
                            <video controls class="result-video-preview">
                                <source src="${msg.content}" type="video/mp4">
                            </video>
                            <p class="video-link">
                                <a href="${msg.content}" target="_blank">${msg.content}</a>
                            </p>
                        </div>
                    </div>
                `;
            } else {
                content = `
                    <div class="result-message result-text">
                        <div class="result-message-header">
                            <i class="fas fa-comment-alt"></i>
                            <span>文本结果</span>
                            <span class="result-timestamp">${Utils.formatTime(msg.timestamp)}</span>
                        </div>
                        <div class="result-message-content">
                            ${this.formatMessageContent(msg.content)}
                        </div>
                    </div>
                `;
            }

            return content;
        }).join('');
    },

    // 复制查询结果
    copyQueryResult(record) {
        let resultText = `工作流: ${record.workflowName}\n`;
        resultText += `状态: 执行成功\n`;
        resultText += `完成时间: ${Utils.formatTime(record.endTime)}\n\n`;
        resultText += `执行结果:\n`;

        if (record.messages && record.messages.length > 0) {
            record.messages.forEach((msg, index) => {
                resultText += `${index + 1}. ${msg.content}\n`;
            });
        } else {
            resultText += '无执行结果\n';
        }

        navigator.clipboard.writeText(resultText).then(() => {
            Utils.showToast('执行结果已复制到剪贴板', 'success');
        }).catch(() => {
            Utils.showToast('复制失败', 'error');
        });
    },
};


// 媒体画廊管理
const GalleryManager = {
    currentFilters: {
        type: 'all', // 'all', 'image', 'video'
        workflow: 'all'
    },
    viewMode: 'grid', // 'grid' 或 'list'
    mediaItems: [],

    // 分页配置
    pagination: {
        currentPage: 1,
        itemsPerPage: 6, // 每页显示的媒体数量
        totalItems: 0,
        totalPages: 0
    },

    // 初始化画廊
    async init() {
        console.log('🎨 初始化媒体画廊...');
        this.loadMediaFromHistory();
        this.bindEvents();
        this.updatePagination();
        this.render();
        this.updateStats();
        console.log(`🎨 画廊初始化完成，共加载 ${this.mediaItems.length} 个媒体文件`);
    },


    // 处理历史记录数据
    processHistoryRecords(records) {
        const workflowNames = new Set();

        records.forEach(record => {
            if (record.messages && record.messages.length > 0) {
                record.messages.forEach(message => {
                    const mediaUrls = this.extractMediaUrls(message.content);
                    if (mediaUrls.length > 0) {
                        console.log(`📁 从记录 ${record.id} 中提取到 ${mediaUrls.length} 个媒体文件`);
                    }
                    mediaUrls.forEach(mediaUrl => {
                        // 检查是否已存在相同的媒体项目
                        const existingItem = this.mediaItems.find(item =>
                            item.url === mediaUrl.url && item.recordId === record.id
                        );

                        if (!existingItem) {
                            this.mediaItems.push({
                                id: `${record.id}_${Date.now()}_${Math.random()}`,
                                url: mediaUrl.url,
                                type: mediaUrl.type,
                                workflowId: record.workflowId,
                                workflowName: record.workflowName,
                                timestamp: message.timestamp,
                                recordId: record.id,
                                parameters: record.parameters
                            });
                            console.log(`➕ 添加${mediaUrl.type}文件: ${mediaUrl.url.substring(0, 50)}...`);
                        }
                    });
                });
                workflowNames.add(record.workflowName);
            }
        });

        // 更新工作流筛选选项
        this.updateWorkflowFilter(Array.from(workflowNames));

        console.log(`🎨 画廊中共有 ${this.mediaItems.length} 个媒体文件`);

        // 统计媒体类型
        const imageCount = this.mediaItems.filter(item => item.type === 'image').length;
        const videoCount = this.mediaItems.filter(item => item.type === 'video').length;
        console.log(`📊 媒体统计: ${imageCount} 张图片, ${videoCount} 个视频`);
    },

    // 测试媒体提取功能
    testMediaExtraction() {
        const testContent = `
            {
                "输出_5": "[\"https://lf3-bot-platform-tos-sign.coze.cn/bot-studio-bot-platform/bot_files/2399581054187248/video/quicktime/7574747088186572846/f43c0b2d-7486-4c0c-ad3c-62cc7cf598c9.mp4?lk3s=50ccb0c5&x-expires=1764238064&x-signature=9Ph7zfCuAc1SXW3B66gR8ylEJqI%3D\"]",
                "output2": "[\"https://s.coze.cn/t/Ny2mxC6hfSM/\",\"https://s.coze.cn/t/FVkKlhPygow/\"]"
            }
        `;

        const extracted = this.extractMediaUrls(testContent);
        console.log('🧪 测试媒体提取:', extracted);
        return extracted;
    },

    // 从历史记录中加载媒体
    loadMediaFromHistory() {
        this.mediaItems = [];
        const workflowNames = new Set();

        AppState.executionHistory.forEach(record => {
            if (record.messages && record.messages.length > 0) {
                record.messages.forEach(message => {
                    const mediaUrls = this.extractMediaUrls(message.content);
                    mediaUrls.forEach(mediaUrl => {
                        this.mediaItems.push({
                            id: `${record.id}_${Date.now()}_${Math.random()}`,
                            url: mediaUrl.url,
                            type: mediaUrl.type,
                            workflowId: record.workflowId,
                            workflowName: record.workflowName,
                            timestamp: message.timestamp,
                            recordId: record.id,
                            parameters: record.parameters
                        });
                    });
                });
                workflowNames.add(record.workflowName);
            }
        });

        // 更新工作流筛选选项
        this.updateWorkflowFilter(Array.from(workflowNames));
    },

    // 从内容中提取媒体URL
    extractMediaUrls(content) {
        const mediaUrls = [];
        const processedUrls = new Set(); // 避免重复URL

        if (typeof content !== 'string') {
            // 处理对象类型的内容
            if (typeof content === 'object' && content !== null) {
                const jsonStr = JSON.stringify(content);
                return this.extractMediaUrls(jsonStr);
            }
            return mediaUrls;
        }

        // 查找所有https链接
        const httpsUrlRegex = /(https:\/\/[^\s<>"'\[\],\}\\]+)/g;
        const matches = content.match(httpsUrlRegex);

        if (matches) {
            matches.forEach(url => {
                // 清理URL，移除可能的尾随字符和转义字符
                let cleanUrl = url
                    .replace(/[,\]\}\\"']+$/, '')
                    .replace(/\\+$/, '')
                    .replace(/\\\//g, '/')
                    .trim();

                // 避免重复处理相同的URL
                if (processedUrls.has(cleanUrl)) {
                    return;
                }
                processedUrls.add(cleanUrl);

                if (this.isPotentialImageUrl(cleanUrl)) {
                    mediaUrls.push({
                        url: cleanUrl,
                        type: 'image'
                    });
                } else if (this.isPotentialVideoUrl(cleanUrl)) {
                    mediaUrls.push({
                        url: cleanUrl,
                        type: 'video'
                    });
                }
            });
        }

        return mediaUrls;
    },

    // 检查URL是否可能是图片链接
    isPotentialImageUrl(url) {
        const lowerUrl = url.toLowerCase();

        // 直接的图片文件扩展名
        if (lowerUrl.match(/\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?|$|#)/i)) {
            return true;
        }

        // 常见图片服务域名或路径
        const imageIndicators = [
            's.coze.cn',
            's.coze.com',
            '/image/',
            '/img/',
            '/pic/',
            '/photo/',
            'picture',
            'photo',
            'imgur.com',
            'cloudinary.com',
            'amazonaws.com',
            'qiniu.com',
            'aliyuncs.com'
        ];

        // 检查是否包含图片相关关键词但不是视频
        const hasImageIndicator = imageIndicators.some(indicator => lowerUrl.includes(indicator));
        const hasVideoIndicator = this.isPotentialVideoUrl(url);

        return hasImageIndicator && !hasVideoIndicator;
    },

    // 检查URL是否可能是视频链接
    isPotentialVideoUrl(url) {
        const lowerUrl = url.toLowerCase();

        // 直接的视频文件扩展名
        if (lowerUrl.match(/\.(mp4|mov|avi|webm|mkv|flv|wmv|m4v|3gp)(\?|$|#)/i)) {
            return true;
        }

        // 常见视频服务域名或路径
        const videoIndicators = [
            'ark-content-generation',
            '/video/',
            '/vid/',
            '/movie/',
            'video',
            'youtube.com',
            'youtu.be',
            'vimeo.com',
            'bilibili.com',
            'douyin.com',
            'sign.coze.cn',
            'bot-platform-tos-sign.coze.cn',
            'midjourney-plus.oss',
            '.mp4',
            '.mov'
        ];

        return videoIndicators.some(indicator => lowerUrl.includes(indicator));
    },

    // 更新工作流筛选选项
    updateWorkflowFilter(workflowNames) {
        const workflowFilter = document.getElementById('gallery-workflow-filter');
        if (!workflowFilter) return;

        // 保留"全部工作流"选项
        workflowFilter.innerHTML = '<option value="all">全部工作流</option>';

        // 添加工作流选项
        workflowNames.forEach(name => {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            workflowFilter.appendChild(option);
        });
    },

    // 绑定事件
    bindEvents() {
        // 类型筛选
        const typeFilter = document.getElementById('gallery-type-filter');
        if (typeFilter) {
            typeFilter.addEventListener('change', (e) => {
                this.currentFilters.type = e.target.value;
                this.pagination.currentPage = 1; // 重置到第一页
                this.render();
            });
        }

        // 工作流筛选
        const workflowFilter = document.getElementById('gallery-workflow-filter');
        if (workflowFilter) {
            workflowFilter.addEventListener('change', (e) => {
                this.currentFilters.workflow = e.target.value;
                this.pagination.currentPage = 1; // 重置到第一页
                this.render();
            });
        }

        // 视图模式切换
        const gridViewBtn = document.getElementById('gallery-view-grid');
        const listViewBtn = document.getElementById('gallery-view-list');

        if (gridViewBtn) {
            gridViewBtn.addEventListener('click', () => {
                this.setViewMode('grid');
                gridViewBtn.classList.add('active');
                listViewBtn.classList.remove('active');
            });
        }

        if (listViewBtn) {
            listViewBtn.addEventListener('click', () => {
                this.setViewMode('list');
                listViewBtn.classList.add('active');
                gridViewBtn.classList.remove('active');
            });
        }

        // 刷新按钮
        const refreshBtn = document.getElementById('refresh-gallery-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', async () => {
                this.mediaItems = []; // 清空现有数据
                this.pagination.currentPage = 1; // 重置到第一页
                this.loadMediaFromHistory();
                //await this.loadMediaFromJsonFile();
                this.updatePagination();
                this.render();
                this.updateStats();
                Utils.showToast('画廊已刷新', 'success');
            });
        }

        // 分页控件事件绑定
        this.bindPaginationEvents();
    },

    // 设置视图模式
    setViewMode(mode) {
        this.viewMode = mode;
        this.render();
    },

    // 绑定分页事件
    bindPaginationEvents() {
        // 使用事件委托来处理动态生成的分页按钮
        document.addEventListener('click', (e) => {
            if (e.target.matches('.pagination-btn[data-page]')) {
                const page = parseInt(e.target.dataset.page);
                this.goToPage(page);
            } else if (e.target.matches('.pagination-prev')) {
                this.previousPage();
            } else if (e.target.matches('.pagination-next')) {
                this.nextPage();
            }
        });

        // 每页显示数量选择器
        document.addEventListener('change', (e) => {
            if (e.target.matches('#gallery-items-per-page')) {
                const count = parseInt(e.target.value);
                this.setItemsPerPage(count);
            }
        });


    },

    // 过滤媒体项目
    getFilteredMedia() {
        let filtered = [...this.mediaItems];

        // 按类型筛选
        if (this.currentFilters.type !== 'all') {
            filtered = filtered.filter(item => item.type === this.currentFilters.type);
        }

        // 按工作流筛选
        if (this.currentFilters.workflow !== 'all') {
            filtered = filtered.filter(item => item.workflowName === this.currentFilters.workflow);
        }

        // 按时间倒序排列
        filtered.sort((a, b) => b.timestamp - a.timestamp);

        return filtered;
    },

    // 获取当前页的媒体项目
    getCurrentPageMedia() {
        const filtered = this.getFilteredMedia();
        const startIndex = (this.pagination.currentPage - 1) * this.pagination.itemsPerPage;
        const endIndex = startIndex + this.pagination.itemsPerPage;

        return filtered.slice(startIndex, endIndex);
    },

    // 更新分页信息
    updatePagination() {
        const filtered = this.getFilteredMedia();
        this.pagination.totalItems = filtered.length;
        this.pagination.totalPages = Math.ceil(filtered.length / this.pagination.itemsPerPage);

        // 确保当前页在有效范围内
        if (this.pagination.currentPage > this.pagination.totalPages && this.pagination.totalPages > 0) {
            this.pagination.currentPage = this.pagination.totalPages;
        }
        if (this.pagination.currentPage < 1) {
            this.pagination.currentPage = 1;
        }
    },

    // 跳转到指定页面
    goToPage(page) {
        if (page >= 1 && page <= this.pagination.totalPages) {
            this.pagination.currentPage = page;
            this.render();
        }
    },

    // 上一页
    previousPage() {
        if (this.pagination.currentPage > 1) {
            this.pagination.currentPage--;
            this.render();
        }
    },

    // 下一页
    nextPage() {
        if (this.pagination.currentPage < this.pagination.totalPages) {
            this.pagination.currentPage++;
            this.render();
        }
    },

    // 设置每页显示数量
    setItemsPerPage(count) {
        this.pagination.itemsPerPage = count;
        this.pagination.currentPage = 1; // 重置到第一页
        this.updatePagination();
        this.render();
    },

    // 更新统计信息
    updateStats() {
        const imageCount = this.mediaItems.filter(item => item.type === 'image').length;
        const videoCount = this.mediaItems.filter(item => item.type === 'video').length;
        const workflowCount = new Set(this.mediaItems.map(item => item.workflowName)).size;
        const totalCount = this.mediaItems.length;

        // 更新统计显示
        const imageCountEl = document.getElementById('image-count');
        const videoCountEl = document.getElementById('video-count');
        const workflowCountEl = document.getElementById('workflow-count');
        const totalMediaCountEl = document.getElementById('total-media-count');

        if (imageCountEl) imageCountEl.textContent = imageCount;
        if (videoCountEl) videoCountEl.textContent = videoCount;
        if (workflowCountEl) workflowCountEl.textContent = workflowCount;
        if (totalMediaCountEl) totalMediaCountEl.textContent = totalCount;
    },

    // 渲染画廊
    render() {
        const galleryContent = document.getElementById('gallery-content');
        if (!galleryContent) return;

        // 更新分页信息
        this.updatePagination();

        const filteredMedia = this.getFilteredMedia();
        const currentPageMedia = this.getCurrentPageMedia();

        if (filteredMedia.length === 0) {
            galleryContent.innerHTML = `
                <div class="gallery-empty">
                    <i class="fas fa-images"></i>
                    <p>${this.mediaItems.length === 0 ? '暂无媒体文件' : '没有符合条件的媒体文件'}</p>
                </div>
            `;
            return;
        }

        const containerClass = this.viewMode === 'grid' ? 'gallery-grid' : 'gallery-list';
        const mediaHTML = currentPageMedia.map(item => this.renderMediaItem(item)).join('');

        galleryContent.innerHTML = `
            ${this.renderPaginationControls()}
            <div class="${containerClass}">
                ${mediaHTML}
            </div>
            ${this.renderPaginationInfo()}
            ${this.renderPaginationControls()}
        `;

        // 绑定媒体项目事件
        this.bindMediaEvents();
    },

    // 渲染分页控件
    renderPaginationControls() {
        if (this.pagination.totalPages <= 1) {
            return '';
        }

        const { currentPage, totalPages } = this.pagination;
        let paginationHTML = '<div class="pagination-controls">';

        // 上一页按钮
        paginationHTML += `
            <button class="pagination-btn pagination-prev ${currentPage === 1 ? 'disabled' : ''}" 
                    ${currentPage === 1 ? 'disabled' : ''}>
                <i class="fas fa-chevron-left"></i>
                
            </button>
        `;

        // 页码按钮
        const maxVisiblePages = 7;
        let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

        // 调整起始页，确保显示足够的页码
        if (endPage - startPage + 1 < maxVisiblePages) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }

        // 第一页
        if (startPage > 1) {
            paginationHTML += `<button class="pagination-btn" data-page="1">1</button>`;
            if (startPage > 2) {
                paginationHTML += `<span class="pagination-ellipsis">...</span>`;
            }
        }

        // 页码范围
        for (let i = startPage; i <= endPage; i++) {
            paginationHTML += `
                <button class="pagination-btn ${i === currentPage ? 'active' : ''}" 
                        data-page="${i}">${i}</button>
            `;
        }

        // 最后一页
        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                paginationHTML += `<span class="pagination-ellipsis">...</span>`;
            }
            paginationHTML += `<button class="pagination-btn" data-page="${totalPages}">${totalPages}</button>`;
        }

        // 下一页按钮
        paginationHTML += `
            <button class="pagination-btn pagination-next ${currentPage === totalPages ? 'disabled' : ''}" 
                    ${currentPage === totalPages ? 'disabled' : ''}>
                
                <i class="fas fa-chevron-right"></i>
            </button>
        `;

        paginationHTML += '</div>';
        return paginationHTML;
    },

    // 渲染分页信息
    renderPaginationInfo() {
        if (this.pagination.totalItems === 0) {
            return '';
        }

        const { currentPage, itemsPerPage, totalItems, totalPages } = this.pagination;
        const startItem = (currentPage - 1) * itemsPerPage + 1;
        const endItem = Math.min(currentPage * itemsPerPage, totalItems);

        return `
            <div class="pagination-info">
                <div class="pagination-summary">
                    显示第 ${startItem}-${endItem} 项，共 ${totalItems} 项 (第 ${currentPage}/${totalPages} 页)
                </div>
                <div class="pagination-settings">
                    <label for="gallery-items-per-page">每页显示：</label>
                    <select id="gallery-items-per-page" class="items-per-page-select">
                        <option value="6" ${itemsPerPage === 6 ? 'selected' : ''}>6</option>
                        <option value="12" ${itemsPerPage === 12 ? 'selected' : ''}>12</option>
                        <option value="20" ${itemsPerPage === 20 ? 'selected' : ''}>20</option>
                        <option value="25" ${itemsPerPage === 25 ? 'selected' : ''}>25</option>
                    </select>
                </div>
            </div>
        `;
    },

    // 渲染单个媒体项目
    renderMediaItem(item) {
        const isVideo = item.type === 'video';
        const mediaElement = isVideo
            ? `<video preload="metadata" muted onerror="this.parentElement.classList.add('media-error')">
                 <source src="${item.url}" type="video/mp4">
               </video>`
            : `<img src="${item.url}" alt="媒体文件" loading="lazy" onerror="this.parentElement.classList.add('media-error')">`;

        const playOverlay = isVideo
            ? '<div class="media-play-overlay"><i class="fas fa-play"></i></div>'
            : '';

        // 截取URL显示（用于标题）
        const urlParts = item.url.split('/');
        const fileName = urlParts[urlParts.length - 1].split('?')[0] || 'media';
        const displayTitle = item.workflowName || fileName;

        return `
            <div class="media-item" data-media-id="${item.id}" data-media-url="${item.url}" data-media-type="${item.type}">
                <div class="media-item-preview">
                    ${mediaElement}
                    ${playOverlay}
                    <div class="media-type-badge ${item.type}">
                        <i class="fas fa-${isVideo ? 'video' : 'image'}"></i>
                        ${isVideo ? '视频' : '图片'}
                    </div>
                    <div class="media-error-overlay" style="display: none;">
                        <i class="fas fa-exclamation-triangle"></i>
                        <span>加载失败</span>
                    </div>
                </div>
                <div class="media-item-info">
                    <div class="media-item-title" title="${displayTitle}">${displayTitle}</div>
                    <div class="media-item-meta">
                        <span class="media-item-time">${Utils.formatTime(item.timestamp)}</span>
                        <span class="media-item-workflow">${item.workflowName || '未知工作流'}</span>
                    </div>
                    <div class="media-item-actions">
                        <button class="btn-small btn-primary preview-btn" data-url="${item.url}" data-type="${item.type}">
                            <i class="fas fa-eye"></i>
                            预览
                        </button>
                        <button class="btn-small btn-secondary remake-btn" data-record-id="${item.recordId}" data-workflow-id="${item.workflowId}">
                            <i class="fas fa-magic"></i>
                            再做同款
                        <button class="btn-small btn-secondary download-btn" data-url="${item.url}" data-type="${item.type}">
                            <i class="fas fa-download"></i>
                            下载
                        </button>
                    </div>
                </div>
            </div>
        `;
    },

    // 绑定媒体项目事件
    bindMediaEvents() {
        // 预览按钮
        document.querySelectorAll('.preview-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const url = btn.dataset.url;
                const type = btn.dataset.type;
                this.showMediaPreview(url, type);
            });
        });

        // 再做同款按钮
        document.querySelectorAll('.remake-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const recordId = btn.dataset.recordId;
                const workflowId = btn.dataset.workflowId;
                this.remakeWorkflow(recordId, workflowId);
            });
        });

        // 下载按钮
        document.querySelectorAll('.download-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const url = btn.dataset.url;
                const type = btn.dataset.type;
                this.downloadMedia(url, type);
            });
        });

        // 媒体项目点击预览
        document.querySelectorAll('.media-item').forEach(item => {
            item.addEventListener('click', () => {
                const url = item.dataset.mediaUrl;
                const type = item.dataset.mediaType;
                this.showMediaPreview(url, type);
            });
        });
    },

    // 显示媒体预览
    showMediaPreview(url, type) {
        if (type === 'image') {
            Utils.showImageModal(url);
        } else if (type === 'video') {
            Utils.showVideoModal(url);
        }
    },

    // 下载媒体文件
    async downloadMedia(url, type) {
        try {
            Utils.showToast(`正在准备下载${type === 'video' ? '视频' : '图片'}...`, 'info');

            // 从URL中提取文件名
            const urlParts = url.split('/');
            let fileName = urlParts[urlParts.length - 1].split('?')[0];

            // 如果没有文件扩展名，根据类型添加
            if (!fileName || !fileName.includes('.')) {
                const extension = type === 'video' ? 'mp4' : 'png';
                fileName = `${type}_${Date.now()}.${extension}`;
            }

            // 尝试使用 fetch 下载文件
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Accept': type === 'video' ? 'video/*' : 'image/*'
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            // 获取文件内容
            const blob = await response.blob();

            // 创建下载链接
            const downloadUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.download = fileName;
            link.style.display = 'none';

            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            // 清理 blob URL
            setTimeout(() => {
                window.URL.revokeObjectURL(downloadUrl);
            }, 100);

            Utils.showToast(`${type === 'video' ? '视频' : '图片'}下载成功`, 'success');
        } catch (error) {
            console.error('下载失败:', error);
            Utils.showToast('下载失败，尝试在新窗口打开', 'error');

            // 降级处理：在新窗口打开
            try {
                const link = document.createElement('a');
                link.href = url;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.click();
            } catch (fallbackError) {
                console.error('打开链接也失败:', fallbackError);
                Utils.showToast('无法下载文件，请手动复制链接', 'error');
            }
        }
    },   // 再做同款 - 切换到工作流执行界面并填入相同参数
    remakeWorkflow(recordId, workflowId) {
        // 查找执行记录
        const record = AppState.executionHistory.find(r => r.id === recordId);
        if (!record) {
            Utils.showToast('找不到相关执行记录', 'error');
            return;
        }

        // 查找对应的工作流
        const workflow = AppState.workflows.find(w => w.id === workflowId);
        if (!workflow) {
            Utils.showToast('工作流不存在，无法再做同款', 'error');
            return;
        }

        // 切换到运行页面并设置工作流
        WorkflowRunner.selectWorkflow(workflow);

        // 填充之前的参数
        if (record.parameters) {
            setTimeout(() => {
                Object.entries(record.parameters).forEach(([key, value]) => {
                    const input = document.querySelector(`[name="${key}"]`);
                    if (input) {
                        if (input.type === 'file') {
                            // 文件类型输入框不能直接设置值，显示提示
                            const fileInfo = input.parentElement.querySelector('.file-info');
                            if (fileInfo) {
                                fileInfo.textContent = '请重新选择文件';
                            }
                        } else {
                            input.value = value;
                        }
                    }
                });
            }, 100);
        }

        PageManager.switchPage('runner');
        Utils.showToast('已切换到运行页面，参数已自动填充', 'success');
    }
};



// 余额与权限控制
const BalanceGuard = {
    warningShown: false,

    updateState(hasBalance) {
        AppState.hasBalance = hasBalance;

        if (DOM.balanceWarning) {
            if (hasBalance > 0) {
                DOM.balanceWarning.classList.add("hidden");
            } else {
                DOM.balanceWarning.classList.remove("hidden");
            }
        }

        const controlsAvailable = DOM.runSyncBtn && DOM.runAsyncBtn;

        if (!hasBalance) {
            if (controlsAvailable) {
                DOM.runSyncBtn.disabled = true;
                DOM.runAsyncBtn.disabled = true;
                DOM.runSyncBtn.dataset.balanceLocked = "true";
                DOM.runAsyncBtn.dataset.balanceLocked = "true";
                DOM.runSyncBtn.title = "余额不足，请先充值";
                DOM.runAsyncBtn.title = "余额不足，请先充值";
            }

            if (!this.warningShown) {
                Utils.showToast("余额不足，请先充值后再使用", "error");
                this.warningShown = true;
            }
        } else {
            if (controlsAvailable) {
                delete DOM.runSyncBtn.dataset.balanceLocked;
                delete DOM.runAsyncBtn.dataset.balanceLocked;
                DOM.runSyncBtn.title = "";
                DOM.runAsyncBtn.title = "";
                const shouldEnable = !!AppState.selectedWorkflow;
                DOM.runSyncBtn.disabled = !shouldEnable;
                DOM.runAsyncBtn.disabled = !shouldEnable;
            }
            this.warningShown = false;
        }
    },

    assertHasBalance(balancecost) {
        if (AppState.hasBalance >= balancecost) {
            return true;
        }

        Utils.showToast("余额不足，请先充值后再使用", "error");
        this.highlightWarning();
        return false;
    },

    highlightWarning() {
        if (!DOM.balanceWarning) return;
        DOM.balanceWarning.classList.remove("shake");
        // 触发重绘以重新应用动画
        void DOM.balanceWarning.offsetWidth;
        DOM.balanceWarning.classList.add("shake");
        setTimeout(() => {
            if (DOM.balanceWarning) {
                DOM.balanceWarning.classList.remove("shake");
            }
        }, 600);
    },
};

// 初始化应用
document.addEventListener('DOMContentLoaded', async () => {
    // 初始化时显示检查状态
    Utils.updateApiStatus('checking', '检查中...');

    // 首先检查 URL 中的网关配置
    let gatewayUrl = null;
    let gatewayKey = null;
    let balanceParamDetected = false;

    const updateBalanceFromParam = (value) => {
        if (value === null) return;
        AppState.hasBalance = value;
        balanceParamDetected = true;
    };

    const applySettingsPayload = (settings) => {
        if (!settings || typeof settings !== "object") return;
        if (settings.key) {
            gatewayKey = settings.key;
        }
        if (settings.url) {
            gatewayUrl = settings.url;
        }
    };

    const parseSettingsString = (raw) => {
        const decoded = decodeURIComponent(raw);
        return JSON.parse(decoded);
    };


    // 支持两种格式：
    // 1. 哈希路由格式: #/?settings={"key":"xxx","url":"xxx"}
    // 2. 查询参数格式: ?gateway_url=xxx&gateway_key=xxx

    // 尝试从哈希路由解析
    if (window.location.hash) {
        try {
            const hash = window.location.hash.substring(1); // 移除 #
            const hashQuery = hash.includes("?") ? hash.split("?")[1] : hash;
            const hashParams = new URLSearchParams(hashQuery || "");

            updateBalanceFromParam(hashParams.get("hasBalance"));
            AppState.uuid = hashParams.get("uuid");
            const settingsStr = hashParams.get("settings");

            if (settingsStr) {
                console.log('🔧 检测到哈希路由中的 settings 参数');
                const settings = parseSettingsString(settingsStr);
                //gatewayKey = settings.key;
                //gatewayUrl = settings.url;
                applySettingsPayload(settings);

                if (gatewayKey) {
                    console.log(
                        `🔑 使用哈希配置，Key前缀: ${Utils.getKeyPreview(gatewayKey)}`,
                    );
                }
            }
        } catch (error) {
            console.warn('⚠️ 解析哈希路由 settings 失败:', error);
            Utils.showToast("配置参数解析失败，请登录后重试", "error");
        }
    }

    const urlParams = new URLSearchParams(window.location.search);

    if (!balanceParamDetected) {
        updateBalanceFromParam(urlParams.get("hasBalance"));
    }

    if (!gatewayUrl || !gatewayKey) {
        const settingsStr = urlParams.get("settings");
        if (settingsStr) {
            try {
                const settings = parseSettingsString(settingsStr);
                applySettingsPayload(settings);

                if (gatewayKey) {
                    console.log(
                        `🔑 使用查询参数配置，Key前缀: ${Utils.getKeyPreview(gatewayKey)}`,
                    );
                }
            } catch (error) {
                console.warn("⚠️ 解析查询参数 settings 失败:", error);
                Utils.showToast("配置参数解析失败，请登录后重试", "error");
            }
        }

    }

    // 如果哈希路由中没有，尝试从查询参数解析（兼容旧格式）
    if (!gatewayUrl || !gatewayKey) {
        gatewayUrl = gatewayUrl || urlParams.get("gateway_url");
        gatewayKey = gatewayKey || urlParams.get("gateway_key");
    }

    if (!gatewayUrl || !gatewayKey) {
        console.warn("⚠️ 未检测到完整的网关配置，将回退到默认配置或提示登录重试");
        Utils.updateApiStatus('warning', '未配置网关');
        Utils.showToast("未检测到网关配置，请登录后重试", "info");
    }

    BalanceGuard.updateState(AppState.hasBalance);

    // 初始化历史记录（如果有API密钥的话）
    if (gatewayKey) {
        try {
            console.log('📥 初始化时加载执行历史...');
            const response = await fetch('/api/user/history?limit=100', {
                method: 'GET',
                headers: {
                    'X-API-Key': AppState.uuid,
                }
            });

            if (response.ok) {
                const result = await response.json();
                if (result.success && result.executions) {
                    // 转换服务端格式到客户端格式
                    AppState.executionHistory = result.executions.map(record =>
                        HistoryManager.convertFromServerFormat(record)
                    );
                    console.log(`✅ 初始化时已加载 ${AppState.executionHistory.length} 条执行记录`);
                    // 智能查询待查询的历史记录
                    HistoryManager.smartQueryPendingRecords();

                    // 备份到本地存储
                    HistoryManager.saveToStorage();
                }
            }
        } catch (error) {
            console.error('❌ 初始化时加载执行历史失败:', error);
            // 回退到本地存储
            HistoryManager.loadFromStorage();
        }
    } else {
        // 没有API密钥时从本地存储加载
        HistoryManager.loadFromStorage();
    }

    if (gatewayUrl && gatewayKey) {
        console.log('🔧 检测到 URL 参数中的网关配置');
        try {
            const response = await fetch('/api/config/gateway', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    url: gatewayUrl,
                    key: gatewayKey
                })
            });


            const result = await response.json();
            if (result.success) {
                console.log('✅ 网关配置已设置:', result.config.url);
                Utils.updateApiStatus('production', '网关已连接');
                Utils.showToast(`已连接到网关: ${result.config.url}`, 'success');
            } else {
                console.error('❌ 网关配置设置失败:', result.error);
                Utils.updateApiStatus('error', '网关连接失败');
                Utils.showToast('网关配置失败: ' + result.error, 'error');
            }
        } catch (error) {
            console.error('❌ 设置网关配置失败:', error);
            Utils.updateApiStatus('error', '网关配置失败');
            Utils.showToast('网关配置失败: ' + error.message, 'error');
        }
    }

    // 检查配置状态
    try {
        const configStatus = await API.checkConfigStatus();
        console.log('📋 配置状态:', configStatus);

        if (!configStatus.configured) {
            Utils.updateApiStatus('test', '测试模式');
            Utils.showToast('当前运行在测试模式，使用模拟API调用', 'info');
        } else {
            Utils.showToast('已连接到Coze API', 'success');
        }

        // 存储配置状态
        AppState.apiMode = configStatus.mode;
        AppState.cozeConfigured = configStatus.configured;
    } catch (error) {
        console.error('检查配置状态失败:', error);
        Utils.updateApiStatus('error', '连接失败');
        AppState.apiMode = 'test';
        AppState.cozeConfigured = false;
    }

    // 绑定导航事件
    DOM.navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            PageManager.switchPage(item.dataset.page);
        });
    });

    // 绑定模态框事件
    DOM.modalClose.addEventListener('click', () => {
        WorkflowStore.hideWorkflowModal();
    });

    DOM.modalCancel.addEventListener('click', () => {
        WorkflowStore.hideWorkflowModal();
    });

    DOM.workflowModal.addEventListener('click', (e) => {
        if (e.target === DOM.workflowModal) {
            WorkflowStore.hideWorkflowModal();
        }
    });

    // 绑定执行按钮事件
    DOM.runSyncBtn.addEventListener('click', () => {
        WorkflowRunner.runSync();
    });

    DOM.runAsyncBtn.addEventListener('click', () => {
        WorkflowRunner.runAsync();
    });

    // 初始化执行按钮文本
    WorkflowRunner.updateExecutionButtonText('执行工作流');

    // 绑定取消执行按钮事件
    const cancelBtn = document.getElementById('cancel-execution-btn');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            WorkflowRunner.cancelExecution();
        });
    }

    // 绑定历史管理事件
    DOM.refreshHistoryBtn.addEventListener('click', async () => {
        Utils.showLoading();
        await HistoryManager.loadFromServer();
        HistoryManager.render();
        HistoryManager.updateStats();
        Utils.hideLoading();
        Utils.showToast('历史记录已刷新', 'success');
    });

    DOM.clearHistoryBtn.addEventListener('click', async () => {
        await HistoryManager.clearAll();
    });

    // 绑定历史详情模态框事件
    const historyModalClose = document.getElementById('history-modal-close');
    const historyDetailModal = document.getElementById('history-detail-modal');

    if (historyModalClose) {
        historyModalClose.addEventListener('click', () => {
            HistoryManager.hideDetailModal();
        });
    }

    if (historyDetailModal) {
        historyDetailModal.addEventListener('click', (e) => {
            if (e.target === historyDetailModal) {
                HistoryManager.hideDetailModal();
            }
        });
    }

    // 初始化定制工作流管理器
    CustomWorkflowManager.init();

    // 初始化默认页面
    PageManager.switchPage('store');
});

// 全局错误处理
window.addEventListener('error', (e) => {
    console.error('全局错误:', e.error);
    Utils.showToast('发生未知错误，请刷新页面重试', 'error');
});

window.addEventListener('unhandledrejection', (e) => {
    console.error('未处理的Promise拒绝:', e.reason);
    Utils.showToast('网络请求失败，请检查网络连接', 'error');
});

// ==================== 基于时间的进度条管理器 ====================
const TimeBasedProgress = {
    progressFill: null,
    progressText: null,
    progressDiv: null,
    startTime: null,
    duration: 0,
    timer: null,
    isRunning: false,

    // 初始化
    init() {
        this.progressFill = document.getElementById('progress-fill');
        this.progressText = document.getElementById('progress-text');
        this.progressDiv = document.getElementById('execution-progress');
        console.log('📊 基于时间的进度条管理器已初始化');
    },

    // 启动进度条
    start(durationMinutes) {
        if (!durationMinutes || durationMinutes <= 0) {
            console.warn('⚠️ 无效的时长，使用默认5分钟');
            durationMinutes = 5;
        }

        this.duration = durationMinutes * 60 * 1000; // 转换为毫秒
        this.startTime = Date.now();
        this.isRunning = true;

        // 显示进度条
        if (this.progressDiv) {
            this.progressDiv.style.display = 'block';
        }

        this.update();
        console.log(`📊 进度条启动，预计 ${durationMinutes} 分钟`);
    },

    // 更新进度
    update() {
        if (!this.isRunning) return;

        const elapsed = Date.now() - this.startTime;
        const progress = Math.min((elapsed / this.duration) * 100, 98); // 最大98%，等待完成信号

        // 更新进度条
        if (this.progressFill) {
            this.progressFill.style.width = `${progress}%`;
        }

        // 更新文本显示
        if (this.progressText) {
            const minutes = Math.floor(elapsed / 60000);
            const seconds = Math.floor((elapsed % 60000) / 1000);
            this.progressText.textContent = `${Math.floor(progress)}% (${minutes}:${seconds.toString().padStart(2, '0')})`;
        }

        // 如果还没到98%，继续更新
        if (progress < 98) {
            this.timer = setTimeout(() => this.update(), 1000);
        }
    },

    // 完成进度条（跳到100%）
    complete() {
        this.isRunning = false;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }

        if (this.progressFill) {
            this.progressFill.style.width = '100%';
        }

        if (this.progressText) {
            this.progressText.textContent = '100% - 完成';
        }

        console.log('✅ 进度条完成');
    },

    // 停止进度条
    stop() {
        this.isRunning = false;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        console.log('⏹️ 进度条停止');
    },

    // 重置进度条
    reset() {
        this.stop();
        if (this.progressFill) this.progressFill.style.width = '0%';
        if (this.progressText) this.progressText.textContent = '0%';
        this.startTime = null;
        this.duration = 0;
    }
};

// 页面加载完成后初始化进度条管理器
document.addEventListener('DOMContentLoaded', () => {
    TimeBasedProgress.init();
});

// 导出到全局，方便调试和其他地方使用
window.TimeBasedProgress = TimeBasedProgress;

// 定制工作流管理器
const CustomWorkflowManager = {
    uploadedFiles: [],

    // 初始化
    init() {
        this.bindEvents();
    },

    // 绑定事件
    bindEvents() {
        // 悬浮按钮点击
        DOM.floatingCustomBtn.addEventListener('click', () => {
            this.showModal();
        });

        // 关闭按钮
        DOM.customModalClose.addEventListener('click', () => {
            this.hideModal();
        });

        DOM.customCancelBtn.addEventListener('click', () => {
            this.hideModal();
        });

        // 点击模态框背景关闭
        DOM.customWorkflowModal.addEventListener('click', (e) => {
            if (e.target === DOM.customWorkflowModal) {
                this.hideModal();
            }
        });

        // 文件上传
        this.bindFileUpload();

        // 价格选项
        this.bindPriceOptions();

        // 表单提交
        DOM.customSubmitBtn.addEventListener('click', (e) => {
            e.preventDefault();
            this.submitForm();
        });

        // ESC键关闭
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !DOM.customWorkflowModal.classList.contains('hidden')) {
                this.hideModal();
            }
        });
    },

    // 显示弹窗
    showModal() {
        DOM.customWorkflowModal.style.display = 'flex';
        document.body.style.overflow = 'hidden';

        // 重置表单
        this.resetForm();

        // 触发背景和内容动画
        setTimeout(() => {
            DOM.customWorkflowModal.classList.add('show');
            const modalContent = DOM.customWorkflowModal.querySelector('.custom-modal-content');
            modalContent.classList.add('show');
        }, 10);
    },

    // 隐藏弹窗
    hideModal() {
        const modalContent = DOM.customWorkflowModal.querySelector('.custom-modal-content');
        modalContent.classList.remove('show');
        DOM.customWorkflowModal.classList.remove('show');

        // 等待动画完成后隐藏弹窗
        setTimeout(() => {
            DOM.customWorkflowModal.style.display = 'none';
            document.body.style.overflow = '';
        }, 400);
    },

    // 重置表单
    resetForm() {
        DOM.customWorkflowForm.reset();
        this.uploadedFiles = [];
        this.updateUploadedFiles();

        // 清除价格选择
        document.querySelectorAll('.price-option').forEach(option => {
            option.classList.remove('selected');
        });
        document.getElementById('selected-price').value = '';
    },

    // 绑定文件上传
    bindFileUpload() {
        const uploadArea = document.getElementById('screenshot-upload');
        const fileInput = document.getElementById('screenshot-file');

        // 点击上传区域
        uploadArea.addEventListener('click', () => {
            fileInput.click();
        });

        // 文件选择
        fileInput.addEventListener('change', (e) => {
            this.handleFiles(e.target.files);
        });

        // 拖拽上传
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('drag-over');
        });

        uploadArea.addEventListener('dragleave', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('drag-over');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('drag-over');
            this.handleFiles(e.dataTransfer.files);
        });
    },

    // 处理文件
    handleFiles(files) {
        Array.from(files).forEach(file => {
            if (file.type.startsWith('image/')) {
                if (file.size <= 10 * 1024 * 1024) { // 10MB限制
                    this.uploadedFiles.push({
                        file: file,
                        name: file.name,
                        size: this.formatFileSize(file.size),
                        id: Utils.generateId()
                    });
                } else {
                    Utils.showToast('文件大小不能超过10MB', 'error');
                }
            } else {
                Utils.showToast('只支持图片格式', 'error');
            }
        });

        this.updateUploadedFiles();
    },

    // 更新已上传文件显示
    updateUploadedFiles() {
        const container = document.getElementById('uploaded-screenshots');

        if (this.uploadedFiles.length === 0) {
            container.innerHTML = '';
            return;
        }

        container.innerHTML = this.uploadedFiles.map(fileInfo => `
            <div class="uploaded-file" data-id="${fileInfo.id}">
                <i class="fas fa-image"></i>
                <div class="file-info">
                    <div class="file-name">${fileInfo.name}</div>
                    <div class="file-size">${fileInfo.size}</div>
                </div>
                <button class="remove-file" onclick="CustomWorkflowManager.removeFile('${fileInfo.id}')">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');
    },

    // 移除文件
    removeFile(fileId) {
        this.uploadedFiles = this.uploadedFiles.filter(f => f.id !== fileId);
        this.updateUploadedFiles();
    },

    // 格式化文件大小
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },

    // 绑定价格选项
    bindPriceOptions() {
        document.querySelectorAll('.price-option').forEach(option => {
            option.addEventListener('click', () => {
                // 清除其他选择
                document.querySelectorAll('.price-option').forEach(opt => {
                    opt.classList.remove('selected');
                });

                // 选中当前选项
                option.classList.add('selected');
                document.getElementById('selected-price').value = option.dataset.value;
            });
        });
    },

    // 验证表单
    validateForm() {
        const errors = [];

        // 联系方式
        const contactInfo = document.getElementById('contact-info').value.trim();
        if (!contactInfo) {
            errors.push('请填写联系方式');
        }

        // 视频链接
        const referenceVideo = document.getElementById('reference-video').value.trim();
        if (!referenceVideo) {
            errors.push('请填写对标效果视频链接');
        }

        // 截图
        if (this.uploadedFiles.length === 0) {
            errors.push('请上传对标效果视频截图');
        }

        // 价格区间
        const selectedPrice = document.getElementById('selected-price').value;
        if (!selectedPrice) {
            errors.push('请选择预算价格区间');
        }

        return {
            valid: errors.length === 0,
            errors: errors
        };
    },

    // 收集表单数据
    collectFormData() {
        return {
            contactType: document.getElementById('contact-type').value,
            contactInfo: document.getElementById('contact-info').value.trim(),
            referenceVideo: document.getElementById('reference-video').value.trim(),
            priceRange: document.getElementById('selected-price').value,
            requirementDescription: document.getElementById('requirement-description').value.trim(),
            screenshots: this.uploadedFiles,
            submitTime: new Date().toISOString(),
            userUuid: AppState.uuid
        };
    },

    // 提交表单
    async submitForm() {
        const validation = this.validateForm();

        if (!validation.valid) {
            Utils.showToast(validation.errors.join('，'), 'error');
            return;
        }

        try {
            DOM.customSubmitBtn.disabled = true;
            DOM.customSubmitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 提交中...';

            const formData = this.collectFormData();

            // 上传截图文件
            const uploadedScreenshots = [];
            for (const fileInfo of this.uploadedFiles) {
                try {
                    const uploadResult = await API.uploadFile(fileInfo.file, 'image');
                    if (uploadResult.success) {
                        uploadedScreenshots.push({
                            originalName: fileInfo.name,
                            url: uploadResult.url,
                            size: fileInfo.size
                        });
                    }
                } catch (error) {
                    console.error('上传截图失败:', error);
                    Utils.showToast('截图上传失败，请重试', 'error');
                    return;
                }
            }

            // 提交定制需求
            const submitData = {
                ...formData,
                screenshots: uploadedScreenshots
            };

            const response = await fetch('/api/custom-workflow/submit', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-API-Key': AppState.uuid
                },
                body: JSON.stringify(submitData)
            });

            const result = await response.json();

            if (result.success) {
                Utils.showToast('定制需求提交成功！我们会在24小时内联系您', 'success');
                this.hideModal();
            } else {
                throw new Error(result.error || '提交失败');
            }

        } catch (error) {
            console.error('提交定制需求失败:', error);
            Utils.showToast('提交失败：' + error.message, 'error');
        } finally {
            DOM.customSubmitBtn.disabled = false;
            DOM.customSubmitBtn.innerHTML = '提交需求';
        }
    }
};// 批量查询按钮事件绑定
document.addEventListener('DOMContentLoaded', () => {
    const batchQueryBtn = document.getElementById('batch-query-btn');
    if (batchQueryBtn) {
        batchQueryBtn.addEventListener('click', async () => {
            const stats = HistoryManager.getPendingQueryStats();

            if (!stats) {
                Utils.showToast('没有需要查询的历史记录', 'info');
                return;
            }

            const statusText = Object.entries(stats.statusCounts)
                .map(([status, count]) => `${HistoryManager.getStatusDescription(status)} ${count}个`)
                .join('，');

            const confirmMessage = `发现 ${stats.total} 个待查询记录（${statusText}），是否开始批量查询？`;

            if (confirm(confirmMessage)) {
                Utils.showLoading();
                batchQueryBtn.disabled = true;
                batchQueryBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 查询中...';

                try {
                    await HistoryManager.batchQueryStatus(stats.records);
                } finally {
                    batchQueryBtn.disabled = false;
                    batchQueryBtn.innerHTML = '<i class="fas fa-search"></i> 批量查询';
                    Utils.hideLoading();
                }
            }
        });
    }
});
// 全局测试函
// 全局测试函数
window.testCategories = async () => {
    return await CategoryManager.testCategoryExtraction();
};

// 全局重新生成分类按钮函数
window.regenerateCategories = async () => {
    await CategoryManager.generateCategoryButtons();
    console.log('分类按钮已重新生成');
};

// 全局测试分页按钮函数
window.testPaginationButtons = () => {
    console.log('=== 分页按钮测试 ===');
    console.log('firstPageBtn:', DOM.firstPageBtn);
    console.log('prevPageBtn:', DOM.prevPageBtn);
    console.log('nextPageBtn:', DOM.nextPageBtn);
    console.log('lastPageBtn:', DOM.lastPageBtn);
    console.log('当前页:', AppState.pagination.currentPage);
    console.log('总页数:', AppState.pagination.totalPages);
    console.log('=== 测试完成 ===');
};