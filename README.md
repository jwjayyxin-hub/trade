# TradeDocs · 外贸六单合一工作台

一笔订单只需录入一次。卖方、买方、商品、贸易条款、银行及报关资料会同步到对应的单据，支持实时预览和本地导出。

**[在线使用](https://jwjayyxin-hub.github.io/trade/)** · [下载项目 ZIP](https://github.com/jwjayyxin-hub/trade/archive/refs/heads/main.zip) · [下载单文件离线版](https://github.com/jwjayyxin-hub/trade/raw/refs/heads/main/docs/index.html)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fjwjayyxin-hub%2Ftrade)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/jwjayyxin-hub/trade)

## 开始使用

首次打开会看到一笔虚构的灯具订单。点「新建文件」开始空白订单，或通过「文件与记忆」复制已有订单。请先替换示例公司、商品、银行和报关资料。

| 单据 | 主要内容 |
| --- | --- |
| 报价单 Quotation | 单价、数量、起订量、有效期、自定义字段 |
| 形式发票 Proforma Invoice | 交期、付款方式、银行资料 |
| 销售合同 Sales Contract | 买卖双方、商品、运输和补充条款 |
| 商业发票 Commercial Invoice | 原产国、发票金额、收款信息 |
| 装箱单 Packing List | 唛头、箱数、尺寸、毛重、净重和体积 |
| 报关资料草稿 Customs Declaration Draft | 编码、申报要素和随附单证，仅供复核 |

- 在「文件」里输入统一编号，可生成 QT、PI、SC 和 CI 四个编号。装箱单引用发票编号，报关资料引用合同编号。
- 点击预览表格可回到对应的录入分组。商品支持图片、自定义列、复制和排序。包装重量和体积为每一行的合计，单箱尺寸按厘米填写。
- 每行金额按数量乘单价并四舍五入到两位小数，再汇总。切换币种不会换算金额。折扣始终扣除，运费、保费和杂费可选计入。
- 从导出按钮右侧的下拉菜单选择检查资料、单张导出、商业发票和装箱单合并导出或整套导出。支持 PDF 和带公式的 XLSX。工作台不会代为提交报关申请。

## 本地部署

下载并解压完整项目，选择任一方式。推荐使用最新版桌面 Chrome 或 Edge。

| 环境 | 启动方式 |
| --- | --- |
| 直接离线使用 | 双击 `docs/index.html`，无需安装 |
| Windows | 双击 `start.cmd`，有 Node.js 时启动本机服务，否则打开离线版 |
| Node.js 20 或更高版本 | 在项目根目录运行 `node serve.cjs`，不用安装运行依赖 |
| Docker Compose | 在项目根目录运行 `docker compose up -d`，停止时运行 `docker compose down` |

服务默认使用 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)。Node 服务支持 `HOST` 和 `PORT` 环境变量，按 Ctrl+C 停止。Docker 首次运行需下载 nginx 镜像。

## 部署到自己的网址

点击顶部 [Vercel](https://vercel.com/docs/deploy-button) 或 [Netlify](https://docs.netlify.com/deploy/create-deploys/#deploy-to-netlify-button) 部署按钮，登录相应平台并确认创建项目。仓库已配置构建命令 `node build.cjs` 和发布目录 `docs`，无需数据库或 API 密钥。

也可以在自己的公开仓库启用 [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。进入 **Settings → Pages**，选择 **Deploy from a branch → main → /docs → Save**。修改源码后先执行 `node build.cjs`，把生成的 `docs/index.html` 与源码一并提交。

## 本地数据与备份

工作台在浏览器内生成单据，使用 IndexedDB 保存，必要时回退到 localStorage。打开网址会请求静态页面，录入的订单和图片不会上传到项目仓库或应用服务器。访客之间没有共享订单或云同步功能。

**更换设备、网址、端口、浏览器或清理站点数据前，请先备份。** 在「文件与记忆」选择「备份全部」，到新环境选择「导入备份」。确认恢复会替换目标环境的全部工作台数据。备份包含明文客户和收款资料，请勿上传到公开仓库。共用电脑请使用独立浏览器配置，处理敏感业务时优先使用离线版、本机服务或自己管理的独立域名。

## 开发与验证

`src/` 是分文件源码，`docs/index.html` 是完整单文件。构建脚本会打包样式、脚本和 [Lucide 图标许可](LUCIDE-LICENSE.txt)，并限制页面脚本联网。修改后重建并重启本机服务。

```sh
node build.cjs
node build.cjs --check
node tests/server.cjs
```

完整回归测试另需可供 Node.js 引用的 Playwright 和本机 Edge。导出文件回读还需要 Python、openpyxl、Pillow、pypdf 和 pypdfium2，可设置 `PYTHON` 指向解释器。

```sh
node tests/workbench.cjs
node tests/files.cjs
node tests/exports.cjs
```
