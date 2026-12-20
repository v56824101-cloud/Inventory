# 库存实时看板（零依赖静态网页）

一个**打开链接就能看**的库存看板：支持多仓库、多品类分组，低库存 / 缺货自动标红，
搜索、筛选、自动刷新。数据来自一个 CSV 文件或在线表格，**无需登录、无需数据库、无需后端**。

- 访客看到的是纯展示页面，不能改数据；
- 你只需要维护表格 / CSV，页面会按设定间隔自动拉取最新数据；
- 可先在本机 / 内网预览，确认后一键部署到公网，生成任何人可访问的链接。

---

## 一、快速开始（本机预览，3 步）

> 必须通过 `http://` 访问，不要直接双击 `index.html`（浏览器会拦截本地 CSV 读取）。

1. 确认电脑有 Python 3（Mac / Linux 一般自带；Windows 可在应用商店安装 Python）。
2. 在本目录打开终端，运行：

   ```bash
   bash start.sh
   ```

   （Windows 可运行：`python -m http.server 8000`）

3. 浏览器打开：

   - 本机：<http://localhost:8000>
   - 同一 Wi-Fi / 内网的手机、电脑：`http://本机局域网IP:8000`（启动窗口会打印地址）
   - 直达表格视图：<http://localhost:8000/?view=table>；分组视图：`?view=group`（默认分组）

停止服务：在终端按 `Ctrl + C`。

---

## 二、怎么改库存数据

默认读取 `data/inventory.csv`，用 Excel / WPS / 飞书表格 / 腾讯文档打开编辑即可。
**保存后，页面最长等一个刷新周期（默认 60 秒）自动更新，也可以点右上角「立即刷新」。**

### 字段说明（第一行表头，顺序不限，中英文表头都能识别）

| 列名（推荐） | 含义 | 是否必填 | 示例 |
|---|---|---|---|
| `sku` | 商品编码 / 货号 | 与商品名至少填一个 | TS-1001 |
| `name` | 商品名称 | 与 SKU 至少填一个 | 经典纯棉短袖T恤 |
| `category` | 品类（用于分组） | 否，默认“未分类” | T恤 |
| `warehouse` | 仓库（用于分组） | 否，默认“未分组” | 深圳仓 |
| `color` | 颜色（新版推荐，独立一列） | 否 | 白色 |
| `size` | 规格 / 尺码（新版推荐，独立一列） | 否 | M |
| `spec` | 旧版单字段规格（兼容保留；与 color/size 同时存在时优先用拆分列） | 否 | 白色 M |
| `stock` | 当前库存数量 | 否（无数字显示 —） | 1280 |
| `threshold` | 低库存预警线 | 否，缺省用 `config.js` 的 `defaultThreshold` | 200 |
| `status` | 手动状态（可选） | 否，留空则按库存自动判定 | 充足 / 偏低 / 缺货 |
| `updated_at` | 最后更新时间 | 否，仅展示用 | 2026-12-14 09:30 |
| `note` | 备注 | 否 | 主力款 |

### 状态自动判定规则

- `stock <= 0` → **缺货**（红色）
- `0 < stock <= threshold` → **偏低**（黄色）
- `stock > threshold` → **充足**（绿色）
- 如果填了 `status` 列（充足 / 偏低 / 缺货 / 正常 / 断货 等），优先使用手动状态。

> CSV 支持带引号的字段（备注里有逗号也没问题），保存时请选择 **UTF-8 编码**。

---

## 三、接入在线表格，实现“改表格即更新”

页面支持三种数据源，在 `config.js` 里切换 `dataSource`：

| 模式 | 适用场景 | 说明 |
|---|---|---|
| `local` | 本机 / 内网预览、CSV 随网站一起部署 | 默认，读 `data/inventory.csv` |
| `url` | 在线表格提供公开 CSV 直链 | 浏览器直接拉取，要求链接允许跨域 |
| `proxy` | 在线表格有跨域限制，或想隐藏上游地址 | 运行 `proxy.py` 中转，见下文 |

### 方案 A：飞书电子表格（填 SKU 自动带出，推荐）

随包附带 `库存SKU自动带出模板.xlsx`，已搭好「库存表 + 商品库 + 使用说明」三个工作表：
库存表填 SKU 后用 VLOOKUP 自动带出名称、品类、颜色、尺码、预警线，状态自动判定。

