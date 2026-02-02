export default {
  en: {
    COZE_BASE_URL: 'https://api.coze.com',
    auth: {
      oauth_jwt: {
        COZE_APP_ID: '1142673671974', // TODO: 替换为你的AppId
        COZE_KEY_ID: '4cyH3f18atVg3Z9V4xJbWld6ybh2Ptleaj5v_kfaA4k', // TODO: 替换为你的KeyId
        COZE_AUD: 'api.coze.com'        // TODO: 替换为你的aud
      },
      pat:{
        COZE_API_PAT_TOKEN:'none'
      }
    }
  },
  cn: {
    COZE_BASE_URL: 'https://api.coze.cn',
    auth: {
      oauth_jwt: {
        COZE_APP_ID: '1142673671974', // TODO: 替换为你的AppId
        COZE_KEY_ID: '4cyH3f18atVg3Z9V4xJbWld6ybh2Ptleaj5v_kfaA4k', // TODO: 替换为你的KeyId
        COZE_AUD: 'api.coze.cn'        // TODO: 替换为你的aud
      },
      pat:{
        COZE_API_PAT_TOKEN:'none'
      }
    }
  },
  gateway: {
    USE_GATEWAY: true,
    GATEWAY_BASE_URL: 'https://railway.lsaigc.com/v1',  // One-API网关地址（自动规范化会添加/v1）
    GATEWAY_API_KEY: 'sk-OPSmaycg2TNxVm2dYbEy7dbWm41IvgCmHf3GkAZeV9mJGvON',
    GATEWAY_MODEL: 'coze-workflow',
    DEFAULT_WORKFLOW_ID: '7549079559813087284'
  },
  server: {
    // 服务器基础URL，用于文件上传路径转换
    // 本地开发: 'http://localhost:9005'
    // 生产环境: 'https://coze.lsaigc.com'
    BASE_URL: process.env.SERVER_BASE_URL || 'http://localhost:9005',
    PORT: process.env.PORT || 9005
  }
};
