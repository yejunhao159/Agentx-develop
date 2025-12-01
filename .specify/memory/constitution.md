<!--
Sync Impact Report:
Version change: 2.0.0 → 3.0.0 (MAJOR - 全面重写,强调框架复用)
Modified principles:
  - I. 实际优先 → I. 框架复用优先 (核心变更:必须复用agentx包)
  - II. 应用完整性 → II. 应用层聚焦 (明确应用层职责)
  - III-VII 重新组织,更简洁
Strategic changes:
  - 最高原则: 复用现有agentx框架,禁止重复造轮子
  - 明确agentx包是世界顶级智能体框架
  - 应用层只做集成和UI,不做核心逻辑
  - 简化其他原则,聚焦关键约束
Templates requiring updates:
  - ⚠️ plan-template.md (Constitution Check需要包含框架复用检查)
  - ✅ 其他模板无需变更
Follow-up TODOs:
  - None
-->

# AgentX 项目宪章

**版本**: 3.0.0 | **生效日期**: 2025-12-01 | **最后修订**: 2025-12-01

---

## 项目定位

**AgentX** 是一个**基于顶级智能体框架构建的完整 AI Agent 应用**。

- **核心**: 智能体应用,面向终端用户
- **基础**: 复用 agentx-\* 包的全部能力 (已包含 Claude Code 级别的运行逻辑)
- **原则**: 绝不重复造轮子,框架已有的功能必须复用

**项目层次**:

```
┌─────────────────────────────────────────────┐
│           AgentX 应用层 (app/)              │  ← 我们要做的
│    Web UI / CLI / 配置 / 部署               │
├─────────────────────────────────────────────┤
│        agentx-* 框架层 (packages/)          │  ← 已有的顶级框架
│  types → adk → logger → engine → agent →   │
│  agentx → node → ui                         │
└─────────────────────────────────────────────┘
```

---

## 七大核心原则

### I. 框架复用优先 (最高原则)

**agentx-\* 包是世界顶级智能体框架,必须全部复用,禁止重复造轮子。**

**核心规则**:

1. **任何功能开发前,必须先查 packages/ 是否已有实现**
2. 框架已有的能力,绝不在应用层重新实现
3. 应用层只做: UI、配置、集成、部署
4. 发现需要新能力时,优先扩展框架包而非在应用层造新轮子

**框架能力清单** (必须复用):
| 包 | 能力 | 禁止重造 |
|---|---|---|
| `agentx-types` | 全部类型定义 | Session/Agent/Event 类型 |
| `agentx-adk` | defineConfig/Driver/Agent | 配置系统 |
| `agentx-logger` | 日志门面 | 日志实现 |
| `agentx-common` | 共享工具 | 通用工具函数 |
| `agentx-engine` | Mealy Machine 事件处理 | 状态机/事件组装 |
| `agentx-agent` | Agent 运行时/EventBus | Agent 生命周期 |
| `agentx` | 平台 API/Manager/Repository | Session/Agent 管理 |
| `agentx-node` | Claude SDK 集成 | LLM 调用逻辑 |
| `agentx-ui` | React 组件 | 聊天组件 |

**违规检查**:

- ❌ 在 app/ 新建 SessionManager → 必须用 agentx 包的
- ❌ 在 app/ 新建 EventBus → 必须用 agentx-agent 包的
- ❌ 在 app/ 新建 Logger → 必须用 agentx-logger
- ❌ 在 app/ 新建 Message 类型 → 必须用 agentx-types

**开发流程**:

```
1. 新功能需求
2. 查 packages/ 是否已有 → 有就复用
3. 查框架是否可扩展 → 可以就扩展框架
4. 确认无法复用后才新建 → 但要问自己三遍
```

---

### II. 应用层聚焦

**应用层只做四件事: UI、配置、集成、部署。核心逻辑全在框架层。**

**应用层职责** (app/ 目录):

1. **Web UI**: 聊天界面、设置页面、会话管理 (基于 agentx-ui)
2. **HTTP Server**: 路由、中间件、SSE 连接 (复用 agentx 的 handler)
3. **配置管理**: 环境变量、用户配置、持久化
4. **部署方案**: Docker、CLI 启动脚本

**应用层禁止**:

- ❌ 实现 Agent 核心逻辑 (用 agentx-agent)
- ❌ 实现 Session 管理逻辑 (用 agentx 的 SessionManager)
- ❌ 实现事件处理逻辑 (用 agentx-engine)
- ❌ 定义新的事件类型 (用 agentx-types)

**判断标准**:

- ✅ 这个代码是连接用户和框架的胶水代码?
- ✅ 这个代码是 UI 渲染或配置读取?
- ❌ 这个代码是业务逻辑或核心算法?