1. **导入飞书**：飞书表格 → 新建空白表格 → 右上角「导入」→ 选择 `库存SKU自动带出模板.xlsx`；
   也可在飞书云空间上传后用飞书表格打开。导入后公式自动生效。
2. **维护商品库**：在「商品库」工作表按行维护 SKU、名称、品类、颜色、规格/尺码、默认预警线；
   新增商品在末行下方续填即可（库存表公式已预留 200 行，不够时选中最后一行公式向下拖拽）。
3. **日常录入**：在「库存表」A 列填 SKU（可下拉选择），B/C/D/E/H 列自动带出；
   手填仓库（内置深圳仓 / 墨西哥城仓 / 洛杉矶仓下拉）、库存数量、更新时间、备注；
   I 列状态自动显示「缺货 / 偏低 / 充足」（带语义颜色，文字同时保留）。
4. **颜色与尺码分两列**：D 列「颜色」、E 列「规格/尺码」，可分别筛选、排序；
   商品库 F 列会自动拼成“颜色 尺码”的组合规格。
5. **同步到网页看板（二选一）**：
   - **手动导出（最稳，推荐先用）**：飞书「库存表」右上角「···」→ 下载为 → CSV，
     用导出的 CSV 覆盖 `data/inventory.csv`（UTF-8 编码），网页保持 `local` 模式，点「立即刷新」。
     导出表头即使带“（自动）”等后缀，页面也能按关键词识别。
   - **自动拉取**：飞书个人版分享页是网页、不是可跨域的 CSV 直链，`url` 模式通常会被登录态或 CORS 拦截；
     企业版可走飞书开放平台导出 API + 访问令牌，配合 `proxy.py` 中转，或用飞书自动化定时导出 CSV。

### 方案 B：Google Sheets（最简单的公开直链）

1. 把库存整理进 Google 表格，第一行为表头（同上表）。
2. 右上角「共享」→ 访问权限改为 **“任何获得链接的人 / Anyone with the link”** → 可查看。
3. 复制表格链接，形如：
   `https://docs.google.com/spreadsheets/d/XXXXXXXXXXXX/edit#gid=0`
4. 把其中的 `XXXXXXXXXXXX`（表格 ID）和 `gid=0`（工作表 ID）拼进导出地址：

   ```
   https://docs.google.com/spreadsheets/d/XXXXXXXXXXXX/export?format=csv&gid=0
   ```

5. 打开 `config.js`，设置：

   ```js
   dataSource: 'url',
   csvUrl: 'https://docs.google.com/spreadsheets/d/XXXXXXXXXXXX/export?format=csv&gid=0',
   ```

6. 刷新页面。之后在 Google 表格里改库存并保存，页面最多 60 秒自动更新。

> 若浏览器控制台出现 CORS 跨域报错，改用下面的 `proxy` 模式。

### 方案 C：腾讯文档 / 其他在线表格

腾讯文档等的公开分享链接通常需要登录态或不允许浏览器直接跨域读取，
**纯静态页面无法直接拉取**，推荐两条路：

1. **代理模式（内网 / 自有服务器）**：运行本目录自带的 `proxy.py`，由服务端去取表格数据。
   但注意：如果表格导出接口需要登录 Cookie，代理也拿不到，需要用表格开放平台 API + 访问令牌。
2. **CSV 同步模式（最省心）**：在表格里维护数据，定期导出 / 另存为 `inventory.csv` 覆盖
   `data/inventory.csv`；或把 CSV 放到网站同一目录，用 `local` 模式。
   也可以用表格的「定时导出 / 自动化」把 CSV 推送到部署仓库。

### 代理模式（解决跨域）

```bash
# 上游为在线表格 CSV 直链时：
INVENTORY_CSV_URL="https://你的表格CSV直链" python3 proxy.py 8000

# 不设上游则代理本地 data/inventory.csv
python3 proxy.py 8000
```

然后把 `config.js` 改为：

```js
dataSource: 'proxy',
proxyUrl: '/api/inventory',
```

`proxy.py` 只用 Python 标准库，无需 `pip install`，并自动给接口加上跨域响应头。

### 真实货盘商品库（2060 SKU，已生成）

`商品库_真实货盘.csv` 是美区货盘【2026】（含编码）解析出的 **2060 个唯一 SKU**（颜色、尺码已拆为两列）；
`款号主数据_真实货盘.csv` 是 84 个款号主数据（67 款有 SKU，17 款无 SKU）；`extract_stats.json` 是解析统计。

