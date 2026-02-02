// 简化的Express服务器 - 清理版本
// 首先加载环境变量
import 'dotenv/config';

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import config from './config.js';
import { setRuntimeGatewayConfig } from './gateway-config-manager.js';
import {
  runWorkflowStream,
  runWorkflowAsync,
  getWorkflowHistory,
  resumeWorkflow,
  processWorkflowStream,
  parseOutputContent
} from './core-workflow-api.js';
import { 
  workflows,
  categories 
} from './workflows.js';
import { 
  getAllWorkflows, 
  getWorkflow, 
  buildWorkflowParameters, 
  validateWorkflowParameters,
} from './workflow-funcs.js';
import { 
  imageUpload, 
  videoUpload, 
  audioUpload, 
  fileUpload,
  initializeUploadDirectories,
  getRelativePath
} from './file-upload-handler.js';
import UserExecutionHistoryManager from './user-execution-history-manager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8443;

// 管理员密码配置
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'lsjxaigc'; // 默认密码，建议通过环境变量设置
const ADMIN_SESSION_TIMEOUT = 24 * 60 * 60 * 1000; // 24小时

// 存储管理员会话
const adminSessions = new Map();

// 设置安全头部
app.use((req, res, next) => {
  // 允许在iframe中嵌入（如果需要的话）
  // res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  
  // 或者完全移除X-Frame-Options限制（谨慎使用）
  res.removeHeader('X-Frame-Options');
  
  // 设置其他安全头部
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  
  next();
});

// 初始化用户执行历史管理器
const userHistoryManager = new UserExecutionHistoryManager();

// ==================== 配置检查函数 ====================

function isCozeConfigured() {
  if (config.gateway && config.gateway.USE_GATEWAY) {
    return !!(config.gateway.GATEWAY_API_KEY && config.gateway.GATEWAY_BASE_URL);
  }

  const region = process.env.COZE_REGION || 'cn';
  const cozeConfig = config[region];

  if (!cozeConfig) return false;

  const privateKeyPath = process.env.COZE_PRIVATE_KEY_PATH || './coze/coze_private_key.pem';

  return cozeConfig.auth.oauth_jwt.COZE_APP_ID &&
         cozeConfig.auth.oauth_jwt.COZE_KEY_ID &&
         fs.existsSync(privateKeyPath);
}

function getCozeConfig() {
  if (config.gateway && config.gateway.USE_GATEWAY) {
    return {
      mode: 'gateway',
      gatewayUrl: config.gateway.GATEWAY_BASE_URL,
      gatewayModel: config.gateway.GATEWAY_MODEL,
      hasApiKey: !!config.gateway.GATEWAY_API_KEY,
      defaultWorkflowId: config.gateway.DEFAULT_WORKFLOW_ID
    };
  }

  const region = process.env.COZE_REGION || 'cn';
  const cozeConfig = config[region];

  return {
    mode: 'direct',
    appId: cozeConfig.auth.oauth_jwt.COZE_APP_ID,
    keyId: cozeConfig.auth.oauth_jwt.COZE_KEY_ID,
    aud: cozeConfig.auth.oauth_jwt.COZE_AUD,
    baseUrl: cozeConfig.COZE_BASE_URL,
    privateKeyPath: process.env.COZE_PRIVATE_KEY_PATH || './coze/coze_private_key.pem'
  };
}

// ==================== 中间件配置 ====================
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 初始化上传目录
initializeUploadDirectories();

// ==================== 用户认证中间件 ====================

/**
 * 提取API密钥的中间件
 */
function extractApiKey(req, res, next) {
  // 从多个来源提取API密钥
  const apiKey = req.headers['x-gateway-key'] || 
                 req.headers['x-api-key'] || 
                 req.headers['authorization']?.replace('Bearer ', '') ||
                 req.query.api_key;
  
  req.apiKey = apiKey;
  next();
}

// 应用中间件到所有路由
app.use(extractApiKey);

// 管理文件访问保护中间件
function protectAdminFiles(req, res, next) {
  const adminFiles = [
    '/admin.js',
    '/admin-styles.css'
  ];
  
  // 检查是否访问管理相关文件
  if (adminFiles.some(file => req.path === file)) {
    // 检查referer是否来自管理页面
    const referer = req.get('Referer');
    const isFromAdminPage = referer && (
      referer.includes('/admin.html') || 
      referer.includes('/admin-login.html')
    );
    
    if (!isFromAdminPage) {
      // 不是从管理页面访问，返回403
      return res.status(403).json({
        success: false,
        error: '禁止直接访问管理文件'
      });
    }
  }
  
  next();
}

// 静态文件服务（添加管理文件保护）
app.use(protectAdminFiles);
app.use(express.static(__dirname));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/video', express.static(path.join(__dirname, 'video')));

// ==================== 基础路由 ====================

// 主页
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// 管理后台页面保护
app.get('/admin.html', (req, res) => {
  // 检查是否有有效的管理员令牌
  const token = req.query.token || req.headers['x-admin-token'];
  
  if (!token || !adminSessions.has(token)) {
    // 没有有效令牌，重定向到登录页面
    return res.redirect('/admin-login.html');
  }
  
  const session = adminSessions.get(token);
  if (Date.now() > session.expiresAt) {
    // 会话已过期，清理并重定向
    adminSessions.delete(token);
    return res.redirect('/admin-login.html');
  }
  
  // 有效会话，允许访问
  res.sendFile(path.join(__dirname, 'admin.html'));
});

// 管理员登录页面
app.get('/admin-login.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin-login.html'));
});

// 健康检查
app.get('/api/health', (req, res) => {
  const isConfigured = isCozeConfigured();
  
  res.json({
    success: true,
    message: 'Coze工作流API服务运行正常',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    mode: isConfigured ? 'production' : 'test',
    cozeConfigured: isConfigured,
    workflowCount: workflows.length
  });
});

