# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

这是一个 **Coze 工作流平台**,提供现代化的工作流商店和执行界面。项目支持通过网关或直连方式调用 Coze API,实现工作流的流式执行、异步执行和历史查询。

## 核心架构

### 1. 双模式架构
项目支持两种运行模式:

- **网关模式 (Gateway Mode)**: 通过统一 API 网关调用 Coze,使用 OpenAI 兼容格式
  - 配置文件: `config.js` 中的 `gateway` 对象
  - 网关 URL: `https://railway.lsaigc.com/v1`
  - 认证方式: Bearer Token

- **直连模式 (Direct Mode)**: 直接调用 Coze API
  - 使用 OAuth JWT 认证
  - 需要配置私钥文件 (`coze_private_key.pem`)
  - 支持国内版 (`api.coze.cn`) 和国际版 (`api.coze.com`)

### 2. 核心模块

- **simple-server.js**: Express 主服务器,处理所有 HTTP 请求
- **core-workflow-api.js**: Coze API 封装层,支持网关和直连两种模式
- **workflows.js**: 工作流配置管理,定义所有可用工作流
- **gateway-config-manager.js**: 运行时网关配置管理
- **file-upload-handler.js**: 文件上传处理 (图片/视频/音频)
- **app.js**: 前端应用状态管理和 UI 交互
- **index.html**: 单页应用入口

### 3. API 流程

```
Client → simple-server.js → core-workflow-api.js → [Gateway/Direct] → Coze API
                                                            ↓
                            SSE Stream ← processWorkflowStream()
```

## 开发命令

### 启动服务
```bash
# 使用 bun (推荐)
bun start

# 使用 npm
npm start

# 开发模式 (自动重启)
bun run dev
# 或
npm run dev
```

### 访问地址
- 主页: `http://localhost:9005`
- API 健康检查: `http://localhost:9005/api/health`
- 配置状态: `http://localhost:9005/api/config/status`
- 工作流列表: `http://localhost:9005/api/workflows/list`

## 配置说明

### 环境变量
```bash
# 服务端口
PORT=9005

# 服务器基础URL（用于文件上传路径转换）
# 本地开发: http://localhost:9005
# 生产环境: https://coze.lsaigc.com
SERVER_BASE_URL=http://localhost:9005

# Coze 区域 (cn 或 en)
COZE_REGION=cn

# 私钥路径 (直连模式)
COZE_PRIVATE_KEY_PATH=./coze/coze_private_key.pem
```

**重要**: 参考 `.env.example` 文件创建 `.env` 来配置环境变量。

### 网关配置 (config.js)
```javascript
gateway: {
  USE_GATEWAY: true,  // 启用网关模式
  GATEWAY_BASE_URL: 'https://railway.lsaigc.com/v1',
  GATEWAY_API_KEY: 'sk-xxxxx',
  GATEWAY_MODEL: 'coze-workflow',
  DEFAULT_WORKFLOW_ID: '7549079559813087284'
}
```

### 直连配置 (config.js)
```javascript
cn: {
  COZE_BASE_URL: 'https://api.coze.cn',
  auth: {
    oauth_jwt: {
      COZE_APP_ID: 'your_app_id',
      COZE_KEY_ID: 'your_key_id',
      COZE_AUD: 'api.coze.cn'
    }
  }
}
```

## 工作流管理

### 添加新工作流
在 `workflows.js` 中的 `workflows` 数组添加配置:

```javascript
{
  id: '7549079559813087284',           // Coze 工作流 ID (必填)
  name: '工作流名称',                   // 显示名称 (必填)
  description: '工作流描述',            // 描述信息
  icon: '🎬',                          // 图标
  category: '创作',                     // 分类: 娱乐/设计/写作/分析/创作/功能
  coverVideo: 'https://...',           // 封面视频 URL (可选)
  coverImage: 'https://...',           // 封面图片 URL (可选)
  inputs: [                            // 输入参数定义
    {
      key: 'input',                    // 参数键名
      type: 'text',                    // 类型: text/image/video/audio/other
      label: '参数标签',
      placeholder: '提示文本',
      required: true,                  // 是否必填
      defaultValue: '默认值'
    }
  ],
  outputFormat: 'text',                // 输出格式
  duration: 5,                         // 预计耗时 (分钟)
  balanceCost: 15                      // 余额消耗
}
```

### 工作流分类
- **娱乐**: 游戏、趣味应用
- **设计**: 图像生成、设计辅助
- **写作**: 文本创作
- **分析**: 数据分析、调研
- **创作**: 视频生成、多媒体创作
- **功能**: 工具类功能

## 文件上传

### 上传 API
```javascript
// 图片上传
POST /api/upload/image
Content-Type: multipart/form-data
Body: { image: File }

// 视频上传
POST /api/upload/video
Body: { video: File }

// 音频上传
POST /api/upload/audio
Body: { audio: File }

// 通用文件上传
POST /api/upload/file
Body: { file: File }
```

### 文件路径处理
文件上传后会自动根据环境配置转换URL：

- **上传返回**: 相对路径 `/uploads/images/xxx.jpg`
- **本地开发**: 自动转换为 `http://localhost:9005/uploads/images/xxx.jpg`
- **生产环境**: 自动转换为 `https://coze.lsaigc.com/uploads/images/xxx.jpg`
- **转换逻辑**: `workflows.js:buildWorkflowParameters()` 中
- **配置方式**: 通过 `SERVER_BASE_URL` 环境变量或 `config.js` 中的 `server.BASE_URL` 配置

