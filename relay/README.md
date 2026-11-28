# 道合运动同步服务（relay）

把私有仓库 `daohe-sports-data` 的读写集中在服务端。公开网站只请求本服务的 HTTPS 接口，**页面里不要放 GitHub 令牌**。

## 接口

- `GET /health` → `{ ok: true }`
- `GET /api/state` → 全量共享数据（团队、队员、活动、报名、走访、账本、罚款规则）
- `PUT /api/state` → 覆盖写入，一次 Git 提交

若设置了 `TEAM_KEY`，请求需带 `X-Team-Key`。

## 推荐部署（国内更稳）

本目录是一份 Cloudflare Worker。也可以几乎原样跑在 Vercel / 腾讯云 CloudBase 等平台（需把 `export default { fetch }` 接到对应入口）。

1. 注册并登录对应平台（一次性，本环境无法代你注册或填写密码）。
2. 创建仅可读写 `michaellefennel693-bit/daohe-sports-data` 的 GitHub 令牌，保存为平台密钥 `GITHUB_TOKEN`，切勿提交到仓库。
3. 部署本 Worker，记下 `https://….workers.dev` 或自定义域名。
4. 打开网站「我的 → 数据同步」，填入该 HTTPS 地址。

**国内访问建议：** Cloudflare `workers.dev` 在部分网络不稳定。长期请用已备案域名，托管到腾讯云 CloudBase / 阿里云函数计算（中国大陆节点，通常需账号并可能涉及 ICP 备案）。Vercel 适合海外访问，大陆线路一般不如国内云。

本仓库所在的开发机无法使用 Cloudflare 快速隧道（边缘端口不通），也没有已登录的 Cloudflare / Vercel / 腾讯云会话，因此需要你在其中一个平台完成一次登录后才能把同步服务上线。
