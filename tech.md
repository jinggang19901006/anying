# 技术架构设计文档

## 一、技术栈选型

* **管理后台 (Web)**: 独立的后台管理系统

* **客户端 (Android/iOS)**: flutter

* **状态管理**: 

* **后端服务**: 

* **云端存储**: 云端对象存储 OSS / COS / S3 (用于静态图片如收款码、转账截图、商品图的直接上传与保存，不使用外部URL直链)

## 二、数据库设计 sqlite

### 1. 用户表 `profiles` (或扩展 auth.users)

| 字段名             | 类型        | 描述                                        |
| --------------- | --------- | ----------------------------------------- |
| id              | uuid      | 主键，关联 auth.users                          |
| phone           | varchar   | 手机号 (唯一)                                  |
| role            | varchar   | 角色：`admin`, `user`                        |
| status          | varchar   | 状态：`unactivated` (未激活), `activated` (已激活) |
| invite\_code    | varchar   | 个人邀请码                                     |
| inviter\_id     | uuid      | 邀请人 ID (外键关联 profiles)                    |
| points\_balance | decimal   | 积分余额                                      |
| a\_node         | uuid      | A点位下级 ID                                  |
| b\_node         | uuid      | B点位下级 ID                                  |
| c\_node         | uuid      | C点位下级 ID                                  |
| wechat\_qr      | varchar   | 微信收款码 (云端对象存储 Key/Path)                   |
| alipay\_qr      | varchar   | 支付宝收款码 (云端对象存储 Key/Path)                  |
| created\_at     | timestamp | 注册时间                                      |

### 2. 商品表 `products`

| 字段名              | 类型        | 描述                                     |
| ---------------- | --------- | -------------------------------------- |
| id               | uuid      | 主键                                     |
| name             | varchar   | 商品名称                                   |
| image            | varchar   | 商品图片 (云端对象存储 Key/Path)                 |
| total\_amount    | decimal   | 总金额                                    |
| type             | varchar   | 类型：`activation` (指定激活), `general` (通用) |
| split\_mode      | varchar   | 拆分模式(仅激活商品)：`fixed` (固定), `ratio` (比例) |
| merchant\_amount | decimal   | 商家实收金额 (固定模式)                          |
| superior\_amount | decimal   | 上级实收金额 (固定模式)                          |
| merchant\_ratio  | decimal   | 商家分成比例 (比例模式)                          |
| superior\_ratio  | decimal   | 上级分成比例 (比例模式)                          |
| rebate\_ratio    | decimal   | 上级返佣比例 (通用商品)                          |
| merchant\_qr     | varchar   | 商家收款码 (云端对象存储 Key/Path)                |
| is\_active       | boolean   | 是否上架                                   |
| created\_at      | timestamp | 创建时间                                   |

### 3. 订单表 `orders`

| 字段名              | 类型        | 描述                                                                   |
| ---------------- | --------- | -------------------------------------------------------------------- |
| id               | uuid      | 主键                                                                   |
| order\_no        | varchar   | 订单号                                                                  |
| user\_id         | uuid      | 下单用户 ID                                                              |
| product\_id      | uuid      | 商品 ID                                                                |
| amount           | decimal   | 订单总金额                                                                |
| status           | varchar   | 状态：`pending` (待审核), `paid` (已支付), `shipped` (已发货), `completed` (已完成) |
| transfer\_proof  | varchar   | 转账截图 (云端对象存储 Key/Path)                                               |
| merchant\_amount | decimal   | 商家应收金额                                                               |
| superior\_amount | decimal   | 上级应收金额 (仅激活商品)                                                       |
| rebate\_points   | decimal   | 上级返佣积分 (仅通用商品)                                                       |
| tracking\_info   | varchar   | 物流信息                                                                 |
| created\_at      | timestamp | 创建时间                                                                 |

### 4. 积分记录表 `point_records`

