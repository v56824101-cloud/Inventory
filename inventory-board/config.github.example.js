/* ============================================================
 * GitHub Pages 静态同步模式配置示例
 * 复制为 config.js 后使用：
 *   cp config.github.example.js config.js
 *
 * 数据流：
 *   飞书表格 -> GitHub Actions 定时同步 -> data/inventory.csv
 *   -> GitHub Pages 静态网页读取 CSV
 * ============================================================ */
window.INVENTORY_CONFIG = {
  /* GitHub Pages 模式使用 local：读取仓库内 data/inventory.csv */
  dataSource: 'local',

  /* 静态 CSV 路径；GitHub Pages 子路径部署也使用相对路径 */
  localCsvUrl: 'data/inventory.csv',

  /* 本模式不需要在线 CSV 直链或代理 */
  csvUrl: '',
  proxyUrl: '',

  /* 页面打开后自动刷新的间隔。GitHub Actions 默认每 10 分钟同步一次，
     这里设 600000（10 分钟）即可；设为 0 可关闭页面自动刷新。 */
  refreshIntervalMs: 600000,
  autoRefresh: true,

  defaultThreshold: 10,
  title: '库存实时看板'
};
