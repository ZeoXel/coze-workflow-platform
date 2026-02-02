import { getJWTToken, CozeAPI } from '@coze/api';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import axios from 'axios';
import config from './config.js';
import { getRuntimeGatewayConfig } from './gateway-config-manager.js';
import https from 'https';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const region = process.env.COZE_REGION || 'cn';
const cozeConfig = config[region];
let gatewayConfig = config.gateway;

function getActiveGatewayConfig() {
    const runtimeConfig = getRuntimeGatewayConfig();
    return runtimeConfig || gatewayConfig;
}

if (!cozeConfig) {
    throw new Error(`不支持的区域配置: ${region},请使用 'cn' 或 'en'`);
}

const baseURL = cozeConfig.COZE_BASE_URL;
const appId = cozeConfig.auth.oauth_jwt.COZE_APP_ID;
const keyid = cozeConfig.auth.oauth_jwt.COZE_KEY_ID;
const aud = cozeConfig.auth.oauth_jwt.COZE_AUD;
const pat_token = cozeConfig.auth.pat.COZE_API_PAT_TOKEN;
const PRIVATE_KEY_PATH = process.env.COZE_PRIVATE_KEY_PATH || './coze/coze_private_key.pem';

async function getAccessToken() {
    try {
        if (!appId || !keyid || !aud) {
            throw new Error('Coze API配置不完整,请检查环境变量 COZE_APP_ID, COZE_KEY_ID, COZE_AUD');
        }

        const privateKeyPath = path.resolve(__dirname, PRIVATE_KEY_PATH);
        if (!fs.existsSync(privateKeyPath)) {
            throw new Error(`私钥文件不存在: ${privateKeyPath}`);
        }

        const privateKey = fs.readFileSync(privateKeyPath, 'utf8');

        console.log('🔐 正在获取Coze访问令牌...');
        console.log('📋 配置信息:', {
            appId: appId.substring(0, 8) + '...',
            keyId: keyid.substring(0, 8) + '...',
            aud,
            baseURL
        });

        const jwtToken = await getJWTToken({
            baseURL,
            appId,
            aud,
            keyid,
            privateKey,
            sessionName: 'coze-workflow-client',
        });

        console.log('✅ 成功获取访问令牌');
        return jwtToken.access_token;
    } catch (error) {
        console.error('❌ 获取 access_token 失败:', error);

        if (error.message.includes('ENOENT')) {
            throw new Error(`私钥文件不存在: ${PRIVATE_KEY_PATH}`);
        } else if (error.message.includes('invalid_client')) {
            throw new Error('Coze API认证失败,请检查APP_ID和KEY_ID是否正确');
        } else if (error.message.includes('ENOTFOUND')) {
            throw new Error('网络连接失败,无法访问Coze API');
        }

        throw new Error(`认证失败: ${error.message}`);
    }
}

function formatCozeError(error) {
    const errorInfo = {
        timestamp: new Date().toISOString(),
        error_type: 'CozeAPIError',
        message: '扣子API调用失败',
        details: {}
    };

    if (error.response?.headers) {
        const logId = error.response.headers['x-tt-logid'] ||
            error.response.headers['X-Tt-Logid'] ||
            error.response.headers['X-TT-LOGID'];
        if (logId) {
            errorInfo.logId = logId;
            errorInfo.details.logId = logId;
        }
    }

    if (error.logid) {
        errorInfo.logId = error.logid;
        errorInfo.details.logId = error.logid;
    }

    if (error.rawError) {
        const rawError = error.rawError;
        if (rawError.error_code) {
            errorInfo.code = rawError.error_code;
            errorInfo.details.code = rawError.error_code;
        }
        if (rawError.error_message) {
            errorInfo.message = rawError.error_message;
            errorInfo.details.error_message = rawError.error_message;
        }
    }

    if (error.response?.data) {
        const data = error.response.data;
        if (data.code && data.msg) {
            errorInfo.code = data.code;
            errorInfo.message = data.msg;
            errorInfo.details.code = data.code;
            errorInfo.details.msg = data.msg;
        }
    }

    if (error.response?.status) {
        errorInfo.status = error.response.status;
        errorInfo.details.status = error.response.status;
    }

    return errorInfo;
}

