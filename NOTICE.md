# NOTICE

本仓库是 Trae（Trae CN + Trae Global）的 magpie / OpenCode 供应商插件，由 GitHub 组织
[magpie-provider-Zey](https://github.com/magpie-provider-Zey) 独立维护和发布：独立仓库、独立分支、可独立安装，不跟随任何上游自动更新，本仓库就是安装来源。

## 来源记录

代码起点是 `magpie-community/plugins` 的 `packages/trae`（`@magpie-community/opencode-trae-auth` 0.2.93，MIT，commit `01c5f3ca930c`）。上游只作为来源记录，本插件与上游没有维护或发布关系。

- 许可证：MIT，Copyright (c) 2026 magpie-community contributors，全文见 [LICENSE](LICENSE)。
- 包名沿用 `@magpie-community/opencode-trae-auth`（兼容已有配置里的包名），版本号 `0.2.93-local.20261224-r2`；provider id：`trae-cn`、`trae-global`。
- 上游 README 原样存档在 [README.upstream.md](README.upstream.md)。

## 由本仓库维护的功能

- Trae CN 公开模型表 22 条（`TRAE_CN_KEEP` / `traeCnPublicTable` / `traeCnKeepOf` / `traeCnLimitOf`）：干净公开 id、显示名、1M/K 上下文、旧 raw id 作为请求别名。
- 2xx 回显归一（`traeEchoPublic` / `traeEchoFields`）：JSON 与 SSE 帧的 `model` 归一到请求的公开 id。
- 上游 0.2.90 的账号导入与 0.2.92+ 的 agent-v3（图片上传、按 `task.session_id` 计费）与 `outlasts` 规则照来源保留。
- `package.json` 元数据（`magpie.name` / `magpie.icon` / `scripts` / `author` / `engines`）、`assets/icon.svg`、`docs/protocol.md`、`scripts/`、`tests/`、`README.md`、`README.upstream.md`、`CHANGELOG.md`、`PROVENANCE.md`、`ERROR-CODES.md`、`AGENTS.md`、`registry-entry.json`、`LICENSE`。

## 声明

非官方插件，与 Trae / ByteDance 没有隶属或合作关系。协议随时可能变化，使用风险自负。插件不保存账号密码，只保存 Trae 自己的登录令牌（由 magpie 的凭据存储管理）。