| 字段名         | 类型        | 描述                                |
| ----------- | --------- | --------------------------------- |
| id          | uuid      | 主键                                |
| user\_id    | uuid      | 用户 ID                             |
| amount      | decimal   | 变动金额 (+ / -)                      |
| type        | varchar   | 类型：`rebate` (返佣), `withdraw` (提现) |
| order\_id   | uuid      | 关联订单 ID (可选)                      |
| created\_at | timestamp | 记录时间                              |

### 5. 提现申请表 `withdrawals`

| 字段名            | 类型        | 描述                                                     |
| -------------- | --------- | ------------------------------------------------------ |
| id             | uuid      | 主键                                                     |
| user\_id       | uuid      | 申请用户 ID                                                |
| points         | decimal   | 扣除积分                                                   |
| amount         | decimal   | 折算现金                                                   |
| status         | varchar   | 状态：`pending` (待审核), `approved` (已通过), `rejected` (已驳回) |
| reject\_reason | varchar   | 驳回原因                                                   |
| created\_at    | timestamp | 申请时间                                                   |

### 6. 系统设置表 `system_settings`

| 字段名   | 类型      | 描述                                |
| ----- | ------- | --------------------------------- |
| id    | varchar | 设置项 Key (如 `point_exchange_rate`) |
| value | varchar | 设置项 Value                         |

## 三、核心逻辑实现思路

1. **公排滑落逻辑**:

   * 注册时，查询 `inviter_id` 的 A, B, C 点位。

   * 若有空位，直接绑定。

   * 若满位，采用广度优先搜索 (BFS) 遍历 `inviter_id` 的下级网络，找到第一个有空位的节点，将其绑定为该节点的 A/B/C。

2. **金额拆分与展示**:

   * 下单前，根据 `products.type` 判断逻辑。

   * 如果是 `activation`，查询下单用户的直接上级 (`profiles.inviter_id`) 获取上级的收款码。根据 `split_mode` 计算商家和上级的具体金额并展示。

   * 如果是 `general`，展示全额给商家，并计算 `total_amount * rebate_ratio` 展示给用户作为提示。

3. **用户激活与返佣结算**:

   * 后台管理员在 `orders` 审核通过 `activation` 商品订单并确认完成后，触发用户状态更新 `status = 'activated'`。

   * 审核通过 `general` 商品订单后，向该用户的直接上级发放积分，写入 `point_records`，并增加 `profiles.points_balance`。

4. **层级关系手动调整逻辑 (核心)**:

   * 当管理员手动调整用户 X 的上级（从用户 Y 调整为用户 Z 的 A/B/C 点位）时：

     1. **释放原关系**：清除用户 Y 对应的 A/B/C 点位占用（设为 null）。
     2. **建立新关系**：将用户 X 绑定到用户 Z 指定的空闲点位，并更新 X 的 `inviter_id`。
     3. **网体整体迁移**：用户 X 及其下属的所有层级网络（整棵子树）将自动跟随 X 整体迁移至 Z 旗下。
     4. **层级重算**：由于是动态树形结构，通过向上递归查询 `inviter_id` 即可动态获取最新的 7 层团队关系，无需额外落表重算，但需注意限制成环（即不能将 X 移动到 X 的下属节点中）。

5. **静态图片上传与存储**:

   * 所有的图片（收款码、商品图、转账截图）直接通过后端或直传方式保存至云端对象存储（OSS/COS/S3）的 Bucket 中。

   * 数据库中仅保存图片的 `Key` 或 `Path`。

   * 前端展示时，通过对象存储的下载机制或配置的静态域名获取图片，保障数据私密性与加载效率。



## 四、安全与权限控制

* 使用 Supabase RLS (Row Level Security) 限制用户只能读取自己的数据（除商品列表等公开信息外）。

* 管理员角色 `role = 'admin'` 可绕过部分 RLS 限制，进行全局订单审核、修改上下级等操作。

* 敏感数据如手机号、收款码在非必要情况下不向无关用户展示。

