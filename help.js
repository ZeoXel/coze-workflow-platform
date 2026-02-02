// 帮助系统配置
const HelpConfig = {
  // 帮助词条配置
  topics: [
    {
      id: 'getting-started',
      title: ' 快速开始',
      icon: 'fas fa-rocket',
      category: 'basic'
    },
    {
      id: 'workflow-store',
      title: ' 工作流商店',
      icon: 'fas fa-store',
      category: 'basic'
    },
    {
      id: 'workflow-execution',
      title: ' 执行工作流',
      icon: 'fas fa-play',
      category: 'basic'
    },
    {
      id: 'parameters',
      title: ' 参数配置',
      icon: 'fas fa-cogs',
      category: 'basic'
    },
    {
      id: 'sync-vs-async',
      title: ' 同步执行与异步执行',
      icon: 'fas fa-sync-alt',
      category: 'advanced'
    },
    {
      id: 'execution-history',
      title: ' 执行历史',
      icon: 'fas fa-history',
      category: 'basic'
    },
    {
      id: 'media-gallery',
      title: ' 媒体画廊',
      icon: 'fas fa-images',
      category: 'basic'
    },
    {
      id: 'error-handling',
      title: ' 错误处理',
      icon: 'fas fa-exclamation-triangle',
      category: 'advanced'
    },
    {
      id: 'billing-system',
      title: ' (暂未上线)计费系统',
      icon: 'fas fa-coins',
      category: 'advanced'
    },
    {
      id: 'faq',
      title: ' 常见问题',
      icon: 'fas fa-question',
      category: 'support'
    }
  ],

  // 帮助内容配置
  content: {
    'getting-started': {
      title: ' 快速开始',
      description: '欢迎使用零素觉醒工作流平台！这里是您的快速入门指南。',
      sections: [
        {
          title: '什么是零素觉醒工作流平台？',
          content: `
            <p>零素觉醒工作流平台是一个强大的自动化工具，让您可以轻松运行各种AI工作流。</p>
            <ul>
              <li><strong> 简单易用</strong>：直观的界面，无需编程知识</li>
              <li><strong> 高效执行</strong>：支持同步和异步执行模式</li>
              <li><strong> 历史记录</strong>：完整的执行历史和结果管理</li>
            </ul>
          `
        },
        {
          title: '基本使用流程',
          content: `
            <div class="help-steps">
              <div class="step">
                <div class="step-number">1</div>
                <div class="step-content">
                  <h4>选择工作流</h4>
                  <p>在工作流商店中浏览并选择您需要的工作流</p>
                </div>
              </div>
              <div class="step">
                <div class="step-number">2</div>
                <div class="step-content">
                  <h4>配置参数</h4>
                  <p>根据工作流要求填写必要的输入参数</p>
                </div>
              </div>
              <div class="step">
                <div class="step-number">3</div>
                <div class="step-content">
                  <h4>执行工作流</h4>
                  <p>点击“执行工作流按钮”开始执行，网页将监控执行进度</p>
                </div>
              </div>
              <div class="step">
                <div class="step-number">4</div>
                <div class="step-content">
                  <h4>查看结果</h4>
                  <p>工作流执行完成后，将弹窗给出最终结果。后续进入执行历史查询</p>
                </div>
              </div>
            </div>
            <div class="step">
                <div class="step-number">4</div>
                <div class="step-content">
                  <h4>媒体画廊</h4>
                  <p>执行结果中的图片与视频资源将呈现在媒体画廊中</p>
                </div>
              </div>
            </div>
          `
        }
      ],
      images: [
        {
          src: '/images/help/workflow-overview.png',
          alt: '工作流概览',
          caption: '工作流执行器主界面'
        }
      ]
    },

    'workflow-store': {
      title: ' 工作流商店',
      description: '在工作流商店中发现和选择适合您需求的工作流。',
      sections: [
        {
          title: '浏览工作流',
          content: `
            <p>工作流商店提供了丰富的预配置工作流，涵盖多个领域：</p>
            <ul>
              <li><strong> 创作类</strong>：视频生成、图像处理、内容创作</li>
              <li><strong> 分析类</strong>：数据分析、市场调研、报告生成</li>
              <li><strong> 娱乐类</strong>：游戏、互动内容</li>
              <li><strong> 测试类</strong>：开发者用于测试网站的工作流，没有实际功能，请勿使用</li>
            </ul>
          `
        },
        {
          title: '工作流信息',
          content: `
            <p>每个工作流卡片显示以下信息：</p>
            <ul>
              <li><strong> 名称和描述</strong>：工作流的功能说明</li>
              <li><strong> 预计时长</strong>：执行所需的大概时间</li>
              <li><strong> 消耗零素</strong>：执行需要的零素成本</li>
              <li><strong> 预览视频</strong>：展示工作流效果的示例</li>
            </ul>
          `
        },
        {
          title: '搜索和筛选',
          content: `
            <p>使用搜索和筛选功能快速找到需要的工作流：</p>
            <ul>
              <li><strong> 关键词搜索</strong>：输入关键词搜索相关工作流</li>
              <li><strong> 分类筛选</strong>：按类别筛选工作流</li>
            </ul>
          `
        }
      ],
      images: [
        {
          src: '/images/help/workflow-store.png',
          alt: '工作流商店',
          caption: '丰富的工作流选择'
        }
      ]
    },

    'workflow-execution': {
      title: ' 执行工作流',
      description: '了解如何正确执行工作流并监控执行过程。',
      sections: [
        {
          title: '执行模式选择',
          content: `
            <p>技术上，系统提供两种执行模式。但出于稳定性考虑，零素觉醒平台只提供异步执行：</p>
            <div class="comparison-table">
              <table>
                <thead>
                  <tr>
                    <th>特性</th>
                    <th>同步执行</th>
                    <th>异步执行</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>实时反馈</td>
                    <td> 实时流式输出</td>
                    <td> 有限轮询状态更新</td>
                  </tr>
                  <tr>
                    <td>页面要求</td>
                    <td> 执行时需保持页面打开</td>
                    <td> 可关闭页面，后续可在执行历史中查询</td>
                  </tr>
                  <tr>
                    <td>适用场景</td>
                    <td>短时间任务，上限10分钟</td>
                    <td>长时间任务，上限30分钟</td>
                  </tr>
                  <tr>
                    <td>结果获取</td>
                    <td>立即显示</td>
                    <td>需要查询</td>
                  </tr>
                </tbody>
              </table>
            </div>
          `
        },
      ],
    },

    'parameters': {
      title: ' 参数配置',
      description: '正确配置工作流参数是成功执行的关键。',
      sections: [
        {
          title: '参数类型',
          content: `
            <p>工作流支持多种参数类型：</p>
            <ul>
              <li><strong> 文本输入</strong>：普通文本、长文本、富文本</li>
              <li><strong> 图片上传</strong>：支持多种图片格式</li>
              <li><strong> 视频上传</strong>：支持常见视频格式</li>
              <li><strong> 音频上传</strong>：支持音频文件输入</li>
              <li><strong> 数值输入</strong>：整数、小数、范围选择</li>
              <li><strong> 选择输入</strong>：单选、多选、下拉选择</li>
            </ul>
          `
        },
        {
          title: '参数验证',
          content: `
            <p>系统会自动验证参数的有效性：</p>
            <ul>
              <li><strong> 必填检查</strong>：确保必需参数已填写</li>
              <li><strong> 格式验证</strong>：检查参数格式是否正确</li>
              <li><strong> 范围检查</strong>：验证数值是否在允许范围内</li>
              <li><strong> 文件检查</strong>：验证上传文件的类型和大小</li>
            </ul>
          `
        }
      ]
    },

    'sync-vs-async': {
      title: '同步执行与异步执行',
      description: '深入了解两种执行模式的区别和适用场景。',
      sections: [
        {
          title: '同步执行详解',
          content: `
            <p><strong>同步执行</strong>提供实时的执行体验：</p>
            <ul>
              <li><strong>🔴 实时流</strong>：通过StreamEvents获取实时输出，可以取消</li>
              <li><strong>📱 即时反馈</strong>：有进度条，每个执行步骤都会立即显示</li>
              <li><strong>🎯 适合场景</strong>：短时间任务（1-10分钟），超过10分钟工作流会显示超时</li>
              <li><strong>⚠️ 注意事项</strong>：需要保持浏览器标签页打开</li>
            </ul>
          `
        },
        {
          title: '异步执行详解',
          content: `
            <p><strong>异步执行</strong>适合长时间运行的任务：</p>
            <ul>
              <li><strong>🚀 后台运行</strong>：任务在服务器后台执行</li>
              <li><strong>🔄 状态轮询</strong>：浏览器标签页打开期间，以60秒为周期查询执行状态，上限40次</li>
              <li><strong>🎯 适合场景</strong>：长时间任务（10分钟以上）</li>
              <li><strong>✅ 优势</strong>：可以关闭页面，稍后在执行历史界面中查看结果</li>
            </ul>
          `
        }
      ]
    },

    'execution-history': {
      title: ' 执行历史',
      description: '管理和查看您的工作流执行历史记录。',
      sections: [
        {
          title: '历史记录功能',
          content: `
            <p>执行历史页面提供完整的记录管理：</p>
            <ul>
              <li><strong> 执行列表</strong>：按时间倒序显示所有执行记录</li>
              <li><strong> 状态筛选</strong>：按执行状态筛选记录</li>
              <li><strong> 详细信息</strong>：查看每次执行的详细信息</li>
              <li><strong> 重新执行</strong>：一键重新执行相同工作流</li>
            </ul>
          `
        },
        {
          title: '状态说明',
          content: `
            <p>执行记录的状态含义：</p>
            <ul>
              <li><strong> 运行中</strong>：任务正在执行</li>
              <li><strong> 成功</strong>：任务执行完成</li>
              <li><strong> 失败</strong>：任务执行出错</li>
              <li><strong> 已取消</strong>：出现在同步任务中，用户主动取消</li>
              <li><strong> 未知</strong>：出现在异步任务中，任务状态未知需要查询</li>
            </ul>
          `
        }
      ]
    },

    'media-gallery': {
      title: ' 媒体画廊',
      description: '集中管理和浏览工作流生成的所有媒体文件。',
      sections: [
        {
          title: '画廊概览',
          content: `
            <p>媒体画廊是您的创作成果展示中心：</p>
            <ul>
              <li><strong> 统一管理</strong>：所有工作流生成的图片和视频集中展示</li>
              <li><strong> 智能分类</strong>：按媒体类型和工作流自动分类</li>
              <li><strong> 快速预览</strong>：支持图片和视频的快速预览</li>
              <li><strong> 批量操作</strong>：支持批量下载和管理</li>
            </ul>
          `
        },
        {
          title: '媒体类型支持',
          content: `
            <p>画廊支持多种媒体类型：</p>
            <div class="media-types">
              <div class="media-type-card">
                <i class="fas fa-image"></i>
                <h4>图片文件</h4>
                <p>JPG、PNG、GIF、WebP等格式的图片文件</p>
              </div>
              <div class="media-type-card">
                <i class="fas fa-video"></i>
                <h4>视频文件</h4>
                <p>MP4、MOV、AVI、WebM等格式的视频文件</p>
              </div>
            </div>
          `
        },
        {
          title: '筛选和搜索',
          content: `
            <p>强大的筛选功能帮您快速找到需要的媒体：</p>
            <ul>
              <li><strong> 媒体类型筛选</strong>：按图片、视频类型筛选</li>
              <li><strong> 工作流筛选</strong>：按生成媒体的工作流筛选</li>
              <li><strong> 时间排序</strong>：按创建时间排序显示</li>
              <li><strong> 视图切换</strong>：支持网格视图和列表视图</li>
            </ul>
          `
        },
        {
          title: '媒体操作',
          content: `
            <p>每个媒体项目支持多种操作：</p>
            <ul>
              <li><strong> 预览</strong>：点击预览按钮或媒体项目查看大图/播放视频</li>
              <li><strong> 再做同款</strong>：一键重新执行生成该媒体的工作流</li>
              <li><strong> 下载</strong>：将媒体文件下载到本地</li>
              <li><strong> 图片缩放</strong>：预览时支持点击放大/缩小图片</li>
            </ul>
          `
        },
        {
          title: '再做同款功能',
          content: `
            <p><strong>"再做同款"</strong>是画廊的特色功能：</p>
            <div class="feature-highlight">
              <h4> 一键重新创作</h4>
              <p>看到喜欢的作品？点击"再做同款"按钮：</p>
              <ol>
                <li>自动跳转到工作流执行界面</li>
                <li>自动选择相同的工作流</li>
                <li>自动填入相同的参数</li>
                <li>确认参数后即可重新执行</li>
              </ol>
              <p class="note"><strong>注意：</strong>文件类型参数需要重新选择上传</p>
            </div>
          `
        },
        {
          title: '图片预览增强',
          content: `
            <p>画廊提供强大的图片预览功能：</p>
            <ul>
              <li><strong> 点击放大</strong>：点击图片可放大查看细节</li>
              <li><strong> 缩放控制</strong>：支持鼠标点击切换放大/缩小</li>
              <li><strong> 全屏预览</strong>：模态框方式全屏预览</li>
              <li><strong> 快捷操作</strong>：预览时可直接复制链接或新窗口打开</li>
              <li><strong> 键盘支持</strong>：ESC键快速关闭预览</li>
            </ul>
          `
        },
        {
          title: '视频播放功能',
          content: `
            <p>视频文件的专业播放体验：</p>
            <ul>
              <li><strong> 内置播放器</strong>：支持常见视频格式播放</li>
              <li><strong> 播放控制</strong>：暂停、快进、音量控制</li>
              <li><strong> 全屏播放</strong>：支持全屏模式观看</li>
              <li><strong> 下载支持</strong>：可直接下载视频文件</li>
            </ul>
          `
        },
        {
          title: '分页浏览',
          content: `
            <p>当媒体文件较多时，分页功能提供流畅的浏览体验：</p>
            <ul>
              <li><strong> 智能分页</strong>：每页显示适量媒体项目</li>
              <li><strong> 页码导航</strong>：快速跳转到指定页面</li>
              <li><strong> 页面信息</strong>：显示当前页和总页数</li>
              <li><strong> 响应式设计</strong>：适配不同屏幕尺寸</li>
            </ul>
          `
        },
        {
          title: '使用技巧',
          content: `
            <div class="tips-section">
              <h4> 高效使用技巧</h4>
              <ul>
                <li><strong>快速预览</strong>：直接点击媒体项目即可预览</li>
                <li><strong>批量管理</strong>：使用筛选功能快速找到特定类型的媒体</li>
                <li><strong>创作迭代</strong>：利用"再做同款"功能快速迭代创作</li>
                <li><strong>视图切换</strong>：根据需要在网格和列表视图间切换</li>
                <li><strong>定期整理</strong>：定期查看和整理画廊中的媒体文件</li>
              </ul>
            </div>
          `
        }
      ],
      images: [
        {
          src: '/images/help/media-gallery.png',
          alt: '媒体画廊',
          caption: '媒体画廊主界面'
        },
        {
          src: '/images/help/gallery-preview.png',
          alt: '媒体预览',
          caption: '图片预览和缩放功能'
        }
      ]
    },

    'error-handling': {
      title: '🚨 错误处理',
      description: '了解常见错误类型和解决方法。',
      sections: [
        {
          title: '常见错误类型',
          content: `
            <p>系统可能遇到的错误类型：</p>
            <ul>
              <li><strong>🔌 网络错误</strong>：连接超时、网络中断</li>
              <li><strong>🔑 认证错误</strong>：API密钥无效或过期</li>
              <li><strong>📝 参数错误</strong>：输入参数格式不正确</li>
              <li><strong>💰 余额不足</strong>：账户积分不够执行工作流</li>
              <li><strong>⚙️ 服务器错误</strong>：后端服务异常</li>
            </ul>
          `
        },
        {
          title: '错误解决步骤',
          content: `
            <p>遇到错误时的处理步骤：</p>
            <ol>
              <li><strong>查看错误信息</strong>：仔细阅读错误提示</li>
              <li><strong>检查参数</strong>：确认输入参数是否正确</li>
              <li><strong>检查网络</strong>：确保网络连接正常</li>
              <li><strong>重试执行</strong>：稍等片刻后重新尝试</li>
              <li><strong>联系支持</strong>：如问题持续，联系技术支持</li>
            </ol>
          `
        }
      ]
    },

    'billing-system': {
      title: '计费系统',
      description: '了解零素计费系统的工作原理。',
      sections: [
        {
          title: '计费模式',
          content: `
            <p>系统预计采用预扣费模式：</p>
            <ul>
              <li><strong>💳 预扣费</strong>：执行前先扣除预计所需积分</li>
              <li><strong>✅ 余额检查</strong>：确保账户有足够积分</li>
              <li><strong>🔄 失败退款</strong>：执行失败时，自动退还全额积分</li>
              <li><strong>📊 差额退回</strong>：由于模型原因导致执行结果不全的，返还部分积分</li>
            </ul>
          `
        },
        {
          title: '定价策略',
          content: `
            <p>工作流的定价固定，基于以下因素：</p>
            <ul>
              <li><strong>⚡ 计算复杂度</strong>：算法复杂程度</li>
              <li><strong>⏱️ 执行时长</strong>：预计运行时间</li>
              <li><strong>🎯 输出质量</strong>：结果的质量和精度</li>
              <li><strong>💾 资源消耗</strong>：CPU、内存、存储使用</li>
            </ul>
          `
        }
      ]
    },


    'faq': {
      title: '❓ 常见问题',
      description: '用户最常询问的问题和答案。',
      sections: [
        {
          title: '使用相关',
          content: `
            <div class="faq-item">
              <h4>Q: 工作流执行需要多长时间？</h4>
              <p>A: 执行时间因工作流而异，从几分钟到几十分钟不等。每个工作流都标注了预计执行时长，具体时间由提示词复杂度决定。</p>
            </div>
            <div class="faq-item">
              <h4>Q: 可以同时执行多个工作流吗？</h4>
              <p>A: 目前单个标签页仅支持单个工作流执行，需要等待当前任务完成后再执行下一个。可以复制标签页以多开任务。</p>
            </div>
            <div class="faq-item">
              <h4>Q: 执行失败后积分会退还吗？</h4>
              <p>A: 是的，如果工作流执行失败，系统会自动退还已扣除的积分。</p>
            </div>
            <div class="faq-item">
              <h4>Q: 画廊中的媒体文件会保存多久？</h4>
              <p>A: 媒体文件会从执行历史中自动提取显示，保存时间为三年。</p>
            </div>
            <div class="faq-item">
              <h4>Q: "再做同款"功能如何使用？</h4>
              <p>A: 在画廊中点击任意媒体项目的"再做同款"按钮，系统会自动跳转到执行界面并填入相同参数。</p>
            </div>
          `
        },
        {
          title: '技术相关',
          content: `
            <div class="faq-item">
              <h4>Q: 支持哪些文件格式？</h4>
              <p>A: 图片支持JPG、PNG、GIF等常见格式；视频支持MP4、MOV等；音频支持MP3、WAV等。</p>
            </div>
            <div class="faq-item">
              <h4>Q: 文件大小有限制吗？</h4>
              <p>A: 有的，图片最大10MB，暂无需要上传视频、音频的工作流。</p>
            </div>
            <div class="faq-item">
              <h4>Q: 数据安全如何保障？</h4>
              <p>A: 所有数据传输都使用HTTPS加密，上传的文件会在处理完成后自动删除。</p>
            </div>
            <div class="faq-item">
              <h4>Q: 画廊中的图片可以放大查看吗？</h4>
              <p>A: 可以，点击图片预览后，再次点击图片可以放大查看，支持缩放功能。</p>
            </div>
            <div class="faq-item">
              <h4>Q: 如何批量下载画廊中的媒体文件？</h4>
              <p>A: 目前支持单个文件下载，可以使用筛选功能找到需要的文件后逐个下载。</p>
            </div>
          `
        }
      ]
    }
  },

  // 分类配置
  categories: [
    {
      id: 'basic',
      name: '基础功能',
      icon: 'fas fa-book',
      color: '#3b82f6'
    },
    {
      id: 'advanced',
      name: '高级功能',
      icon: 'fas fa-cogs',
      color: '#8b5cf6'
    },
    {
      id: 'support',
      name: '帮助支持',
      icon: 'fas fa-life-ring',
      color: '#10b981'
    }
  ]
};

// 导出配置
if (typeof module !== 'undefined' && module.exports) {
  module.exports = HelpConfig;
} else if (typeof window !== 'undefined') {
  window.HelpConfig = HelpConfig;
}