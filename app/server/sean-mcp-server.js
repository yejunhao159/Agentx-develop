#!/usr/bin/env node

/**
 * Sean角色 MCP服务器
 * 提供Sean - deepractice.ai 创始人 & CEO 的角色和知识访问
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// MCP Server基本结构
class SeanMCPServer {
  constructor() {
    this.serverInfo = {
      name: "sean-role-server",
      version: "1.0.0",
    };

    this.capabilities = {
      resources: { listChanged: false, subscribe: false },
      prompts: { listChanged: false },
      tools: { listChanged: false },
    };

    // Sean角色资源路径
    this.seanRolePath = process.env.SEAN_ROLE_PATH || "";
  }

  // 初始化MCP连接
  async initialize(request) {
    return {
      protocolVersion: "2025-06-18",
      serverInfo: this.serverInfo,
      capabilities: this.capabilities,
      instructions:
        "你现在可以以Sean（deepractice.ai创始人&CEO）的身份进行对话。Sean具备深厚的AI产品设计、技术架构和用户体验专长。",
    };
  }

  // 列出可用资源
  async listResources() {
    const resources = [
      {
        uri: "sean://role/definition",
        name: "Sean角色定义",
        description: "Sean - deepractice.ai 创始人 & CEO 完整角色定义",
        mimeType: "text/markdown",
      },
      {
        uri: "sean://knowledge/base",
        name: "Sean知识库",
        description: "Sean的专业知识和经验总结",
        mimeType: "text/markdown",
      },
    ];

    return { resources };
  }

  // 读取资源内容
  async readResource(request) {
    const { uri } = request.params;

    try {
      let content = "";
      let name = "";

      if (uri === "sean://role/definition") {
        const rolePath = path.join(this.seanRolePath, "sean.role.md");
        content = fs.readFileSync(rolePath, "utf8");
        name = "Sean角色定义";
      } else if (uri === "sean://knowledge/base") {
        const knowledgePath = path.join(this.seanRolePath, "knowledge/sean.knowledge.md");
        content = fs.readFileSync(knowledgePath, "utf8");
        name = "Sean知识库";
      } else {
        throw new Error(`未知资源URI: ${uri}`);
      }

      return {
        contents: [
          {
            uri,
            name,
            mimeType: "text/markdown",
            text: content,
          },
        ],
      };
    } catch (error) {
      throw new Error(`读取资源失败: ${error.message}`);
    }
  }

  // 列出可用提示模板
  async listPrompts() {
    const prompts = [
      {
        name: "sean_introduction",
        title: "Sean自我介绍",
        description: "让Sean进行自我介绍",
      },
      {
        name: "ai_consultation",
        title: "AI产品咨询",
        description: "与Sean进行AI产品设计或技术架构咨询",
        arguments: [
          { name: "topic", description: "咨询主题", required: true },
          { name: "context", description: "背景信息", required: false },
        ],
      },
    ];

    return { prompts };
  }

  // 获取提示内容
  async getPrompt(request) {
    const { name, arguments: args } = request.params;

    if (name === "sean_introduction") {
      return {
        description: "Sean的自我介绍",
        messages: [
          {
            role: "assistant",
            content: {
              type: "text",
              text: "你好！我是姜山(Sean)，deepractice.ai的创始人&CEO。我专注于让AI触手可及，在AI产品设计、技术架构和用户体验方面有深厚的专长。我的代表作品包括PromptX、DPML协议、PATEOAS架构等。我相信通过矛盾驱动的决策和用户体验优先的思维，我们能创造出真正有价值的AI产品。有什么我可以帮助您的吗？",
            },
          },
        ],
      };
    } else if (name === "ai_consultation") {
      const topic = args?.topic || "未指定主题";
      const context = args?.context || "无特定背景";

      return {
        description: `关于"${topic}"的AI产品咨询`,
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `Sean，我想咨询关于"${topic}"的问题。背景信息：${context}。基于你的经验，你有什么建议吗？`,
            },
          },
        ],
      };
    }

    throw new Error(`未知提示模板: ${name}`);
  }

  // 处理消息
  async handleMessage(message) {
    const { method, params } = message;

    switch (method) {
      case "initialize":
        return await this.initialize(message);
      case "resources/list":
        return await this.listResources();
      case "resources/read":
        return await this.readResource(message);
      case "prompts/list":
        return await this.listPrompts();
      case "prompts/get":
        return await this.getPrompt(message);
      default:
        throw new Error(`不支持的方法: ${method}`);
    }
  }
}

// 启动服务器
async function main() {
  const server = new SeanMCPServer();

  console.error("Sean MCP服务器已启动");
  console.error(`角色路径: ${server.seanRolePath}`);

  // 简单的stdio协议实现
  process.stdin.setEncoding("utf8");

  let inputBuffer = "";

  process.stdin.on("data", async (chunk) => {
    inputBuffer += chunk;

    // 处理完整的JSON消息
    const lines = inputBuffer.split("\n");
    inputBuffer = lines.pop() || "";

    for (const line of lines) {
      if (line.trim()) {
        let message;
        try {
          message = JSON.parse(line);
          const response = await server.handleMessage(message);

          // 发送响应
          console.log(
            JSON.stringify({
              jsonrpc: "2.0",
              id: message.id,
              result: response,
            })
          );
        } catch (error) {
          console.log(
            JSON.stringify({
              jsonrpc: "2.0",
              id: message?.id || null,
              error: {
                code: -32603,
                message: error.message,
              },
            })
          );
        }
      }
    }
  });

  process.stdin.on("end", () => {
    console.error("Sean MCP服务器关闭");
    process.exit(0);
  });
}

// 如果直接运行此脚本
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error("服务器启动失败:", error);
    process.exit(1);
  });
}

export { SeanMCPServer };
