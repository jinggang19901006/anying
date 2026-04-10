import 'package:flutter/material.dart';

class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('关于我们')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          Text('私域商城', style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
          SizedBox(height: 10),
          Text('本应用提供商品购买、团队管理、积分返佣与提现申请等功能。'),
          SizedBox(height: 16),
          Text('联系我们', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          SizedBox(height: 8),
          Text('如需帮助，请联系平台客服或管理员。'),
        ],
      ),
    );
  }
}

