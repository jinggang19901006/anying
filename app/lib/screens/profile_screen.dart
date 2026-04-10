import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import 'invite_poster_screen.dart';
import 'orders_screen.dart';
import 'points_screen.dart';
import 'settings_screen.dart';
import '../utils/app_toast.dart';
import '../widgets/level_badge.dart';
import 'level_info_screen.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final ApiService _apiService = ApiService();
  bool _loadingSummary = true;

  int _directCount = 0;
  int _teamCount = 0;
  int _totalTeamCount = 0;

  int _pendingSubmitCount = 0;
  int _pendingAuditCount = 0;
  int _paidCount = 0;
  int _shippedCount = 0;
  int _completedCount = 0;
  int _rejectedCount = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadSummary());
  }

  Future<void> _loadSummary() async {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    final userId = authProvider.user?['id']?.toString();
    if (userId == null) {
      if (mounted) {
        setState(() {
          _loadingSummary = false;
        });
      }
      return;
    }

    setState(() {
      _loadingSummary = true;
    });

    try {
      await authProvider.refreshUser();
      final results = await Future.wait([
        _apiService.getOrders(userId),
        _apiService.getTeam(userId, maxDepth: 10),
      ]);
      final ordersData = (results[0] as Map).cast<String, dynamic>();
      final teamData = (results[1] as Map).cast<String, dynamic>();

      final orders = (ordersData['orders'] as List?) ?? [];
      int pendingSubmit = 0;
      int pendingAudit = 0;
      int paid = 0;
      int shipped = 0;
      int completed = 0;
      int cancelled = 0;

      for (final o in orders) {
        if (o is! Map) continue;
        final m = o.cast<String, dynamic>();
        final status = m['status']?.toString() ?? '';
        final proof = m['transfer_proof']?.toString() ?? '';
        if (status == 'pending') {
          if (proof.isEmpty) {
            pendingSubmit += 1;
          } else {
            pendingAudit += 1;
          }
        } else if (status == 'paid') {
          paid += 1;
        } else if (status == 'shipped') {
          shipped += 1;
        } else if (status == 'completed') {
          completed += 1;
        } else if (status == 'cancelled') {
          cancelled += 1;
        }
      }

      setState(() {
        _directCount = (teamData['directCount'] as num?)?.toInt() ?? 0;
        _teamCount = (teamData['teamCount'] as num?)?.toInt() ?? ((teamData['totalCount'] as num?)?.toInt() ?? 0);
        _totalTeamCount = (teamData['totalCount'] as num?)?.toInt() ?? 0;

        _pendingSubmitCount = pendingSubmit;
        _pendingAuditCount = pendingAudit;
        _paidCount = paid;
        _shippedCount = shipped;
        _completedCount = completed;
        _rejectedCount = cancelled;

        _loadingSummary = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loadingSummary = false;
      });
    }
  }

  void _openOrders(BuildContext context, String? filter) {
    Navigator.push(context, MaterialPageRoute(builder: (_) => OrdersScreen(initialFilter: filter)));
  }

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('data:')) return url;
    if (url.startsWith('https://img.your-domain.com/') || url.startsWith('http://img.your-domain.com/')) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);

    return Scaffold(
      backgroundColor: const Color(0xFFF5F7FA),
      body: authProvider.user == null
          ? Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Text('请先登录'),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: () {
                      Navigator.pushNamed(context, '/login');
                    },
                    child: const Text('去登录'),
                  ),
                ],
              ),
            )
          : RefreshIndicator(
              onRefresh: _loadSummary,
              color: const Color(0xFFFF6B6B),
              child: CustomScrollView(
                slivers: [
                  SliverAppBar(
                    expandedHeight: 200,
                    floating: true,
                    pinned: true,
                    backgroundColor: Colors.white,
                    elevation: 0,
                    flexibleSpace: FlexibleSpaceBar(
                      background: Container(
                        decoration: const BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [Color(0xFFFF6B6B), Color(0xFFFF8E53)],
                          ),
                        ),
                        child: Stack(
                          children: [
                            Positioned(
                              right: -40,
                              top: -40,
                              child: Transform.rotate(
                                angle: 0.3,
                                child: Icon(
                                  Icons.shopping_bag,
                                  size: 180,
                                  color: Colors.white.withAlpha(38),
                                ),
                              ),
                            ),
                            Positioned(
                              left: -50,
                              bottom: -40,
                              child: Transform.rotate(
                                angle: -0.2,
                                child: Icon(
                                  Icons.local_offer,
                                  size: 150,
                                  color: Colors.white.withAlpha(26),
                                ),
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.only(top: 60, left: 24, right: 24, bottom: 24),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text(
                                    '我的',
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 20,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                  const SizedBox(height: 24),
                                  Row(
                                    children: [
                                      ClipRRect(
                                        borderRadius: BorderRadius.circular(50),
                                        child: Image.network(
                                          _resolveUrl(authProvider.user?['avatar_url']?.toString()).isNotEmpty
                                              ? _resolveUrl(authProvider.user?['avatar_url']?.toString())
                                              : 'https://picsum.photos/seed/profile/100/100',
                                          width: 80,
                                          height: 80,
                                          fit: BoxFit.cover,
                                          errorBuilder: (context, error, stackTrace) {
                                            return Container(
                                              width: 80,
                                              height: 80,
                                              decoration: BoxDecoration(
                                                color: Colors.white,
                                                borderRadius: BorderRadius.circular(50),
                                              ),
                                              child: const Icon(Icons.person, size: 40, color: Color(0xFFFF6B6B)),
                                            );
                                          },
                                        ),
                                      ),
                                      const SizedBox(width: 20),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              (authProvider.user?['username']?.toString().isNotEmpty == true)
                                                  ? authProvider.user!['username'].toString()
                                                  : authProvider.user!['phone'].toString(),
                                              style: const TextStyle(
                                                color: Colors.white,
                                                fontSize: 24,
                                                fontWeight: FontWeight.bold,
                                              ),
                                            ),
                                            const SizedBox(height: 8),
                                            Row(
                                              children: [
                                                Container(
                                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                                  decoration: BoxDecoration(
                                                    color: Colors.white.withAlpha(51),
                                                    borderRadius: BorderRadius.circular(20),
                                                  ),
                                                  child: Text(
                                                    authProvider.isActivated ? '已激活' : '未激活',
                                                    style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.bold),
                                                  ),
                                                ),
                                                if (authProvider.isActivated) ...[
                                                  const SizedBox(width: 10),
                                                  LevelBadge(
                                                    level: LevelBadge.normalize(authProvider.user?['level']),
                                                    compact: true,
                                                    onTap: () {
                                                      Navigator.push(
                                                        context,
                                                        MaterialPageRoute(builder: (_) => const LevelInfoScreen()),
                                                      );
                                                    },
                                                  ),
                                                ]
                                              ],
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    actions: [
                      IconButton(
                        onPressed: () {
                          Navigator.push(context, MaterialPageRoute(builder: (_) => const SettingsScreen()));
                        },
                        icon: const Icon(Icons.settings, color: Colors.white),
                      )
                    ],
                  ),
                  SliverToBoxAdapter(
                    child: Column(
                      children: [
                        _buildOverviewCard(authProvider),
                        const SizedBox(height: 16),
                        _buildOrderStatusCard(context),
                        const SizedBox(height: 16),
                        _buildMenuSection(context, authProvider),
                        const SizedBox(height: 24),
                      ],
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  Widget _buildOverviewCard(AuthProvider authProvider) {
    final points = (authProvider.user?['points_balance'] as num?)?.toDouble() ?? 0;
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [BoxShadow(color: Colors.black.withAlpha(13), blurRadius: 10, offset: const Offset(0, 2))],
      ),
      child: Row(
        children: [
          Expanded(
            child: _summaryItem(
              title: '积分余额',
              value: _loadingSummary ? '-' : points.toStringAsFixed(0),
              unit: '分',
              color: const Color(0xFFFF6B6B),
            ),
          ),
          Expanded(
            child: _summaryItem(
              title: '直推人数',
              value: _loadingSummary ? '-' : '$_directCount',
              unit: '人',
              color: const Color(0xFF1677FF),
            ),
          ),
          Expanded(
            child: _summaryItem(
              title: '团队人数',
              value: _loadingSummary ? '-' : '$_teamCount',
              unit: '人',
              color: const Color(0xFF52C41A),
              subtitle: _loadingSummary ? null : (_totalTeamCount > _teamCount ? '公排 ${_totalTeamCount - _teamCount}' : null),
            ),
          ),
        ],
      ),
    );
  }

  Widget _summaryItem({
    required String title,
    required String value,
    required String unit,
    required Color color,
    String? subtitle,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Text(title, style: const TextStyle(color: Color(0xFF666666), fontSize: 12)),
        const SizedBox(height: 8),
        RichText(
          text: TextSpan(
            children: [
              TextSpan(text: value, style: TextStyle(color: color, fontSize: 22, fontWeight: FontWeight.bold)),
              TextSpan(text: unit, style: const TextStyle(color: Color(0xFF999999), fontSize: 12)),
            ],
          ),
        ),
        if (subtitle != null) ...[
          const SizedBox(height: 6),
          Text(subtitle, style: const TextStyle(color: Color(0xFF999999), fontSize: 11)),
        ],
      ],
    );
  }

  Widget _buildOrderStatusCard(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [BoxShadow(color: Colors.black.withAlpha(13), blurRadius: 10, offset: const Offset(0, 2))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Text('我的订单', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              const Spacer(),
              TextButton(
                onPressed: () => _openOrders(context, null),
                child: const Text('查看全部'),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(child: _orderStatusChip(context, '待提交', _pendingSubmitCount, filter: 'pending_submit')),
              Expanded(child: _orderStatusChip(context, '待审核', _pendingAuditCount, filter: 'pending_audit')),
              Expanded(child: _orderStatusChip(context, '待发货', _paidCount, filter: 'paid')),
              Expanded(child: _orderStatusChip(context, '已发货', _shippedCount, filter: 'shipped')),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(child: _orderStatusChip(context, '已完成', _completedCount, filter: 'completed')),
              Expanded(child: _orderStatusChip(context, '已驳回', _rejectedCount, filter: 'cancelled')),
              const Expanded(child: SizedBox.shrink()),
              const Expanded(child: SizedBox.shrink()),
            ],
          ),
        ],
      ),
    );
  }

  Widget _orderStatusChip(BuildContext context, String label, int count, {required String filter}) {
    return GestureDetector(
      onTap: () => _openOrders(context, filter),
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 4),
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: const Color(0xFFF5F7FA),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Column(
          children: [
            Text(_loadingSummary ? '-' : '$count', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            const SizedBox(height: 4),
            Text(label, style: const TextStyle(fontSize: 12, color: Color(0xFF666666))),
          ],
        ),
      ),
    );
  }

  Widget _buildMenuSection(BuildContext context, AuthProvider authProvider) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(color: Colors.black.withAlpha(13), blurRadius: 10, offset: const Offset(0, 2)),
        ],
      ),
      child: Column(
        children: [
          _buildMenuRow(
            icon: Icons.receipt_long,
            bg: const Color(0xFFFFF1F0),
            iconColor: const Color(0xFFFF4D4F),
            title: '我的订单',
            subtitle: '查看订单进度与审核状态',
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const OrdersScreen())),
          ),
          const Divider(height: 16),
          _buildMenuRow(
            icon: Icons.account_balance_wallet,
            bg: const Color(0xFFE6F4FF),
            iconColor: const Color(0xFF1677FF),
            title: '我的收益',
            subtitle: '积分余额、明细与提现申请',
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PointsScreen())),
          ),
          const Divider(height: 16),
          _buildMenuRow(
            icon: Icons.qr_code_2,
            bg: const Color(0xFFFFF7E6),
            iconColor: const Color(0xFFFA8C16),
            title: '邀请海报',
            subtitle: '生成专属邀请码海报',
            onTap: () {
              if (!authProvider.isActivated) {
                AppToast.show(context, '未激活用户暂无法邀请好友');
                return;
              }
              Navigator.push(context, MaterialPageRoute(builder: (_) => const InvitePosterScreen()));
            },
          ),
          const Divider(height: 16),
          _buildMenuRow(
            icon: Icons.settings,
            bg: const Color(0xFFF0F5FF),
            iconColor: const Color(0xFF2F54EB),
            title: '设置',
            subtitle: '个人信息、收款码与帮助中心',
            onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SettingsScreen())),
          ),
        ],
      ),
    );
  }

  Widget _buildMenuRow({
    required IconData icon,
    required Color bg,
    required Color iconColor,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
        child: Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: bg,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Icon(icon, color: iconColor),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Color(0xFF111111))),
                  const SizedBox(height: 2),
                  Text(subtitle, style: const TextStyle(fontSize: 12, color: Color(0xFF888888))),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: Color(0xFFCCCCCC)),
          ],
        ),
      ),
    );
  }

}
