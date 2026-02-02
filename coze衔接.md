# Coze工作流网关衔接指南

## 一、网关Coze渠道配置说明

### 1. 认证方式
本网关采用 **OAuth JWT认证** 方式对接Coze API，相比传统的Personal Access Token方式更安全、更灵活。

### 2. 核心配置项

#### 2.1 环境变量配置
在网关中需要配置以下环境变量：

```bash
# Coze OAuth私钥（PKCS#8格式，使用\n表示换行）
COZE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCvwfGf2NznwZ0m\n...\n-----END PRIVATE KEY-----"
```

**注意**：
- 私钥必须转换为单行格式，使用 `\n` 替代实际换行符
- 私钥格式必须是 PKCS#8 (以 `-----BEGIN PRIVATE KEY-----` 开头)

#### 2.2 渠道配置
在网关管理后台的"渠道"页面配置Coze渠道：

| 配置项 | 说明 | 示例值 |
|--------|------|--------|
| **渠道名称** | 自定义名称 | `coze` |
| **渠道类型** | 选择Coze | `44` |
| **Base URL** | Coze API地址 | `https://api.coze.cn` (国内版) 或 `https://api.coze.com` (国际版) |
| **密钥** | OAuth配置JSON | 见下方说明 |

**密钥字段JSON格式**：
```json
{
  "client_id": "7549050606820458524.app.coze",
  "key_id": "okCE3XOyMvCx9p5IHdvjA0oI-n_tvCgtJvwaCfc7YXs",
  "team_id": "7549033030220857353"
}
```

字段说明：
- `client_id`: Coze应用的Client ID (格式: `{app_id}.app.coze`)
- `key_id`: OAuth私钥的Key ID (从Coze开发者平台获取)
- `team_id`: 工作空间ID (Space ID)

### 3. 模型配置

在网关管理后台配置模型别名和倍率：

#### 3.1 模型别名
将Coze工作流统一映射为 `coze-workflow` 模型：
- 在"模型"页面添加别名：`coze-workflow`
- 关联到Coze渠道

#### 3.2 计费倍率
在"运营设置" → "模型倍率"中配置：
```json
{
  "coze-workflow": 500
}
```

**计费说明**：
- 基础价格：`$2/1M tokens`
- 倍率 `500` 对应实际价格：`$1/1000 tokens`
- 计费公式：`(input_tokens + output_tokens) / 1M × $2 × 500`

---

## 二、现有Coze项目改造指南

### 1. 原有OAuth配置保持不变

如果你的项目已配置好Coze OAuth认证，**无需修改OAuth配置**，只需调整API调用方式。

### 2. API调用改造

#### 2.1 原始调用方式
```javascript
// 原Coze工作流API调用
const response = await fetch('https://api.coze.cn/v1/workflow/stream_run', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${oauthToken}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    workflow_id: '7549079559813087284',
    parameters: {
      input: '用户输入内容'
    }
  })
});
```

#### 2.2 改造后调用方式（通过网关）
```javascript
// 通过网关调用（OpenAI兼容格式）
const response = await fetch('https://railway.lsaigc.com/v1/chat/completions', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer sk-evZ7Ao43Tgq8Ouv7Va7Z7IPKLviYPBVFNHzD6EncgLfTB4mw`,  // 网关token
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    model: 'coze-workflow',           // 固定模型名
    stream: true,                      // 支持流式响应
    messages: [                        // OpenAI格式消息
      {
        role: 'user',
        content: '用户输入内容'
      }
    ],
    workflow_id: '7549079559813087284',        // Coze工作流ID
    workflow_parameters: {                      // 工作流参数
      input: '用户输入内容'
    }
  })
});
```

### 3. 关键改造点

#### 3.1 URL变更
- **原始**: `https://api.coze.cn/v1/workflow/stream_run`
- **网关**: `https://railway.lsaigc.com/v1/chat/completions`

#### 3.2 认证变更
- **原始**: 使用Coze OAuth Token
- **网关**: 使用网关分配的API Key (格式: `sk-xxxxx`)

#### 3.3 请求格式变更
- **原始**: Coze专有格式
- **网关**: OpenAI兼容格式 + Coze扩展字段

**必需字段**：
- `model`: 固定为 `"coze-workflow"`
- `messages`: OpenAI格式消息数组
- `workflow_id`: Coze工作流ID
- `workflow_parameters`: Coze工作流参数

#### 3.4 响应格式
网关返回**标准OpenAI流式响应格式**：

```json
data: {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1759285599,"model":"coze-workflow","choices":[{"delta":{"content":"生成文案中..."},"finish_reason":null,"index":0}],"usage":null}

data: {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1759285625,"model":"coze-workflow","choices":[{"delta":{},"finish_reason":"stop","index":0}],"usage":null}

data: [DONE]
```

### 4. 完整示例代码

#### Node.js示例
```javascript
const axios = require('axios');

async function callCozeWorkflow(userInput) {
  const response = await axios.post(
    'https://railway.lsaigc.com/v1/chat/completions',
    {
      model: 'coze-workflow',
      stream: true,
      messages: [
        { role: 'user', content: userInput }
      ],
      workflow_id: '7549079559813087284',
      workflow_parameters: {
        input: userInput
      }
    },
    {
      headers: {
        'Authorization': 'Bearer sk-evZ7Ao43Tgq8Ouv7Va7Z7IPKLviYPBVFNHzD6EncgLfTB4mw',
        'Content-Type': 'application/json'
      },
      responseType: 'stream'
    }
  );

  // 处理SSE流式响应
  response.data.on('data', chunk => {
    const lines = chunk.toString().split('\n');
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6);
        if (data === '[DONE]') {
          console.log('流式响应完成');
          return;
        }
        try {
          const json = JSON.parse(data);
          const content = json.choices[0]?.delta?.content;
          if (content) {
            console.log('收到内容:', content);
          }
        } catch (e) {
          // 跳过无效JSON
        }
      }
    }
  });
}

callCozeWorkflow('爱情让人成长');
```

