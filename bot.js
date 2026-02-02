// ==================== 智能体配置 ====================
const BotConfig = {
    // 默认访问密码
    password: 'lsaigc',

    // 默认token配置
    token: 'pat_q3wtoPOHINHSDNy2fm6IyeJptp89CSy1vwZMuKqwLZ94pLQf8rjg3tHSzyIIYiqm',

    // 可用智能体列表
    availableBots: [
        {
            id: '7561745051224047652',
            name: '通用助手',
            description: '通用AI助手，可以回答各种问题',
            category: 'general',
            icon: '🤖',
            features: ['问答', '对话', '通用咨询']
        },
        {
            id: '7561745051224047653',
            name: '工作流专家',
            description: '专门协助工作流设计和优化的专家',
            category: 'workflow',
            icon: '⚙️',
            features: ['工作流设计', '流程优化', '自动化建议']
        },
        {
            id: '7561745051224047654',
            name: '代码助手',
            description: '专业的编程和代码审查助手',
            category: 'coding',
            icon: '💻',
            features: ['代码审查', '编程指导', '调试帮助']
        },
        {
            id: '7561745051224047655',
            name: '数据分析师',
            description: '专业的数据分析和可视化助手',
            category: 'data',
            icon: '📊',
            features: ['数据分析', '图表制作', '统计建议']
        }
    ],

    // 获取智能体信息
    getBotById(botId) {
        return this.availableBots.find(bot => bot.id === botId);
    },

    // 获取分类下的智能体
    getBotsByCategory(category) {
        return this.availableBots.filter(bot => bot.category === category);
    },

    // 获取所有分类
    getCategories() {
        const categories = [...new Set(this.availableBots.map(bot => bot.category))];
        return categories.map(category => ({
            id: category,
            name: this.getCategoryName(category),
            icon: this.getCategoryIcon(category)
        }));
    },

    // 获取分类名称
    getCategoryName(category) {
        const names = {
            'general': '通用',
            'workflow': '工作流',
            'coding': '编程',
            'data': '数据分析'
        };
        return names[category] || category;
    },

    // 获取分类图标
    getCategoryIcon(category) {
        const icons = {
            'general': '🤖',
            'workflow': '⚙️',
            'coding': '💻',
            'data': '📊'
        };
        return icons[category] || '🤖';
    },

    // 获取聊天框尺寸配置
    getChatBoxSize() {
        const width = Math.floor(window.innerWidth * 0.8); // 宽度80%
        const height = Math.floor(window.innerHeight * 0.6); // 高度60%

        // 设置最小和最大尺寸限制
        const minWidth = 400;
        const maxWidth = 1200;
        const minHeight = 300;
        const maxHeight = 800;

        return {
            width: Math.max(minWidth, Math.min(maxWidth, width)),
            height: Math.max(minHeight, Math.min(maxHeight, height))
        };
    },

    // 获取完整的UI配置
    getUIConfig(botName, containerElement) {
        const size = this.getChatBoxSize();

        return {
            base: {
                layout: 'pc', // PC端布局
                lang: 'zh-CN', // 中文界面
                zIndex: 1000
            },
            asstBtn: {
                isNeed: false // 完全禁用悬浮球
            },
            footer: {
                show: true,
                content: 'Powered by Coze. AI-generated content for reference only.'
            },
            header: {
                show: true,
                title: botName
            },
            chatBot: {
                title: botName,
                el: containerElement, // 设置聊天框容器元素
                size: size,
                features: {
                    fileUpload: true, // 支持文件上传
                    voiceInput: true, // 支持语音输入
                    showToolCall: true, // 显示工具调用信息
                    newConversation: true, // 支持创建新会话
                    messageFollowUp: true, // 支持消息追问
                    evaluation: true // 支持消息评价
                }
            },
            conversations: {
                show: true, // 启用会话列表
                operations: {
                    viewHistory: true, // 查看历史对话
                    restartConversation: true, // 重新发起对话
                    renameConversation: true, // 重命名会话
                    deleteConversation: true // 删除会话
                }
            }
        };
    }
};

