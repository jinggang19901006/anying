import 'package:flutter/material.dart';

class UsageGuideScreen extends StatelessWidget {
  const UsageGuideScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('使用说明')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          Text('快速开始', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          SizedBox(height: 8),
          Text('1. 注册/登录后进入商城浏览商品。'),
          Text('2. 指定激活商品：按付款页提示分别向商家与上级转账，并上传转账截图。'),
          Text('3. 通用商品：向商家转账并上传截图，订单完成后上级获得积分返佣。'),
          SizedBox(height: 16),
          Text('常见问题', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          SizedBox(height: 8),
          Text('Q：看不到上级收款码？'),
          Text('A：请联系上级在“设置-收款码管理”上传微信/支付宝收款码。'),
          SizedBox(height: 8),
          Text('Q：如何获得分销权限？'),
          Text('A：购买指定激活商品并完成订单流程后自动激活。'),
        ],
      ),
    );
  }
}