#### Python示例
```python
import requests
import json

def call_coze_workflow(user_input):
    url = 'https://railway.lsaigc.com/v1/chat/completions'
    headers = {
        'Authorization': 'Bearer sk-evZ7Ao43Tgq8Ouv7Va7Z7IPKLviYPBVFNHzD6EncgLfTB4mw',
        'Content-Type': 'application/json'
    }
    data = {
        'model': 'coze-workflow',
        'stream': True,
        'messages': [
            {'role': 'user', 'content': user_input}
        ],
        'workflow_id': '7549079559813087284',
        'workflow_parameters': {
            'input': user_input
        }
    }

    with requests.post(url, headers=headers, json=data, stream=True) as response:
        for line in response.iter_lines():
            if line:
                line = line.decode('utf-8')
                if line.startswith('data: '):
                    data = line[6:]
                    if data == '[DONE]':
                        print('流式响应完成')
                        break
                    try:
                        chunk = json.loads(data)
                        content = chunk['choices'][0]['delta'].get('content', '')
                        if content:
                            print(f'收到内容: {content}')
                    except:
                        pass

call_coze_workflow('爱情让人成长')
```

---

## 三、使用OpenAI SDK调用

得益于OpenAI兼容格式，可以直接使用官方SDK：

### Node.js (openai)
```javascript
const OpenAI = require('openai');

const client = new OpenAI({
  apiKey: 'sk-evZ7Ao43Tgq8Ouv7Va7Z7IPKLviYPBVFNHzD6EncgLfTB4mw',
  baseURL: 'https://railway.lsaigc.com/v1'
});

async function main() {
  const stream = await client.chat.completions.create({
    model: 'coze-workflow',
    stream: true,
    messages: [{ role: 'user', content: '爱情让人成长' }],
    // Coze扩展字段
    workflow_id: '7549079559813087284',
    workflow_parameters: { input: '爱情让人成长' }
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content || '';
    if (content) {
      process.stdout.write(content);
    }
  }
}

main();
```

### Python (openai)
```python
from openai import OpenAI

client = OpenAI(
    api_key='sk-evZ7Ao43Tgq8Ouv7Va7Z7IPKLviYPBVFNHzD6EncgLfTB4mw',
    base_url='https://railway.lsaigc.com/v1'
)

stream = client.chat.completions.create(
    model='coze-workflow',
    stream=True,
    messages=[{'role': 'user', 'content': '爱情让人成长'}],
    extra_body={
        'workflow_id': '7549079559813087284',
        'workflow_parameters': {'input': '爱情让人成长'}
    }
)

for chunk in stream:
    content = chunk.choices[0].delta.content or ''
    if content:
        print(content, end='', flush=True)
```

---

## 四、优势与注意事项

### 优势
1. **统一接口**: 使用OpenAI标准格式，兼容各种LLM工具
2. **集中管理**: 统一管理API Key、计费、监控
3. **安全隔离**: OAuth凭证仅在网关侧配置，客户端无需处理
4. **灵活计费**: 自定义倍率、配额管理

### 注意事项
1. **工作流ID**: 每个Coze工作流有唯一ID，调用时必须指定
2. **参数映射**: `workflow_parameters` 中的参数名需与工作流定义匹配
3. **Token统计**: 网关会自动从Coze响应中提取真实token消耗
4. **超时设置**: 长耗时工作流可能超过默认超时，需调整客户端超时配置
5. **流式响应**: 建议启用 `stream: true` 以获得实时响应体验

---

## 五、常见问题

### Q1: 如何获取工作流ID？
在Coze工作空间中打开工作流，URL中的数字即为工作流ID：
```
https://www.coze.cn/work_flow?space_id=xxx&workflow_id=7549079559813087284
                                                         ↑ 这是工作流ID
```

### Q2: workflow_parameters 如何确定？
查看工作流定义中的输入节点，参数名需与其匹配。常见的有：
- `input`: 通用文本输入
- `BOT_USER_INPUT`: 用户输入（自动添加）
- 自定义参数: 根据工作流配置

### Q3: 如何调试？
1. 查看网关日志中的 `[SSE]` 开头的调试信息
2. 检查计费日志中的token统计是否正确
3. 使用 `curl` 命令直接测试

### Q4: 倍率如何调整？
在网关管理后台"运营设置" → "模型倍率"中修改 `coze-workflow` 的值，修改后需重启应用或等待自动同步（每分钟）。

---

## 附录：测试命令

```bash
curl -N -X POST https://railway.lsaigc.com/v1/chat/completions \
  -H "Authorization: Bearer sk-evZ7Ao43Tgq8Ouv7Va7Z7IPKLviYPBVFNHzD6EncgLfTB4mw" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "coze-workflow",
    "stream": true,
    "messages": [{"role": "user", "content": "测试内容"}],
    "workflow_id": "7549079559813087284",
    "workflow_parameters": {"input": "测试内容"}
  }'
```

预期响应：
```
data: {"id":"chatcmpl-xxx","object":"chat.completion.chunk",...}
data: {"id":"chatcmpl-xxx","object":"chat.completion.chunk",...}
data: [DONE]
```

---

**文档版本**: v1.0
**更新日期**: 2025-10-01
**维护者**: New API Gateway Team
