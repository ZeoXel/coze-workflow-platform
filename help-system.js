// 帮助系统主要功能
class HelpSystem {
  constructor() {
    this.isOpen = false;
    this.currentTopic = null;
    this.modal = null;
    this.sidebar = null;
    this.content = null;
    
    this.init();
  }

  // 初始化帮助系统
  init() {
    this.createHelpModal();
    this.bindEvents();
    console.log('📚 帮助系统已初始化');
  }

  // 创建帮助模态框
  createHelpModal() {
    const modalHTML = `
      <div class="help-modal" id="help-modal" style="display: none;">
        <div class="help-modal-overlay" id="help-modal-overlay"></div>
        <div class="help-modal-container">
          <div class="help-modal-header">
            <h2>
              <i class="fas fa-question-circle"></i>
              帮助中心
            </h2>
            <button class="help-modal-close" id="help-modal-close">
              <i class="fas fa-times"></i>
            </button>
          </div>
          <div class="help-modal-body">
            <div class="help-sidebar" id="help-sidebar">
              <div class="help-search">
                <input type="text" id="help-search" placeholder="搜索帮助内容..." />
                <i class="fas fa-search"></i>
              </div>
              <div class="help-categories" id="help-categories">
                <!-- 分类和词条将在这里动态生成 -->
              </div>
            </div>
            <div class="help-content" id="help-content">
              <div class="help-welcome">
                <div class="welcome-icon">
                  <i class="fas fa-rocket"></i>
                </div>
                <h3>欢迎使用帮助中心</h3>
                <p>选择左侧的帮助主题来查看详细内容</p>
                <div class="quick-links">
                  <button class="quick-link-btn" onclick="helpSystem.showTopic('getting-started')">
                    <i class="fas fa-rocket"></i>
                    快速开始
                  </button>
                  <button class="quick-link-btn" onclick="helpSystem.showTopic('workflow-store')">
                    <i class="fas fa-store"></i>
                    工作流商店
                  </button>
                  <button class="quick-link-btn" onclick="helpSystem.showTopic('faq')">
                    <i class="fas fa-question"></i>
                    常见问题
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    this.modal = document.getElementById('help-modal');
    this.sidebar = document.getElementById('help-sidebar');
    this.content = document.getElementById('help-content');
    
    this.renderSidebar();
  }

  // 渲染侧边栏
  renderSidebar() {
    const categoriesContainer = document.getElementById('help-categories');
    
    let sidebarHTML = '';
    
    HelpConfig.categories.forEach(category => {
      const categoryTopics = HelpConfig.topics.filter(topic => topic.category === category.id);
      
      sidebarHTML += `
        <div class="help-category">
          <div class="help-category-header" style="border-left-color: ${category.color}">
            <i class="${category.icon}"></i>
            <span>${category.name}</span>
          </div>
          <div class="help-category-topics">
            ${categoryTopics.map(topic => `
              <div class="help-topic" data-topic="${topic.id}" onclick="helpSystem.showTopic('${topic.id}')">
                <i class="${topic.icon}"></i>
                <span>${topic.title}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    });
    
    categoriesContainer.innerHTML = sidebarHTML;
  }

  // 绑定事件
  bindEvents() {
    // 帮助按钮点击事件 - 支持多种选择器
    const helpSelectors = ['#help-button', '.btn-secondary', '[data-help]'];
    let helpButton = null;
    
    for (const selector of helpSelectors) {
      helpButton = document.querySelector(selector);
      if (helpButton) break;
    }
    
    if (helpButton) {
      helpButton.addEventListener('click', (e) => {
        e.preventDefault();
        this.open();
      });
      console.log('📚 帮助按钮事件已绑定');
    } else {
      console.warn('⚠️ 未找到帮助按钮');
    }

    // 模态框关闭事件
    document.getElementById('help-modal-close').addEventListener('click', () => {
      this.close();
    });

    document.getElementById('help-modal-overlay').addEventListener('click', () => {
      this.close();
    });

    // ESC键关闭
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });

    // 搜索功能
    document.getElementById('help-search').addEventListener('input', (e) => {
      this.search(e.target.value);
    });
  }

  // 打开帮助模态框
  open() {
    this.modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    this.isOpen = true;
    
    // 添加打开动画
    setTimeout(() => {
      this.modal.classList.add('show');
    }, 10);
    
    console.log('📚 帮助中心已打开');
  }

  // 关闭帮助模态框
  close() {
    this.modal.classList.remove('show');
    
    setTimeout(() => {
      this.modal.style.display = 'none';
      document.body.style.overflow = '';
      this.isOpen = false;
    }, 300);
    
    console.log('📚 帮助中心已关闭');
  }

  // 显示帮助主题
  showTopic(topicId) {
    const topic = HelpConfig.content[topicId];
    if (!topic) {
      console.error('帮助主题不存在:', topicId);
      return;
    }

    this.currentTopic = topicId;
    
    // 更新侧边栏选中状态
    document.querySelectorAll('.help-topic').forEach(el => {
      el.classList.remove('active');
    });
    document.querySelector(`[data-topic="${topicId}"]`).classList.add('active');

    // 渲染内容
    this.renderContent(topic);
    
    console.log('📖 显示帮助主题:', topicId);
  }

  // 渲染帮助内容
  renderContent(topic) {
    let contentHTML = `
      <div class="help-topic-content">
        <div class="help-topic-header">
          <h1>${topic.title}</h1>
          <p class="help-topic-description">${topic.description}</p>
        </div>
    `;

    // 渲染章节
    if (topic.sections && topic.sections.length > 0) {
      contentHTML += '<div class="help-sections">';
      
      topic.sections.forEach((section, index) => {
        contentHTML += `
          <div class="help-section">
            <h3>${section.title}</h3>
            <div class="help-section-content">
              ${section.content}
            </div>
          </div>
        `;
      });
      
      contentHTML += '</div>';
    }

    // 渲染图片
    if (topic.images && topic.images.length > 0) {
      contentHTML += '<div class="help-images">';
      
      topic.images.forEach(image => {
        contentHTML += `
          <div class="help-image">
            <img src="${image.src}" alt="${image.alt}" onclick="helpSystem.showImageModal('${image.src}', '${image.alt}')" />
            <p class="help-image-caption">${image.caption}</p>
          </div>
        `;
      });
      
      contentHTML += '</div>';
    }

    contentHTML += '</div>';
    
    this.content.innerHTML = contentHTML;
    
    // 滚动到顶部
    this.content.scrollTop = 0;
  }

  // 搜索功能
  search(query) {
    if (!query.trim()) {
      this.renderSidebar();
      return;
    }

    const filteredTopics = HelpConfig.topics.filter(topic => 
      topic.title.toLowerCase().includes(query.toLowerCase()) ||
      (HelpConfig.content[topic.id] && 
       HelpConfig.content[topic.id].description.toLowerCase().includes(query.toLowerCase()))
    );

    const categoriesContainer = document.getElementById('help-categories');
    
    if (filteredTopics.length === 0) {
      categoriesContainer.innerHTML = `
        <div class="help-no-results">
          <i class="fas fa-search"></i>
          <p>没有找到相关内容</p>
          <small>尝试使用其他关键词搜索</small>
        </div>
      `;
      return;
    }

    let searchHTML = `
      <div class="help-category">
        <div class="help-category-header">
          <i class="fas fa-search"></i>
          <span>搜索结果 (${filteredTopics.length})</span>
        </div>
        <div class="help-category-topics">
          ${filteredTopics.map(topic => `
            <div class="help-topic" data-topic="${topic.id}" onclick="helpSystem.showTopic('${topic.id}')">
              <i class="${topic.icon}"></i>
              <span>${topic.title}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    
    categoriesContainer.innerHTML = searchHTML;
  }

  // 显示图片模态框
  showImageModal(src, alt) {
    const imageModalHTML = `
      <div class="image-modal" id="image-modal" onclick="this.remove()">
        <div class="image-modal-content" onclick="event.stopPropagation()">
          <img src="${src}" alt="${alt}" />
          <button class="image-modal-close" onclick="document.getElementById('image-modal').remove()">
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', imageModalHTML);
  }

  // 获取当前主题
  getCurrentTopic() {
    return this.currentTopic;
  }

  // 检查是否打开
  isModalOpen() {
    return this.isOpen;
  }
}

// 创建全局帮助系统实例
let helpSystem;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
  helpSystem = new HelpSystem();
  window.helpSystem = helpSystem; // 导出到全局
});

// 导出类
if (typeof module !== 'undefined' && module.exports) {
  module.exports = HelpSystem;
}