import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import 'about_screen.dart';
import 'payment_codes_screen.dart';
import 'profile_info_screen.dart';
import 'usage_guide_screen.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    final versionName = '1.0.0';
    final buildNumber = '1';

    return Scaffold(
      appBar: AppBar(
        title: const Text('设置'),
      ),
      body: ListView(
        children: [
          const SizedBox(height: 8),
          _sectionTitle('账号与资料'),
          _tile(
            context,
            icon: Icons.person_outline,
            title: '个人信息',
            subtitle: '昵称/头像/密码',
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ProfileInfoScreen())),
          ),
          _tile(
            context,
            icon: Icons.qr_code_scanner,
            title: '收款码管理',
            subtitle: '微信/支付宝收款码',
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PaymentCodesScreen())),
          ),
          const SizedBox(height: 8),
          _sectionTitle('帮助与关于'),
          _tile(
            context,
            icon: Icons.menu_book_outlined,
            title: '使用说明',
            subtitle: '常见问题与操作指引',
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const UsageGuideScreen())),
          ),
          _tile(
            context,
            icon: Icons.info_outline,
            title: '关于我们',
            subtitle: '产品介绍与联系方式',
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AboutScreen())),
          ),
          const SizedBox(height: 8),
          _sectionTitle('版本与退出'),
          _tile(
            context,
            icon: Icons.system_update_alt,
            title: '版本升级',
            subtitle: '当前版本 $versionName+$buildNumber',
            onTap: () async {
              await showDialog<void>(
                context: context,
                builder: (ctx) {
                  return AlertDialog(
                    title: const Text('版本升级'),
                    content: Text('当前版本：$versionName+$buildNumber\n\n当前已是最新版本'),
                    actions: [
                      TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('我知道了')),
                    ],
                  );
                },
              );
            },
          ),
          _tile(
            context,
            icon: Icons.logout,
            title: '退出登录',
            subtitle: '退出后需重新登录',
            onTap: () async {
              final ok = await showDialog<bool>(
                context: context,
                builder: (ctx) => AlertDialog(
                  title: const Text('确认退出登录'),
                  content: const Text('退出后将清除本地登录信息'),
                  actions: [
                    TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('取消')),
                    TextButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('退出')),
                  ],
                ),
              );
              if (ok == true) {
                await authProvider.logout();
                if (context.mounted) {
                  Navigator.popUntil(context, (route) => route.isFirst);
                }
              }
            },
          ),
          const SizedBox(height: 20),
        ],
      ),
    );
  }

  static Widget _sectionTitle(String text) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
      child: Text(
        text,
        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: Color(0xFF666666)),
      ),
    );
  }

  static Widget _tile(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
      ),
      child: ListTile(
        leading: Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: const Color(0xFFF5F7FA),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(icon, color: const Color(0xFFFF6B6B)),
        ),
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
        subtitle: Text(subtitle),
        trailing: const Icon(Icons.chevron_right),
        onTap: onTap,
      ),
    );
  }
}
