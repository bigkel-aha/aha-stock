import { join } from 'node:path'

export const marketData = join(process.env.STOCK_STORAGE || 'E:/StartBusiness/local-storage/aha-stock', 'market-data')
// 仅 web 下的文件可以公开。开发凭据、离线报告和原始行情不能加入前端资源目录。
export const webData = join(marketData, 'web')
export const learningDir = join(webData, 'learning')
