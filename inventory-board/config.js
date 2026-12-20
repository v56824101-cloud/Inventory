/* ============================================================
 * 库存实时看板 - 配置文件
 * 改完保存后，刷新网页即可生效，无需重新部署
 * ============================================================ */
window.INVENTORY_CONFIG = {
  /* 数据源模式（三选一）：
   *  'local'  = 读取同目录 data/inventory.csv（GitHub Pages 静态同步模式，默认）
   *  'url'    = 直接读取一个公开 CSV 链接（如 Google Sheets 导出链接，
   *             要求该链接允许浏览器跨域访问，详见 README）
   *  'proxy'  = 读取本目录 proxy.py 提供的 /api/inventory 接口
   *             （用于解决跨域、隐藏上游表格地址，需运行 proxy.py）
   */
  dataSource: 'local',

  /* local 模式：CSV 文件路径（相对 index.html；GitHub Pages 子路径也可用） */
  localCsvUrl: 'data/inventory.csv',

  /* url 模式：粘贴在线表格的 CSV 直链（Google Sheets 示例见 README） */
  csvUrl: '',

  /* proxy 模式：代理接口地址（一般不用改） */
  proxyUrl: '/api/inventory',

  /* 自动刷新间隔（毫秒）。GitHub Actions 默认每 10 分钟同步一次，
     这里 600000 = 10 分钟；设为 0 关闭自动刷新 */
  refreshIntervalMs: 600000,

  /* 页面打开时是否默认开启自动刷新（用户仍可在页面右上角临时开关） */
  autoRefresh: true,

  /* 表格未填“预警阈值”时的默认阈值：库存 <= 该值标记为“偏低”。
   * 设为 0 可关闭默认预警（仅按表格里的 threshold 判断） */
  defaultThreshold: 10,

  /* 看板标题（显示在页面左上角和浏览器标签页） */
  title: '库存实时看板'
};