---

### III. 完整可用

**用户开箱即用,无需写代码。**

**必须提供**:

1. 完整 Web UI (聊天 + 设置 + 会话管理)
2. 一键启动 (`docker run` 或 `pnpm start`)
3. 清晰的错误提示和帮助文档
4. 合理的默认配置

**用户流程**:

```
1. 启动应用 (docker run / pnpm start)
2. 配置 API Key (UI 或环境变量)
3. 开始对话 (Web UI)
4. 管理会话 (Web UI)
```

---

### IV. 清晰边界

**应用层和框架层边界清晰,改动可预测。**

**边界规则**:

1. app/ 只依赖 packages/ 的公开 API
2. app/ 不 patch 或 monkey-patch 框架代码
3. 需要框架新能力时,在框架层增加,不在应用层绕过

**目录结构**:

```
/AgentX
├── app/                    # 应用层 (我们开发)
│   ├── server/             # HTTP Server + SSE
│   ├── web/                # React Web UI
│   └── cli/                # CLI 工具 (可选)
├── packages/               # 框架层 (已有,复用)
│   ├── agentx-types/
│   ├── agentx-adk/
│   ├── agentx-logger/
│   ├── agentx-common/
│   ├── agentx-engine/
│   ├── agentx-agent/
│   ├── agentx/
│   ├── agentx-node/
│   └── agentx-ui/
```

---

### V. 生产级质量

**可稳定运行,可快速定位问题。**

**必须具备**:

1. **日志**: 使用 agentx-logger (禁止 console.\*)
2. **错误处理**: 统一错误分类,用户友好提示
3. **安全**: API Key 不泄露,输入验证
4. **运维**: 健康检查,优雅关闭

---

### VI. 可观测性

**所有操作可追踪,问题可定位。**

**复用框架的四层事件**:

1. **Stream**: 实时增量 (text_delta, tool_call)
2. **State**: 状态转换 (conversation_start, tool_executing)
3. **Message**: 完整消息 (assistant_message)
4. **Turn**: 分析数据 (成本、耗时、Token)

**应用层职责**:

- 订阅事件用于 UI 更新
- 记录事件用于调试日志
- 不修改事件处理逻辑

---

### VII. 技术选型约束

**优先复用,其次成熟库,最后自建。**

**选型顺序**:

1. **agentx-\* 包** → 必须优先
2. **成熟第三方库** → 社区验证过的
3. **自己实现** → 最后选择,需充分理由

**技术栈**:

- TypeScript 5.7+, Node.js 20+, React 18+
- SQLite (单机存储), SSE (实时通信)
- 所有技术选择必须与框架层兼容

---

## 开发规范

### 开发前检查清单

每次开发新功能前,必须回答:

```
□ 1. packages/ 有没有已实现这个功能?
□ 2. 如果没有,能不能扩展框架来实现?
□ 3. 如果在应用层实现,是否只是胶水代码?
□ 4. 是否避免了重复造轮子?
```

### 命名约定

| 类型     | 规范                  | 示例                              |
| -------- | --------------------- | --------------------------------- |
| Class    | PascalCase + 后缀     | `ChatController`, `ConfigService` |
| Function | camelCase + 动词      | `handleMessage`, `loadConfig`     |
| 日志名   | app/feature/Component | `app/server/ChatController`       |

### 日志要求

```typescript
// ✅ 正确: 复用框架日志
import { createLogger } from "@deepractice-ai/agentx-logger";
const logger = createLogger("app/server/ChatController");

// ❌ 禁止: console.*
```

---

## 治理

### 决策优先级

1. **复用框架** > 自建实现
2. **用户可用** > 架构完美
3. **简单直接** > 技术炫技

### 代码审查要点

1. 是否复用了框架能力?
2. 应用层是否只做 UI/配置/集成?
3. 有没有重复造轮子?
4. 边界是否清晰?

### 宪章修订

- **MAJOR**: 原则变更
- **MINOR**: 新增指导
- **PATCH**: 文字澄清

---

## 版本历史

### v3.0.0 (2025-12-01) - 强调框架复用

- **核心变更**: 将"框架复用优先"提升为最高原则
- 明确 agentx-\* 是世界顶级智能体框架,必须全部复用
- 明确应用层只做 UI/配置/集成/部署
- 添加框架能力清单和违规检查
- 简化其他原则,聚焦关键约束

### v2.0.0 (2025-12-01) - 战略转型

- 从"框架"转变为"完整应用"
- 新增"实际优先"原则

### v1.0.0 (2025-12-01) - 初始版本

- 确立核心原则
- 定义开发工作流