// 配置状态检查
app.get('/api/config/status', (req, res) => {
  const isConfigured = isCozeConfigured();
  const cozeConfig = getCozeConfig();

  if (cozeConfig.mode === 'gateway') {
    res.json({
      success: true,
      configured: isConfigured,
      mode: isConfigured ? 'production' : 'test',
      config: {
        mode: 'gateway',
        gatewayUrl: cozeConfig.gatewayUrl,
        gatewayModel: cozeConfig.gatewayModel,
        hasApiKey: cozeConfig.hasApiKey,
        defaultWorkflowId: cozeConfig.defaultWorkflowId
      },
      message: isConfigured ?
        '✅ 网关模式已配置，使用网关调用Coze工作流' :
        '🧪 网关未配置，使用模拟调用'
    });
  } else {
    res.json({
      success: true,
      configured: isConfigured,
      mode: isConfigured ? 'production' : 'test',
      config: {
        mode: 'direct',
        hasAppId: !!cozeConfig.appId && cozeConfig.appId !== 'your_coze_app_id_here',
        hasKeyId: !!cozeConfig.keyId && cozeConfig.keyId !== 'your_coze_key_id_here',
        hasPrivateKey: fs.existsSync(cozeConfig.privateKeyPath),
        privateKeyPath: cozeConfig.privateKeyPath,
        aud: cozeConfig.aud
      },
      message: isConfigured ?
        '✅ Coze API已配置，使用真实API调用' :
        '🧪 Coze API未配置，使用模拟调用'
    });
  }
});

