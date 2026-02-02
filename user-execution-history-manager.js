import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 基于用户隔离的执行历史管理器
 * 每个用户的执行历史单独存储
 */
class UserExecutionHistoryManager {
    constructor() {
        this.dataDir = path.join(__dirname, 'data', 'user-histories');
        this.ensureDataDirectory();
    }

    /**
     * 确保数据目录存在
     */
    ensureDataDirectory() {
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }
    }

    /**
     * 获取用户历史文件路径
     * @param {string} userUuid - 用户UUID
     * @returns {string} 文件路径
     */
    getUserHistoryFilePath(userUuid) {
        return path.join(this.dataDir, `${userUuid}.json`);
    }


    /**
     * 加载用户执行历史
     * @param {string} userUuid - 用户UUID
     * @returns {Array} 执行历史数组
     */
    loadUserHistory(userUuid) {
        try {
            const filePath = this.getUserHistoryFilePath(userUuid);
            
            if (fs.existsSync(filePath)) {
                const data = fs.readFileSync(filePath, 'utf8');
                const history = JSON.parse(data);
                
                return history.executions;
            }
        } catch (error) {
            console.error(`❌ 加载用户 ${userUuid} 的执行历史失败:`, error);
        }
        
        return [];
    }

    /**
     * 保存用户执行历史
     * @param {string} userUuid - 用户UUID
     * @param {Array} history - 执行历史数组
     */
    saveUserHistory(userUuid, history) {
        try {
            const filePath = this.getUserHistoryFilePath(userUuid);
            
            const historyData = {
                userUuid: userUuid,
                lastUpdated: new Date().toISOString(),
                totalRecords: history.length,
                executions: history
            };
            
            fs.writeFileSync(filePath, JSON.stringify(historyData, null, 2), 'utf8');
            console.log(`✅ 用户 ${userUuid} 的执行历史已保存，共 ${history.length} 条记录`);
        } catch (error) {
            console.error(`❌ 保存用户 ${userUuid} 的执行历史失败:`, error);
        }
    }

    /**
     * 添加执行记录
     * @param {string} apiKey - API密钥
     * @param {object} execution - 执行记录
     * @returns {Promise<object|null>} 处理后的执行记录
     */
    async addExecution(uuid, execution) {
        try {
            console.log('📝 添加用户执行记录...');
            
            // 获取用户UUID
            const userUuid = uuid;

            // 加载现有历史
            const history = this.loadUserHistory(userUuid);
            
            // 添加用户信息到执行记录
            const processedExecution = {
                ...execution,
                userUuid: userUuid,
                createdAt: new Date().toISOString()
            };
            
            // 添加新记录到开头
            history.unshift(processedExecution);
            
            // 限制历史记录数量（每个用户保留最近1000条）
            if (history.length > 1000) {
                history.splice(1000);
            }
            
            // 保存历史
            this.saveUserHistory(userUuid, history);
            
            console.log(`✅ 用户 ${userUuid} 的执行记录已添加`);
            return processedExecution;
            
        } catch (error) {
            console.error('❌ 添加执行记录失败:', error);
            return null;
        }
    }

    /**
     * 获取用户执行历史
     * @param {string} uuid - 用户UUID
     * @param {object} options - 查询选项
     * @returns {Promise<object>} 执行历史结果
     */
    async getUserHistory(uuid, options = {}) {
        try {
            const {
                limit = 100,
                offset = 0,
                workflowId = null,
                status = null,
                dateFrom = null,
                dateTo = null
            } = options;

            // 获取用户UUID
            const userUuid = uuid;
            if (!userUuid) {
                return {
                    executions: [],
                    total: 0,
                    limit: limit,
                    offset: offset,
                    hasMore: false,
                    error: '无法获取用户信息'
                };
            }

            let history = this.loadUserHistory(userUuid);

            // 按工作流ID过滤
            if (workflowId) {
                history = history.filter(item => item.workflowId === workflowId);
            }

            // 按状态过滤
            if (status) {
                history = history.filter(item => item.status === status);
            }

            // 按日期范围过滤
            if (dateFrom || dateTo) {
                history = history.filter(item => {
                    const itemDate = new Date(item.startTime || item.createdAt);
                    
                    if (dateFrom && itemDate < new Date(dateFrom)) {
                        return false;
                    }
                    
                    if (dateTo && itemDate > new Date(dateTo)) {
                        return false;
                    }
                    
                    return true;
                });
            }

            // 分页
            const total = history.length;
            const paginatedHistory = history

            return {
                executions: paginatedHistory, // 使用executions字段名，与app.js保持一致
                total: total,
                limit: limit,
                offset: offset,
                hasMore: offset + limit < total,
                userUuid: userUuid
            };

        } catch (error) {
            console.error('❌ 获取用户执行历史失败:', error);
            return {
                executions: [],
                total: 0,
                limit: options.limit || 50,
                offset: options.offset || 0,
                hasMore: false,
                error: error.message
            };
        }
    }

    /**
     * 获取单个执行记录
     * @param {string} apiKey - API密钥
     * @param {string} executionId - 执行ID
     * @returns {Promise<object|null>} 执行记录
     */
    async getExecution(uuid, executionId) {
        try {
            const userUuid = uuid;
            if (!userUuid) {
                return null;
            }

            const history = this.loadUserHistory(userUuid);
            return history.find(item => item.id === executionId) || null;
        } catch (error) {
            console.error('❌ 获取执行记录失败:', error);
            return null;
        }
    }

    /**
     * 更新执行记录
     * @param {string} apiKey - API密钥
     * @param {string} executionId - 执行ID
     * @param {object} updates - 更新数据
     * @returns {Promise<object|null>} 更新后的执行记录
     */
    async updateExecution(uuid, executionId, updates) {
        try {
            const userUuid = uuid;
            if (!userUuid) {
                return null;
            }

            const history = this.loadUserHistory(userUuid);
            const index = history.findIndex(item => item.id === executionId);
            
            if (index === -1) {
                return null;
            }

            // 更新记录
            history[index] = { 
                ...history[index], 
                ...updates,
                updatedAt: new Date().toISOString()
            };

            // 保存历史
            this.saveUserHistory(userUuid, history);
            
            return history[index];
            
        } catch (error) {
            console.error('❌ 更新执行记录失败:', error);
            return null;
        }
    }

    /**
     * 删除执行记录
     * @param {string} apiKey - API密钥
     * @param {string} executionId - 执行ID
     * @returns {Promise<boolean>} 是否删除成功
     */
    async deleteExecution(uuid, executionId) {
        try {
            const userUuid = uuid;
            if (!userUuid) {
                return false;
            }

            const history = this.loadUserHistory(userUuid);
            const index = history.findIndex(item => item.id === executionId);
            
            if (index === -1) {
                return false;
            }

            history.splice(index, 1);
            this.saveUserHistory(userUuid, history);
            
            return true;
            
        } catch (error) {
            console.error('❌ 删除执行记录失败:', error);
            return false;
        }
    }

    /**
     * 清空用户执行历史
     * @param {string} apiKey - API密钥
     * @returns {Promise<boolean>} 是否清空成功
     */
    async clearUserHistory(uuid) {
        try {
            const userUuid = uuid;
            if (!userUuid) {
                return false;
            }

            this.saveUserHistory(userUuid, []);
            console.log(`✅ 用户 ${userUuid} 的执行历史已清空`);
            return true;
        } catch (error) {
            console.error('❌ 清空用户执行历史失败:', error);
            return false;
        }
    }

    /**
     * 获取用户统计信息
     * @param {string} apiKey - API密钥
     * @returns {Promise<object>} 统计信息
     */
    async getUserStats(apiKey) {
        try {
            const userUuid = apiKey;
            if (!userUuid) {
                return {
                    totalExecutions: 0,
                    successfulExecutions: 0,
                    failedExecutions: 0,
                    runningExecutions: 0,
                    successRate: 0
                };
            }

            const history = this.loadUserHistory(userUuid);
            
            const totalExecutions = history.length;
            const successfulExecutions = history.filter(item => item.status === 'success').length;
            const failedExecutions = history.filter(item => item.status === 'error').length;
            const runningExecutions = history.filter(item => item.status === 'running').length;
            const successRate = totalExecutions > 0 ? (successfulExecutions / totalExecutions * 100).toFixed(2) : 0;

            return {
                userUuid,
                totalExecutions,
                successfulExecutions,
                failedExecutions,
                runningExecutions,
                successRate: parseFloat(successRate)
            };
        } catch (error) {
            console.error('❌ 获取用户统计信息失败:', error);
            return {
                totalExecutions: 0,
                successfulExecutions: 0,
                failedExecutions: 0,
                runningExecutions: 0,
                successRate: 0,
                error: error.message
            };
        }
    }

    /**
     * 导出用户执行历史
     * @param {string} apiKey - API密钥
     * @param {object} options - 导出选项
     * @returns {Promise<string|null>} JSON格式的历史数据
     */
    async exportUserHistory(apiKey, options = {}) {
        try {
            const {
                workflowId = null,
                dateFrom = null,
                dateTo = null,
                includeDetails = true
            } = options;

            const userUuid = apiKey;
            if (!userUuid) {
                return null;
            }

            let history = this.loadUserHistory(userUuid);

            // 应用过滤条件
            if (workflowId) {
                history = history.filter(item => item.workflowId === workflowId);
            }

            if (dateFrom || dateTo) {
                history = history.filter(item => {
                    const itemDate = new Date(item.startTime || item.createdAt);
                    
                    if (dateFrom && itemDate < new Date(dateFrom)) {
                        return false;
                    }
                    
                    if (dateTo && itemDate > new Date(dateTo)) {
                        return false;
                    }
                    
                    return true;
                });
            }

            // 如果不包含详细信息，移除大型字段
            if (!includeDetails) {
                history = history.map(item => {
                    const { result, parameters, ...rest } = item;
                    return {
                        ...rest,
                        hasResult: !!result,
                        hasParameters: !!parameters
                    };
                });
            }

            const exportData = {
                exportedAt: new Date().toISOString(),
                userUuid: userUuid,
                totalRecords: history.length,
                options: options,
                data: history
            };

            return JSON.stringify(exportData, null, 2);
        } catch (error) {
            console.error('❌ 导出用户执行历史失败:', error);
            return null;
        }
    }

    /**
     * 获取所有用户的统计信息（管理员功能）
     * @returns {Promise<object>} 全局统计信息
     */
    async getGlobalStats() {
        try {
            const files = fs.readdirSync(this.dataDir).filter(file => file.endsWith('.json'));
            
            let totalUsers = 0;
            let totalExecutions = 0;
            let totalSuccessful = 0;
            let totalFailed = 0;

            for (const file of files) {
                const userUuid = path.basename(file, '.json');
                const history = this.loadUserHistory(userUuid);
                
                totalUsers++;
                totalExecutions += history.length;
                totalSuccessful += history.filter(item => item.status === 'success').length;
                totalFailed += history.filter(item => item.status === 'error').length;
            }

            const successRate = totalExecutions > 0 ? (totalSuccessful / totalExecutions * 100).toFixed(2) : 0;

            return {
                totalUsers,
                totalExecutions,
                totalSuccessful,
                totalFailed,
                successRate: parseFloat(successRate),
                generatedAt: new Date().toISOString()
            };
        } catch (error) {
            console.error('❌ 获取全局统计信息失败:', error);
            return {
                totalUsers: 0,
                totalExecutions: 0,
                totalSuccessful: 0,
                totalFailed: 0,
                successRate: 0,
                error: error.message
            };
        }
    }

    /**
     * 获取所有用户列表及统计信息（管理员功能）
     * @param {object} options - 查询选项
     * @returns {Promise<object>} 用户列表和统计信息
     */
    async getAllUsersWithStats(options = {}) {
        try {
            const {
                page = 1,
                limit = 10,
                search = '',
                status = '',
                sortBy = 'lastActivity',
                sortOrder = 'desc'
            } = options;

            const files = fs.readdirSync(this.dataDir).filter(file => file.endsWith('.json'));
            const users = [];

            // 收集所有用户信息
            for (const file of files) {
                const userUuid = path.basename(file, '.json');
                const history = this.loadUserHistory(userUuid);
                
                if (history.length === 0) continue; // 跳过没有执行记录的用户

                // 计算用户统计信息
                const totalExecutions = history.length;
                const successfulExecutions = history.filter(item => item.status === 'success').length;
                const failedExecutions = history.filter(item => item.status === 'error').length;
                const runningExecutions = history.filter(item => item.status === 'running').length;
                const successRate = totalExecutions > 0 ? (successfulExecutions / totalExecutions * 100).toFixed(2) : 0;

                // 获取最后活动时间
                const lastActivity = history.length > 0 ? 
                    new Date(Math.max(...history.map(h => new Date(h.startTime || h.createdAt).getTime()))) : 
                    null;

                // 获取最常用的工作流
                const workflowUsage = {};
                history.forEach(h => {
                    workflowUsage[h.workflowId] = (workflowUsage[h.workflowId] || 0) + 1;
                });
                const mostUsedWorkflow = Object.keys(workflowUsage).reduce((a, b) => 
                    workflowUsage[a] > workflowUsage[b] ? a : b, null);

                const user = {
                    userUuid,
                    totalExecutions,
                    successfulExecutions,
                    failedExecutions,
                    runningExecutions,
                    successRate: parseFloat(successRate),
                    lastActivity: lastActivity ? lastActivity.toISOString() : null,
                    mostUsedWorkflow,
                    firstActivity: history.length > 0 ? 
                        new Date(Math.min(...history.map(h => new Date(h.startTime || h.createdAt).getTime()))).toISOString() : 
                        null
                };

                users.push(user);
            }

            // 应用搜索过滤
            let filteredUsers = users;
            if (search) {
                const searchLower = search.toLowerCase();
                filteredUsers = users.filter(user => 
                    user.userUuid.toLowerCase().includes(searchLower) ||
                    (user.mostUsedWorkflow && user.mostUsedWorkflow.toLowerCase().includes(searchLower))
                );
            }

            // 应用状态过滤
            if (status) {
                filteredUsers = filteredUsers.filter(user => {
                    switch (status) {
                        case 'active':
                            return user.lastActivity && new Date(user.lastActivity) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7天内活跃
                        case 'inactive':
                            return !user.lastActivity || new Date(user.lastActivity) <= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
                        default:
                            return true;
                    }
                });
            }

            // 排序
            filteredUsers.sort((a, b) => {
                let aValue, bValue;
                
                switch (sortBy) {
                    case 'lastActivity':
                        aValue = a.lastActivity ? new Date(a.lastActivity).getTime() : 0;
                        bValue = b.lastActivity ? new Date(b.lastActivity).getTime() : 0;
                        break;
                    case 'totalExecutions':
                        aValue = a.totalExecutions;
                        bValue = b.totalExecutions;
                        break;
                    case 'successRate':
                        aValue = a.successRate;
                        bValue = b.successRate;
                        break;
                    case 'userUuid':
                        aValue = a.userUuid;
                        bValue = b.userUuid;
                        break;
                    default:
                        aValue = a.lastActivity ? new Date(a.lastActivity).getTime() : 0;
                        bValue = b.lastActivity ? new Date(b.lastActivity).getTime() : 0;
                }

                if (sortOrder === 'desc') {
                    return bValue > aValue ? 1 : bValue < aValue ? -1 : 0;
                } else {
                    return aValue > bValue ? 1 : aValue < bValue ? -1 : 0;
                }
            });

            // 分页
            const total = filteredUsers.length;
            const startIndex = (page - 1) * limit;
            const endIndex = startIndex + limit;
            const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

            return {
                users: paginatedUsers,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                    hasNext: endIndex < total,
                    hasPrev: page > 1
                },
                summary: {
                    totalUsers: users.length,
                    activeUsers: users.filter(u => u.lastActivity && new Date(u.lastActivity) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length,
                    totalExecutions: users.reduce((sum, u) => sum + u.totalExecutions, 0),
                    averageSuccessRate: users.length > 0 ? (users.reduce((sum, u) => sum + u.successRate, 0) / users.length).toFixed(2) : 0
                }
            };

        } catch (error) {
            console.error('❌ 获取用户列表失败:', error);
            return {
                users: [],
                pagination: {
                    page: 1,
                    limit: 10,
                    total: 0,
                    totalPages: 0,
                    hasNext: false,
                    hasPrev: false
                },
                summary: {
                    totalUsers: 0,
                    activeUsers: 0,
                    totalExecutions: 0,
                    averageSuccessRate: 0
                },
                error: error.message
            };
        }
    }
}

export default UserExecutionHistoryManager;
