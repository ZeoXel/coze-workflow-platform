// 网关能力检查脚本
import axios from 'axios';

const GATEWAY_URL = 'https://railway.lsaigc.com/v1';
const API_KEY = 'sk-evZ7Ao43Tgq8Ouv7Va7Z7IPKLviYPBVFNHzD6EncgLfTB4mw';

console.log('🔍 开始检查网关能力...\n');

// 1. 检查流式调用
async function checkStreamSupport() {
  console.log('1️⃣ 检查流式调用支持...');
  try {
    const response = await axios.post(
      `${GATEWAY_URL}/chat/completions`,
      {
        model: 'coze-workflow',
        stream: true,
        messages: [{ role: 'user', content: 'test' }],
        workflow_id: '7554215037465198630', // 快速测试工作流
        workflow_parameters: { input: 'test' }
      },
      {
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        },
        responseType: 'stream',
        timeout: 30000
      }
    );

    console.log('✅ 流式调用: 支持');
    return true;
  } catch (error) {
    console.log('❌ 流式调用: 不支持');
    console.log('   错误:', error.message);
    return false;
  }
}

// 2. 检查非流式同步调用
async function checkNonStreamSupport() {
  console.log('\n2️⃣ 检查非流式同步调用...');
  try {
    const response = await axios.post(
      `${GATEWAY_URL}/chat/completions`,
      {
        model: 'coze-workflow',
        stream: false,
        messages: [{ role: 'user', content: 'test' }],
        workflow_id: '7554215037465198630',
        workflow_parameters: { input: 'test' }
      },
      {
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      }
    );

    console.log('✅ 非流式同步调用: 支持');
    return true;
  } catch (error) {
    console.log('❌ 非流式同步调用: 不支持或超时');
    console.log('   错误:', error.message);
    return false;
  }
}

// 3. 检查 Coze 异步执行端点
async function checkAsyncWorkflowSupport() {
  console.log('\n3️⃣ 检查 Coze 异步执行端点...');
  try {
    // 尝试调用 Coze 风格的异步执行 API
    const response = await axios.post(
      `${GATEWAY_URL}/workflow/run`,
      {
        workflow_id: '7554215037465198630',
        parameters: { input: 'test' },
        is_async: true
      },
      {
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );

    console.log('✅ Coze 异步执行端点: 支持');
    console.log('   返回:', response.data);
    return true;
  } catch (error) {
    if (error.response?.status === 404) {
      console.log('❌ Coze 异步执行端点: 不存在 (404)');
    } else {
      console.log('❌ Coze 异步执行端点: 不支持');
      console.log('   错误:', error.message);
    }
    return false;
  }
}

// 4. 检查异步查询端点
async function checkAsyncQuerySupport() {
  console.log('\n4️⃣ 检查异步查询端点...');
  try {
    const response = await axios.get(
      `${GATEWAY_URL}/workflow/7554215037465198630/run_histories/test_id`,
      {
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );

    console.log('✅ 异步查询端点: 支持');
    return true;
  } catch (error) {
    if (error.response?.status === 404) {
      console.log('❌ 异步查询端点: 不存在 (404)');
    } else {
      console.log('❌ 异步查询端点: 不支持');
      console.log('   错误:', error.message);
    }
    return false;
  }
}

// 5. 检查可用端点列表
async function checkAvailableEndpoints() {
  console.log('\n5️⃣ 检查可用端点...');
  const endpoints = [
    '/chat/completions',
    '/completions',
    '/models',
    '/workflow/run',
    '/workflows/run'
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await axios.options(`${GATEWAY_URL}${endpoint}`, {
        headers: {
          'Authorization': `Bearer ${API_KEY}`
        },
        timeout: 5000
      });
      console.log(`✅ ${endpoint}: 存在`);
    } catch (error) {
      console.log(`❌ ${endpoint}: ${error.response?.status || '不存在'}`);
    }
  }
}

// 执行所有检查
async function runAllChecks() {
  const streamSupport = await checkStreamSupport();
  const nonStreamSupport = await checkNonStreamSupport();
  const asyncSupport = await checkAsyncWorkflowSupport();
  const querySupport = await checkAsyncQuerySupport();
  await checkAvailableEndpoints();

  console.log('\n' + '='.repeat(50));
  console.log('📊 检查结果总结:');
  console.log('='.repeat(50));
  console.log(`流式调用:          ${streamSupport ? '✅ 支持' : '❌ 不支持'}`);
  console.log(`非流式同步调用:     ${nonStreamSupport ? '✅ 支持' : '❌ 不支持'}`);
  console.log(`Coze 异步执行:     ${asyncSupport ? '✅ 支持' : '❌ 不支持'}`);
  console.log(`异步结果查询:       ${querySupport ? '✅ 支持' : '❌ 不支持'}`);
  console.log('='.repeat(50));

  if (asyncSupport && querySupport) {
    console.log('\n✅ 网关支持异步执行！可以启用异步模式。');
  } else {
    console.log('\n⚠️  网关不支持 Coze 原生异步执行。');
    console.log('   建议: 使用流式执行（同步按钮）获得实时结果。');
  }
}

runAllChecks().catch(console.error);