async function callGatewayStream(workflowId, parameters = {}) {
    try {
        console.log(`🚀 通过网关执行工作流 ${workflowId}...`);
        console.log('📋 参数:', JSON.stringify(parameters, null, 2));

        const userInput = parameters.input || parameters.BOT_USER_INPUT || '';

        const response = await axios.post(
            `${getActiveGatewayConfig().GATEWAY_BASE_URL}/chat/completions`,
            {
                model: getActiveGatewayConfig().GATEWAY_MODEL,
                stream: true,
                messages: [
                    { role: 'user', content: userInput }
                ],
                workflow_id: workflowId,
                workflow_parameters: parameters
            },
            {
                headers: {
                    'Authorization': `Bearer ${getActiveGatewayConfig().GATEWAY_API_KEY}`,
                    'Content-Type': 'application/json'
                },
                responseType: 'stream',
                timeout: 600000, //10min
                maxRedirects: 5,
                httpAgent: false,
                httpsAgent: false
            }
        );

        return response.data;
    } catch (error) {
        console.error('❌ 网关工作流执行失败:', error);

        let errorMessage = error.message;

        if (error.response) {
            const status = error.response.status;
            const data = error.response.data;

            if (status === 401) {
                errorMessage = '网关认证失败,请检查API密钥是否正确';
            } else if (status === 403) {
                errorMessage = '网关访问被拒绝,权限不足';
            } else if (status === 404) {
                errorMessage = '网关接口不存在,请检查URL是否正确';
            } else if (status === 429) {
                errorMessage = '请求过于频繁,已被限流';
            } else if (status >= 500) {
                errorMessage = '网关服务器错误,请稍后重试';
            } else if (data?.error?.message) {
                errorMessage = data.error.message;
            }
        }

        throw new Error(errorMessage);
    }
}

async function* parseGatewayStream(stream) {
    let buffer = '';

    for await (const chunk of stream) {
        buffer += chunk.toString();
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
            if (line.startsWith('data: ')) {
                const data = line.slice(6).trim();

                if (data === '[DONE]') {
                    yield {
                        event: 'Done',
                        data: { status: 'completed' }
                    };
                    return;
                }

                try {
                    const json = JSON.parse(data);
                    const content = json.choices?.[0]?.delta?.content;
                    const finishReason = json.choices?.[0]?.finish_reason;

                    if (content) {
                        yield {
                            event: 'Message',
                            data: { content }
                        };
                    }

                    if (finishReason === 'stop') {
                        yield {
                            event: 'Done',
                            data: { status: 'completed' }
                        };
                    }
                } catch (e) {
                    console.warn('解析SSE数据失败:', e.message);
                }
            }
        }
    }
}

export async function runWorkflowStream(workflowId, parameters = {}) {
    try {
        if (getActiveGatewayConfig().USE_GATEWAY) {
            console.log('🌐 使用网关模式调用Coze工作流');
            const stream = await callGatewayStream(workflowId, parameters);
            return parseGatewayStream(stream);
        }

        const token = await getAccessToken();
        console.log('✅ 成功获取 jwt_access_token');

        if(pat_token != 'none'){
            token = pat_token;
        }
        console.log('替代以pat');

        const apiClient = new CozeAPI({
            token: token,
            baseURL: baseURL,
            allowPersonalAccessTokenInBrowser: true,
        });

        console.log(`🚀 开始执行工作流 ${workflowId}...`);
        console.log('📋 参数:', JSON.stringify(parameters, null, 2));

        const res = await apiClient.workflows.runs.stream({
            workflow_id: workflowId,
            parameters: parameters,
        });

        return res;
    } catch (error) {
        console.error('❌ 工作流执行失败:', error);
        const formattedError = formatCozeError(error);
        throw new Error(formattedError.message);
    }
}