**示例日志**:
```
🔗 文件路径转换: /uploads/images/image-xxx.jpg → http://localhost:9005/uploads/images/image-xxx.jpg
```

## 流式响应处理

### SSE 事件类型
```javascript
// 消息事件
event: message
data: { content: "内容", timestamp: "..." }

// 进度事件 (测试模式)
event: progress
data: { current: 1, total: 5, stage: "步骤描述" }

// 错误事件
event: error
data: { error_message: "错误信息", error_code: "ERROR_CODE" }

// 完成事件
event: done
data: { message: "完成", timestamp: "..." }

// 中断事件 (需要用户输入)
event: interrupt
data: { ... }
```

### 网关 SSE 格式
网关返回标准 OpenAI 流式格式:
```
data: {"choices":[{"delta":{"content":"文本"},"finish_reason":null}]}
data: [DONE]
```

解析逻辑在 `core-workflow-api.js:parseGatewayStream()`

## 测试模式

当未配置 Coze API 或网关时,系统自动进入测试模式:
- 模拟工作流执行流程
- 返回模拟的 SSE 事件流
- 不会真实调用 Coze API
- 适合前端开发和 UI 测试

判断逻辑: `simple-server.js:isCozeConfigured()`

## API 端点

### 工作流相关
- `GET /api/workflows/list` - 获取所有工作流 (支持 `?category=分类` 过滤)
- `GET /api/workflows/:workflowId` - 获取单个工作流配置
- `POST /api/workflows/:workflowId/run` - 执行工作流 (流式)
- `POST /api/workflows/:workflowId/run-async` - 异步执行工作流
- `GET /api/workflows/:workflowId/history/:executeId` - 查询执行历史
- `POST /api/workflows/:workflowId/resume` - 恢复中断的工作流

### 配置相关
- `GET /api/health` - 健康检查
- `GET /api/config/status` - 获取配置状态
- `POST /api/config/gateway` - 动态设置网关配置

### 运行时网关配置
可通过请求头动态设置网关:
```
X-Gateway-Key: sk-xxxxx
X-Gateway-Url: https://gateway.example.com/v1
```

## 错误处理

### Coze API 错误格式化
`core-workflow-api.js:formatCozeError()` 统一处理:
- 提取 `X-Tt-Logid` 用于调试
- 解析 `error_code` 和 `error_message`
- 转换 HTTP 状态码为友好消息

### 网关错误映射
- 401: 认证失败
- 403: 权限不足
- 404: 接口不存在
- 429: 请求限流
- 5xx: 服务器错误

## 前端架构

### 状态管理
`app.js` 中的 `AppState` 对象管理全局状态:
- `workflows`: 工作流列表
- `selectedWorkflow`: 当前选中的工作流
- `currentPage`: 当前页面 (store/run/history)
- `executionHistory`: 执行历史 (存储在 localStorage)
- `apiMode`: 运行模式 (test/production)

### 页面组件
- **工作流商店**: 浏览和选择工作流
- **工作流运行**: 填写参数并执行
- **执行历史**: 查看历史记录

### 工具函数
`app.js:Utils` 提供:
- Toast 通知显示
- 加载状态管理
- 时间格式化
- 持续时间格式化

## 依赖说明

### 后端依赖
```json
{
  "@coze/api": "^1.0.0",      // Coze 官方 SDK (直连模式)
  "axios": "^1.6.0",          // HTTP 客户端 (网关模式)
  "express": "^4.18.0",       // Web 框架
  "multer": "^1.4.4"          // 文件上传处理
}
```

### ES Module
项目使用 ES Module (`"type": "module"`):
- 使用 `import/export` 语法
- 需要显式指定文件扩展名 `.js`

## 部署注意事项

1. **私钥文件**: 直连模式需要 `coze_private_key.pem`,不要提交到 Git
2. **网关密钥**: 敏感信息,使用环境变量注入
3. **端口配置**: 默认 9005,生产环境通过 `PORT` 环境变量设置
4. **服务器URL**: 生产环境设置 `SERVER_BASE_URL=https://coze.lsaigc.com`
5. **CORS**: 已启用 `Access-Control-Allow-Origin: *`
6. **文件大小**: 限制 50MB (`express.json({ limit: '50mb' })`)
7. **上传目录**: 自动创建 `uploads/images`, `uploads/videos`, `uploads/audio`

### 本地开发 vs 生产环境

| 配置项 | 本地开发 | 生产环境 |
|--------|----------|----------|
| SERVER_BASE_URL | `http://localhost:9005` | `https://coze.lsaigc.com` |
| PORT | `9005` | 由托管平台指定 |
| 文件访问 | `http://localhost:9005/uploads/...` | `https://coze.lsaigc.com/uploads/...` |

生产环境部署时,设置环境变量：
```bash
export SERVER_BASE_URL=https://coze.lsaigc.com
export PORT=9005
```

## 调试技巧

### 查看日志
服务器日志使用 emoji 前缀便于识别:
- 🚀 启动/执行
- 📋 参数/配置
- ✅ 成功
- ❌ 错误
- 🔍 查询
- 🌐 网关
- 🧪 测试模式
- 💡 提示

### 测试连接
```javascript
import { testApiConnection } from './core-workflow-api.js';
await testApiConnection();
```

### 模拟执行
不配置 API 即可进入测试模式,查看前端交互和流式响应处理逻辑。

## 参考文档

- Coze 集成指南: `coze衔接.md`
- OpenAI 兼容格式: 网关模式使用标准 Chat Completions API
- 工作流配置: 在 Coze 开发者平台获取工作流 ID 和参数定义
