// 管理后台JavaScript

// 认证管理
const AdminAuth = {
    // 获取存储的令牌
    getToken() {
        return localStorage.getItem('admin_token');
    },

    // 获取令牌过期时间
    getTokenExpires() {
        const expires = localStorage.getItem('admin_expires');
        return expires ? parseInt(expires) : 0;
    },

    // 检查令牌是否有效
    isTokenValid() {
        const token = this.getToken();
        const expires = this.getTokenExpires();
        return token && Date.now() < expires;
    },

    // 清理认证信息
    clearAuth() {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_expires');
    },

    // 重定向到登录页面
    redirectToLogin() {
        window.location.href = 'admin-login.html';
    },

    // 验证会话
    async verifySession() {
        const token = this.getToken();
        if (!token) {
            this.redirectToLogin();
            return false;
        }

        try {
            const response = await fetch('/api/admin/verify', {
                headers: {
                    'X-Admin-Token': token
                }
            });

            const data = await response.json();

            if (!data.success) {
                this.clearAuth();
                this.redirectToLogin();
                return false;
            }

            // 更新过期时间
            if (data.session && data.session.expiresAt) {
                localStorage.setItem('admin_expires', data.session.expiresAt);
            }

            return true;
        } catch (error) {
            console.error('验证会话失败:', error);
            this.clearAuth();
            this.redirectToLogin();
            return false;
        }
    },

    // 登出
    async logout() {
        const token = this.getToken();

        try {
            await fetch('/api/admin/logout', {
                method: 'POST',
                headers: {
                    'X-Admin-Token': token
                }
            });
        } catch (error) {
            console.error('登出请求失败:', error);
        }

        this.clearAuth();
        this.redirectToLogin();
    }
};

// 全局状态管理
const AdminState = {
    workflows: [],
    categories: [],
    currentPage: 'workflows',
    selectedWorkflows: new Set(),
    editingWorkflow: null,
    pagination: {
        currentPage: 1,
        pageSize: 10,
        totalItems: 0,
        totalPages: 0
    },
    filters: {
        search: '',
        category: '',
        status: ''
    }
};

// DOM 元素引用
const AdminDOM = {
    // 导航
    navItems: document.querySelectorAll('.admin-nav-item'),
    pages: document.querySelectorAll('.admin-page'),

    // 工作流管理
    searchInput: document.getElementById('admin-search-input'),
    categoryFilter: document.getElementById('category-filter'),
    statusFilter: document.getElementById('status-filter'),
    workflowsTable: document.getElementById('workflows-table'),
    workflowsTableBody: document.getElementById('workflows-table-body'),
    selectAllCheckbox: document.getElementById('select-all-workflows'),

    // 批量操作
    batchActions: document.getElementById('batch-actions'),
    selectedCount: document.getElementById('selected-count'),
    batchEnableBtn: document.getElementById('batch-enable-btn'),
    batchDisableBtn: document.getElementById('batch-disable-btn'),
    batchDeleteBtn: document.getElementById('batch-delete-btn'),

    // 分页
    paginationInfo: document.getElementById('admin-pagination-info'),
    paginationPages: document.getElementById('admin-pagination-pages'),
    firstPageBtn: document.getElementById('admin-first-page'),
    prevPageBtn: document.getElementById('admin-prev-page'),
    nextPageBtn: document.getElementById('admin-next-page'),
    lastPageBtn: document.getElementById('admin-last-page'),

    // 模态框
    workflowModal: document.getElementById('workflow-modal'),
    modalTitle: document.getElementById('modal-title'),
    modalClose: document.getElementById('modal-close'),
    modalCancel: document.getElementById('modal-cancel'),
    modalSave: document.getElementById('modal-save'),
    workflowForm: document.getElementById('workflow-form'),

    // 表单字段
    workflowId: document.getElementById('workflow-id'),
    workflowName: document.getElementById('workflow-name'),
    workflowDescription: document.getElementById('workflow-description'),
    workflowIcon: document.getElementById('workflow-icon'),
    workflowCategory: document.getElementById('workflow-category'),
    workflowCoverVideo: document.getElementById('workflow-cover-video'),
    workflowCoverImage: document.getElementById('workflow-cover-image'),
    workflowOutputFormat: document.getElementById('workflow-output-format'),
    workflowDuration: document.getElementById('workflow-duration'),
    workflowBalanceCost: document.getElementById('workflow-balance-cost'),
    workflowStatus: document.getElementById('workflow-status'),
    inputsContainer: document.getElementById('inputs-container'),
    addInputBtn: document.getElementById('add-input-btn'),

    // 按钮
    addWorkflowBtn: document.getElementById('add-workflow-btn'),
    exportWorkflowsBtn: document.getElementById('export-workflows-btn'),
    importWorkflowsBtn: document.getElementById('import-workflows-btn'),

    // 确认模态框
    confirmModal: document.getElementById('confirm-modal'),
    confirmMessage: document.getElementById('confirm-message'),
    confirmCancel: document.getElementById('confirm-cancel'),
    confirmOk: document.getElementById('confirm-ok'),
    confirmModalClose: document.getElementById('confirm-modal-close'),

    // 统计
    totalWorkflows: document.getElementById('total-workflows'),
    totalCategories: document.getElementById('total-categories'),
    activeWorkflows: document.getElementById('active-workflows'),
    totalBalanceCost: document.getElementById('total-balance-cost'),
    categoryChart: document.getElementById('category-chart'),

    // 分类管理
    categoriesGrid: document.getElementById('categories-grid'),
    addCategoryBtn: document.getElementById('add-category-btn'),

    // 其他
    loading: document.getElementById('admin-loading'),
    toastContainer: document.getElementById('admin-toast-container'),
    logoutBtn: document.getElementById('logout-btn')
};

// 工具函数
const AdminUtils = {
    // 显示加载状态
    showLoading() {
        AdminDOM.loading.classList.remove('hidden');
    },

    // 隐藏加载状态
    hideLoading() {
        AdminDOM.loading.classList.add('hidden');
    },

    // 显示Toast通知
    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `admin-toast ${type}`;

        const icon = type === 'success' ? 'check-circle' :
            type === 'error' ? 'exclamation-circle' : 'info-circle';

        toast.innerHTML = `
            <i class="fas fa-${icon}"></i>
            <span>${message}</span>
        `;

        AdminDOM.toastContainer.appendChild(toast);

        // 3秒后自动移除
        setTimeout(() => {
            toast.remove();
        }, 3000);
    },

    // 格式化时间
    formatTime(timestamp) {
        return new Date(timestamp).toLocaleString('zh-CN');
    },

    // 生成唯一ID
    generateId() {
        return Date.now().toString();
    },

    // 显示确认对话框
    showConfirm(message, onConfirm) {
        AdminDOM.confirmMessage.textContent = message;
        AdminDOM.confirmModal.classList.add('show');

        const handleConfirm = () => {
            AdminDOM.confirmModal.classList.remove('show');
            AdminDOM.confirmOk.removeEventListener('click', handleConfirm);
            onConfirm();
        };

        AdminDOM.confirmOk.addEventListener('click', handleConfirm);
    },

    // 深拷贝对象
    deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    },

    // 防抖函数
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
};

// 带认证的API调用辅助函数
function makeAuthenticatedRequest(url, options = {}) {
    const token = AdminAuth.getToken();

    if (!token) {
        AdminAuth.redirectToLogin();
        return Promise.reject(new Error('未登录'));
    }

    const headers = {
        'X-Admin-Token': token,
        'Content-Type': 'application/json',
        ...options.headers
    };

    return fetch(url, {
        ...options,
        headers
    }).then(async response => {
        if (response.status === 401) {
            AdminAuth.clearAuth();
            AdminAuth.redirectToLogin();
            throw new Error('会话已过期');
        }
        return response;
    });
}

