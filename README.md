# 道合运动

羽毛球队约球、定位打卡、团队余额与企业走访的网站。打开 `index.html` 即可使用。

## 数据存在哪

- 默认保存在每位访客自己的浏览器（localStorage）。清掉站点数据会丢失本机记录。
- 全队共享数据请部署 `relay/` 同步服务，把它连到私有仓库 [daohe-sports-data](https://github.com/michaellefennel693-bit/daohe-sports-data)，然后在网站「我的 → 数据同步」填写同步服务的 HTTPS 地址。
- **不要**把 GitHub 令牌写进这个页面或任何公开仓库。令牌只放在同步服务的环境变量里。

## 同步服务

见 [`relay/README.md`](relay/README.md)。需要一次性登录 Cloudflare、Vercel 或腾讯云 CloudBase 等平台才能上线。国内访问更推荐腾讯云 CloudBase（或已备案的国内域名）；Cloudflare Workers 与 Vercel 适合海外，部分大陆网络可能不稳定。

## 首次使用

打开网站后填写团队名称、你的姓名和手机号即可创建球队（你就是队长）。可按需填写初始余额，默认从 ¥0 起算。之后在「我的」里添加队员。
