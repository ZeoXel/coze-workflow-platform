let runtimeGatewayConfig = null;
import config from './config.js';

/**
 * 规范化网关 URL，确保包含 /v1 前缀
 * @param {string} url - 原始 URL
 * @returns {string} 规范化后的 URL
 */
function normalizeGatewayUrl(url) {
    if (!url) return url;

    // 移除末尾的斜杠
    url = url.replace(/\/$/, '');

    // 如果已经包含 /v1，直接返回
    if (url.endsWith('/v1')) {
        return url;
    }

    // 添加 /v1 前缀
    return `${url}/v1`;
}

export function setRuntimeGatewayConfig(config) {
    if (config && config.key && config.url) {
        const normalizedUrl = normalizeGatewayUrl(config.url);

        runtimeGatewayConfig = {
            GATEWAY_API_KEY: config.key,
            GATEWAY_BASE_URL: normalizedUrl,
            GATEWAY_MODEL: 'coze-workflow',
            USE_GATEWAY: true,
            fromRuntime: true
        };
        console.log('🔧 设置运行时网关配置:', {
            originalUrl: config.url,
            normalizedUrl: normalizedUrl,
            hasKey: !!config.key,
            keyLength: config.key?.length,
            keyPrefix: config.key?.substring(0, 15) + '...'
        });
        console.log('🔑 完整密钥信息:', config.key);
        return true;
    }
    return false;
}

export function getRuntimeGatewayConfig() {
    return runtimeGatewayConfig;
}

export function clearRuntimeGatewayConfig() {
    runtimeGatewayConfig = null;
}