// API 调用
const AdminAPI = {
    // 获取工作流列表
    async getWorkflows() {
        try {
            // 从 workflows.js 文件读取工作流数据
            const response = await fetch('/workflows.js');
            const text = await response.text();

            // 解析工作流数据
            const workflowsMatch = text.match(/export const workflows = (\[[\s\S]*?\]);/);
            if (workflowsMatch) {
                // 使用 eval 解析数组（在生产环境中应该使用更安全的方法）
                const workflowsStr = workflowsMatch[1];
                const workflows = eval(workflowsStr);
                return workflows;
            }
            return [];
        } catch (error) {
            console.error('获取工作流列表失败:', error);
            AdminUtils.showToast('获取工作流列表失败', 'error');
            return [];
        }
    },

    // 获取分类列表
    async getCategories() {
        try {
            // 从 workflows.js 文件读取分类数据
            const response = await fetch('/workflows.js');
            const text = await response.text();

            // 解析分类数据
            const categoriesMatch = text.match(/export const categories = (\[[\s\S]*?\]);/);
            if (categoriesMatch) {
                // 使用 eval 解析数组（在生产环境中应该使用更安全的方法）
                const categoriesStr = categoriesMatch[1];
                const categories = eval(categoriesStr);
                return categories;
            }
            return [];
        } catch (error) {
            console.error('获取分类列表失败:', error);
            AdminUtils.showToast('获取分类列表失败', 'error');
            return [];
        }
    },

    // 保存工作流到文件
    async saveWorkflows(workflows) {
        try {
            AdminUtils.showLoading();

            // 构建新的 workflows.js 内容
            const workflowsContent = this.generateWorkflowsFileContent(workflows);

            const response = await makeAuthenticatedRequest('/api/admin/save-workflows', {
                method: 'POST',
                body: JSON.stringify({ content: workflowsContent })
            });

            const result = await response.json();

            if (result.success) {
                AdminUtils.showToast('工作流保存成功', 'success');
                return true;
            } else {
                throw new Error(result.error || '保存失败');
            }
        } catch (error) {
            console.error('保存工作流失败:', error);
            AdminUtils.showToast('保存工作流失败: ' + error.message, 'error');
            return false;
        } finally {
            AdminUtils.hideLoading();
        }
    },

    // 生成 workflows.js 文件内容
    generateWorkflowsFileContent(workflows) {
        // 从工作流中提取所有分类，并生成分类定义
        const categoryStats = {};
        workflows.forEach(workflow => {
            const category = workflow.category || '未分类';
            if (!categoryStats[category]) {
                categoryStats[category] = 0;
            }
            categoryStats[category]++;
        });

        // 生成分类数组，包含动态提取的分类
        const categories = [
            { id: 'all', name: '全部', icon: '📋' }
        ];

        // 为每个分类添加合适的图标
        const categoryIcons = {
            '文案策划': '🎨',
            '电商内容': '✍️', 
            '品宣制作': '📊',
            '自媒体运营': '🎬',
            '功能': '⚙️',
            '娱乐': '🎮',
            '测试': '🧪',
            '其他': '📁',
            '未分类': '❓'
        };

        Object.keys(categoryStats).sort().forEach(category => {
            categories.push({
                id: category,
                name: category,
                icon: categoryIcons[category] || '📁'
            });
        });

        const header = `import config from './config.js';

// 获取服务器基础URL
const SERVER_BASE_URL = "https://coze.lsaigc.com";

// 工作流分类
export const categories = `;

        const middle = `;


// 工作流配置管理
export const workflows = `;

        const footer = `;

// 获取所有工作流
export function getAllWorkflows() {
    return workflows;
}

// 根据ID获取工作流
export function getWorkflowById(id) {
    return workflows.find(workflow => workflow.id === id);
}

// 根据分类获取工作流
export function getWorkflowsByCategory(category) {
    if (category === 'all') return workflows;
    return workflows.filter(workflow => workflow.category === category);
}

// 获取所有分类
export function getAllCategories() {
    const categories = [...new Set(workflows.map(workflow => workflow.category))];
    return categories.sort();
}`;

        // 格式化分类数据
        const categoriesStr = JSON.stringify(categories, null, 2)
            .replace(/"([^"]+)":/g, '$1:') // 移除属性名的引号
            .replace(/"/g, "'"); // 将双引号替换为单引号

        // 格式化工作流数据
        const workflowsStr = JSON.stringify(workflows, null, 2)
            .replace(/"([^"]+)":/g, '$1:') // 移除属性名的引号
            .replace(/"/g, "'"); // 将双引号替换为单引号

        return header + categoriesStr + middle + workflowsStr + footer;
    },

    // 导出工作流数据
    exportWorkflows(workflows) {
        const dataStr = JSON.stringify(workflows, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });

        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = `workflows_export_${new Date().toISOString().split('T')[0]}.json`;
        link.click();

        AdminUtils.showToast('工作流数据已导出', 'success');
    },

    // 导入工作流数据
    importWorkflows(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const workflows = JSON.parse(e.target.result);
                    if (Array.isArray(workflows)) {
                        resolve(workflows);
                    } else {
                        reject(new Error('无效的工作流数据格式'));
                    }
                } catch (error) {
                    reject(new Error('解析JSON文件失败'));
                }
            };
            reader.onerror = () => reject(new Error('读取文件失败'));
            reader.readAsText(file);
        });
    }
};

// 页面管理
const AdminPageManager = {
    // 切换页面
    switchPage(pageId) {
        // 更新导航状态
        AdminDOM.navItems.forEach(item => {
            item.classList.remove('active');
            if (item.dataset.page === pageId) {
                item.classList.add('active');
            }
        });

        // 更新页面显示
        AdminDOM.pages.forEach(page => {
            page.classList.remove('active');
            if (page.id === `${pageId}-page`) {
                page.classList.add('active');
            }
        });

        AdminState.currentPage = pageId;

        // 页面特定的初始化 - 只在首次访问或需要刷新数据时初始化
        if (pageId === 'workflows') {
            WorkflowManager.init();
        } else if (pageId === 'categories') {
            CategoryManager.init();
        } else if (pageId === 'statistics') {
            StatisticsManager.init();
        } else if (pageId === 'users') {
            UserHistoryManager.init();
        }
    }
};