- **直接用模板**：打开 `库存SKU自动带出模板_真实货盘.xlsx`，「商品库」sheet 已灌好 2060 行，
  「库存表」公式、A 列 SKU 下拉、F 列仓库下拉与状态条件格式均已扩到第 3000 行；
  库存表 A 列选/填 SKU 即自动带出名称、品类、颜色、尺码、预警线与状态。
- **或导入 CSV 到飞书商品库**：飞书表格导入 `商品库_真实货盘.csv` 后按列映射——
  A `sku`、B `name`、C `category`（取 source_sheet）、D `color`、E `size`、H 备注（款号 / 仓库 / 同款替代）；
  F 列组合规格公式 `=IF(OR(D2="",E2=""),D2&E2,D2&" "&E2)`，G 列默认预警线留空（货盘无库存与预警数据，未臆造数字）。
- **注意**：货盘是选品目录，没有库存数量，`data/inventory.csv` 仍保留 14 条示例，未用商品库替换；
  库存表 G 列按实际仓填写，H 列预警线可在商品库 G 列设默认值后自动带出，也可在库存表手动改。

---

## 四、部署到公网，生成“任何人点开就能看”的链接

页面是纯静态文件（`index.html` + `config.js` + `data/`），任选一种：

### 1. GitHub Pages（免费，推荐）

1. 新建一个 GitHub 仓库，把本目录所有文件上传（`index.html` 放在仓库根目录）。
2. 仓库 Settings → Pages → Source 选 `Deploy from a branch` → 分支 `main` / 根目录 `/root` → Save。
3. 等 1 分钟，得到地址：`https://你的用户名.github.io/仓库名/`，发给任何人即可打开。
4. 后续更新 `data/inventory.csv` 并 commit，页面会自动拿到新数据（注意浏览器 / CDN 缓存，
   页面已给请求加时间戳防缓存；如仍不更新可在 `config.js` 调小刷新间隔）。

### 2. Vercel / Netlify（免费，拖拽即部署）

- **Vercel**：登录 <https://vercel.com> → Add New Project → 导入仓库，或直接把文件夹拖进控制台。
- **Netlify**：登录 <https://app.netlify.com> → Sites → 把本文件夹拖到部署区，立即得到 `https://xxx.netlify.app` 链接。

### 3. 内网 / 公司服务器

- 本机内网：`bash start.sh` 后，同内网设备访问 `http://本机IP:8000`。
- 公司服务器 / 群晖 / 云主机：把目录放到 Nginx / Apache / Caddy 静态目录，或运行
  `python3 proxy.py 8000` 并用反向代理暴露端口；如需外网访问，再配域名 + HTTPS。

> 提示：公网部署后，`config.js` 里不要放任何密码、令牌；在线表格链接本身必须是“公开可查看”。
> 若数据敏感，应改用带访问控制的后端 / 表格 API，而不是把链接公开。

---

## 五、配置项一览（config.js）

| 配置项 | 说明 |
|---|---|
| `dataSource` | `local` / `url` / `proxy` 三选一 |
| `localCsvUrl` | 本地 CSV 路径，默认 `data/inventory.csv` |
| `csvUrl` | `url` 模式的在线表格 CSV 直链 |
| `proxyUrl` | `proxy` 模式接口地址，默认 `/api/inventory` |
| `refreshIntervalMs` | 自动刷新间隔毫秒，默认 `60000`（60 秒）；`0` 关闭自动刷新 |
| `autoRefresh` | 打开页面时是否默认开启自动刷新 |
| `defaultThreshold` | 表格未填预警线时的默认阈值，默认 `10`；`0` 关闭默认预警 |
| `title` | 看板标题与浏览器标签名 |

---

## 六、常见问题

**Q：打开页面是空白 / 提示“库存数据加载失败”？**
A：不要双击 `index.html`，要用 `bash start.sh` 起本地服务后访问 `http://localhost:8000`。
若部署到子目录，确认 `config.js` 与 `data/` 的相对路径正确。

**Q：在线表格改了，页面没更新？**
A：先点「立即刷新」；仍不更新说明链接被缓存或跨域被拦。`url` 模式确认链接是
“任何人可查看”的公开 CSV 直链；跨域报错改用 `proxy` 模式。

