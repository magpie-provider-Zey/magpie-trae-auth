# NOTICE

本仓库是 Trae（Trae CN + Trae Global）的 magpie / OpenCode 供应商插件维护版，基于上游 `magpie-community/plugins` 的 `packages/trae`（`@magpie-community/opencode-trae-auth` 0.2.93，MIT，commit `01c5f3ca930c`）。

- 上游许可证：MIT，Copyright (c) 2026 magpie-community contributors，全文见 [LICENSE](LICENSE)。
- 包名保持 `@magpie-community/opencode-trae-auth`，provider id 保持 `trae-cn` / `trae-global`；本仓库把版本写成 `0.2.93-local.20261224-r1`，装在 `github:magpie-provider-Zey/magpie-trae-auth`，不再跟随社区包自动更新。
- 上游 README 原样存档在 [README.upstream.md](README.upstream.md)。

## 本地改动（相对上游 0.2.93）

只改 `index.mjs` 一个源文件（+162 行，6 处 hunk），其余「新文件」是仓库层的文档、脚本与测试：

- `TRAE_CN_KEEP` 22 条、`traeCnKeepOf`、`traeCnLimitOf`、`traeCnPublicTable`、`traeEchoFields`、`traeEchoPublic`、`__traeLocalTest`（`index.mjs`）。
- `provider.models`：`site.id === "trae-cn"` 时返回公开表（目录里一条都没有时保持原样）。
- `loader.fetch`：Trae CN 请求别名映射回 raw；3 处 2xx 返回包 `traeEchoPublic`。
- `agentv3.mjs`、`opencode.mjs`、`opencode2.mjs` 与上游逐字节一致；0.2.90 的账号导入与 0.2.92/0.2.93 的 agent-v3 改动照上游。
- 新增 `package.json` 元数据（`magpie.name` / `magpie.icon` / `scripts` / `author` / `engines`）、`assets/icon.svg`、`docs/protocol.md`、`scripts/`、`tests/`、`README.md`（长期化重写）、`CHANGELOG.md`、`PROVENANCE.md`、`ERROR-CODES.md`、`AGENTS.md`、`registry-entry.json`、`LICENSE`。

## 声明

非官方插件，与 Trae / ByteDance 没有隶属或合作关系。协议随时可能变化，使用风险自负。插件不保存账号密码，只保存 Trae 自己的登录令牌（由 magpie 的凭据存储管理）。