// ==================== 智能体状态管理 ====================
const BotState = {
    // 当前状态
    authenticated: false,
    currentBotId: null,
    client: null,

    // 初始化状态
    init() {
        this.authenticated = false;
        this.currentBotId = null;
        this.client = null;
    },

    // 设置认证状态
    setAuthenticated(authenticated) {
        this.authenticated = authenticated;
        if (!authenticated) {
            this.currentBotId = null;
            this.client = null;
        }
    },

    // 设置当前智能体
    setCurrentBot(botId) {
        this.currentBotId = botId;
    },

    // 设置客户端
    setClient(client) {
        this.client = client;
    },

    // 获取当前智能体信息
    getCurrentBot() {
        if (!this.currentBotId) return null;
        return BotConfig.getBotById(this.currentBotId);
    },

    // 重置状态
    reset() {
        this.authenticated = false;
        this.currentBotId = null;
        this.client = null;
    }
};

// ==================== 智能体管理器 ====================
const BotManager = {
    // DOM 元素引用
    elements: {
        assistantStatus: null,
        assistantStatusIndicator: null,
        assistantStatusText: null,
        botSelector: null,
        botSelect: null,
        switchBotBtn: null,
        cozePasswordSection: null,
        cozePasswordInput: null,
        cozeVerifyBtn: null,
        cozeChatContainer: null,
        cozeChatContent: null,
        cozeErrorMessage: null,
        cozeErrorText: null,
        cozeResetBtn: null,
        cozeLogoutBtn: null
    },

    // 初始化
    init() {
        console.log('🤖 初始化智能体管理器');
        this.initElements();
        this.loadAvailableBots();
        this.bindEvents();
        this.updateStatus('offline', '未启用');
        BotState.init();
    },

    // 初始化DOM元素
    initElements() {
        this.elements = {
            assistantStatus: document.getElementById('assistant-status'),
            assistantStatusIndicator: document.getElementById('assistant-status-indicator'),
            assistantStatusText: document.getElementById('assistant-status-text'),
            botSelector: document.getElementById('bot-selector'),
            botSelect: document.getElementById('bot-select'),
            switchBotBtn: document.getElementById('switch-bot-btn'),
            cozePasswordSection: document.getElementById('coze-password-section'),
            cozePasswordInput: document.getElementById('coze-password-input'),
            cozeVerifyBtn: document.getElementById('coze-verify-btn'),
            cozeChatContainer: document.getElementById('coze-chat-container'),
            cozeChatContent: document.getElementById('coze-chat-content'),
            cozeErrorMessage: document.getElementById('coze-error-message'),
            cozeErrorText: document.getElementById('coze-error-text'),
            cozeResetBtn: document.getElementById('coze-reset-btn'),
            cozeLogoutBtn: document.getElementById('coze-logout-btn')
        };
    },

    // 加载可用的智能体列表
    loadAvailableBots() {
        const { botSelect } = this.elements;
        if (!botSelect) return;

        // 清空现有选项
        botSelect.innerHTML = '<option value="">请选择智能体</option>';

        // 添加智能体选项
        BotConfig.availableBots.forEach(bot => {
            const option = document.createElement('option');
            option.value = bot.id;
            option.textContent = `${bot.icon} ${bot.name} - ${bot.description}`;
            option.dataset.category = bot.category;
            botSelect.appendChild(option);
        });

        console.log(`📋 已加载 ${BotConfig.availableBots.length} 个智能体`);
    },

    // 绑定事件
    bindEvents() {
        const {
            cozeVerifyBtn,
            cozePasswordInput,
            botSelect,
            switchBotBtn,
            cozeResetBtn,
            cozeLogoutBtn
        } = this.elements;

        // 窗口大小改变事件
        window.addEventListener('resize', () => {
            this.handleWindowResize();
        });

        // 验证按钮事件
        if (cozeVerifyBtn) {
            cozeVerifyBtn.addEventListener('click', () => {
                this.verifyPassword();
            });
        }

        // 密码输入框回车事件
        if (cozePasswordInput) {
            cozePasswordInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.verifyPassword();
                }
            });
        }

        // 智能体选择变化事件
        if (botSelect) {
            botSelect.addEventListener('change', () => {
                this.onBotSelectionChange();
            });
        }

        // 切换智能体按钮
        if (switchBotBtn) {
            switchBotBtn.addEventListener('click', () => {
                this.switchBot();
            });
        }

        // 重置会话按钮
        if (cozeResetBtn) {
            cozeResetBtn.addEventListener('click', () => {
                this.resetChat();
            });
        }

        // 退出按钮
        if (cozeLogoutBtn) {
            cozeLogoutBtn.addEventListener('click', () => {
                this.logout();
            });
        }
    },

    // 更新状态显示
    updateStatus(status, text) {
        const { assistantStatusIndicator, assistantStatusText } = this.elements;

        if (assistantStatusIndicator) {
            assistantStatusIndicator.className = `status-indicator ${status}`;
        }
        if (assistantStatusText) {
            assistantStatusText.textContent = text;
        }
    },

    // 验证密码
    verifyPassword() {
        const { cozePasswordInput } = this.elements;
        const inputPassword = cozePasswordInput?.value.trim();

        if (inputPassword === BotConfig.password) {
            // 密码正确
            BotState.setAuthenticated(true);
            this.hidePasswordSection();
            this.showBotSelector();

            // 如果还没有选择智能体，提示用户选择
            if (!BotState.currentBotId) {
                this.updateStatus('online', '请选择智能体');
                this.showToast('请选择一个智能体开始对话', 'info');
            } else {
                this.initializeCozeChat();
                this.updateStatus('online', '已连接');
            }

            this.showToast('Coze智能助手已启用', 'success');
        } else {
            // 密码错误
            this.showErrorMessage('密码错误，请重试');
            if (cozePasswordInput) {
                cozePasswordInput.value = '';
                cozePasswordInput.focus();
            }
        }
    },

    // 智能体选择变化处理
    onBotSelectionChange() {
        const { botSelect, switchBotBtn } = this.elements;
        const selectedBotId = botSelect?.value;

        console.log('🔄 智能体选择变化:', {
            selectedBotId,
            currentBotId: BotState.currentBotId,
            isDifferent: selectedBotId !== BotState.currentBotId
        });

        if (selectedBotId && selectedBotId !== BotState.currentBotId) {
            if (switchBotBtn) {
                switchBotBtn.disabled = false;
                switchBotBtn.classList.remove('btn-disabled');
                console.log('✅ 启用切换按钮');
            }
        } else {
            if (switchBotBtn) {
                switchBotBtn.disabled = true;
                switchBotBtn.classList.add('btn-disabled');
                console.log('❌ 禁用切换按钮');
            }
        }
    },

    // 切换智能体
    switchBot() {
        const { botSelect } = this.elements;
        const selectedBotId = botSelect?.value;

        console.log('🔄 开始切换智能体:', selectedBotId);
        console.log('🔍 当前状态:', {
            authenticated: BotState.authenticated,
            currentBotId: BotState.currentBotId,
            hasClient: !!BotState.client
        });

        if (!selectedBotId) {
            this.showToast('请先选择一个智能体', 'warning');
            return;
        }

        const selectedBot = BotConfig.getBotById(selectedBotId);
        if (!selectedBot) {
            this.showToast('选择的智能体不存在', 'error');
            return;
        }

        // 销毁现有客户端
        if (BotState.client && typeof BotState.client.destroy === 'function') {
            console.log('🗑️ 销毁现有客户端');
            try {
                BotState.client.destroy();
            } catch (error) {
                console.warn('⚠️ 销毁客户端时出错:', error);
            }
            BotState.setClient(null);
        }

        // 更新当前智能体
        BotState.setCurrentBot(selectedBotId);

        // 如果已认证，重新初始化聊天界面
        if (BotState.authenticated) {
            console.log('✅ 重新初始化聊天界面');

            // 延迟一点时间确保状态更新完成
            setTimeout(() => {
                this.initializeCozeChat();

                // 验证切换是否成功
                setTimeout(() => {
                    if (this.validateBotSwitch(selectedBotId)) {
                        this.showToast(`已成功切换到 ${selectedBot.name}`, 'success');
                    } else {
                        console.error('❌ 智能体切换验证失败');
                        this.showToast('智能体切换可能未成功，请重试', 'warning');
                        // 尝试强制刷新
                        this.forceRefreshChat();
                    }
                }, 1000);
            }, 100);
        } else {
            console.log('⚠️ 未认证，跳过初始化');
            this.showToast('请先验证密码', 'warning');
        }

        // 更新按钮状态
        const { switchBotBtn } = this.elements;
        if (switchBotBtn) {
            switchBotBtn.disabled = true;
            switchBotBtn.classList.add('btn-disabled');
        }

        console.log(`🔄 已切换到智能体: ${selectedBot.name} (${selectedBotId})`);
    },

    // 初始化Coze聊天界面
    initializeCozeChat() {
        console.log('🚀 开始初始化Coze聊天界面');

        try {
            // 检查是否选择了智能体
            if (!BotState.currentBotId) {
                console.log('❌ 未选择智能体');
                this.showToast('请先选择一个智能体', 'warning');
                return;
            }

            // 获取当前智能体信息
            const currentBot = BotState.getCurrentBot();
            if (!currentBot) {
                console.log('❌ 当前智能体不存在:', BotState.currentBotId);
                this.showToast('当前智能体不存在', 'error');
                return;
            }

            console.log('✅ 当前智能体:', currentBot);

            const { cozeChatContainer, cozeChatContent } = this.elements;

            // 检查DOM元素
            if (!cozeChatContainer) {
                console.error('❌ 聊天容器元素不存在');
                this.showToast('聊天容器元素不存在', 'error');
                return;
            }

            if (!cozeChatContent) {
                console.error('❌ 聊天内容元素不存在');
                this.showToast('聊天内容元素不存在', 'error');
                return;
            }

            // 设置聊天容器样式，确保聊天框能正确占满容器空间
            cozeChatContainer.style.display = 'block';
            cozeChatContainer.style.width = '100%';
            cozeChatContainer.style.height = '600px'; // 设置固定高度
            cozeChatContainer.style.minHeight = '400px';
            cozeChatContainer.style.border = '1px solid #e0e0e0';
            cozeChatContainer.style.borderRadius = '8px';
            cozeChatContainer.style.overflow = 'hidden';
            console.log('✅ 显示并配置聊天容器');

            // 设置聊天内容容器样式
            cozeChatContent.innerHTML = '';
            cozeChatContent.style.width = '100%';
            cozeChatContent.style.height = '100%';
            cozeChatContent.style.position = 'relative';
            console.log('✅ 清空并配置聊天内容容器');

            // 检查CozeWebSDK是否加载
            if (!window.CozeWebSDK) {
                console.error('❌ CozeWebSDK未加载');
                throw new Error('CozeWebSDK未加载，请检查SDK是否正确引入');
            }

            console.log('✅ CozeWebSDK已加载');

            // 获取UI配置，传入容器元素
            const uiConfig = BotConfig.getUIConfig(currentBot.name, cozeChatContent);
            console.log('✅ UI配置:', uiConfig);

            // 创建客户端配置
            const clientConfig = {
                config: {
                    bot_id: BotState.currentBotId
                },
                // 鉴权配置
                auth: {
                    type: 'token', // 使用token类型认证
                    token: BotConfig.token,
                    onRefreshToken: () => token
                },
                // 用户信息配置
                userInfo: {
                    url: 'https://via.placeholder.com/40x40/667eea/ffffff?text=U', // 默认用户头像
                    nickname: '用户', // 默认用户昵称
                    id: 'user_' + Date.now() // 随机用户ID
                },
                // UI配置
                ui: {
                    // 完全禁用悬浮球
                    asstBtn: {
                        isNeed: false
                    },
                    // 隐藏头部
                    header: {
                        isShow: false,
                        isNeedClose: true,
                    },
                    ...uiConfig,
                    chatBot: {
                        ...uiConfig.chatBot,
                        // 确保el属性正确设置
                        el: cozeChatContent,
                        // 直接显示聊天框，不需要点击悬浮球
                        isShow: true,
                        // 回调函数
                        onShow: () => {
                            console.log('💬 聊天框已显示');
                            // 确保容器可见
                            if (cozeChatContainer) {
                                cozeChatContainer.style.display = 'block';
                            }
                            this.updateStatus('online', `已连接 - ${currentBot.name}`);
                        },
                        onHide: () => {
                            console.log('💬 聊天框已隐藏');
                            // 可以选择隐藏容器或保持显示
                            // if (cozeChatContainer) {
                            //     cozeChatContainer.style.display = 'none';
                            // }
                        },
                        onBeforeShow: () => {
                            console.log('💬 聊天框即将显示');
                            return true;
                        },
                        onBeforeHide: () => {
                            console.log('💬 聊天框即将隐藏');
                            return true;
                        }
                    }
                }
            };

            console.log('✅ 客户端配置:', clientConfig);
            console.log('🔐 认证配置:', {
                type: clientConfig.auth.type,
                hasToken: !!clientConfig.auth.token,
                tokenLength: clientConfig.auth.token ? clientConfig.auth.token.length : 0
            });

            // 创建Coze客户端
            console.log('🔧 创建CozeWebSDK客户端...');
            const client = new CozeWebSDK.WebChatClient(clientConfig);
            console.log('✅ 客户端创建成功:', client);

            // 渲染聊天界面（容器已在UI配置中指定）
            console.log('🎨 渲染聊天界面...');
            console.log('📍 容器元素:', cozeChatContent);
            console.log('📏 容器尺寸:', {
                width: cozeChatContent.offsetWidth,
                height: cozeChatContent.offsetHeight,
                display: window.getComputedStyle(cozeChatContent).display
            });

            client.render();
            console.log('✅ 聊天界面渲染完成');

            // 保存客户端实例
            BotState.setClient(client);

            // 直接显示聊天框，不需要悬浮球
            setTimeout(() => {
                if (client && typeof client.showChatBot === 'function') {
                    console.log('🎯 直接显示聊天框');
                    client.showChatBot();
                } else {
                    console.log('ℹ️ 聊天框已通过配置自动显示');
                }
            }, 500);

            this.updateStatus('online', `已连接 - ${currentBot.name}`);
            console.log(`✅ Coze智能助手初始化成功: ${currentBot.name} (${BotState.currentBotId})`);

            // 显示成功提示
            this.showToast(`智能体 ${currentBot.name} 已就绪`, 'success');
        } catch (error) {
            console.error('❌ Coze智能助手初始化失败:', error);
            this.showErrorMessage('智能助手初始化失败，请刷新页面重试');
            this.updateStatus('offline', '初始化失败');
            this.showToast('智能助手初始化失败', 'error');
        }
    },

    // 重置聊天会话
    resetChat() {
        if (BotState.client && this.elements.cozeChatContent) {
            this.elements.cozeChatContent.innerHTML = '';
            this.initializeCozeChat();
            this.showToast('聊天会话已重置', 'success');
        }
    },

    // 退出登录
    logout() {
        BotState.reset();

        this.showPasswordSection();
        this.hideBotSelector();

        const { cozeChatContainer, cozePasswordInput, botSelect } = this.elements;

        if (cozeChatContainer) {
            cozeChatContainer.style.display = 'none';
        }

        if (cozePasswordInput) {
            cozePasswordInput.value = '';
        }

        if (botSelect) {
            botSelect.value = '';
        }

        this.updateStatus('offline', '未启用');
        this.hideErrorMessage();

        this.showToast('已退出智能助手', 'info');
        console.log('🔄 智能助手已退出');
    },

    // 显示密码验证区域
    showPasswordSection() {
        const { cozePasswordSection } = this.elements;
        if (cozePasswordSection) {
            cozePasswordSection.style.display = 'flex';
            if (this.elements.cozePasswordInput) {
                this.elements.cozePasswordInput.focus();
            }
        }
        this.hideErrorMessage();
    },

    // 隐藏密码验证区域
    hidePasswordSection() {
        const { cozePasswordSection } = this.elements;
        if (cozePasswordSection) {
            cozePasswordSection.style.display = 'none';
        }
        this.hideErrorMessage();
    },

    // 显示智能体选择器
    showBotSelector() {
        const { botSelector } = this.elements;
        if (botSelector) {
            botSelector.style.display = 'flex';
        }
    },

    // 隐藏智能体选择器
    hideBotSelector() {
        const { botSelector } = this.elements;
        if (botSelector) {
            botSelector.style.display = 'none';
        }
    },

    // 显示错误消息
    showErrorMessage(message) {
        const { cozeErrorMessage, cozeErrorText } = this.elements;
        if (cozeErrorMessage && cozeErrorText) {
            cozeErrorText.textContent = message;
            cozeErrorMessage.style.display = 'flex';
        }
    },

    // 隐藏错误消息
    hideErrorMessage() {
        const { cozeErrorMessage } = this.elements;
        if (cozeErrorMessage) {
            cozeErrorMessage.style.display = 'none';
        }
    },

    // 显示Toast通知 (依赖外部Utils)
    showToast(message, type = 'info') {
        if (typeof Utils !== 'undefined' && Utils.showToast) {
            Utils.showToast(message, type);
        } else {
            console.log(`Toast [${type}]: ${message}`);
        }
    },

    // 页面初始化时调用
    onPageInit() {
        if (!BotState.authenticated) {
            this.showPasswordSection();
            this.hideBotSelector();
        } else {
            this.hidePasswordSection();
            this.showBotSelector();

            // 如果有当前智能体，恢复选择状态
            if (BotState.currentBotId && this.elements.botSelect) {
                this.elements.botSelect.value = BotState.currentBotId;
            }

            if (this.elements.cozeChatContainer && BotState.currentBotId) {
                this.elements.cozeChatContainer.style.display = 'block';
            }
        }
    },

    // 添加新的智能体
    addBot(bot) {
        if (!bot.id || !bot.name) {
            console.error('❌ 智能体信息不完整');
            return false;
        }

        // 检查是否已存在
        const exists = BotConfig.availableBots.find(existingBot => existingBot.id === bot.id);
        if (exists) {
            console.warn('⚠️ 智能体已存在:', bot.id);
            return false;
        }

        // 添加默认属性
        const newBot = {
            icon: '🤖',
            category: 'general',
            features: [],
            ...bot
        };

        BotConfig.availableBots.push(newBot);
        this.loadAvailableBots(); // 重新加载选项
        console.log('✅ 已添加新智能体:', bot.name);
        return true;
    },

    // 移除智能体
    removeBot(botId) {
        const index = BotConfig.availableBots.findIndex(bot => bot.id === botId);
        if (index === -1) {
            console.warn('⚠️ 智能体不存在:', botId);
            return false;
        }

        // 如果正在使用这个智能体，先切换到其他智能体
        if (BotState.currentBotId === botId) {
            BotState.setCurrentBot(null);
            if (this.elements.cozeChatContainer) {
                this.elements.cozeChatContainer.style.display = 'none';
            }
        }

        BotConfig.availableBots.splice(index, 1);
        this.loadAvailableBots(); // 重新加载选项
        console.log('✅ 已移除智能体:', botId);
        return true;
    },

    // 处理窗口大小变化
    handleWindowResize() {
        // 防抖处理，避免频繁触发
        if (this.resizeTimeout) {
            clearTimeout(this.resizeTimeout);
        }

        this.resizeTimeout = setTimeout(() => {
            if (BotState.authenticated && BotState.client && BotState.currentBotId) {
                console.log('🔄 窗口大小改变，重新调整聊天框尺寸');
                // 重新初始化聊天界面以应用新的尺寸
                this.initializeCozeChat();
            }
        }, 300); // 300ms防抖
    },

    // 验证智能体切换是否成功
    validateBotSwitch(expectedBotId) {
        const currentBot = BotState.getCurrentBot();
        const isValid = currentBot && currentBot.id === expectedBotId;

        console.log('🔍 验证智能体切换:', {
            expectedBotId,
            currentBotId: BotState.currentBotId,
            currentBotName: currentBot?.name,
            isValid,
            hasClient: !!BotState.client
        });

        return isValid;
    },

    // 强制刷新聊天界面
    forceRefreshChat() {
        console.log('🔄 强制刷新聊天界面');

        if (BotState.authenticated && BotState.currentBotId) {
            // 销毁现有客户端
            if (BotState.client && typeof BotState.client.destroy === 'function') {
                try {
                    BotState.client.destroy();
                } catch (error) {
                    console.warn('⚠️ 销毁客户端时出错:', error);
                }
            }

            // 清空容器
            const { cozeChatContent } = this.elements;
            if (cozeChatContent) {
                cozeChatContent.innerHTML = '';
            }

            // 重新初始化
            setTimeout(() => {
                this.initializeCozeChat();
            }, 100);
        }
    },

    // 获取智能体统计信息
    getStats() {
        return {
            total: BotConfig.availableBots.length,
            categories: BotConfig.getCategories().length,
            current: BotState.getCurrentBot(),
            authenticated: BotState.authenticated
        };
    }
};

// 导出到全局作用域
if (typeof window !== 'undefined') {
    window.BotConfig = BotConfig;
    window.BotState = BotState;
    window.BotManager = BotManager;
}