export async function runWorkflowAsync(workflowId, parameters = {}, ptoken = null) {
    try {
        if (getActiveGatewayConfig().USE_GATEWAY) {
            const activeConfig = getActiveGatewayConfig();
            console.log('🌐 网关模式异步执行');
            console.log(`🚀 通过网关异步执行工作流 ${workflowId}...`);
            console.log('📋 参数:', JSON.stringify(parameters, null, 2));
            console.log('🔑 X-Ptoken:', ptoken ? ptoken.substring(0, 20) + '...' : '未提供');

            const userInput = parameters.input || parameters.BOT_USER_INPUT || '';

            // 异步执行使用 coze-workflow-async 模型
            const asyncModel = 'coze-workflow-async';
            console.log('📋 使用异步模型:', asyncModel);

            // 构建请求头
            const headers = {
                'Authorization': `Bearer ${activeConfig.GATEWAY_API_KEY}`,
                'Content-Type': 'application/json'
            };

            // 如果提供了 ptoken，添加到请求头
            if (ptoken) {
                headers['X-Ptoken'] = ptoken;
            }

            console.log('📤 发送异步请求到网关...');
            
            const httpsAgent = new https.Agent({ family: 4, keepAlive: true })

            // 发送非流式请求
            const response = await axios.post(
                `${activeConfig.GATEWAY_BASE_URL}/chat/completions`,
                {
                    model: asyncModel,  // ❗ 使用异步专用模型
                    stream: false,      // ❗ 非流式，异步执行
                    messages: [
                        { role: 'user', content: userInput }
                    ],
                    workflow_id: workflowId,
                    workflow_parameters: parameters
                },
                {
                    headers: headers,
                    timeout: 600000,  // 30分钟超时
                    httpsAgent: httpsAgent,
                }
            );

            console.log('✅ 网关异步执行响应:', response.data);

            // 返回异步执行结果（应包含 execute_id）
            return {
                execute_id: response.data.execute_id || `gateway_${Date.now()}`,
                workflow_id: workflowId,
                status: response.data.status || 'Running',
                data: response.data
            };
        }

        const token = await getAccessToken();
        console.log('✅ 成功获取 access_token');

        if(pat_token != 'none'){
            token = pat_token;
        }
        console.log('替代以pat');

        const apiClient = new CozeAPI({
            token: token,
            baseURL: baseURL,
            allowPersonalAccessTokenInBrowser: true,
        });

        console.log(`🚀 开始异步执行工作流 ${workflowId}...`);
        console.log('📋 参数:', JSON.stringify(parameters, null, 2));

        const res = await apiClient.workflows.runs.create({
            workflow_id: workflowId,
            parameters: parameters,
            is_async: true,
        });

        console.log('📋 异步工作流创建响应:', JSON.stringify(res, null, 2));
        return res;
    } catch (error) {
        console.error('❌ 异步工作流执行失败:', error);

        // 网关错误处理
        if (error.response) {
            const status = error.response.status;
            console.error('📋 错误状态码:', status);
            console.error('📋 错误响应:', error.response.data);

            if (status === 401) {
                throw new Error('网关认证失败,请检查API密钥和X-Ptoken是否正确');
            } else if (status === 403) {
                throw new Error('网关访问被拒绝,权限不足');
            } else if (status === 404) {
                throw new Error('网关接口不存在,请检查URL是否正确');
            } else if (status === 429) {
                throw new Error('请求过于频繁,已被限流');
            } else if (status >= 500) {
                throw new Error('网关服务器错误,请稍后重试');
            }
        }

        const formattedError = formatCozeError(error);
        throw new Error(formattedError.message);
    }
}