// 工作流管理
const WorkflowManager = {
    // 初始化
    async init() {
        await this.loadWorkflows();
        this.bindEvents();
        this.render();
    },

    // 加载工作流数据
    async loadWorkflows() {
        AdminState.workflows = await AdminAPI.getWorkflows();
        // 同时加载分类数据
        const categoriesFromFile = await AdminAPI.getCategories();
        if (categoriesFromFile && categoriesFromFile.length > 0) {
            // 如果文件中有分类定义，使用文件中的分类
            AdminState.categories = categoriesFromFile.filter(cat => cat.id !== 'all').map(cat => cat.name || cat.id);
        } else {
            // 否则从工作流中提取分类
            this.updateCategories();
        }
        this.updateCategories(); // 确保分类选项是最新的
    },

    // 更新分类选项
    updateCategories() {
        const categories = [...new Set(AdminState.workflows.map(w => w.category))].sort();
        AdminState.categories = categories;

        // 更新分类筛选器
        const currentFilterValue = AdminDOM.categoryFilter.value;
        AdminDOM.categoryFilter.innerHTML = '<option value="">全部分类</option>';
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            if (category === currentFilterValue) {
                option.selected = true;
            }
            AdminDOM.categoryFilter.appendChild(option);
        });

        // 更新表单中的分类datalist（保持当前输入值）
        const currentFormValue = AdminDOM.workflowCategory.value;
        const categoryDatalist = document.getElementById('category-datalist');
        categoryDatalist.innerHTML = '';
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            categoryDatalist.appendChild(option);
        });
    },

    // 绑定事件
    bindEvents() {
        // 搜索
        AdminDOM.searchInput.addEventListener('input', (e) => {
            AdminState.filters.search = e.target.value;
            AdminState.pagination.currentPage = 1;
            this.render();
        });

        // 分类筛选
        AdminDOM.categoryFilter.addEventListener('change', (e) => {
            AdminState.filters.category = e.target.value;
            AdminState.pagination.currentPage = 1;
            this.render();
        });

        // 状态筛选
        AdminDOM.statusFilter.addEventListener('change', (e) => {
            AdminState.filters.status = e.target.value;
            AdminState.pagination.currentPage = 1;
            this.render();
        });

        // 全选
        AdminDOM.selectAllCheckbox.addEventListener('change', (e) => {
            const checkboxes = AdminDOM.workflowsTableBody.querySelectorAll('input[type="checkbox"]');
            checkboxes.forEach(checkbox => {
                checkbox.checked = e.target.checked;
                const workflowId = checkbox.dataset.workflowId;
                if (e.target.checked) {
                    AdminState.selectedWorkflows.add(workflowId);
                } else {
                    AdminState.selectedWorkflows.delete(workflowId);
                }
            });
            this.updateBatchActions();
        });

        // 新增工作流
        AdminDOM.addWorkflowBtn.addEventListener('click', () => {
            this.showWorkflowModal();
        });

        // 导出工作流
        AdminDOM.exportWorkflowsBtn.addEventListener('click', () => {
            AdminAPI.exportWorkflows(AdminState.workflows);
        });

        // 导入工作流
        AdminDOM.importWorkflowsBtn.addEventListener('click', () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json';
            input.onchange = async (e) => {
                const file = e.target.files[0];
                if (file) {
                    try {
                        const workflows = await AdminAPI.importWorkflows(file);
                        AdminUtils.showConfirm(
                            `确定要导入 ${workflows.length} 个工作流吗？这将覆盖现有数据。`,
                            async () => {
                                AdminState.workflows = workflows;
                                await AdminAPI.saveWorkflows(workflows);
                                this.updateCategories();
                                this.render();
                                AdminUtils.showToast('工作流导入成功', 'success');
                            }
                        );
                    } catch (error) {
                        AdminUtils.showToast('导入失败: ' + error.message, 'error');
                    }
                }
            };
            input.click();
        });

        // 批量操作
        AdminDOM.batchEnableBtn.addEventListener('click', () => {
            this.batchUpdateStatus('active');
        });

        AdminDOM.batchDisableBtn.addEventListener('click', () => {
            this.batchUpdateStatus('inactive');
        });

        AdminDOM.batchDeleteBtn.addEventListener('click', () => {
            AdminUtils.showConfirm(
                `确定要删除选中的 ${AdminState.selectedWorkflows.size} 个工作流吗？`,
                () => this.batchDelete()
            );
        });

        // 模态框事件
        AdminDOM.modalClose.addEventListener('click', () => {
            this.hideWorkflowModal();
        });

        AdminDOM.modalCancel.addEventListener('click', () => {
            this.hideWorkflowModal();
        });

        AdminDOM.modalSave.addEventListener('click', () => {
            this.saveWorkflow();
        });

        // 确认模态框事件
        AdminDOM.confirmCancel.addEventListener('click', () => {
            AdminDOM.confirmModal.classList.remove('show');
        });

        AdminDOM.confirmModalClose.addEventListener('click', () => {
            AdminDOM.confirmModal.classList.remove('show');
        });

        // 添加输入参数
        AdminDOM.addInputBtn.addEventListener('click', () => {
            this.addInputParameter();
        });

        // 分页事件
        AdminDOM.firstPageBtn.addEventListener('click', () => {
            AdminState.pagination.currentPage = 1;
            this.render();
        });

        AdminDOM.prevPageBtn.addEventListener('click', () => {
            if (AdminState.pagination.currentPage > 1) {
                AdminState.pagination.currentPage--;
                this.render();
            }
        });

        AdminDOM.nextPageBtn.addEventListener('click', () => {
            if (AdminState.pagination.currentPage < AdminState.pagination.totalPages) {
                AdminState.pagination.currentPage++;
                this.render();
            }
        });

        AdminDOM.lastPageBtn.addEventListener('click', () => {
            AdminState.pagination.currentPage = AdminState.pagination.totalPages;
            this.render();
        });
    },

    // 渲染工作流列表
    render() {
        const filteredWorkflows = this.getFilteredWorkflows();

        // 更新分页信息
        AdminState.pagination.totalItems = filteredWorkflows.length;
        AdminState.pagination.totalPages = Math.ceil(filteredWorkflows.length / AdminState.pagination.pageSize);

        // 获取当前页数据
        const startIndex = (AdminState.pagination.currentPage - 1) * AdminState.pagination.pageSize;
        const endIndex = startIndex + AdminState.pagination.pageSize;
        const currentPageWorkflows = filteredWorkflows.slice(startIndex, endIndex);

        // 渲染表格
        this.renderTable(currentPageWorkflows);

        // 渲染分页
        this.renderPagination();

        // 更新批量操作
        this.updateBatchActions();
    },

    // 获取筛选后的工作流
    getFilteredWorkflows() {
        let filtered = AdminState.workflows;

        // 搜索筛选
        if (AdminState.filters.search) {
            const search = AdminState.filters.search.toLowerCase();
            filtered = filtered.filter(workflow =>
                workflow.name.toLowerCase().includes(search) ||
                workflow.id.toLowerCase().includes(search) ||
                workflow.description.toLowerCase().includes(search)
            );
        }

        // 分类筛选
        if (AdminState.filters.category) {
            filtered = filtered.filter(workflow => workflow.category === AdminState.filters.category);
        }

        // 状态筛选
        if (AdminState.filters.status) {
            filtered = filtered.filter(workflow => {
                const status = workflow.status || 'active';
                return status === AdminState.filters.status;
            });
        }

        return filtered;
    },

    // 渲染表格
    renderTable(workflows) {
        AdminDOM.workflowsTableBody.innerHTML = '';

        workflows.forEach(workflow => {
            const row = document.createElement('tr');
            const status = workflow.status || 'active';

            row.innerHTML = `
                <td>
                    <input type="checkbox" data-workflow-id="${workflow.id}" 
                           ${AdminState.selectedWorkflows.has(workflow.id) ? 'checked' : ''}>
                </td>
                <td>${workflow.id}</td>
                <td>${workflow.name}</td>
                <td>${workflow.category}</td>
                <td class="workflow-icon">${workflow.icon}</td>
                <td>${workflow.duration}</td>
                <td>${workflow.balanceCost}</td>
                <td>
                    <span class="status-badge ${status}">
                        ${status === 'active' ? '启用' : '禁用'}
                    </span>
                </td>
                <td>
                    <div class="action-buttons">
                        <button class="action-btn edit" onclick="WorkflowManager.editWorkflow('${workflow.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="action-btn delete" onclick="WorkflowManager.deleteWorkflow('${workflow.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            `;

            AdminDOM.workflowsTableBody.appendChild(row);

            // 绑定复选框事件
            const checkbox = row.querySelector('input[type="checkbox"]');
            checkbox.addEventListener('change', (e) => {
                if (e.target.checked) {
                    AdminState.selectedWorkflows.add(workflow.id);
                } else {
                    AdminState.selectedWorkflows.delete(workflow.id);
                }
                this.updateBatchActions();
            });
        });
    },

    // 渲染分页
    renderPagination() {
        const { currentPage, totalPages, totalItems, pageSize } = AdminState.pagination;

        // 更新分页信息
        const startItem = (currentPage - 1) * pageSize + 1;
        const endItem = Math.min(currentPage * pageSize, totalItems);
        AdminDOM.paginationInfo.textContent = `显示 ${startItem}-${endItem} / 共 ${totalItems} 个工作流`;

        // 更新按钮状态
        AdminDOM.firstPageBtn.disabled = currentPage === 1;
        AdminDOM.prevPageBtn.disabled = currentPage === 1;
        AdminDOM.nextPageBtn.disabled = currentPage === totalPages;
        AdminDOM.lastPageBtn.disabled = currentPage === totalPages;

        // 渲染页码
        AdminDOM.paginationPages.innerHTML = '';
        const maxVisiblePages = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

        if (endPage - startPage + 1 < maxVisiblePages) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            const pageBtn = document.createElement('button');
            pageBtn.className = `page-btn ${i === currentPage ? 'active' : ''}`;
            pageBtn.textContent = i;
            pageBtn.addEventListener('click', () => {
                AdminState.pagination.currentPage = i;
                this.render();
            });
            AdminDOM.paginationPages.appendChild(pageBtn);
        }
    },

    // 更新批量操作显示
    updateBatchActions() {
        const selectedCount = AdminState.selectedWorkflows.size;
        AdminDOM.selectedCount.textContent = selectedCount;
        AdminDOM.batchActions.style.display = selectedCount > 0 ? 'flex' : 'none';

        // 更新全选状态
        const totalCheckboxes = AdminDOM.workflowsTableBody.querySelectorAll('input[type="checkbox"]').length;
        const checkedCheckboxes = AdminDOM.workflowsTableBody.querySelectorAll('input[type="checkbox"]:checked').length;

        AdminDOM.selectAllCheckbox.checked = totalCheckboxes > 0 && checkedCheckboxes === totalCheckboxes;
        AdminDOM.selectAllCheckbox.indeterminate = checkedCheckboxes > 0 && checkedCheckboxes < totalCheckboxes;
    },

    // 显示工作流模态框
    showWorkflowModal(workflow = null) {
        AdminState.editingWorkflow = workflow;

        if (workflow) {
            AdminDOM.modalTitle.textContent = '编辑工作流';
            this.fillWorkflowForm(workflow);
        } else {
            AdminDOM.modalTitle.textContent = '新增工作流';
            this.resetWorkflowForm();
        }

        AdminDOM.workflowModal.classList.add('show');
    },

    // 隐藏工作流模态框
    hideWorkflowModal() {
        AdminDOM.workflowModal.classList.remove('show');
        AdminState.editingWorkflow = null;
    },

    // 填充工作流表单
    fillWorkflowForm(workflow) {
        AdminDOM.workflowId.value = workflow.id;
        AdminDOM.workflowName.value = workflow.name;
        AdminDOM.workflowDescription.value = workflow.description;
        AdminDOM.workflowIcon.value = workflow.icon;
        AdminDOM.workflowCategory.value = workflow.category;
        AdminDOM.workflowCoverVideo.value = workflow.coverVideo || '';
        AdminDOM.workflowCoverImage.value = workflow.coverImage || '';
        AdminDOM.workflowOutputFormat.value = workflow.outputFormat;
        AdminDOM.workflowDuration.value = workflow.duration;
        AdminDOM.workflowBalanceCost.value = workflow.balanceCost;
        AdminDOM.workflowStatus.value = workflow.status || 'active';

        // 填充输入参数
        this.renderInputParameters(workflow.inputs || []);
    },

    // 重置工作流表单
    resetWorkflowForm() {
        AdminDOM.workflowForm.reset();
        AdminDOM.workflowId.value = AdminUtils.generateId();
        AdminDOM.workflowStatus.value = 'active';
        this.renderInputParameters([]);
    },

    // 渲染输入参数
    renderInputParameters(inputs) {
        AdminDOM.inputsContainer.innerHTML = '';

        inputs.forEach((input, index) => {
            this.addInputParameter(input, index);
        });

        if (inputs.length === 0) {
            AdminDOM.inputsContainer.innerHTML = '<p style="text-align: center; color: #6b7280; padding: 20px;">暂无输入参数</p>';
        }
    },

    // 添加输入参数
    addInputParameter(inputData = null, index = null) {
        if (AdminDOM.inputsContainer.querySelector('p')) {
            AdminDOM.inputsContainer.innerHTML = '';
        }

        const inputIndex = index !== null ? index : AdminDOM.inputsContainer.children.length;
        const input = inputData || {
            key: '',
            type: 'text',
            label: '',
            placeholder: '',
            required: false,
            defaultValue: '',
            options: []
        };

        const inputItem = document.createElement('div');
        inputItem.className = 'input-item';
        inputItem.innerHTML = `
            <div class="input-header">
                <span class="input-title">参数 ${inputIndex + 1}</span>
                <button type="button" class="remove-input-btn" onclick="this.parentElement.parentElement.remove()">
                    <i class="fas fa-times"></i>
                    删除
                </button>
            </div>
            <div class="input-fields">
                <div class="input-field">
                    <label>参数键名</label>
                    <input type="text" name="input-key-${inputIndex}" value="${input.key}" placeholder="key">
                </div>
                <div class="input-field">
                    <label>参数类型</label>
                    <select name="input-type-${inputIndex}">
                        <option value="text" ${input.type === 'text' ? 'selected' : ''}>文本</option>
                        <option value="textarea" ${input.type === 'textarea' ? 'selected' : ''}>多行文本</option>
                        <option value="number" ${input.type === 'number' ? 'selected' : ''}>数字</option>
                        <option value="option" ${input.type === 'option' ? 'selected' : ''}>选项</option>
                        <option value="image" ${input.type === 'image' ? 'selected' : ''}>图片</option>
                        <option value="file" ${input.type === 'file' ? 'selected' : ''}>文件</option>
                    </select>
                </div>
                <div class="input-field">
                    <label>显示标签</label>
                    <input type="text" name="input-label-${inputIndex}" value="${input.label}" placeholder="标签">
                </div>
                <div class="input-field">
                    <label>占位符</label>
                    <input type="text" name="input-placeholder-${inputIndex}" value="${input.placeholder}" placeholder="占位符">
                </div>
                <div class="input-field">
                    <label>是否必填</label>
                    <select name="input-required-${inputIndex}">
                        <option value="false" ${!input.required ? 'selected' : ''}>否</option>
                        <option value="true" ${input.required ? 'selected' : ''}>是</option>
                    </select>
                </div>
                <div class="input-field">
                    <label>默认值</label>
                    <input type="text" name="input-default-${inputIndex}" value="${input.defaultValue}" placeholder="默认值">
                </div>
            </div>
            ${input.type === 'option' ? `
                <div class="input-field" style="grid-column: 1 / -1; margin-top: 12px;">
                    <label>选项配置 (JSON格式)</label>
                    <textarea name="input-options-${inputIndex}" rows="3" placeholder='[{"value": "option1", "label": "选项1"}]'>${JSON.stringify(input.options || [], null, 2)}</textarea>
                </div>
            ` : ''}
        `;

        AdminDOM.inputsContainer.appendChild(inputItem);

        // 绑定类型变化事件
        const typeSelect = inputItem.querySelector(`select[name="input-type-${inputIndex}"]`);
        typeSelect.addEventListener('change', (e) => {
            const optionsField = inputItem.querySelector(`textarea[name="input-options-${inputIndex}"]`);
            if (optionsField) {
                optionsField.parentElement.remove();
            }

            if (e.target.value === 'option') {
                const optionsDiv = document.createElement('div');
                optionsDiv.className = 'input-field';
                optionsDiv.style.gridColumn = '1 / -1';
                optionsDiv.style.marginTop = '12px';
                optionsDiv.innerHTML = `
                    <label>选项配置 (JSON格式)</label>
                    <textarea name="input-options-${inputIndex}" rows="3" placeholder='[{"value": "option1", "label": "选项1"}]'>[]</textarea>
                `;
                inputItem.querySelector('.input-fields').appendChild(optionsDiv);
            }
        });
    },

    // 保存工作流
    async saveWorkflow() {
        const formData = new FormData(AdminDOM.workflowForm);

        try {
            // 构建工作流对象
            const workflow = {
                id: AdminDOM.workflowId.value,
                name: AdminDOM.workflowName.value,
                description: AdminDOM.workflowDescription.value,
                icon: AdminDOM.workflowIcon.value,
                category: AdminDOM.workflowCategory.value,
                coverVideo: AdminDOM.workflowCoverVideo.value,
                coverImage: AdminDOM.workflowCoverImage.value,
                outputFormat: AdminDOM.workflowOutputFormat.value,
                duration: parseInt(AdminDOM.workflowDuration.value),
                balanceCost: parseInt(AdminDOM.workflowBalanceCost.value),
                status: AdminDOM.workflowStatus.value,
                inputs: this.collectInputParameters()
            };

            // 验证必填字段
            if (!workflow.id || !workflow.name || !workflow.description || !workflow.category) {
                AdminUtils.showToast('请填写所有必填字段', 'error');
                return;
            }

            // 检查ID是否重复
            const existingWorkflow = AdminState.workflows.find(w => w.id === workflow.id);
            if (existingWorkflow && (!AdminState.editingWorkflow || AdminState.editingWorkflow.id !== workflow.id)) {
                AdminUtils.showToast('工作流ID已存在', 'error');
                return;
            }

            // 更新或添加工作流
            if (AdminState.editingWorkflow) {
                const index = AdminState.workflows.findIndex(w => w.id === AdminState.editingWorkflow.id);
                AdminState.workflows[index] = workflow;
            } else {
                AdminState.workflows.push(workflow);
            }

            // 先更新分类（在保存之前，确保新分类被识别）
            this.updateCategories();

            // 保存到文件
            const success = await AdminAPI.saveWorkflows(AdminState.workflows);
            if (success) {
                this.hideWorkflowModal();
                this.render();
                AdminUtils.showToast(AdminState.editingWorkflow ? '工作流更新成功' : '工作流创建成功', 'success');
            }

        } catch (error) {
            console.error('保存工作流失败:', error);
            AdminUtils.showToast('保存工作流失败: ' + error.message, 'error');
        }
    },

    // 收集输入参数
    collectInputParameters() {
        const inputs = [];
        const inputItems = AdminDOM.inputsContainer.querySelectorAll('.input-item');

        inputItems.forEach((item, index) => {
            const key = item.querySelector(`input[name="input-key-${index}"]`).value;
            const type = item.querySelector(`select[name="input-type-${index}"]`).value;
            const label = item.querySelector(`input[name="input-label-${index}"]`).value;
            const placeholder = item.querySelector(`input[name="input-placeholder-${index}"]`).value;
            const required = item.querySelector(`select[name="input-required-${index}"]`).value === 'true';
            const defaultValue = item.querySelector(`input[name="input-default-${index}"]`).value;

            const input = {
                key,
                type,
                label,
                placeholder,
                required,
                defaultValue
            };

            // 如果是选项类型，添加选项配置
            if (type === 'option') {
                const optionsTextarea = item.querySelector(`textarea[name="input-options-${index}"]`);
                if (optionsTextarea) {
                    try {
                        input.options = JSON.parse(optionsTextarea.value || '[]');
                    } catch (error) {
                        input.options = [];
                    }
                }
            }

            inputs.push(input);
        });

        return inputs;
    },

    // 编辑工作流
    editWorkflow(workflowId) {
        const workflow = AdminState.workflows.find(w => w.id === workflowId);
        if (workflow) {
            this.showWorkflowModal(workflow);
        }
    },

    // 删除工作流
    deleteWorkflow(workflowId) {
        const workflow = AdminState.workflows.find(w => w.id === workflowId);
        if (workflow) {
            AdminUtils.showConfirm(
                `确定要删除工作流 "${workflow.name}" 吗？`,
                async () => {
                    AdminState.workflows = AdminState.workflows.filter(w => w.id !== workflowId);
                    const success = await AdminAPI.saveWorkflows(AdminState.workflows);
                    if (success) {
                        this.updateCategories();
                        this.render();
                        AdminUtils.showToast('工作流删除成功', 'success');
                    }
                }
            );
        }
    },

    // 批量更新状态
    async batchUpdateStatus(status) {
        const selectedIds = Array.from(AdminState.selectedWorkflows);
        selectedIds.forEach(id => {
            const workflow = AdminState.workflows.find(w => w.id === id);
            if (workflow) {
                workflow.status = status;
            }
        });

        const success = await AdminAPI.saveWorkflows(AdminState.workflows);
        if (success) {
            AdminState.selectedWorkflows.clear();
            this.render();
            AdminUtils.showToast(`批量${status === 'active' ? '启用' : '禁用'}成功`, 'success');
        }
    },

    // 批量删除
    async batchDelete() {
        const selectedIds = Array.from(AdminState.selectedWorkflows);
        AdminState.workflows = AdminState.workflows.filter(w => !selectedIds.includes(w.id));

        const success = await AdminAPI.saveWorkflows(AdminState.workflows);
        if (success) {
            AdminState.selectedWorkflows.clear();
            this.updateCategories();
            this.render();
            AdminUtils.showToast('批量删除成功', 'success');
        }
    }
};

