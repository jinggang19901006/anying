# 私域商城项目

## 项目结构

```
market/
├── app/           # Flutter 客户端应用
├── admin/         # Flutter 后台管理系统
├── server/        # Express + Node.js + SQLite 后端服务
├── prd.md         # 产品需求文档
├── tech.md        # 技术架构设计
├── ui.md          # UI 设计文档
└── README.md      # 项目说明
```

## 快速开始

### 1. 启动后端服务

```bash
cd server
npm install
npm run dev
```

后端服务运行在 http://localhost:3000

### 2. 验证后端 API

健康检查：
```bash
curl http://localhost:3000/health
```

获取产品列表：
```bash
curl http://localhost:3000/api/products
```

获取用户列表：
```bash
curl http://localhost:3000/api/users
```

初始化测试数据：
```bash
curl http://localhost:3000/api/test/init-data
```

### 3. 运行 Flutter 应用

客户端：
```bash
cd app
flutter run
```

后台管理系统：
```bash
cd admin
flutter run
```

## 技术栈

- **后端**: Express + Node.js + SQLite
- **客户端**: Flutter
- **后台管理**: Flutter
- **状态管理**: Provider (推荐)