export async function getWorkflowHistory(workflowId, executeId, ptoken = null) {
    try {
        if (getActiveGatewayConfig().USE_GATEWAY) {
            const activeConfig = getActiveGatewayConfig();
            console.log('🌐 网关模式查询工作流历史');
            console.log(`🔍 查询工作流历史 - 工作流ID: ${workflowId}, 执行ID: ${executeId}`);
            console.log('🔑 X-Ptoken:', ptoken ? ptoken.substring(0, 20) + '...' : '未提供');

            // 构建请求头
            const headers = {
                'Authorization': `Bearer ${activeConfig.GATEWAY_API_KEY}`,
                'Content-Type': 'application/json'
            };

            // 如果提供了 ptoken，添加到请求头
            if (ptoken) {
                headers['X-Ptoken'] = ptoken;
            }

            // 通过网关查询执行状态
            // 使用 GET /v1/workflows/executions/{execute_id}
            const url = `${activeConfig.GATEWAY_BASE_URL}/workflows/executions/${executeId}`;
            console.log('📋 请求URL:', url);
            
            const httpsAgent = new https.Agent({ family: 4, keepAlive: true });

            const response = await axios.get(url, {
                headers: headers,
                timeout: 300000,  // 300秒超时
                httpsAgent: httpsAgent,
            });

            console.log('✅ 网关历史查询响应:', response.data);
            return response.data;
        }

        const token = await getAccessToken();
        console.log('✅ 成功获取 access_token');

        console.log(`🔍 查询工作流历史 - 工作流ID: ${workflowId}, 执行ID: ${executeId}`);

        const url = `${baseURL}/v1/workflows/${workflowId}/run_histories/${executeId}`;
        console.log('📋 请求URL:', url);

        const response = await axios.get(url, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        console.log('📋 工作流历史查询响应:', JSON.stringify(response.data, null, 2));
        return response.data;
    } catch (error) {
        console.error('❌ 查询工作流历史失败:', error);

        // 网关错误处理
        if (error.response) {
            const status = error.response.status;
            console.error('📋 错误状态码:', status);
            console.error('📋 错误响应:', error.response.data);

            if (status === 401) {
                throw new Error('网关认证失败,请检查API密钥和X-Ptoken是否正确');
            } else if (status === 403) {
                throw new Error('权限不足,无法查询执行历史');
            } else if (status === 404) {
                throw new Error('执行记录不存在或接口不存在');
            } else if (status === 429) {
                throw new Error('请求过于频繁,已被限流');
            } else if (status >= 500) {
                throw new Error('网关服务器错误,请稍后重试');
            }
        }

        const formattedError = formatCozeError(error);
        throw new Error(formattedError.message);
    }
}

export async function resumeWorkflow(workflowId, eventId, interruptType, userInput) {
    try {
        if (getActiveGatewayConfig().USE_GATEWAY) {
            console.log('⚠️ 网关模式不支持恢复中断的工作流');
            throw new Error('网关模式不支持恢复中断的工作流');
        }

        const token = await getAccessToken();
        console.log('✅ 成功获取 access_token');

        if(pat_token != 'none'){
            token = pat_token;
        }
        console.log('替代以pat');

        const apiClient = new CozeAPI({
            token: token,
            baseURL: baseURL,
            allowPersonalAccessTokenInBrowser: true,
        });

        console.log(`🔄 恢复工作流 ${workflowId}...`);
        console.log('📋 中断事件ID:', eventId);
        console.log('📋 用户输入:', userInput);

        const res = apiClient.workflows.runs.resume({
            workflow_id: workflowId,
            event_id: eventId,
            interrupt_type: interruptType,
            resume_data: userInput
        });

        return res;
    } catch (error) {
        console.error('❌ 恢复工作流失败:', error);
        const formattedError = formatCozeError(error);
        throw new Error(formattedError.message);
    }
}

export async function processWorkflowStream(stream, handlers = {}) {
    const { onMessage, onError, onDone, onInterrupt } = handlers;
    let isDone = false;

    try {
        for await (const event of stream) {
            console.log('📨 收到事件:', event);

            switch (event.event) {
                case 'Message':
                    if (onMessage) {
                        onMessage(event.data);
                    }
                    break;
                case 'Error':
                    if (onError) {
                        const errorData = event.data;
                        const formattedError = {
                            ...errorData,
                            formatted_message: errorData.error_message || '工作流执行错误',
                            timestamp: new Date().toISOString()
                        };
                        onError(formattedError);
                    }
                    break;
                case 'Done':
                    isDone = true;
                    if (onDone) {
                        onDone(event.data);
                    }
                    console.log('✅ 收到Done事件,流式处理正常结束');
                    return;
                case 'Interrupt':
                    console.log('⚠️ 工作流中断:', event.data);
                    if (onInterrupt) {
                        onInterrupt(event.data);
                    }
                    break;
                case 'PING':
                    console.log('💓 心跳信号');
                    break;
                default:
                    console.log('🔍 未知事件类型:', event.event);
            }
        }
    } catch (error) {
        console.error('❌ 处理流式响应失败:', error);

        const isNormalStreamEnd = (
            error.message?.includes('stream ended') ||
            error.message?.includes('connection closed') ||
            error.message?.includes('stream closed') ||
            error.code === 'ERR_STREAM_PREMATURE_CLOSE' ||
            error.code === 'ECONNRESET'
        );

        if (isNormalStreamEnd) {
            console.log('✅ 流式响应正常结束');
            return;
        }

        if (isDone) {
            console.log('✅ 已处理Done事件,忽略后续流结束错误');
            return;
        }

        console.warn('⚠️ 流式响应异常结束');
        const formattedError = formatCozeError(error);

        if (onError) {
            onError({
                error_message: formattedError.message,
                error_code: formattedError.code || 'STREAM_ERROR',
                details: formattedError
            });
        }
    }
}

export function parseOutputContent(content) {
    try {
        if (content.startsWith('{') && content.endsWith('}')) {
            const parsed = JSON.parse(content);

            if (parsed.output && typeof parsed.output === 'string') {
                return {
                    type: 'text',
                    content: parsed.output
                };
            }

            if (parsed.image_url || parsed.imageUrl || parsed.image) {
                return {
                    type: 'image',
                    content: parsed.image_url || parsed.imageUrl || parsed.image,
                    text: parsed.text || parsed.description || ''
                };
            }

            return {
                type: 'json',
                content: parsed
            };
        }

        if (content.match(/\.(jpg|jpeg|png|gif|webp)$/i) || content.startsWith('http')) {
            return {
                type: 'image',
                content: content
            };
        }

        return {
            type: 'text',
            content: content
        };
    } catch (error) {
        return {
            type: 'text',
            content: content
        };
    }
}

// ==================== 文件上传功能 ====================

/**
 * 上传文件到Coze API
 * @param {string} filePath - 本地文件路径
 * @param {string} fileName - 文件名
 * @returns {Promise<string>} 返回file_id
 */
export async function uploadFileToCoze(filePath, fileName) {
    try {
        console.log(`📤 开始上传文件到Coze API: ${fileName}`);

        const token = await getAccessToken();
        console.log('✅ 成功获取 access_token 用于文件上传');

        // 如果配置了PAT token，使用PAT token
        let finalToken = token;
        if (pat_token !== 'none') {
            finalToken = pat_token;
            console.log('🔑 使用PAT token进行文件上传');
        }

        // 使用CozeAPI客户端上传文件
        const apiClient = new CozeAPI({
            token: finalToken,
            baseURL: baseURL,
            allowPersonalAccessTokenInBrowser: true,
        });

        // 读取文件内容
        const fileContent = fs.readFileSync(filePath);

        console.log(`📁 文件信息: ${fileName}, 大小: ${fileContent.length} bytes`);

        // 创建文件对象（Node.js环境）
        const fileObject = {
            name: fileName,
            type: getFileType(fileName),
            size: fileContent.length,
            stream: () => fs.createReadStream(filePath)
        };

        // 上传文件
        const uploadResult = await apiClient.files.upload({
            file: fileObject
        });

        console.log('✅ 文件上传成功:', uploadResult);
        return uploadResult.id;

    } catch (error) {
        console.error('❌ 文件上传失败:', error);

        // 提供更详细的错误信息
        if (error.response?.status === 401) {
            throw new Error('认证失败，请检查token是否有效');
        } else if (error.response?.status === 413) {
            throw new Error('文件太大，超出上传限制');
        } else if (error.response?.data) {
            const errorData = error.response.data;
            throw new Error(`Coze API错误: ${errorData.code} - ${errorData.msg}`);
        }

        throw new Error(`文件上传失败: ${error.message}`);
    }
}

/**
 * 使用原生HTTP请求上传文件到Coze API（备用方案）
 * @param {string} filePath - 本地文件路径
 * @param {string} fileName - 文件名
 * @returns {Promise<string>} 返回file_id
 */
export async function uploadFileToCozeRaw(filePath, fileName) {
    try {
        console.log(`📤 使用原生HTTP上传文件: ${fileName}`);

        const token = await getAccessToken();
        console.log('✅ 成功获取 access_token 用于文件上传');

        // 如果配置了PAT token，使用PAT token
        let finalToken = token;
        if (pat_token !== 'none') {
            finalToken = pat_token;
            console.log('🔑 使用PAT token进行文件上传');
        }

        // 使用FormData和axios上传
        const FormData = (await import('form-data')).default;
        const formData = new FormData();
        formData.append('file', fs.createReadStream(filePath), fileName);

        const response = await axios.post(`${baseURL}/v1/files/upload`, formData, {
            headers: {
                'Authorization': `Bearer ${finalToken}`,
                ...formData.getHeaders()
            },
            maxContentLength: Infinity,
            maxBodyLength: Infinity
        });

        if (response.data.code !== 0) {
            throw new Error(`Coze API返回错误: ${response.data.msg}`);
        }

        console.log('✅ 文件上传成功:', response.data.data.id);
        return response.data.data.id;

    } catch (error) {
        console.error('❌ 原生HTTP文件上传失败:', error);

        if (error.response?.status === 401) {
            throw new Error('认证失败，请检查token是否有效');
        } else if (error.response?.data) {
            const errorData = error.response.data;
            throw new Error(`Coze API错误: ${errorData.code} - ${errorData.msg}`);
        }

        throw new Error(`文件上传失败: ${error.message}`);
    }
}

/**
 * 根据文件名获取MIME类型
 * @param {string} fileName - 文件名
 * @returns {string} MIME类型
 */
function getFileType(fileName) {
    const ext = path.extname(fileName).toLowerCase();
    const mimeTypes = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.mp4': 'video/mp4',
        '.mov': 'video/quicktime',
        '.avi': 'video/x-msvideo',
        '.mp3': 'audio/mpeg',
        '.wav': 'audio/wav',
        '.pdf': 'application/pdf',
        '.txt': 'text/plain',
        '.doc': 'application/msword',
        '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    };

    return mimeTypes[ext] || 'application/octet-stream';
}

export async function testApiConnection() {
    try {
        console.log('🧪 测试Coze API连接...');

        if (getActiveGatewayConfig().USE_GATEWAY) {
            console.log('🌐 测试网关连接...');
            const response = await axios.get(`${getActiveGatewayConfig().GATEWAY_BASE_URL.replace('/v1', '')}/`, {
                headers: {
                    'Authorization': `Bearer ${getActiveGatewayConfig().GATEWAY_API_KEY}`
                }
            });
            console.log('✅ 网关连接测试成功');
            return true;
        }

        const token = await getAccessToken();
        console.log('✅ API连接测试成功');
        return true;
    } catch (error) {
        console.error('❌ API连接测试失败:', error.message);
        return false;
    }
}
