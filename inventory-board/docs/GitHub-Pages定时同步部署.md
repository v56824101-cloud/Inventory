# GitHub Pages + GitHub Actions 定时同步库存看板

这条路线**不用 Netlify**。

数据流：

```text
飞书电子表格
  ↓ GitHub Actions 每 10 分钟读取一次
data/inventory.csv
  ↓ 自动提交到 GitHub 仓库
GitHub Pages 发布静态看板
```

特点：

- 页面本身是静态网页，不需要 Netlify Function。
- 飞书 App Secret 只保存在 GitHub Repository Secrets，不写进前端。
- 不是打开页面瞬间实时；默认最长等待约 10 分钟。
- 如果同步失败，工作流会报错，不会用空文件覆盖现有 `data/inventory.csv`。

---

## 1. 准备飞书应用

在飞书开放平台确认：

1. 自建应用已开通电子表格只读权限，例如 `sheets:spreadsheet:read`。
2. 应用已发布版本并启用。
3. 打开目标库存表，右上角 `···` → `更多` → `添加文档应用`，把这个自建应用加为可阅读协作者。
4. 复制以下信息：
   - `FEISHU_APP_ID`
   - `FEISHU_APP_SECRET`
   - `FEISHU_SPREADSHEET_TOKEN`
   - `FEISHU_SHEET_ID`（可选；留空时脚本自动选择标题含“库存”的工作表）

从你提供的表格链接：

```text
https://jcnqfnivicvq.feishu.cn/sheets/IeH7syGWyhWmn9t39KHcDNRpnnh?sheet=0ZquZp
```

对应：

```text
FEISHU_SPREADSHEET_TOKEN=IeH7syGWyhWmn9t39KHcDNRpnnh
FEISHU_SHEET_ID=0ZquZp
```

> `sheet=0ZquZp` 是工作表 ID，不是电子表格 token。

---

## 2. 上传代码到 GitHub

在本项目目录执行：

```bash
cd inventory-board
git status
git add .
git commit -m "feat: GitHub Pages 定时同步飞书库存"
git branch -M main
git remote add origin https://github.com/你的用户名/你的仓库名.git
git push -u origin main
```

如果已经绑定远程仓库，只需要：

```bash
git add .
git commit -m "feat: GitHub Pages 定时同步飞书库存"
git push
```

建议仓库设为 **Private**。虽然页面只展示库存 CSV，但仓库里可能包含商品资料、表格模板等商业数据。

---

## 3. 添加 GitHub Secrets

打开 GitHub 仓库：

```text
Settings → Secrets and variables → Actions → New repository secret
```

逐个添加：

| Name | Value |
|---|---|
| `FEISHU_APP_ID` | 飞书自建应用 App ID |
| `FEISHU_APP_SECRET` | 飞书自建应用 App Secret |
| `FEISHU_SPREADSHEET_TOKEN` | `IeH7syGWyhWmn9t39KHcDNRpnnh` |
| `FEISHU_SHEET_ID` | `0ZquZp`（建议先固定，避免自动选错表） |

不要把 App Secret 放进 `config.js`、HTML、CSV 或公开仓库。

可选：在同一页面切换到 `Variables`，添加：

| Name | Value |
|---|---|
| `FEISHU_RANGE` | `A1:K3000` |

不添加也可以，脚本默认读取 `A1:K3000`。

---

## 4. 手动跑一次同步

GitHub 仓库页面：

```text
Actions → Sync Feishu inventory → Run workflow → main → Run workflow
```

等待运行完成。

成功后检查：

1. Actions 日志出现：

   ```text
   [sync] OK: 行数 rows -> data/inventory.csv
   ```

2. 仓库 `data/inventory.csv` 已被更新。
3. 如果没有变化，工作流会显示 `No inventory CSV changes.`，这是正常的。

常见失败：

- `缺少 GitHub Secret`：回到第 3 步补 Secrets。
- `获取飞书 tenant_access_token 失败`：检查 App ID / Secret、应用是否发布。
- `无法读取工作表列表`：检查应用 sheets 权限和表格协作者授权。
- `读取飞书库存数据失败 ... 90215 not found sheetId`：确认 `FEISHU_SHEET_ID` 属于当前 `FEISHU_SPREADSHEET_TOKEN`，并确认应用能看到该工作表。
- `飞书表格只有表头`：确认库存数据在指定工作表内，且第一行是表头。

---

## 5. 开启 GitHub Pages

GitHub 仓库：

```text
Settings → Pages
```

在 `Build and deployment` 下：

1. `Source` 选择 `GitHub Actions`。
2. 不需要选择分支或 `/docs` 文件夹。
3. 进入 `Actions`，运行一次 `Deploy GitHub Pages`。

部署成功后，Pages 地址类似：

```text
https://你的用户名.github.io/你的仓库名/
```

如果仓库名是 `username.github.io`，地址就是：

```text
https://username.github.io/
```

---

## 6. 验证页面

打开 Pages 地址后：

1. 页面应显示 `data/inventory.csv` 中的库存数据。
2. 右上角数据源显示为“本地 CSV”。
3. 在飞书表格修改库存并保存。
4. 等待下一次 Actions 同步，或手动运行 `Sync Feishu inventory`。
5. 回到网页点“立即刷新”，或等待页面自动刷新。

默认页面每 10 分钟刷新一次；GitHub Actions 也每 10 分钟同步一次。

---

## 7. 想改同步频率

编辑：

```text
.github/workflows/sync-inventory.yml
```

修改 cron：

```yaml
schedule:
  - cron: '*/10 * * * *'
```

示例：

- 每 5 分钟：`*/5 * * * *`
- 每 15 分钟：`*/15 * * * *`
- 每小时：`0 * * * *`

GitHub Actions 定时任务在高峰期可能延迟几分钟，不能保证精确时间。

同时可把 `config.js` 的 `refreshIntervalMs` 改成对应毫秒数：

- 5 分钟：`300000`
- 10 分钟：`600000`
- 15 分钟：`900000`

---

## 8. 文件清单

本次新增/修改：

```text
.github/workflows/sync-inventory.yml
.github/workflows/deploy-pages.yml
scripts/sync-feishu-inventory.mjs
config.github.example.js
config.js
docs/GitHub-Pages定时同步部署.md
```

旧的 Netlify Function 文件可以保留，不影响 GitHub Pages 方案；确认 GitHub 方案稳定后再决定是否删除。
