import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../widgets/level_badge.dart';

class LevelInfoScreen extends StatelessWidget {
  const LevelInfoScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    final user = authProvider.user;
    final activated = authProvider.isActivated;
    final lv = LevelBadge.normalize(user?['level']);
    final totalLevels = 7;
    final next = lv >= totalLevels ? null : lv + 1;

    final eligible = user?['upgrade_eligible'] == true;

    return Scaffold(
      backgroundColor: const Color(0xFFF5F7FA),
      appBar: AppBar(
        title: const Text('等级与升级说明'),
        backgroundColor: Colors.white,
        elevation: 0,
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _HeaderCard(level: lv, activated: activated),
          const SizedBox(height: 14),
          _StatusCard(
            level: lv,
            totalLevels: totalLevels,
            activated: activated,
            eligible: eligible,
          ),
          const SizedBox(height: 14),
          _NextCard(level: lv, next: next, totalLevels: totalLevels),
          const SizedBox(height: 14),
          _RuleCard(
            activated: activated,
            level: lv,
            totalLevels: totalLevels,
          ),
        ],
      ),
    );
  }
}

class _HeaderCard extends StatelessWidget {
  final int level;
  final bool activated;

  const _HeaderCard({required this.level, required this.activated});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFF6B6B), Color(0xFFFF8E53)],
        ),
        borderRadius: BorderRadius.circular(22),
        boxShadow: [BoxShadow(color: Colors.black.withAlpha(12), blurRadius: 16, offset: const Offset(0, 6))],
      ),
      child: Row(
        children: [
          LevelBadge(level: level),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  activated ? '当前等级' : '当前状态',
                  style: TextStyle(color: Colors.white.withAlpha(220), fontSize: 12),
                ),
                const SizedBox(height: 6),
                Text(
                  activated ? 'V$level' : '未激活',
                  style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900),
                ),
                const SizedBox(height: 6),
                Text(
                  activated ? '购买升级商品并完成订单后升级' : '购买指定激活商品并完成流程后激活 V1',
                  style: TextStyle(color: Colors.white.withAlpha(220), fontSize: 12, height: 1.35),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusCard extends StatelessWidget {
  final int level;
  final int totalLevels;
  final bool activated;
  final bool eligible;

  const _StatusCard({
    required this.level,
    required this.totalLevels,
    required this.activated,
    required this.eligible,
  });

  @override
  Widget build(BuildContext context) {
    final progress = activated ? level : 0;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        boxShadow: [BoxShadow(color: Colors.black.withAlpha(10), blurRadius: 12, offset: const Offset(0, 4))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('等级进度', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          const SizedBox(height: 12),
          Row(
            children: List.generate(totalLevels, (i) {
              final v = i + 1;
              final reached = progress >= v;
              return Expanded(
                child: Container(
                  height: 10,
                  margin: EdgeInsets.only(right: v == totalLevels ? 0 : 6),
                  decoration: BoxDecoration(
                    color: reached ? const Color(0xFFFF6B6B) : const Color(0xFFF0F0F0),
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
              );
            }),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _kv(
                  '当前等级',
                  activated ? 'V$level' : '-',
                  valueColor: const Color(0xFF111111),
                ),
              ),
              Expanded(
                child: _kv(
                  '总等级',
                  'V1-V$totalLevels',
                  valueColor: const Color(0xFF111111),
                ),
              ),
              Expanded(
                child: _kv(
                  '升级资格',
                  !activated ? '-' : (eligible ? '满足' : '不足'),
                  valueColor: !activated
                      ? const Color(0xFF999999)
                      : (eligible ? const Color(0xFF52C41A) : const Color(0xFFFA8C16)),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _kv(String k, String v, {required Color valueColor}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(k, style: const TextStyle(color: Color(0xFF888888), fontSize: 12)),
        const SizedBox(height: 6),
        Text(v, style: TextStyle(color: valueColor, fontSize: 16, fontWeight: FontWeight.bold)),
      ],
    );
  }
}

class _NextCard extends StatelessWidget {
  final int level;
  final int? next;
  final int totalLevels;

  const _NextCard({required this.level, required this.next, required this.totalLevels});

  @override
  Widget build(BuildContext context) {
    final reachedTop = next == null;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        boxShadow: [BoxShadow(color: Colors.black.withAlpha(10), blurRadius: 12, offset: const Offset(0, 4))],
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: reachedTop ? const Color(0xFFF5F5F5) : const Color(0xFFFFF7E6),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Icon(reachedTop ? Icons.emoji_events : Icons.trending_up, color: reachedTop ? const Color(0xFF999999) : const Color(0xFFFA8C16)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(reachedTop ? '已达最高等级' : '下一等级', style: const TextStyle(color: Color(0xFF888888), fontSize: 12)),
                const SizedBox(height: 4),
                Text(
                  reachedTop ? 'V$totalLevels' : 'V$level → V$next',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Color(0xFF111111)),
                ),
                const SizedBox(height: 6),
                Text(
                  reachedTop ? '继续保持活跃与团队建设' : '完成升级订单后自动升级到下一等级',
                  style: const TextStyle(color: Color(0xFF666666), fontSize: 12, height: 1.35),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _RuleCard extends StatelessWidget {
  final bool activated;
  final int level;
  final int totalLevels;

  const _RuleCard({required this.activated, required this.level, required this.totalLevels});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        boxShadow: [BoxShadow(color: Colors.black.withAlpha(10), blurRadius: 12, offset: const Offset(0, 4))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('升级规则', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          const SizedBox(height: 12),
          _ruleItem(
            icon: Icons.shopping_bag,
            title: '升级方式',
            desc: activated ? '购买“指定激活/升级”商品并完成订单' : '购买“指定激活”商品并完成订单自动激活 V1',
          ),
          const SizedBox(height: 10),
          _ruleItem(
            icon: Icons.group,
            title: '升级条件',
            desc: '已激活用户直推 ≥ 2 才能继续升级；最高等级为 V$totalLevels',
          ),
          const SizedBox(height: 10),
          _ruleItem(
            icon: Icons.verified,
            title: '生效时机',
            desc: '订单状态完成后自动生效（升级/激活立即更新）',
          ),
        ],
      ),
    );
  }

  Widget _ruleItem({required IconData icon, required String title, required String desc}) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 34,
          height: 34,
          decoration: BoxDecoration(
            color: const Color(0xFFF5F7FA),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(icon, size: 18, color: const Color(0xFFFF6B6B)),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF111111))),
              const SizedBox(height: 4),
              Text(desc, style: const TextStyle(color: Color(0xFF666666), fontSize: 12, height: 1.35)),
            ],
          ),
        ),
      ],
    );
  }
}