**Q：导入飞书后自动列空白 / 显示 #N/A？**
A：先确认库存表 A 列 SKU 与「商品库」完全一致（区分大小写、前后空格）；若公式未重算，
选中公式列按 F2 回车，或重新导入 xlsx。颜色 / 尺码为空的商品（如包装类）不会显示 0，属正常。

**Q：手机能看吗？**
A：可以，页面已做移动端适配。内网预览时手机连同一 Wi-Fi，访问启动窗口打印的局域网地址；
公网部署后直接用手机浏览器打开链接。

**Q：想做到“秒级实时”（表格一保存页面立刻变）？**
A：当前是轮询方案（默认 60 秒，可在 `config.js` 调小，如 `10000`）。秒级推送需要 WebSocket /
后端服务或表格自动化 webhook，属于进阶改造，需要时可再做。

**Q：中文乱码？**
A：CSV 保存为 **UTF-8**（Excel 另存时选 “CSV UTF-8”）。页面已自动识别 BOM。

**Q：访客能修改库存吗？**
A：不能。静态页面只负责展示；数据修改在 CSV / 在线表格里完成。如需网页端登录后编辑，
需要再加一个带鉴权的后台，可另行开发。

---

## 七、目录结构

```
inventory-board/
├── index.html          # 看板页面（展示、筛选、分组、自动刷新，零依赖）
├── config.js           # 数据源与刷新参数配置（改这里即可）
├── config.netlify.example.js # Netlify 代理模式配置示例（复制覆盖 config.js）
├── netlify.toml        # Netlify 部署配置（publish=. + functions 目录 + /api 转发）
├── netlify/
│   └── functions/
│       └── inventory.mjs # 飞书只读代理 Function（token/CSV 缓存、表头映射、CSV 转换）
├── docs/
│   └── 飞书实时同步部署指南.md # 飞书应用/权限/Netlify 部署/验证/排错完整步骤
├── 库存SKU自动带出模板.xlsx        # 飞书导入模板（示例版：商品库 + 库存表，填 SKU 自动带出）
├── 库存SKU自动带出模板_真实货盘.xlsx # 真实货盘版（商品库 2060 行，库存表公式/下拉到 3000 行）
├── 商品库_真实货盘.csv              # 2060 SKU 商品库明细（color/size 拆分，UTF-8-SIG）
├── 款号主数据_真实货盘.csv          # 84 款主数据（67 款有 SKU，17 款无 SKU）
├── extract_stats.json              # 真实货盘解析统计
├── data/
│   └── inventory.csv   # 库存数据（默认 14 条示例，color/size 拆分列，替换成你的数据）
├── start.sh            # 一键本地预览（python3 静态服务器）
├── proxy.py            # 可选：CORS 代理 + 静态服务器
└── README.md           # 本说明
```

---

## 八、飞书表格近实时同步（Netlify Function）

纯静态 `data/inventory.csv` 模式见前文；要让看板跟随飞书电子表格近实时更新（前端 30–60s 轮询），
新增了服务端只读代理，完整可执行步骤见 **[`docs/飞书实时同步部署指南.md`](docs/飞书实时同步部署指南.md)**。

- `netlify/functions/inventory.mjs`：用 `FEISHU_APP_ID/SECRET` 换 `tenant_access_token`（内存缓存、
  失效自动刷新并重试一次），调飞书 sheets API 只读「库存表」`A1:K3000`，按真实表头映射并转成看板兼容 CSV
  （RFC4180 引号转义、跳过全空行、CSV 结果缓存默认 20s）。
- `netlify.toml`：`publish = "."`、functions 目录 `netlify/functions`，并把 `/api/inventory` 以 200 转发到函数。
- `config.netlify.example.js`：部署后把 `config.js` 改为 `dataSource: 'proxy'`、
  `proxyUrl: '/.netlify/functions/inventory'`、`refreshIntervalMs: 45000`。
- 凭证只放 Netlify 环境变量（`FEISHU_APP_ID`、`FEISHU_APP_SECRET`、`FEISHU_SPREADSHEET_TOKEN`、
  `FEISHU_SHEET_ID` 等），不进前端、不进 Git 仓库。
- 注意：纯拖拽 zip 到 Netlify 不运行 Function，需用 Netlify CLI（`netlify deploy --prod`）或连 GitHub 部署；
  本方案为轮询近实时（约 1 分钟量级），非秒级推送。
