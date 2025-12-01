#!/bin/bash
# 开发模式启动脚本 - 同时启动前后端

echo "🚀 Starting AgentX Application..."
echo ""

# 检查环境变量
if [ ! -f "server/.env" ]; then
  echo "⚠️  Warning: server/.env not found"
  echo "   Please copy server/.env.example to server/.env and configure it"
  echo ""
fi

# 启动后端
echo "📦 Starting backend server..."
cd server && pnpm dev &
BACKEND_PID=$!

# 等待后端启动
sleep 3

# 启动前端
echo "🌐 Starting frontend..."
cd ../web && pnpm dev &
FRONTEND_PID=$!

echo ""
echo "✅ Services started:"
echo "   Backend:  http://localhost:5200"
echo "   Frontend: http://localhost:5173"
echo ""
echo "📝 Demo accounts: user1/password1, user2/password2, ..."
echo ""
echo "Press Ctrl+C to stop all services"

# 等待任意进程退出
wait $BACKEND_PID $FRONTEND_PID