// 设置动态网关配置
app.post('/api/config/gateway', (req, res) => {
  try {
    const { key, url } = req.body;

    if (!key || !url) {
      return res.status(400).json({
        success: false,
        error: '缺少必要参数: key 和 url'
      });
    }

    // 设置运行时网关配置
    const result = setRuntimeGatewayConfig({ key, url });

    if (result) {
      res.json({
        success: true,
        message: '网关配置已设置',
        config: {
          url: url,
          hasKey: !!key
        }
      });
    } else {
      res.status(400).json({
        success: false,
        error: '网关配置设置失败'
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== 工作流API ====================

// 获取所有工作流配置
app.get('/api/workflows/list', (req, res) => {
  try {
    const { category } = req.query;
    let workflows;

    if (category && category !== 'all') {
      workflows = getAllWorkflows().filter(w => w.category === category);
    } else {
      workflows = getAllWorkflows();
    }

    res.json({
      success: true,
      workflows,
      categories
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// 获取单个工作流配置
app.get('/api/workflows/:workflowId', (req, res) => {
  try {
    const { workflowId } = req.params;
    const workflow = getWorkflow(workflowId);
    
    if (!workflow) {
      return res.status(404).json({
        success: false,
        error: '工作流不存在'
      });
    }

    res.json({
      success: true,
      workflow
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// 执行工作流（流式）
app.post('/api/workflows/:workflowId/run', async (req, res) => {
  const { workflowId } = req.params;
  const formData = req.body;

  // 创建执行记录
  const executionId = `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const startTime = new Date().toISOString();
  let executionRecord = {
    id: executionId,
    workflowId: workflowId,
    parameters: formData,
    startTime: startTime,
    status: 'running',
    messages: [],
    result: null,
    error: null
  };

  try {
    const gatewayKey = req.headers['x-gateway-key'];
    const gatewayUrl = req.headers['x-gateway-url'];

    console.log('🔍 检查请求头:', {
      hasGatewayKey: !!gatewayKey,
      hasGatewayUrl: !!gatewayUrl,
      gatewayKey: gatewayKey ? gatewayKey.substring(0, 20) + '...' : 'none',
      gatewayUrl: gatewayUrl || 'none'
    });

    if (gatewayKey && gatewayUrl) {
      console.log('🔧 使用请求头中的网关配置');
      setRuntimeGatewayConfig({
        key: gatewayKey,
        url: gatewayUrl
      });
    } else {
      if (config.gateway && config.gateway.USE_GATEWAY) {
        if (!config.gateway.GATEWAY_API_KEY || !config.gateway.GATEWAY_BASE_URL) {
          return res.status(401).json({
            success: false,
            error: '未配置网关密钥,无法执行工作流',
            code: 'GATEWAY_NOT_CONFIGURED'
          });
        }
      } else if (!isCozeConfigured()) {
        return res.status(401).json({
          success: false,
          error: '未配置Coze API,无法执行工作流',
          code: 'API_NOT_CONFIGURED'
        });
      }
    }

    const workflow = getWorkflow(workflowId);
    if (!workflow) {
      return res.status(404).json({
        success: false,
        error: '工作流不存在'
      });
    }

    const validation = validateWorkflowParameters(workflowId, formData);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: '参数验证失败',
        details: validation.errors
      });
    }

    const parameters = buildWorkflowParameters(workflowId, formData);
    console.log('🚀 执行工作流:', workflowId);
    console.log('📋 参数:', JSON.stringify(parameters, null, 2));

    // 设置SSE响应头
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control'
    });

    // 发送SSE消息的辅助函数
    const sendSSE = (event, data) => {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    // 检查是否为测试模式或配置不完整
    const isTestMode = !isCozeConfigured();

    if (isTestMode) {
      console.log('🧪 运行在测试模式');
      // 模拟工作流执行
      await simulateWorkflowExecution(workflowId, parameters, sendSSE, res);
    } else {
      try {
        // 真实的工作流执行
        const stream = await runWorkflowStream(workflowId, parameters);

        // 处理流式响应
        await processWorkflowStream(stream, {
          onMessage: (data) => {
            console.log('📨 收到消息:', data);
            const parsedContent = parseOutputContent(data.content || '');
            const messageData = {
              ...data,
              parsed_content: parsedContent,
              timestamp: new Date().toISOString()
            };
            
            // 保存消息到执行记录
            executionRecord.messages.push(messageData);
            
            sendSSE('message', messageData);
          },
          onError: (error) => {
            console.error('❌ 工作流错误:', error);
            const errorData = {
              error_message: error.error_message || '工作流执行失败',
              error_code: error.error_code || 'WORKFLOW_ERROR',
              timestamp: new Date().toISOString()
            };
            
            // 更新执行记录状态
            executionRecord.status = 'error';
            executionRecord.error = errorData;
            executionRecord.endTime = new Date().toISOString();
            executionRecord.duration = new Date(executionRecord.endTime) - new Date(executionRecord.startTime);
            
            // 保存执行历史
            if (req.apiKey) {
              userHistoryManager.addExecution(req.apiKey, executionRecord).catch(err => {
                console.error('❌ 保存执行历史失败:', err);
              });
            }
            
            sendSSE('error', errorData);
          },
          onDone: (data) => {
            console.log('✅ 工作流完成:', data);
            const doneData = {
              message: '工作流执行完成',
              data: data,
              timestamp: new Date().toISOString()
            };
            
            // 更新执行记录状态
            executionRecord.status = 'success';
            executionRecord.result = data;
            executionRecord.endTime = new Date().toISOString();
            executionRecord.duration = new Date(executionRecord.endTime) - new Date(executionRecord.startTime);
            
            // 保存执行历史
            if (req.apiKey) {
              userHistoryManager.addExecution(req.apiKey, executionRecord).catch(err => {
                console.error('❌ 保存执行历史失败:', err);
              });
            }
            
            sendSSE('done', doneData);
            res.end();
          },
          onInterrupt: (data) => {
            console.log('⚠️ 工作流中断:', data);
            const interruptData = {
              message: '工作流需要用户输入',
              data: data,
              timestamp: new Date().toISOString()
            };
            
            // 更新执行记录状态
            executionRecord.status = 'interrupted';
            executionRecord.interruptData = data;
            
            sendSSE('interrupt', interruptData);
          }
        });
      } catch (error) {
        console.error('❌ 执行工作流失败:', error);
        const errorData = {
          error_message: error.message || '工作流执行失败',
          error_code: 'EXECUTION_ERROR',
          timestamp: new Date().toISOString()
        };
        
        // 更新执行记录状态
        executionRecord.status = 'error';
        executionRecord.error = errorData;
        executionRecord.endTime = new Date().toISOString();
        executionRecord.duration = new Date(executionRecord.endTime) - new Date(executionRecord.startTime);
        
        // 保存执行历史
        if (req.apiKey) {
          userHistoryManager.addExecution(req.apiKey, executionRecord).catch(err => {
            console.error('❌ 保存执行历史失败:', err);
          });
        }
        
        sendSSE('error', errorData);
        res.end();
      }
    }

  } catch (error) {
    console.error('❌ 处理请求失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '服务器内部错误'
    });
  }
});

// 模拟工作流执行函数
async function simulateWorkflowExecution(workflowId, parameters, sendSSE, res) {
  const workflow = getWorkflow(workflowId);
  
  try {
    // 发送开始消息
    sendSSE('message', {
      content: `🚀 开始执行工作流: ${workflow.name}`,
      timestamp: new Date().toISOString()
    });

    // 模拟处理参数
    await new Promise(resolve => setTimeout(resolve, 1000));
    sendSSE('message', {
      content: `📋 处理输入参数: ${Object.keys(parameters).length} 个参数`,
      timestamp: new Date().toISOString()
    });

    // 模拟执行步骤
    const steps = [
      '初始化工作流环境',
      '验证输入参数',
      '执行核心逻辑',
      '生成输出结果',
      '清理临时资源'
    ];

    for (let i = 0; i < steps.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 1200));
      
      sendSSE('progress', {
        current: i + 1,
        total: steps.length,
        stage: steps[i],
        timestamp: new Date().toISOString()
      });
      
      sendSSE('message', {
        content: `⚙️ ${steps[i]}...`,
        timestamp: new Date().toISOString()
      });
    }

    // 模拟生成结果
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 根据工作流类型生成不同的模拟结果
    let resultContent = '';
    switch (workflowId) {
      case '7520444303086125096': // 石头剪刀布
        const choices = ['石头', '剪刀', '布'];
        const aiChoice = choices[Math.floor(Math.random() * choices.length)];
        const userChoice = parameters.input || '石头';
        let result = '';
        
        if (userChoice === aiChoice) {
          result = '平局！';
        } else if (
          (userChoice === '石头' && aiChoice === '剪刀') ||
          (userChoice === '剪刀' && aiChoice === '布') ||
          (userChoice === '布' && aiChoice === '石头')
        ) {
          result = '你赢了！🎉';
        } else {
          result = '我赢了！😄';
        }
        
        resultContent = `🎮 石头剪刀布游戏结果：\n你出了：${userChoice}\n我出了：${aiChoice}\n结果：${result}`;
        break;
        
      case '7501537066423074827': // 工业设计调研
        resultContent = `🔍 ${parameters.input || '智能手机'}产品调研报告：\n\n1. 市场分析\n- 当前市场规模：XXX亿元\n- 主要竞争对手：品牌A、品牌B、品牌C\n\n2. 设计趋势\n- 简约化设计\n- 可持续材料使用\n- 智能化集成\n\n3. 用户需求\n- 功能性需求\n- 美观性需求\n- 价格敏感度\n\n4. 建议\n- 关注用户体验\n- 注重环保材料\n- 平衡功能与成本`;
        break;
        
      default:
        resultContent = `✅ 工作流 "${workflow.name}" 执行完成！\n\n输入参数：\n${Object.entries(parameters).map(([key, value]) => `- ${key}: ${value}`).join('\n')}\n\n这是一个模拟执行结果。在生产环境中，这里会显示真实的工作流输出。`;
    }

    sendSSE('message', {
      content: resultContent,
      timestamp: new Date().toISOString()
    });

    // 发送完成消息
    await new Promise(resolve => setTimeout(resolve, 500));
    sendSSE('done', {
      message: '工作流执行完成',
      timestamp: new Date().toISOString()
    });
    
    res.end();

  } catch (error) {
    console.error('模拟执行失败:', error);
    sendSSE('error', {
      error_message: '模拟执行失败: ' + error.message,
      error_code: 'SIMULATION_ERROR',
      timestamp: new Date().toISOString()
    });
    res.end();
  }
}

// 执行工作流（异步）
app.post('/api/workflows/:workflowId/run-async', async (req, res) => {
  const { workflowId } = req.params;
  const formData = req.body;

  // 创建执行记录
  const executionId = `async_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const startTime = new Date().toISOString();
  let executionRecord = {
    id: executionId,
    workflowId: workflowId,
    parameters: formData,
    startTime: startTime,
    status: 'running',
    isAsync: true,
    executeId: null, // 将在后面设置
    result: null,
    error: null
  };

  try {
    // 检查 X-Ptoken 头（异步执行需要）
    const ptoken = req.headers['x-ptoken'];
    console.log('🔍 检查异步执行请求头:', {
      hasPtoken: !!ptoken,
      ptokenPrefix: ptoken ? ptoken.substring(0, 20) + '...' : 'none'
    });

    // 验证工作流存在
    const workflow = getWorkflow(workflowId);
    if (!workflow) {
      return res.status(404).json({
        success: false,
        error: '工作流不存在'
      });
    }

    // 验证参数
    const validation = validateWorkflowParameters(workflowId, formData);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: '参数验证失败',
        details: validation.errors
      });
    }

    // 构建参数
    const parameters = buildWorkflowParameters(workflowId, formData);
    console.log('🚀 异步执行工作流:', workflowId);
    console.log('📋 参数:', JSON.stringify(parameters, null, 2));

    // 检查是否为测试模式
    const isTestMode = !isCozeConfigured();

    if (isTestMode) {
      // 模拟异步执行
      const executeId = 'test_' + Date.now() + '_' + Math.random().toString(36).substring(2, 11);
      
      console.log('🧪 模拟异步执行，执行ID:', executeId);
      
      // 存储模拟任务（在真实环境中这会由Coze API处理）
      if (!global.mockAsyncTasks) {
        global.mockAsyncTasks = new Map();
      }
      
      global.mockAsyncTasks.set(executeId, {
        workflowId,
        parameters,
        status: 'Running',
        startTime: Date.now(),
        executeId
      });
      
      // 模拟异步处理
      setTimeout(() => {
        const task = global.mockAsyncTasks.get(executeId);
        if (task) {
          task.status = 'Success';
          task.endTime = Date.now();
          task.output = `模拟异步执行结果 - 工作流: ${workflow.name}`;
          global.mockAsyncTasks.set(executeId, task);
        }
      }, 5000 + Math.random() * 10000); // 5-15秒后完成

      // 更新执行记录
      executionRecord.executeId = executeId;
      executionRecord.status = 'running';
      
      // 保存执行历史
      if (req.apiKey) {
        userHistoryManager.addExecution(req.apiKey, executionRecord).catch(err => {
          console.error('❌ 保存异步执行历史失败:', err);
        });
      }

      res.json({
        success: true,
        message: '工作流已开始异步执行（测试模式）',
        executeId: executeId,
        workflowId: workflowId,
        timestamp: new Date().toISOString()
      });
    } else {
      // 真实的异步执行
      const result = await runWorkflowAsync(workflowId, parameters, ptoken);

      // 更新执行记录
      executionRecord.executeId = result.execute_id;
      executionRecord.status = result.status || 'running';
      
      // 保存执行历史
      if (req.apiKey) {
        userHistoryManager.addExecution(req.apiKey, executionRecord).catch(err => {
          console.error('❌ 保存异步执行历史失败:', err);
        });
      }

      res.json({
        success: true,
        full:result,
        message: '工作流已开始异步执行',
        executeId: result.execute_id,
        workflowId: workflowId,
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    console.error('❌ 异步执行工作流失败:', error);
    
    // 更新执行记录状态
    executionRecord.status = 'error';
    executionRecord.error = {
      error_message: error.message || '异步执行失败',
      error_code: 'ASYNC_EXECUTION_ERROR',
      timestamp: new Date().toISOString()
    };
    executionRecord.endTime = new Date().toISOString();
    executionRecord.duration = new Date(executionRecord.endTime) - new Date(executionRecord.startTime);
    
    // 保存执行历史
    if (req.apiKey) {
      userHistoryManager.addExecution(req.apiKey, executionRecord).catch(err => {
        console.error('❌ 保存异步执行错误历史失败:', err);
      });
    }
    
    res.status(500).json({
      success: false,
      error: error.message || '异步执行失败'
    });
  }
});

// 查询工作流执行历史
app.get('/api/workflows/:workflowId/history/:executeId', async (req, res) => {
  const { workflowId, executeId } = req.params;

  try {
    // 检查 X-Ptoken 头（异步查询可能需要）
    const ptoken = req.headers['x-ptoken'];
    console.log(`🔍 查询工作流历史 - 工作流ID: ${workflowId}, 执行ID: ${executeId}`);
    console.log('🔑 X-Ptoken:', ptoken ? ptoken.substring(0, 20) + '...' : '未提供');

    // 检查是否为测试模式
    const isTestMode = !isCozeConfigured();

    if (isTestMode) {
      // 模拟历史查询
      if (global.mockAsyncTasks && global.mockAsyncTasks.has(executeId)) {
        const task = global.mockAsyncTasks.get(executeId);

        res.json({
          success: true,
          history: {
            data: [{
              execute_id: executeId,
              workflow_id: workflowId,
              execute_status: task.status,  // 注意：使用 execute_status
              start_time: task.startTime,
              end_time: task.endTime,
              output: task.output,
              error_message: task.error
            }]
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(404).json({
          success: false,
          error: '执行记录不存在'
        });
      }
    } else {
      // 真实的历史查询
      const history = await getWorkflowHistory(workflowId, executeId, ptoken);

      res.json({
        success: true,
        history: history,
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    console.error('❌ 查询工作流历史失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '查询历史失败'
    });
  }
});

// 恢复中断的工作流
app.post('/api/workflows/:workflowId/resume', async (req, res) => {
  const { workflowId } = req.params;
  const { eventId, interruptType, userInput } = req.body;

  try {
    console.log(`🔄 恢复工作流 - 工作流ID: ${workflowId}, 事件ID: ${eventId}`);

    const result = await resumeWorkflow(workflowId, eventId, interruptType, userInput);

    res.json({
      success: true,
      message: '工作流已恢复执行',
      result: result,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ 恢复工作流失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '恢复工作流失败'
    });
  }
});

// ==================== 用户执行历史API ====================

// 获取用户执行历史
app.get('/api/user/history', async (req, res) => {
  try {
    const uuid = req.apiKey;
    
    if (!uuid) {
      return res.status(401).json({
        success: false,
        error: '缺少API密钥',
        code: 'MISSING_API_KEY'
      });
    }

    const {
      limit = 100,
      offset = 0,
      workflowId,
      status,
      dateFrom,
      dateTo
    } = req.query;

    const options = {
      limit: parseInt(limit),
      offset: parseInt(offset),
      workflowId,
      status,
      dateFrom,
      dateTo
    };

    const result = await userHistoryManager.getUserHistory(uuid, options);
    
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('❌ 获取用户执行历史失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '获取执行历史失败'
    });
  }
});

// 添加用户执行历史
app.post('/api/user/history/add', async (req, res) => {
  try {
    const uuid = req.apiKey;
    
    if (!uuid) {
      return res.status(401).json({
        success: false,
        error: '缺少API密钥',
        code: 'MISSING_API_KEY'
      });
    }

    const executionRecord = req.body;
    
    // 验证必要字段
    if (!executionRecord.id || !executionRecord.workflowId) {
      return res.status(400).json({
        success: false,
        error: '缺少必要字段: id, workflowId'
      });
    }

    const result = await userHistoryManager.addExecution(uuid, executionRecord);
    
    if (!result) {
      return res.status(400).json({
        success: false,
        error: '添加执行记录失败'
      });
    }

    res.json({
      success: true,
      execution: result
    });
  } catch (error) {
    console.error('❌ 添加用户执行历史失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '添加执行历史失败'
    });
  }
});

// 获取单个执行记录
app.get('/api/user/history/:executionId', async (req, res) => {
  try {
    const uuid = req.apiKey;
    const { executionId } = req.params;
    
    if (!uuid) {
      return res.status(401).json({
        success: false,
        error: '缺少API密钥',
        code: 'MISSING_API_KEY'
      });
    }

    const execution = await userHistoryManager.getExecution(uuid, executionId);
    
    if (!execution) {
      return res.status(404).json({
        success: false,
        error: '执行记录不存在'
      });
    }

    res.json({
      success: true,
      execution
    });
  } catch (error) {
    console.error('❌ 获取执行记录失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '获取执行记录失败'
    });
  }
});

// 更新执行记录
app.put('/api/user/history/:executionId', async (req, res) => {
  try {
    const uuid = req.apiKey;
    const { executionId } = req.params;
    const updates = req.body;
    
    if (!uuid) {
      return res.status(401).json({
        success: false,
        error: '缺少API密钥',
        code: 'MISSING_API_KEY'
      });
    }

    const updatedExecution = await userHistoryManager.updateExecution(uuid, executionId, updates);
    
    if (!updatedExecution) {
      return res.status(404).json({
        success: false,
        error: '执行记录不存在'
      });
    }

    res.json({
      success: true,
      execution: updatedExecution
    });
  } catch (error) {
    console.error('❌ 更新执行记录失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '更新执行记录失败'
    });
  }
});

// 删除执行记录
app.delete('/api/user/history/:executionId', async (req, res) => {
  try {
    const uuid = req.apiKey;
    const { executionId } = req.params;
    
    if (!uuid) {
      return res.status(401).json({
        success: false,
        error: '缺少API密钥',
        code: 'MISSING_API_KEY'
      });
    }

    const deleted = await userHistoryManager.deleteExecution(uuid, executionId);
    
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: '执行记录不存在'
      });
    }

    res.json({
      success: true,
      message: '执行记录已删除'
    });
  } catch (error) {
    console.error('❌ 删除执行记录失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '删除执行记录失败'
    });
  }
});

// 清空用户执行历史
app.delete('/api/user/history', async (req, res) => {
  try {
    const uuid = req.apiKey;
    
    if (!uuid) {
      return res.status(401).json({
        success: false,
        error: '缺少API密钥',
        code: 'MISSING_API_KEY'
      });
    }

    const cleared = await userHistoryManager.clearUserHistory(uuid);
    
    if (!cleared) {
      return res.status(400).json({
        success: false,
        error: '清空执行历史失败'
      });
    }

    res.json({
      success: true,
      message: '执行历史已清空'
    });
  } catch (error) {
    console.error('❌ 清空执行历史失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '清空执行历史失败'
    });
  }
});

// 获取用户统计信息
app.get('/api/user/stats', async (req, res) => {
  try {
    const apiKey = req.apiKey;
    
    if (!apiKey) {
      return res.status(401).json({
        success: false,
        error: '缺少API密钥',
        code: 'MISSING_API_KEY'
      });
    }

    const stats = await userHistoryManager.getUserStats(apiKey);
    
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('❌ 获取用户统计信息失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '获取统计信息失败'
    });
  }
});

// 导出用户执行历史
app.get('/api/user/history/export', async (req, res) => {
  try {
    const apiKey = req.apiKey;
    
    if (!apiKey) {
      return res.status(401).json({
        success: false,
        error: '缺少API密钥',
        code: 'MISSING_API_KEY'
      });
    }

    const {
      workflowId,
      dateFrom,
      dateTo,
      includeDetails = 'true'
    } = req.query;

    const options = {
      workflowId,
      dateFrom,
      dateTo,
      includeDetails: includeDetails === 'true'
    };

    const exportData = await userHistoryManager.exportUserHistory(apiKey, options);
    
    if (!exportData) {
      return res.status(400).json({
        success: false,
        error: '导出数据失败'
      });
    }

    // 设置下载响应头
    const filename = `execution-history-${Date.now()}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    res.send(exportData);
  } catch (error) {
    console.error('❌ 导出执行历史失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '导出执行历史失败'
    });
  }
});

// 获取全局统计信息（管理员功能）
app.get('/api/admin/stats', async (req, res) => {
  try {
    // 这里可以添加管理员权限验证
    const stats = await userHistoryManager.getGlobalStats();
    
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('❌ 获取全局统计信息失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '获取全局统计信息失败'
    });
  }
});

// ==================== 管理员认证中间件 ====================

// 生成会话令牌
function generateSessionToken() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// 验证管理员会话
function verifyAdminSession(req, res, next) {
  const token = req.headers['x-admin-token'] || req.query.token;
  
  if (!token) {
    return res.status(401).json({
      success: false,
      error: '缺少管理员令牌',
      code: 'MISSING_ADMIN_TOKEN'
    });
  }
  
  const session = adminSessions.get(token);
  if (!session || Date.now() > session.expiresAt) {
    // 清理过期会话
    if (session) {
      adminSessions.delete(token);
    }
    return res.status(401).json({
      success: false,
      error: '管理员会话已过期',
      code: 'SESSION_EXPIRED'
    });
  }
  
  // 更新会话过期时间
  session.expiresAt = Date.now() + ADMIN_SESSION_TIMEOUT;
  adminSessions.set(token, session);
  
  req.adminSession = session;
  next();
}

// 管理员登录
app.post('/api/admin/login', (req, res) => {
  try {
    const { password } = req.body;
    
    if (!password) {
      return res.status(400).json({
        success: false,
        error: '缺少密码'
      });
    }
    
    if (password !== ADMIN_PASSWORD) {
      return res.status(401).json({
        success: false,
        error: '密码错误'
      });
    }
    
    // 生成会话令牌
    const token = generateSessionToken();
    const session = {
      token,
      loginTime: Date.now(),
      expiresAt: Date.now() + ADMIN_SESSION_TIMEOUT,
      ip: req.ip || req.connection.remoteAddress
    };
    
    adminSessions.set(token, session);
    
    console.log(`🔐 管理员登录成功 - IP: ${session.ip}, Token: ${token.substring(0, 8)}...`);
    
    res.json({
      success: true,
      message: '登录成功',
      token,
      expiresAt: session.expiresAt
    });
    
  } catch (error) {
    console.error('管理员登录失败:', error);
    res.status(500).json({
      success: false,
      error: '登录失败: ' + error.message
    });
  }
});

// 管理员登出
app.post('/api/admin/logout', (req, res) => {
  try {
    const token = req.headers['x-admin-token'] || req.query.token;
    
    if (token && adminSessions.has(token)) {
      adminSessions.delete(token);
      console.log(`🔓 管理员登出 - Token: ${token.substring(0, 8)}...`);
    }
    
    res.json({
      success: true,
      message: '登出成功'
    });
    
  } catch (error) {
    console.error('管理员登出失败:', error);
    res.status(500).json({
      success: false,
      error: '登出失败: ' + error.message
    });
  }
});

// 验证管理员会话状态
app.get('/api/admin/verify', verifyAdminSession, (req, res) => {
  res.json({
    success: true,
    message: '会话有效',
    session: {
      loginTime: req.adminSession.loginTime,
      expiresAt: req.adminSession.expiresAt
    }
  });
});

// 清理过期会话的定时任务
setInterval(() => {
  const now = Date.now();
  let cleanedCount = 0;
  
  for (const [token, session] of adminSessions.entries()) {
    if (now > session.expiresAt) {
      adminSessions.delete(token);
      cleanedCount++;
    }
  }
  
  if (cleanedCount > 0) {
    console.log(`🧹 清理了 ${cleanedCount} 个过期的管理员会话`);
  }
}, 60 * 60 * 1000); // 每小时清理一次

// ==================== 管理后台API ====================

// 获取所有用户统计信息
app.get('/api/admin/users/stats', verifyAdminSession, async (req, res) => {
  try {
    const globalStats = await userHistoryManager.getGlobalStats();
    
    res.json({
      success: true,
      stats: globalStats
    });
  } catch (error) {
    console.error('获取用户统计失败:', error);
    res.status(500).json({
      success: false,
      error: '获取用户统计失败: ' + error.message
    });
  }
});

// 获取用户列表
app.get('/api/admin/users/list', verifyAdminSession, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      status = '',
      sortBy = 'lastActivity',
      sortOrder = 'desc'
    } = req.query;

    const usersList = await userHistoryManager.getAllUsersWithStats({
      page: parseInt(page),
      limit: parseInt(limit),
      search,
      status,
      sortBy,
      sortOrder
    });
    
    res.json({
      success: true,
      ...usersList
    });
  } catch (error) {
    console.error('获取用户列表失败:', error);
    res.status(500).json({
      success: false,
      error: '获取用户列表失败: ' + error.message
    });
  }
});

// 获取特定用户的详细历史
app.get('/api/admin/users/:userId/history', verifyAdminSession, async (req, res) => {
  try {
    const { userId } = req.params;
    const {
      page = 1,
      limit = 20,
      workflowId = '',
      status = '',
      dateFrom = '',
      dateTo = ''
    } = req.query;

    const options = {
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit),
      workflowId: workflowId || undefined,
      status: status || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined
    };

    const userHistory = await userHistoryManager.getUserHistory(userId, options);
    
    res.json({
      success: true,
      userId,
      ...userHistory
    });
  } catch (error) {
    console.error('获取用户历史失败:', error);
    res.status(500).json({
      success: false,
      error: '获取用户历史失败: ' + error.message
    });
  }
});

// 获取用户基本信息和统计
app.get('/api/admin/users/:userId/info', verifyAdminSession, async (req, res) => {
  try {
    const { userId } = req.params;
    
    const userStats = await userHistoryManager.getUserStats(userId);
    
    if (!userStats) {
      return res.status(404).json({
        success: false,
        error: '用户不存在'
      });
    }
    
    res.json({
      success: true,
      userId,
      stats: userStats
    });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    res.status(500).json({
      success: false,
      error: '获取用户信息失败: ' + error.message
    });
  }
});

// 导出用户历史数据
app.get('/api/admin/users/:userId/export', verifyAdminSession, async (req, res) => {
  try {
    const { userId } = req.params;
    const {
      workflowId = '',
      dateFrom = '',
      dateTo = '',
      includeDetails = 'true'
    } = req.query;

    const options = {
      workflowId: workflowId || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      includeDetails: includeDetails === 'true'
    };

    const exportData = await userHistoryManager.exportUserHistory(userId, options);
    
    if (!exportData) {
      return res.status(404).json({
        success: false,
        error: '用户不存在或无历史数据'
      });
    }

    // 设置下载响应头
    const filename = `user-${userId}-history-${Date.now()}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    res.send(exportData);
  } catch (error) {
    console.error('导出用户历史失败:', error);
    res.status(500).json({
      success: false,
      error: '导出用户历史失败: ' + error.message
    });
  }
});

// 导出所有用户统计数据
app.get('/api/admin/users/export-stats', verifyAdminSession, async (req, res) => {
  try {
    const allUsersStats = await userHistoryManager.exportAllUsersStats();
    
    // 设置下载响应头
    const filename = `all-users-stats-${Date.now()}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    res.send(JSON.stringify(allUsersStats, null, 2));
  } catch (error) {
    console.error('导出用户统计失败:', error);
    res.status(500).json({
      success: false,
      error: '导出用户统计失败: ' + error.message
    });
  }
});

// 保存工作流到文件
app.post('/api/admin/save-workflows', verifyAdminSession, async (req, res) => {
  try {
    const { content } = req.body;
    
    if (!content) {
      return res.status(400).json({
        success: false,
        error: '缺少文件内容'
      });
    }
    
    // 备份原文件
    const workflowsPath = path.join(__dirname, 'workflows.js');
    const backupPath = path.join(__dirname, `workflows.backup.${Date.now()}.js`);
    
    try {
      const originalContent = await fs.promises.readFile(workflowsPath, 'utf8');
      await fs.promises.writeFile(backupPath, originalContent, 'utf8');
    } catch (error) {
      console.warn('创建备份文件失败:', error.message);
    }
    
    // 写入新内容
    await fs.promises.writeFile(workflowsPath, content, 'utf8');
    
    res.json({
      success: true,
      message: '工作流保存成功'
    });
    
  } catch (error) {
    console.error('保存工作流失败:', error);
    res.status(500).json({
      success: false,
      error: '保存工作流失败: ' + error.message
    });
  }
});

// 获取工作流统计信息
app.get('/api/admin/statistics', verifyAdminSession, async (req, res) => {
  try {
    const workflowsData = getAllWorkflows();
    
    // 统计分析
    const statistics = {
      totalWorkflows: workflowsData.length,
      categories: {},
      statusDistribution: { active: 0, inactive: 0 },
      balanceCostStats: {
        total: 0,
        average: 0,
        min: Infinity,
        max: 0
      }
    };
    
    workflowsData.forEach(workflow => {
      // 分类统计
      const category = workflow.category || '未分类';
      statistics.categories[category] = (statistics.categories[category] || 0) + 1;
      
      // 状态统计
      const status = workflow.status || 'active';
      statistics.statusDistribution[status] = (statistics.statusDistribution[status] || 0) + 1;
      
      // 积分消耗统计
      const cost = workflow.balanceCost || 0;
      statistics.balanceCostStats.total += cost;
      statistics.balanceCostStats.min = Math.min(statistics.balanceCostStats.min, cost);
      statistics.balanceCostStats.max = Math.max(statistics.balanceCostStats.max, cost);
    });
    
    statistics.balanceCostStats.average = workflowsData.length > 0 
      ? Math.round(statistics.balanceCostStats.total / workflowsData.length)
      : 0;
      
    if (statistics.balanceCostStats.min === Infinity) {
      statistics.balanceCostStats.min = 0;
    }
    
    res.json({
      success: true,
      statistics
    });
    
  } catch (error) {
    console.error('获取统计信息失败:', error);
    res.status(500).json({
      success: false,
      error: '获取统计信息失败: ' + error.message
    });
  }
});

// 备份管理
app.get('/api/admin/backups', verifyAdminSession, async (req, res) => {
  try {
    const files = await fs.promises.readdir(__dirname);
    const backupFiles = files
      .filter(file => file.startsWith('workflows.backup.') && file.endsWith('.js'))
      .map(file => {
        const timestamp = file.match(/workflows\.backup\.(\d+)\.js/)[1];
        return {
          filename: file,
          timestamp: parseInt(timestamp),
          date: new Date(parseInt(timestamp)).toLocaleString('zh-CN')
        };
      })
      .sort((a, b) => b.timestamp - a.timestamp);
    
    res.json({
      success: true,
      backups: backupFiles
    });
    
  } catch (error) {
    console.error('获取备份列表失败:', error);
    res.status(500).json({
      success: false,
      error: '获取备份列表失败: ' + error.message
    });
  }
});

// 恢复备份
app.post('/api/admin/restore-backup', verifyAdminSession, async (req, res) => {
  try {
    const { filename } = req.body;
    
    if (!filename || !filename.startsWith('workflows.backup.')) {
      return res.status(400).json({
        success: false,
        error: '无效的备份文件名'
      });
    }
    
    const backupPath = path.join(__dirname, filename);
    const workflowsPath = path.join(__dirname, 'workflows.js');
    
    // 检查备份文件是否存在
    try {
      await fs.promises.access(backupPath);
    } catch (error) {
      return res.status(404).json({
        success: false,
        error: '备份文件不存在'
      });
    }
    
    // 创建当前文件的备份
    const currentBackupPath = path.join(__dirname, `workflows.backup.${Date.now()}.js`);
    try {
      const currentContent = await fs.promises.readFile(workflowsPath, 'utf8');
      await fs.promises.writeFile(currentBackupPath, currentContent, 'utf8');
    } catch (error) {
      console.warn('创建当前文件备份失败:', error.message);
    }
    
    // 恢复备份
    const backupContent = await fs.promises.readFile(backupPath, 'utf8');
    await fs.promises.writeFile(workflowsPath, backupContent, 'utf8');
    
    res.json({
      success: true,
      message: '备份恢复成功'
    });
    
  } catch (error) {
    console.error('恢复备份失败:', error);
    res.status(500).json({
      success: false,
      error: '恢复备份失败: ' + error.message
    });
  }
});

// 删除备份
app.delete('/api/admin/backup/:filename', verifyAdminSession, async (req, res) => {
  try {
    const { filename } = req.params;
    
    if (!filename || !filename.startsWith('workflows.backup.')) {
      return res.status(400).json({
        success: false,
        error: '无效的备份文件名'
      });
    }
    
    const backupPath = path.join(__dirname, filename);
    await fs.promises.unlink(backupPath);
    
    res.json({
      success: true,
      message: '备份删除成功'
    });
    
  } catch (error) {
    console.error('删除备份失败:', error);
    res.status(500).json({
      success: false,
      error: '删除备份失败: ' + error.message
    });
  }
});

// 验证工作流配置
app.post('/api/admin/validate-workflow', verifyAdminSession, (req, res) => {
  try {
    const { workflow } = req.body;
    
    const errors = [];
    
    // 基本字段验证
    if (!workflow.id) errors.push('工作流ID不能为空');
    if (!workflow.name) errors.push('工作流名称不能为空');
    if (!workflow.description) errors.push('工作流描述不能为空');
    if (!workflow.category) errors.push('工作流分类不能为空');
    if (!workflow.icon) errors.push('工作流图标不能为空');
    
    // 数值字段验证
    if (typeof workflow.duration !== 'number' || workflow.duration <= 0) {
      errors.push('预计耗时必须是大于0的数字');
    }
    if (typeof workflow.balanceCost !== 'number' || workflow.balanceCost < 0) {
      errors.push('积分消耗必须是大于等于0的数字');
    }
    
    // 输入参数验证
    if (workflow.inputs && Array.isArray(workflow.inputs)) {
      workflow.inputs.forEach((input, index) => {
        if (!input.key) errors.push(`输入参数${index + 1}的键名不能为空`);
        if (!input.label) errors.push(`输入参数${index + 1}的标签不能为空`);
        if (!input.type) errors.push(`输入参数${index + 1}的类型不能为空`);
        
        // 选项类型验证
        if (input.type === 'option') {
          if (!input.options || !Array.isArray(input.options) || input.options.length === 0) {
            errors.push(`输入参数${index + 1}的选项配置不能为空`);
          } else {
            input.options.forEach((option, optionIndex) => {
              if (!option.value) {
                errors.push(`输入参数${index + 1}的选项${optionIndex + 1}的值不能为空`);
              }
              if (!option.label) {
                errors.push(`输入参数${index + 1}的选项${optionIndex + 1}的标签不能为空`);
              }
            });
          }
        }
      });
    }
    
    res.json({
      success: true,
      valid: errors.length === 0,
      errors
    });
    
  } catch (error) {
    console.error('验证工作流失败:', error);
    res.status(500).json({
      success: false,
      error: '验证工作流失败: ' + error.message
    });
  }
});

// ==================== 文件上传API ====================

// 检查图片压缩需求
app.post('/api/check-compression', imageUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: '没有上传文件'
      });
    }

    // 导入压缩检查函数
    const { checkImageNeedsCompression } = await import('./image-compression.js');
    
    // 检查压缩需求
    const compressionCheck = await checkImageNeedsCompression(req.file.path, 36000000);
    
    // 清理临时文件
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.json({
      success: true,
      data: {
        ...compressionCheck,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        mimetype: req.file.mimetype
      }
    });
  } catch (error) {
    console.error('检查压缩需求失败:', error);
    
    // 清理临时文件
    if (req.file && req.file.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({
      success: false,
      error: error.message || '检查压缩需求失败'
    });
  }
});

// 图片上传
app.post('/api/upload/image', imageUpload, (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: '没有上传文件'
      });
    }

    const processResult = req.fileProcessResult;

    res.json({
      success: true,
      message: '图片上传成功',
      file: {
        originalName: req.file.originalname,
        filename: req.file.filename,
        path: processResult.useCozeAPI ? null : processResult.localPath,
        fileId: processResult.useCozeAPI ? processResult.fileId : null,
        size: processResult.fileSize,
        mimetype: req.file.mimetype
      },
      useCozeAPI: processResult.useCozeAPI,
      localPath: processResult.localPath,
      fileId: processResult.fileId,
      compressionInfo: processResult.compressionInfo,
      processMessage: processResult.message
    });
  } catch (error) {
    console.error('图片上传失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '图片上传失败'
    });
  }
});

// 视频上传
app.post('/api/upload/video', videoUpload, (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: '没有上传文件'
      });
    }

    const processResult = req.fileProcessResult;

    res.json({
      success: true,
      message: '视频上传成功',
      file: {
        originalName: req.file.originalname,
        filename: req.file.filename,
        path: processResult.useCozeAPI ? null : processResult.localPath,
        fileId: processResult.useCozeAPI ? processResult.fileId : null,
        size: req.file.size,
        mimetype: req.file.mimetype,
        useCozeAPI: processResult.useCozeAPI,
        processMessage: processResult.message
      }
    });
  } catch (error) {
    console.error('视频上传失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '视频上传失败'
    });
  }
});

// 音频上传
app.post('/api/upload/audio', audioUpload, (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: '没有上传文件'
      });
    }

    const processResult = req.fileProcessResult;

    res.json({
      success: true,
      message: '音频上传成功',
      file: {
        originalName: req.file.originalname,
        filename: req.file.filename,
        path: processResult.useCozeAPI ? null : processResult.localPath,
        fileId: processResult.useCozeAPI ? processResult.fileId : null,
        size: req.file.size,
        mimetype: req.file.mimetype,
        useCozeAPI: processResult.useCozeAPI,
        processMessage: processResult.message
      }
    });
  } catch (error) {
    console.error('音频上传失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '音频上传失败'
    });
  }
});

// 通用文件上传
app.post('/api/upload/file', fileUpload, (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: '没有上传文件'
      });
    }

    const processResult = req.fileProcessResult;

    res.json({
      success: true,
      message: '文件上传成功',
      file: {
        originalName: req.file.originalname,
        filename: req.file.filename,
        path: processResult.useCozeAPI ? null : processResult.localPath,
        fileId: processResult.useCozeAPI ? processResult.fileId : null,
        size: req.file.size,
        mimetype: req.file.mimetype,
        useCozeAPI: processResult.useCozeAPI,
        processMessage: processResult.message
      }
    });
  } catch (error) {
    console.error('文件上传失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '文件上传失败'
    });
  }
});

// ==================== 开发工具 ====================

// 工作流热重载支持 - 获取文件状态
app.get('/api/dev/file-status', (req, res) => {
  try {
    const { file } = req.query;
    
    if (!file) {
      return res.status(400).json({
        success: false,
        error: '缺少文件参数'
      });
    }

    // 只允许检查特定的文件
    const allowedFiles = ['workflows.js'];
    if (!allowedFiles.includes(file)) {
      return res.status(403).json({
        success: false,
        error: '不允许检查此文件'
      });
    }

    const filePath = path.join(__dirname, file);
    
    // 检查文件是否存在
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        error: '文件不存在'
      });
    }

    // 获取文件状态
    const stats = fs.statSync(filePath);
    
    res.json({
      success: true,
      file: file,
      lastModified: stats.mtime.toISOString(),
      size: stats.size
    });

  } catch (error) {
    console.error('获取文件状态失败:', error);
    res.status(500).json({
      success: false,
      error: '获取文件状态失败'
    });
  }
});

// ==================== 错误处理 ====================

// 404处理
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: '接口不存在',
    path: req.path
  });
});

// 全局错误处理
app.use((error, req, res, next) => {
  console.error('全局错误:', error);
  
  // Multer错误处理
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: '文件大小超出限制'
      });
    }
  }
  
  res.status(500).json({
    success: false,
    error: error.message || '服务器内部错误'
  });
});

// ==================== 启动服务器 ====================

app.listen(PORT, async () => {
  const isTestMode = !isCozeConfigured();

  console.log(`🚀 Coze工作流API服务器启动成功`);
  console.log(`📍 服务地址: http://localhost:${PORT}`);
  console.log(`📋 API文档: http://localhost:${PORT}/api/workflows/list`);
  console.log(`⏰ 启动时间: ${new Date().toLocaleString()}`);
  console.log(`🌐 文件服务器URL: ${config.server.BASE_URL}`);

  if (isTestMode) {
    console.log(`🧪 运行模式: 测试模式 (模拟API调用)`);
    console.log(`💡 提示: 运行 'node setup-coze.js' 来配置真实的Coze API`);
    console.log(`📝 或者手动设置环境变量: COZE_APP_ID, COZE_KEY_ID, COZE_PRIVATE_KEY_PATH`);
  } else {
    console.log(`🔗 运行模式: 生产模式 (真实API调用)`);

    console.log(`✅ Coze API配置已加载`);
    console.log(`💡 如需测试连接，请访问 /api/config/status`);

  }

  console.log(`📊 可用工作流数量: ${workflows.length}`);
  console.log(`=====================================`);
});

export default app;