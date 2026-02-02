import {workflows} from './workflows.js';
// 根据路径设置嵌套对象值
export function setNestedValue(obj, path, value) {
    const keys = path.split('.');
    let current = obj;
  
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (!(key in current)) {
        current[key] = {};
      }
      current = current[key];
    }
  
    current[keys[keys.length - 1]] = value;
    return obj;
  }
  
  // 根据路径获取嵌套对象值
  export function getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }
  
  // 构建工作流参数
  export function buildWorkflowParameters(workflowId, formData) {
    const workflow = workflows.find(w => w.id === workflowId);
    if (!workflow) return {};
  
    const parameters = {};
  
    workflow.inputs.forEach(input => {
      var value = formData[input.key];
      if (value !== undefined && value !== '') {
        
        // 检查是否是文件类型的输入参数
        const isFileType = ['image', 'video', 'audio', 'file'].includes(input.type);
        
        if (isFileType) {
          // 检查是否是file_id（通常以字母数字组合开头，不包含协议）
          const isFileId = !value.startsWith('http') && !value.startsWith('/');
          
          if (isFileId) {
            // 如果是file_id，按照Coze API要求格式化为JSON字符串
            console.log(`📎 处理file_id参数: ${input.key} = ${value}`);
            value = JSON.stringify({ file_id: value });
          } else {
            // 如果是URL，直接使用
            value = SERVER_BASE_URL + value
            console.log(`🔗 处理URL参数: ${input.key} = ${value}`);
          }
        }
        
        setNestedValue(parameters, input.key, value);
      }
    });
  
    return parameters;
  }
  
  // 验证工作流参数
  export function validateWorkflowParameters(workflowId, formData) {
    const workflow = workflows.find(w => w.id === workflowId);
    if (!workflow) return { valid: false, errors: ['工作流不存在'] };
  
    const errors = [];
  
    workflow.inputs.forEach(input => {
      if (input.required) {
        const value = formData[input.key];
        if (!value || value.trim() === '') {
          errors.push(`${input.label}是必填项`);
        }
      }
    });
  
    return { valid: errors.length === 0, errors };
  }
  
  // 添加新工作流
  export function addWorkflow(workflowConfig) {
    // 验证工作流配置
    if (!workflowConfig.id || !workflowConfig.name) {
      throw new Error('工作流ID和名称是必填项');
    }
  
    // 检查ID是否已存在
    if (workflows.find(w => w.id === workflowConfig.id)) {
      throw new Error('工作流ID已存在');
    }
  
    // 添加默认值
    const newWorkflow = {
      icon: '⚡',
      category: '其他',
      inputs: [],
      outputFormat: 'text',
      balanceCost: 0, // 添加默认的balanceCost
      ...workflowConfig
    };
  
    workflows.push(newWorkflow);
    return newWorkflow;
  }
  
  // 删除工作流
  export function removeWorkflow(workflowId) {
    const index = workflows.findIndex(w => w.id === workflowId);
    if (index === -1) {
      throw new Error('工作流不存在');
    }
  
    return workflows.splice(index, 1)[0];
  }
  
  // 获取工作流配置
  export function getWorkflow(workflowId) {
    return workflows.find(w => w.id === workflowId);
  }
  
  // 获取所有工作流
  export function getAllWorkflows() {
    return workflows;
  }
  
  // 根据分类获取工作流
  export function getWorkflowsByCategory(category) {
    if (category === 'all') return workflows;
    return workflows.filter(w => w.category === category);
  } 