// 分类管理
const CategoryManager = {
    editingCategory: null,
    eventsbound: false, // 添加标志位防止重复绑定事件

    async init() {
        if (!this.eventsbound) {
            this.bindEvents();
            this.eventsbound = true;
        }
        this.render();
        this.updateCategoriesHeader();
    },

    bindEvents() {
        // 新增分类按钮 - 移除现有监听器后再添加新的
        if (AdminDOM.addCategoryBtn) {
            // 克隆节点来移除所有事件监听器
            const newBtn = AdminDOM.addCategoryBtn.cloneNode(true);
            AdminDOM.addCategoryBtn.parentNode.replaceChild(newBtn, AdminDOM.addCategoryBtn);
            AdminDOM.addCategoryBtn = newBtn;
            
            AdminDOM.addCategoryBtn.addEventListener('click', () => {
                this.showCategoryModal();
            });
        }
    },

    render() {
        const categoryStats = this.getCategoryStats();
        
        // 清除现有内容
        AdminDOM.categoriesGrid.innerHTML = '';
        
        // 移除现有的统计图表
        const existingChart = document.querySelector('.category-stats-chart');
        if (existingChart) {
            existingChart.remove();
        }

        if (Object.keys(categoryStats).length === 0) {
            AdminDOM.categoriesGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-tags"></i>
                    <p>暂无分类</p>
                    <p>添加工作流后会自动生成分类</p>
                </div>
            `;
            return;
        }

        // 添加分类统计图表
        this.renderCategoryStatsChart(categoryStats);

        Object.entries(categoryStats).forEach(([category, count]) => {
            const card = document.createElement('div');
            card.className = 'category-card';
            card.innerHTML = `
                <div class="category-header">
                    <div class="category-info">
                        <span class="category-name">${category}</span>
                        <span class="category-count">${count} 个工作流</span>
                    </div>
                    <div class="category-icon">
                        <i class="fas fa-tag"></i>
                    </div>
                </div>
                <div class="category-actions">
                    <button class="btn-secondary btn-small" onclick="CategoryManager.viewCategoryWorkflows('${category.replace(/'/g, "\\'")}')">
                        <i class="fas fa-eye"></i>
                        查看
                    </button>
                    <button class="btn-secondary btn-small" onclick="CategoryManager.editCategory('${category.replace(/'/g, "\\'")}')">
                        <i class="fas fa-edit"></i>
                        重命名
                    </button>
                    ${count > 0 ? `
                    <button class="btn-warning btn-small" onclick="CategoryManager.showMergeModal('${category.replace(/'/g, "\\'")}')">
                        <i class="fas fa-code-branch"></i>
                        合并
                    </button>
                    ` : ''}
                    <button class="btn-danger btn-small" onclick="CategoryManager.deleteCategory('${category.replace(/'/g, "\\'")}')">
                        <i class="fas fa-trash"></i>
                        删除
                    </button>
                </div>
            `;
            AdminDOM.categoriesGrid.appendChild(card);
        });
    },

    getCategoryStats() {
        const stats = {};
        AdminState.workflows.forEach(workflow => {
            const category = workflow.category || '未分类';
            stats[category] = (stats[category] || 0) + 1;
        });
        return stats;
    },

    // 显示分类模态框
    showCategoryModal(category = null) {
        // 先检查并移除已存在的模态框
        const existingModal = document.getElementById('category-modal');
        if (existingModal) {
            document.body.removeChild(existingModal);
        }
        
        this.editingCategory = category;
        
        // 创建模态框
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.id = 'category-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${category ? '编辑分类' : '新增分类'}</h3>
                    <button class="modal-close" onclick="CategoryManager.hideCategoryModal()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="category-form">
                        <div class="form-group">
                            <label class="form-label required">分类名称</label>
                            <input type="text" id="category-name-input" class="form-input" 
                                   placeholder="请输入分类名称" value="${category || ''}" required>
                        </div>
                        ${category ? `
                        <div class="form-group">
                            <label class="form-label">影响范围</label>
                            <p class="form-help">
                                重命名分类将影响 ${this.getCategoryStats()[category] || 0} 个工作流
                            </p>
                        </div>
                        ` : ''}
                    </form>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="CategoryManager.hideCategoryModal()">取消</button>
                    <button class="btn-primary" onclick="CategoryManager.saveCategory()">
                        ${category ? '保存' : '创建'}
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        
        // 聚焦输入框
        setTimeout(() => {
            const input = document.getElementById('category-name-input');
            if (input) {
                input.focus();
                if (category) {
                    input.select();
                }
            }
        }, 100);

        // ESC键关闭 - 确保移除之前的监听器
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                this.hideCategoryModal();
                document.removeEventListener('keydown', handleEsc);
            }
        };
        document.addEventListener('keydown', handleEsc);

        // 回车键保存
        const handleEnter = (e) => {
            if (e.key === 'Enter' && e.target.id === 'category-name-input') {
                e.preventDefault();
                this.saveCategory();
            }
        };
        document.addEventListener('keydown', handleEnter);
        
        // 存储事件处理器引用以便清理
        modal._escHandler = handleEsc;
        modal._enterHandler = handleEnter;
    },

    // 隐藏分类模态框
    hideCategoryModal() {
        const modal = document.getElementById('category-modal');
        if (modal) {
            // 清理事件监听器
            if (modal._escHandler) {
                document.removeEventListener('keydown', modal._escHandler);
            }
            if (modal._enterHandler) {
                document.removeEventListener('keydown', modal._enterHandler);
            }
            
            document.body.removeChild(modal);
        }
        this.editingCategory = null;
    },

    // 保存分类
    async saveCategory() {
        const input = document.getElementById('category-name-input');
        const newCategoryName = input.value.trim();

        if (!newCategoryName) {
            AdminUtils.showToast('请输入分类名称', 'error');
            input.focus();
            return;
        }

        // 检查分类名称是否已存在
        const existingCategories = Object.keys(this.getCategoryStats());
        if (newCategoryName !== this.editingCategory && existingCategories.includes(newCategoryName)) {
            AdminUtils.showToast('分类名称已存在', 'error');
            input.focus();
            input.select();
            return;
        }

        try {
            if (this.editingCategory) {
                // 编辑现有分类
                await this.renameCategoryInWorkflows(this.editingCategory, newCategoryName);
                AdminUtils.showToast('分类重命名成功', 'success');
            } else {
                // 新增分类（创建一个空分类的占位符）
                AdminUtils.showToast('分类创建成功，可在工作流中使用', 'success');
            }

            this.hideCategoryModal();
            this.render();
            WorkflowManager.updateCategories(); // 更新工作流管理中的分类选项
        } catch (error) {
            console.error('保存分类失败:', error);
            AdminUtils.showToast('保存分类失败: ' + error.message, 'error');
        }
    },

    // 编辑分类
    editCategory(category) {
        this.showCategoryModal(category);
    },

    // 删除分类
    deleteCategory(category) {
        const stats = this.getCategoryStats();
        const workflowCount = stats[category] || 0;

        let message = `确定要删除分类"${category}"吗？`;
        if (workflowCount > 0) {
            message += `\n\n此操作将影响 ${workflowCount} 个工作流，这些工作流的分类将被设置为"未分类"。`;
        }

        AdminUtils.showConfirm(message, async () => {
            try {
                await this.deleteCategoryFromWorkflows(category);
                AdminUtils.showToast('分类删除成功', 'success');
                this.render();
                WorkflowManager.updateCategories();
            } catch (error) {
                console.error('删除分类失败:', error);
                AdminUtils.showToast('删除分类失败: ' + error.message, 'error');
            }
        });
    },

    // 在工作流中重命名分类
    async renameCategoryInWorkflows(oldCategory, newCategory) {
        let hasChanges = false;
        
        AdminState.workflows.forEach(workflow => {
            if (workflow.category === oldCategory) {
                workflow.category = newCategory;
                hasChanges = true;
            }
        });

        if (hasChanges) {
            const success = await AdminAPI.saveWorkflows(AdminState.workflows);
            if (!success) {
                throw new Error('保存工作流文件失败');
            }
        }
    },

    // 从工作流中删除分类
    async deleteCategoryFromWorkflows(category) {
        let hasChanges = false;
        
        AdminState.workflows.forEach(workflow => {
            if (workflow.category === category) {
                workflow.category = '未分类';
                hasChanges = true;
            }
        });

        if (hasChanges) {
            const success = await AdminAPI.saveWorkflows(AdminState.workflows);
            if (!success) {
                throw new Error('保存工作流文件失败');
            }
        }
    },

    // 获取所有分类列表
    getAllCategories() {
        return Object.keys(this.getCategoryStats()).sort();
    },

    // 检查分类是否存在
    categoryExists(categoryName) {
        return this.getAllCategories().includes(categoryName);
    },

    // 更新分类页面头部信息
    updateCategoriesHeader() {
        const stats = this.getCategoryStats();
        const totalCategories = Object.keys(stats).length;
        const totalWorkflows = Object.values(stats).reduce((sum, count) => sum + count, 0);
        
        // 查找或创建统计信息显示区域
        const header = document.querySelector('.categories-header');
        let statsDiv = header.querySelector('.categories-stats');
        
        if (!statsDiv) {
            statsDiv = document.createElement('div');
            statsDiv.className = 'categories-stats';
            header.insertBefore(statsDiv, header.querySelector('#add-category-btn'));
        }
        
        statsDiv.innerHTML = `
            <span class="stat-item">
                <i class="fas fa-tags"></i>
                ${totalCategories} 个分类
            </span>
            <span class="stat-item">
                <i class="fas fa-cog"></i>
                ${totalWorkflows} 个工作流
            </span>
            <button class="btn-secondary btn-small" onclick="CategoryManager.exportCategoryStats()">
                <i class="fas fa-download"></i>
                导出统计
            </button>
        `;
    },

    // 批量操作：合并分类
    async mergeCategories(sourceCategory, targetCategory) {
        if (sourceCategory === targetCategory) {
            throw new Error('源分类和目标分类不能相同');
        }

        let hasChanges = false;
        AdminState.workflows.forEach(workflow => {
            if (workflow.category === sourceCategory) {
                workflow.category = targetCategory;
                hasChanges = true;
            }
        });

        if (hasChanges) {
            const success = await AdminAPI.saveWorkflows(AdminState.workflows);
            if (!success) {
                throw new Error('保存工作流文件失败');
            }
        }

        return hasChanges;
    },

    // 获取分类使用统计
    getCategoryUsageStats() {
        const stats = this.getCategoryStats();
        const total = Object.values(stats).reduce((sum, count) => sum + count, 0);
        
        return Object.entries(stats).map(([category, count]) => ({
            category,
            count,
            percentage: total > 0 ? Math.round((count / total) * 100) : 0
        })).sort((a, b) => b.count - a.count);
    },

    // 格式化执行时长
    formatDuration(ms) {
        if (!ms || ms < 0) return '-';
        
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

    // 获取状态文本
    getStatusText(status) {
        const statusMap = {
            'success': '成功',
            'error': '失败',
            'running': '执行中',
            'pending': '等待中',
            'cancelled': '已取消',
            'timeout': '超时',
            'unknown': '未知'
        };
        return statusMap[status] || status;
    },

    // 查看分类下的工作流
    viewCategoryWorkflows(category) {
        // 切换到工作流页面并筛选该分类
        AdminPageManager.switchPage('workflows');
        
        // 设置分类筛选器
        setTimeout(() => {
            const categoryFilter = document.getElementById('category-filter');
            if (categoryFilter) {
                categoryFilter.value = category;
                // 触发筛选事件
                const event = new Event('change');
                categoryFilter.dispatchEvent(event);
            }
        }, 100);
        
        AdminUtils.showToast(`已切换到工作流页面，筛选分类：${category}`, 'success');
    },

    // 显示合并分类模态框
    showMergeModal(sourceCategory) {
        const allCategories = this.getAllCategories().filter(cat => cat !== sourceCategory);
        
        if (allCategories.length === 0) {
            AdminUtils.showToast('没有其他分类可以合并', 'warning');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.id = 'merge-category-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>合并分类</h3>
                    <button class="modal-close" onclick="CategoryManager.hideMergeModal()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="merge-info">
                        <p>将分类 <strong>"${sourceCategory}"</strong> 合并到：</p>
                    </div>
                    <div class="form-group">
                        <label class="form-label required">目标分类</label>
                        <select id="target-category-select" class="form-select" required>
                            <option value="">请选择目标分类</option>
                            ${allCategories.map(cat => `
                                <option value="${cat}">${cat} (${this.getCategoryStats()[cat]} 个工作流)</option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <div class="merge-preview" id="merge-preview" style="display: none;">
                            <h4>合并预览</h4>
                            <p>合并后，<span id="source-count"></span> 个工作流将从 "${sourceCategory}" 移动到目标分类。</p>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="CategoryManager.hideMergeModal()">取消</button>
                    <button class="btn-warning" onclick="CategoryManager.executeMerge('${sourceCategory.replace(/'/g, "\\'")}')">
                        <i class="fas fa-code-branch"></i>
                        确认合并
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 绑定目标分类选择事件
        const targetSelect = document.getElementById('target-category-select');
        const preview = document.getElementById('merge-preview');
        const sourceCount = document.getElementById('source-count');
        
        targetSelect.addEventListener('change', () => {
            if (targetSelect.value) {
                const stats = this.getCategoryStats();
                sourceCount.textContent = stats[sourceCategory] || 0;
                preview.style.display = 'block';
            } else {
                preview.style.display = 'none';
            }
        });
    },

    // 隐藏合并模态框
    hideMergeModal() {
        const modal = document.getElementById('merge-category-modal');
        if (modal) {
            document.body.removeChild(modal);
        }
    },

    // 执行分类合并
    async executeMerge(sourceCategory) {
        const targetSelect = document.getElementById('target-category-select');
        const targetCategory = targetSelect.value;

        if (!targetCategory) {
            AdminUtils.showToast('请选择目标分类', 'error');
            return;
        }

        try {
            const hasChanges = await this.mergeCategories(sourceCategory, targetCategory);
            
            if (hasChanges) {
                AdminUtils.showToast(`分类合并成功：${sourceCategory} → ${targetCategory}`, 'success');
                this.hideMergeModal();
                this.render();
                WorkflowManager.updateCategories();
            } else {
                AdminUtils.showToast('没有工作流需要合并', 'info');
            }
        } catch (error) {
            console.error('合并分类失败:', error);
            AdminUtils.showToast('合并分类失败: ' + error.message, 'error');
        }
    },

    // 渲染分类统计图表
    renderCategoryStatsChart(categoryStats) {
        const usageStats = this.getCategoryUsageStats();
        const maxCount = Math.max(...Object.values(categoryStats));

        // 在网格前添加统计图表
        const chartContainer = document.createElement('div');
        chartContainer.className = 'category-stats-chart';
        chartContainer.innerHTML = `
            <h3>分类分布统计</h3>
            <div class="stats-bars">
                ${usageStats.map(stat => `
                    <div class="stats-bar-item">
                        <div class="stats-bar-info">
                            <span class="stats-category">${stat.category}</span>
                            <span class="stats-count">${stat.count} (${stat.percentage}%)</span>
                        </div>
                        <div class="stats-bar-container">
                            <div class="stats-bar" style="width: ${(stat.count / maxCount) * 100}%"></div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;

        AdminDOM.categoriesGrid.parentNode.insertBefore(chartContainer, AdminDOM.categoriesGrid);
    },

    // 导出分类统计
    exportCategoryStats() {
        const stats = this.getCategoryUsageStats();
        const totalWorkflows = stats.reduce((sum, stat) => sum + stat.count, 0);
        
        const csvContent = [
            ['分类名称', '工作流数量', '占比(%)'],
            ...stats.map(stat => [stat.category, stat.count, stat.percentage]),
            ['总计', totalWorkflows, '100']
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `分类统计_${new Date().toISOString().split('T')[0]}.csv`;
        link.click();
        
        AdminUtils.showToast('分类统计已导出', 'success');
    },

    // 格式化执行时长
    formatDuration(ms) {
        if (!ms || ms < 0) return '-';
        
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

    // 获取状态文本
    getStatusText(status) {
        const statusMap = {
            'success': '成功',
            'error': '失败',
            'running': '执行中',
            'pending': '等待中',
            'cancelled': '已取消',
            'timeout': '超时',
            'unknown': '未知'
        };
        return statusMap[status] || status;
    }
};

// 统计分析
const StatisticsManager = {
    async init() {
        this.updateStatistics();
        this.renderCategoryChart();
    },

    updateStatistics() {
        const totalWorkflows = AdminState.workflows.length;
        const activeWorkflows = AdminState.workflows.filter(w => (w.status || 'active') === 'active').length;
        const totalCategories = new Set(AdminState.workflows.map(w => w.category)).size;
        const totalBalanceCost = AdminState.workflows.reduce((sum, w) => sum + (w.balanceCost || 0), 0);

        AdminDOM.totalWorkflows.textContent = totalWorkflows;
        AdminDOM.activeWorkflows.textContent = activeWorkflows;
        AdminDOM.totalCategories.textContent = totalCategories;
        AdminDOM.totalBalanceCost.textContent = totalBalanceCost;
    },

    renderCategoryChart() {
        const categoryStats = CategoryManager.getCategoryStats();
        const maxCount = Math.max(...Object.values(categoryStats));

        AdminDOM.categoryChart.innerHTML = '';

        Object.entries(categoryStats).forEach(([category, count]) => {
            const item = document.createElement('div');
            item.className = 'chart-item';

            const percentage = (count / maxCount) * 100;

            item.innerHTML = `
                <div class="chart-bar" style="height: ${Math.max(percentage, 10)}%;">
                    <div class="chart-value">${count}</div>
                </div>
                <div class="chart-label">${category}</div>
            `;

            AdminDOM.categoryChart.appendChild(item);
        });
    }
};

// 用户历史管理
const UserHistoryManager = {
    currentUser: null,
    pagination: {
        currentPage: 1,
        pageSize: 10,
        totalItems: 0,
        totalPages: 0
    },
    modalPagination: {
        currentPage: 1,
        pageSize: 20,
        totalItems: 0,
        totalPages: 0
    },
    filters: {
        search: '',
        status: '',
        sortBy: 'lastActivity',
        sortOrder: 'desc'
    },
    modalFilters: {
        workflowId: '',
        status: '',
        dateFrom: '',
        dateTo: ''
    },

    async init() {
        await this.loadUserStats();
        await this.loadUsersList();
        this.bindEvents();
    },

    bindEvents() {
        // 搜索和筛选
        const userSearch = document.getElementById('user-search');
        const userStatusFilter = document.getElementById('user-status-filter');
        const userSort = document.getElementById('user-sort');

        if (userSearch) {
            userSearch.addEventListener('input', AdminUtils.debounce(() => {
                this.filters.search = userSearch.value;
                this.pagination.currentPage = 1;
                this.loadUsersList();
            }, 300));
        }

        if (userStatusFilter) {
            userStatusFilter.addEventListener('change', () => {
                this.filters.status = userStatusFilter.value;
                this.pagination.currentPage = 1;
                this.loadUsersList();
            });
        }

        if (userSort) {
            userSort.addEventListener('change', () => {
                this.filters.sortBy = userSort.value;
                this.pagination.currentPage = 1;
                this.loadUsersList();
            });
        }

        // 刷新按钮
        const refreshBtn = document.getElementById('refresh-users-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => {
                this.loadUserStats();
                this.loadUsersList();
            });
        }

        // 导出按钮
        const exportBtn = document.getElementById('export-users-btn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.exportUsersStats();
            });
        }

        // 模态框事件
        this.bindModalEvents();

        // 分页事件
        this.bindPaginationEvents();
    },

    bindModalEvents() {
        const modal = document.getElementById('user-history-modal');
        const closeBtn = document.getElementById('user-history-modal-close');
        const closeBtnFooter = document.getElementById('user-history-modal-close-btn');
        const exportBtn = document.getElementById('export-user-history-btn');
        const applyFiltersBtn = document.getElementById('modal-apply-filters');

        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                modal.classList.remove('show');
            });
        }

        if (closeBtnFooter) {
            closeBtnFooter.addEventListener('click', () => {
                modal.classList.remove('show');
            });
        }

        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.exportUserHistory();
            });
        }

        if (applyFiltersBtn) {
            applyFiltersBtn.addEventListener('click', () => {
                this.applyModalFilters();
            });
        }
    },

    bindPaginationEvents() {
        // 主列表分页
        const firstPageBtn = document.getElementById('users-first-page');
        const prevPageBtn = document.getElementById('users-prev-page');
        const nextPageBtn = document.getElementById('users-next-page');
        const lastPageBtn = document.getElementById('users-last-page');

        if (firstPageBtn) {
            firstPageBtn.addEventListener('click', () => {
                this.pagination.currentPage = 1;
                this.loadUsersList();
            });
        }

        if (prevPageBtn) {
            prevPageBtn.addEventListener('click', () => {
                if (this.pagination.currentPage > 1) {
                    this.pagination.currentPage--;
                    this.loadUsersList();
                }
            });
        }

        if (nextPageBtn) {
            nextPageBtn.addEventListener('click', () => {
                if (this.pagination.currentPage < this.pagination.totalPages) {
                    this.pagination.currentPage++;
                    this.loadUsersList();
                }
            });
        }

        if (lastPageBtn) {
            lastPageBtn.addEventListener('click', () => {
                this.pagination.currentPage = this.pagination.totalPages;
                this.loadUsersList();
            });
        }

        // 模态框分页
        this.bindModalPaginationEvents();
    },

    bindModalPaginationEvents() {
        const modalFirstBtn = document.getElementById('modal-first-page');
        const modalPrevBtn = document.getElementById('modal-prev-page');
        const modalNextBtn = document.getElementById('modal-next-page');
        const modalLastBtn = document.getElementById('modal-last-page');

        if (modalFirstBtn) {
            modalFirstBtn.addEventListener('click', () => {
                this.modalPagination.currentPage = 1;
                this.loadUserHistory();
            });
        }

        if (modalPrevBtn) {
            modalPrevBtn.addEventListener('click', () => {
                if (this.modalPagination.currentPage > 1) {
                    this.modalPagination.currentPage--;
                    this.loadUserHistory();
                }
            });
        }

        if (modalNextBtn) {
            modalNextBtn.addEventListener('click', () => {
                if (this.modalPagination.currentPage < this.modalPagination.totalPages) {
                    this.modalPagination.currentPage++;
                    this.loadUserHistory();
                }
            });
        }

        if (modalLastBtn) {
            modalLastBtn.addEventListener('click', () => {
                this.modalPagination.currentPage = this.modalPagination.totalPages;
                this.loadUserHistory();
            });
        }
    },

    async loadUserStats() {
        try {
            console.log('加载用户统计...');
            const response = await makeAuthenticatedRequest('/api/admin/users/stats');
            const data = await response.json();

            console.log('用户统计API响应:', data);

            if (data.success) {
                this.updateStatsDisplay(data.stats);
            } else {
                console.error('统计API返回错误:', data.error);
                AdminUtils.showToast('加载用户统计失败: ' + (data.error || '未知错误'), 'error');
            }
        } catch (error) {
            console.error('加载用户统计失败:', error);
            AdminUtils.showToast('加载用户统计失败: ' + error.message, 'error');
        }
    },

    updateStatsDisplay(stats) {
        const totalUsersEl = document.getElementById('total-users');
        const activeUsersEl = document.getElementById('active-users');
        const totalExecutionsEl = document.getElementById('total-user-executions');
        const todayExecutionsEl = document.getElementById('today-executions');

        if (totalUsersEl) totalUsersEl.textContent = stats.totalUsers || 0;
        if (activeUsersEl) activeUsersEl.textContent = stats.activeUsers || 0;
        if (totalExecutionsEl) totalExecutionsEl.textContent = stats.totalExecutions || 0;
        if (todayExecutionsEl) todayExecutionsEl.textContent = stats.todayExecutions || 0;
    },

    async loadUsersList() {
        try {
            AdminUtils.showLoading();

            const params = new URLSearchParams({
                page: this.pagination.currentPage,
                limit: this.pagination.pageSize,
                search: this.filters.search,
                status: this.filters.status,
                sortBy: this.filters.sortBy,
                sortOrder: this.filters.sortOrder
            });

            console.log('加载用户列表，参数:', params.toString());

            const response = await makeAuthenticatedRequest(`/api/admin/users/list?${params}`);
            const data = await response.json();

            console.log('用户列表API响应:', data);

            if (data.success) {
                this.renderUsersList(data.users);
                this.updatePagination(data.pagination);
            } else {
                console.error('API返回错误:', data.error);
                AdminUtils.showToast('加载用户列表失败: ' + (data.error || '未知错误'), 'error');
            }
        } catch (error) {
            console.error('加载用户列表失败:', error);
            AdminUtils.showToast('加载用户列表失败: ' + error.message, 'error');
        } finally {
            AdminUtils.hideLoading();
        }
    },

    renderUsersList(users) {
        const tbody = document.getElementById('users-table-body');
        const countInfo = document.getElementById('users-count-info');

        if (!tbody) {
            console.error('用户表格tbody元素未找到');
            return;
        }

        tbody.innerHTML = '';

        if (!users || users.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 40px; color: #6b7280;">
                        暂无用户数据
                    </td>
                </tr>
            `;
            if (countInfo) countInfo.textContent = '显示 0 个用户';
            return;
        }

        console.log('渲染用户列表:', users.length, '个用户');

        users.forEach((user, index) => {
            const row = document.createElement('tr');

            // 确保数据存在并提供默认值
            const userId = user.userId || user.userUuid || `用户${index + 1}`;
            const apiKey = user.apiKey || user.uuid || '未知';
            const successRate = user.successRate || 0;
            const successRateColor = successRate >= 80 ? '#10b981' : successRate >= 60 ? '#f59e0b' : '#ef4444';
            const totalExecutions = user.totalExecutions || 0;
            const status = user.status || (totalExecutions > 0 ? 'active' : 'inactive');

            row.innerHTML = `
                <td>
                    <span class="user-id-display" title="${userId}">
                        ${userId.length > 12 ? userId.substring(0, 12) + '...' : userId}
                    </span>
                </td>
                <td>
                    <span class="user-key-display" title="${apiKey}">
                        ${apiKey.length > 16 ? apiKey.substring(0, 16) + '...' : apiKey}
                    </span>
                </td>
                <td>${user.firstSeen ? new Date(user.firstSeen).toLocaleString('zh-CN') : '-'}</td>
                <td>${user.lastActivity ? new Date(user.lastActivity).toLocaleString('zh-CN') : '-'}</td>
                <td>
                    <span class="execution-count">${totalExecutions}</span>
                </td>
                <td>
                    <div class="success-rate">
                        <span>${successRate.toFixed(1)}%</span>
                        <div class="success-rate-bar">
                            <div class="success-rate-fill" style="width: ${successRate}%; background: ${successRateColor};"></div>
                        </div>
                    </div>
                </td>
                <td>
                    <span class="user-status ${status}">
                        ${status === 'active' ? '活跃' : '非活跃'}
                    </span>
                </td>
                <td>
                    <div class="action-buttons">
                        <button class="action-btn view" onclick="UserHistoryManager.viewUserHistory('${userId.replace(/'/g, "\\'")}', '${apiKey.replace(/'/g, "\\'")}')">
                            <i class="fas fa-eye"></i>
                            <span>查看历史</span>
                        </button>
                    </div>
                </td>
            `;

            tbody.appendChild(row);
        });

        if (countInfo) {
            countInfo.textContent = `显示 ${users.length} 个用户`;
        }
    },

    updatePagination(paginationData) {
        this.pagination = { ...this.pagination, ...paginationData };

        const paginationInfo = document.getElementById('users-pagination-info');
        const paginationPages = document.getElementById('users-pagination-pages');
        const firstBtn = document.getElementById('users-first-page');
        const prevBtn = document.getElementById('users-prev-page');
        const nextBtn = document.getElementById('users-next-page');
        const lastBtn = document.getElementById('users-last-page');

        if (paginationInfo) {
            const start = (this.pagination.currentPage - 1) * this.pagination.pageSize + 1;
            const end = Math.min(this.pagination.currentPage * this.pagination.pageSize, this.pagination.totalUsers);
            paginationInfo.textContent = `显示 ${start}-${end} / 共 ${this.pagination.totalUsers} 个用户`;
        }

        // 更新按钮状态
        if (firstBtn) firstBtn.disabled = this.pagination.currentPage === 1;
        if (prevBtn) prevBtn.disabled = this.pagination.currentPage === 1;
        if (nextBtn) nextBtn.disabled = this.pagination.currentPage === this.pagination.totalPages;
        if (lastBtn) lastBtn.disabled = this.pagination.currentPage === this.pagination.totalPages;

        // 渲染页码
        if (paginationPages) {
            paginationPages.innerHTML = '';
            const maxVisiblePages = 5;
            let startPage = Math.max(1, this.pagination.currentPage - Math.floor(maxVisiblePages / 2));
            let endPage = Math.min(this.pagination.totalPages, startPage + maxVisiblePages - 1);

            if (endPage - startPage + 1 < maxVisiblePages) {
                startPage = Math.max(1, endPage - maxVisiblePages + 1);
            }

            for (let i = startPage; i <= endPage; i++) {
                const pageBtn = document.createElement('button');
                pageBtn.className = `page-btn ${i === this.pagination.currentPage ? 'active' : ''}`;
                pageBtn.textContent = i;
                pageBtn.addEventListener('click', () => {
                    this.pagination.currentPage = i;
                    this.loadUsersList();
                });
                paginationPages.appendChild(pageBtn);
            }
        }
    },

    async viewUserHistory(userId, apiKey = null) {
        console.log('查看用户历史:', userId, apiKey);
        
        this.currentUser = userId;
        this.currentUserApiKey = apiKey;
        this.modalPagination.currentPage = 1;

        // 重置筛选条件
        this.modalFilters = {
            workflowId: '',
            status: '',
            dateFrom: '',
            dateTo: ''
        };

        // 显示模态框
        const modal = document.getElementById('user-history-modal');
        if (modal) {
            modal.classList.add('show');
        } else {
            console.error('用户历史模态框未找到');
            return;
        }

        // 加载用户信息和历史
        try {
            await this.loadUserInfo(userId);
            await this.loadUserHistory();
            await this.loadWorkflowOptions();
        } catch (error) {
            console.error('加载用户历史失败:', error);
            AdminUtils.showToast('加载用户历史失败: ' + error.message, 'error');
        }
    },

    async loadUserInfo(userId) {
        try {
            const response = await makeAuthenticatedRequest(`/api/admin/users/${userId}/info`);
            const data = await response.json();

            if (data.success) {
                this.updateUserInfoDisplay(data.stats);
            }
        } catch (error) {
            console.error('加载用户信息失败:', error);
            AdminUtils.showToast('加载用户信息失败', 'error');
        }
    },

    updateUserInfoDisplay(stats) {
        const elements = {
            'modal-user-id': this.currentUser.substring(0, 16) + '...',
            'modal-user-key': this.currentUser.substring(0, 20) + '...',
            'modal-first-seen': stats.firstExecution ? new Date(stats.firstExecution).toLocaleString('zh-CN') : '-',
            'modal-last-activity': stats.lastActivity ? new Date(stats.lastActivity).toLocaleString('zh-CN') : '-',
            'modal-total-executions': stats.totalExecutions || 0,
            'modal-success-rate': `${(stats.successRate || 0).toFixed(1)}%`
        };

        Object.entries(elements).forEach(([id, value]) => {
            const element = document.getElementById(id);
            if (element) element.textContent = value;
        });
    },

    async loadUserHistory() {
        try {
            const params = new URLSearchParams({
                page: this.modalPagination.currentPage,
                limit: this.modalPagination.pageSize,
                workflowId: this.modalFilters.workflowId,
                status: this.modalFilters.status,
                dateFrom: this.modalFilters.dateFrom,
                dateTo: this.modalFilters.dateTo
            });

            const response = await makeAuthenticatedRequest(`/api/admin/users/${this.currentUser}/history?${params}`);
            const data = await response.json();

            if (data.success) {
                this.renderUserHistory(data.executions);
                this.updateModalPagination(data.pagination);

                const countEl = document.getElementById('modal-history-count');
                if (countEl) countEl.textContent = data.pagination.totalItems || 0;
            }
        } catch (error) {
            console.error('加载用户历史失败:', error);
            AdminUtils.showToast('加载用户历史失败', 'error');
        }
    },

    renderUserHistory(executions) {
        const tbody = document.getElementById('modal-history-table-body');
        if (!tbody) {
            console.error('历史表格tbody元素未找到');
            return;
        }

        // 存储当前执行列表供详情查看使用
        this.setCurrentExecutions(executions);

        tbody.innerHTML = '';

        if (!executions || executions.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 20px; color: #6b7280;">
                        暂无执行历史
                    </td>
                </tr>
            `;
            return;
        }

        console.log('渲染执行历史:', executions.length, '条记录');

        executions.forEach((execution, index) => {
            const row = document.createElement('tr');

            // 计算执行时长
            let duration = '-';
            if (execution.duration) {
                duration = this.formatDuration(execution.duration);
            } else if (execution.endTime && execution.startTime) {
                const durationMs = new Date(execution.endTime) - new Date(execution.startTime);
                duration = this.formatDuration(durationMs);
            }

            // 确保数据存在
            const executionId = execution.id || execution.executeId || `exec-${index}`;
            const workflowName = execution.workflowName || execution.workflowId || '未知工作流';
            const startTime = execution.startTime || execution.createdAt || new Date().toISOString();
            const status = execution.status || 'unknown';

            // 获取参数信息
            const parameters = execution.parameters || {};
            const paramCount = Object.keys(parameters).length;

            row.innerHTML = `
                <td>
                    <span class="execution-id" title="${executionId}">
                        ${executionId.length > 16 ? executionId.substring(0, 16) + '...' : executionId}
                    </span>
                </td>
                <td>
                    <span class="workflow-name" title="${workflowName}">
                        ${workflowName.length > 20 ? workflowName.substring(0, 20) + '...' : workflowName}
                    </span>
                </td>
                <td class="start-time">
                    ${new Date(startTime).toLocaleString('zh-CN')}
                </td>
                <td class="duration-display">
                    ${duration}
                </td>
                <td class="parameters-info">
                    <span class="param-count" title="${JSON.stringify(parameters, null, 2)}">
                        ${paramCount} 个参数
                    </span>
                </td>
                <td>
                    <span class="execution-status-badge ${status}">
                        ${this.getStatusText(status)}
                    </span>
                </td>
                <td>
                    <div class="action-buttons">
                        <button class="action-btn view" onclick="UserHistoryManager.viewExecutionDetails('${executionId.replace(/'/g, "\\'")}')">
                            <i class="fas fa-info-circle"></i>
                            <span>详情</span>
                        </button>
                    </div>
                </td>
            `;

            tbody.appendChild(row);
        });
    },

    updateModalPagination(paginationData) {
        this.modalPagination = { ...this.modalPagination, ...paginationData };

        const paginationInfo = document.getElementById('modal-pagination-info');
        const paginationPages = document.getElementById('modal-pagination-pages');

        if (paginationInfo) {
            const start = (this.modalPagination.currentPage - 1) * this.modalPagination.pageSize + 1;
            const end = Math.min(this.modalPagination.currentPage * this.modalPagination.pageSize, this.modalPagination.totalItems);
            paginationInfo.textContent = `显示 ${start}-${end} / 共 ${this.modalPagination.totalItems} 条记录`;
        }

        // 更新按钮状态
        const firstBtn = document.getElementById('modal-first-page');
        const prevBtn = document.getElementById('modal-prev-page');
        const nextBtn = document.getElementById('modal-next-page');
        const lastBtn = document.getElementById('modal-last-page');

        if (firstBtn) firstBtn.disabled = this.modalPagination.currentPage === 1;
        if (prevBtn) prevBtn.disabled = this.modalPagination.currentPage === 1;
        if (nextBtn) nextBtn.disabled = this.modalPagination.currentPage === this.modalPagination.totalPages;
        if (lastBtn) lastBtn.disabled = this.modalPagination.currentPage === this.modalPagination.totalPages;

        // 渲染页码
        if (paginationPages) {
            paginationPages.innerHTML = '';
            const maxVisiblePages = 5;
            let startPage = Math.max(1, this.modalPagination.currentPage - Math.floor(maxVisiblePages / 2));
            let endPage = Math.min(this.modalPagination.totalPages, startPage + maxVisiblePages - 1);

            for (let i = startPage; i <= endPage; i++) {
                const pageBtn = document.createElement('button');
                pageBtn.className = `page-btn ${i === this.modalPagination.currentPage ? 'active' : ''}`;
                pageBtn.textContent = i;
                pageBtn.addEventListener('click', () => {
                    this.modalPagination.currentPage = i;
                    this.loadUserHistory();
                });
                paginationPages.appendChild(pageBtn);
            }
        }
    },

    async loadWorkflowOptions() {
        const select = document.getElementById('modal-workflow-filter');
        if (!select) return;

        select.innerHTML = '<option value="">全部工作流</option>';

        AdminState.workflows.forEach(workflow => {
            const option = document.createElement('option');
            option.value = workflow.id;
            option.textContent = workflow.name;
            select.appendChild(option);
        });
    },

    applyModalFilters() {
        this.modalFilters = {
            workflowId: document.getElementById('modal-workflow-filter')?.value || '',
            status: document.getElementById('modal-status-filter')?.value || '',
            dateFrom: document.getElementById('modal-date-from')?.value || '',
            dateTo: document.getElementById('modal-date-to')?.value || ''
        };

        this.modalPagination.currentPage = 1;
        this.loadUserHistory();
    },

    async exportUserHistory() {
        if (!this.currentUser) return;

        try {
            const params = new URLSearchParams({
                workflowId: this.modalFilters.workflowId,
                dateFrom: this.modalFilters.dateFrom,
                dateTo: this.modalFilters.dateTo,
                includeDetails: 'true'
            });

            const response = await makeAuthenticatedRequest(`/api/admin/users/${this.currentUser}/export?${params}`);

            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `user-${this.currentUser}-history-${Date.now()}.json`;
                a.click();
                window.URL.revokeObjectURL(url);

                AdminUtils.showToast('用户历史导出成功', 'success');
            }
        } catch (error) {
            console.error('导出用户历史失败:', error);
            AdminUtils.showToast('导出用户历史失败', 'error');
        }
    },

    async exportUsersStats() {
        try {
            const response = await makeAuthenticatedRequest('/api/admin/users/export-stats');

            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `all-users-stats-${Date.now()}.json`;
                a.click();
                window.URL.revokeObjectURL(url);

                AdminUtils.showToast('用户统计导出成功', 'success');
            }
        } catch (error) {
            console.error('导出用户统计失败:', error);
            AdminUtils.showToast('导出用户统计失败', 'error');
        }
    },

    viewExecutionDetails(executionId) {
        // 创建执行详情模态框
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.id = 'execution-details-modal';
        
        // 从当前加载的历史中查找执行记录
        const execution = this.findExecutionById(executionId);
        
        if (!execution) {
            AdminUtils.showToast('未找到执行记录', 'error');
            return;
        }

        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3><i class="fas fa-info-circle"></i> 执行详情</h3>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="execution-details">
                        <div class="detail-section">
                            <h4><i class="fas fa-info"></i> 基本信息</h4>
                            <div class="detail-grid">
                                <div class="detail-item">
                                    <label>执行ID:</label>
                                    <span title="${execution.id || execution.executeId}">${(execution.id || execution.executeId).substring(0, 20)}...</span>
                                </div>
                                <div class="detail-item">
                                    <label>工作流:</label>
                                    <span>${execution.workflowName || execution.workflowId}</span>
                                </div>
                                <div class="detail-item">
                                    <label>状态:</label>
                                    <span class="execution-status-badge ${execution.status}">
                                        ${this.getStatusText(execution.status)}
                                    </span>
                                </div>
                                <div class="detail-item">
                                    <label>类型:</label>
                                    <span>${execution.type === 'async' ? '异步执行' : '同步执行'}</span>
                                </div>
                            </div>
                        </div>

                        <div class="detail-section">
                            <h4><i class="fas fa-clock"></i> 时间信息</h4>
                            <div class="detail-grid">
                                <div class="detail-item">
                                    <label>开始时间:</label>
                                    <span>${execution.startTime ? new Date(execution.startTime).toLocaleString('zh-CN') : '-'}</span>
                                </div>
                                <div class="detail-item">
                                    <label>结束时间:</label>
                                    <span>${execution.endTime ? new Date(execution.endTime).toLocaleString('zh-CN') : '-'}</span>
                                </div>
                                <div class="detail-item">
                                    <label>执行时长:</label>
                                    <span>${execution.duration ? this.formatDuration(execution.duration) : 
                                        (execution.endTime && execution.startTime ? 
                                            this.formatDuration(new Date(execution.endTime) - new Date(execution.startTime)) : '-')}</span>
                                </div>
                            </div>
                        </div>

                        <div class="detail-section">
                            <h4><i class="fas fa-cogs"></i> 执行参数</h4>
                            <div class="parameters-display">
                                <pre>${JSON.stringify(execution.parameters || {}, null, 2)}</pre>
                            </div>
                        </div>

                        ${execution.result ? `
                        <div class="detail-section">
                            <h4><i class="fas fa-check-circle"></i> 执行结果</h4>
                            <div class="result-display">
                                <pre>${typeof execution.result === 'string' ? execution.result : JSON.stringify(execution.result, null, 2)}</pre>
                            </div>
                        </div>
                        ` : ''}

                        ${execution.error ? `
                        <div class="detail-section">
                            <h4><i class="fas fa-exclamation-triangle"></i> 错误信息</h4>
                            <div class="error-display">
                                <pre>${execution.error}</pre>
                            </div>
                        </div>
                        ` : ''}

                        ${execution.messages && execution.messages.length > 0 ? `
                        <div class="detail-section">
                            <h4><i class="fas fa-comments"></i> 执行消息 (${execution.messages.length})</h4>
                            <div class="messages-display">
                                ${execution.messages.map(msg => `
                                    <div class="message-item ${msg.type || 'info'}">
                                        <div class="message-time">${new Date(msg.timestamp).toLocaleString('zh-CN')}</div>
                                        <div class="message-content">${msg.content}</div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                        ` : ''}
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="UserHistoryManager.closeExecutionDetails()">
                        <i class="fas fa-times"></i> 关闭
                    </button>
                </div>
            </div>
        `;

        // 添加点击背景关闭功能
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeExecutionDetails();
            }
        });

        // 添加ESC键关闭功能
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                this.closeExecutionDetails();
                document.removeEventListener('keydown', handleEsc);
            }
        };
        document.addEventListener('keydown', handleEsc);

        document.body.appendChild(modal);
    },

    formatDuration(ms) {
        if (!ms || ms < 0) return '-';

        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        if (hours > 0) {
            return `${hours}h ${minutes % 60}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${seconds % 60}s`;
        } else {
            return `${seconds}s`;
        }
    },

    getStatusText(status) {
        const statusMap = {
            'success': '成功',
            'error': '失败',
            'running': '执行中',
            'pending': '等待中',
            'cancelled': '已取消',
            'timeout': '超时',
            'interrupted': '中断',
            'unknown': '未知'
        };
        return statusMap[status] || status;
    },

    // 关闭执行详情模态框
    closeExecutionDetails() {
        const modal = document.getElementById('execution-details-modal');
        if (modal) {
            modal.remove();
        }
    },

    // 从当前历史中查找执行记录
    findExecutionById(executionId) {
        return this.currentExecutions?.find(exec => 
            exec.id === executionId || exec.executeId === executionId
        ) || null;
    },

    // 存储当前执行列表（在renderUserHistory中调用）
    setCurrentExecutions(executions) {
        this.currentExecutions = executions;
    }
};

// 初始化应用
document.addEventListener('DOMContentLoaded', async () => {
    // 首先验证认证状态
    const isAuthenticated = await AdminAuth.verifySession();
    if (!isAuthenticated) {
        return; // 如果未认证，会自动重定向到登录页面
    }

    // 绑定登出按钮事件
    if (AdminDOM.logoutBtn) {
        AdminDOM.logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();

            const confirmed = confirm('确定要登出吗？');
            if (confirmed) {
                await AdminAuth.logout();
            }
        });
    }

    // 绑定导航事件
    AdminDOM.navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            AdminPageManager.switchPage(item.dataset.page);
        });
    });

    // 初始化默认页面
    AdminPageManager.switchPage('workflows');

    // 定期检查会话状态
    setInterval(async () => {
        if (!AdminAuth.isTokenValid()) {
            AdminAuth.redirectToLogin();
        }
    }, 5 * 60 * 1000); // 每5分钟检查一次
});

// 全局暴露管理器，供HTML中的onclick使用
window.WorkflowManager = WorkflowManager;
window.CategoryManager = CategoryManager;
window.StatisticsManager = StatisticsManager;
window.UserHistoryManager = UserHistoryManager;