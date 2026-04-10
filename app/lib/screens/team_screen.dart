import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import 'invite_poster_screen.dart';
import 'mall_screen.dart';

class TeamScreen extends StatefulWidget {
  const TeamScreen({super.key});

  @override
  State<TeamScreen> createState() => _TeamScreenState();
}

class _TeamScreenState extends State<TeamScreen> {
  final ApiService _apiService = ApiService();
  Map<String, dynamic>? _teamData;
  Map<String, dynamic>? _treeData;
  bool _isLoading = true;
  final int _maxDepth = 10;

  final List<String> _avatarImages = [
    'https://picsum.photos/seed/avatar1/100/100',
    'https://picsum.photos/seed/avatar2/100/100',
    'https://picsum.photos/seed/avatar3/100/100',
    'https://picsum.photos/seed/avatar4/100/100',
    'https://picsum.photos/seed/avatar5/100/100',
  ];

  @override
  void initState() {
    super.initState();
    _loadTeam();
  }

  Future<void> _loadTeam() async {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    if (authProvider.user == null) {
      if (mounted) {
        setState(() {
          _teamData = null;
          _treeData = null;
          _isLoading = false;
        });
      }
      return;
    }

    try {
      final userId = authProvider.user!['id'].toString();
      final results = await Future.wait([
        _apiService.getTeam(userId, maxDepth: _maxDepth),
        _apiService.getUserTree(userId, maxDepth: _maxDepth),
      ]);
      final data = results[0];
      final tree = results[1];
      setState(() {
        _teamData = data;
        _treeData = tree['tree'] as Map<String, dynamic>?;
        _isLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        backgroundColor: const Color(0xFFF5F7FA),
        appBar: AppBar(
          backgroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            onPressed: () {
              final nav = Navigator.of(context);
              if (nav.canPop()) {
                nav.pop();
              } else {
                nav.pushNamedAndRemoveUntil('/home', (route) => false);
              }
            },
            icon: const Icon(Icons.arrow_back, color: Colors.black),
          ),
          title: const Text(
            '我的团队',
            style: TextStyle(color: Colors.black, fontSize: 18, fontWeight: FontWeight.bold),
          ),
          centerTitle: true,
          bottom: const TabBar(
            labelColor: Color(0xFFFF6B6B),
            unselectedLabelColor: Color(0xFF999999),
            indicatorColor: Color(0xFFFF6B6B),
            tabs: [
              Tab(text: '层级视图'),
              Tab(text: '公排图'),
            ],
          ),
        ),
        body: _isLoading
            ? const Center(child: CircularProgressIndicator(color: Color(0xFFFF6B6B)))
            : TabBarView(
                children: [
                  _buildLayerView(authProvider),
                  _buildTreeView(),
                ],
              ),
      ),
    );
  }

  Widget _buildHeaderCard(AuthProvider authProvider) {
    final isActivated = authProvider.isActivated;
    final inviteCode = authProvider.user?['invite_code']?.toString() ?? '';
    return Container(
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFF6B6B), Color(0xFFFF8E53)],
        ),
        borderRadius: BorderRadius.circular(20),
      ),
      padding: const EdgeInsets.all(24),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  '分销中心',
                  style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: Colors.white.withAlpha(51),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        isActivated ? '已激活' : '未激活',
                        style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                      ),
                    ),
                    const SizedBox(width: 10),
                    if (inviteCode.isNotEmpty)
                      Expanded(
                        child: Text(
                          '邀请码：$inviteCode',
                          style: const TextStyle(color: Colors.white, fontSize: 12),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  isActivated ? '可推荐好友注册，拓展 7 层有效团队' : '购买指定激活商品后，解锁分销权限',
                  style: const TextStyle(color: Colors.white, fontSize: 12),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          isActivated
              ? ElevatedButton(
                  onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const InvitePosterScreen())),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: const Color(0xFFFF6B6B),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  ),
                  child: const Text('生成海报'),
                )
              : OutlinedButton(
                  onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const MallScreen())),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Colors.white,
                    side: const BorderSide(color: Colors.white),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  ),
                  child: const Text('去激活'),
                ),
        ],
      ),
    );
  }

  Widget _buildTeamStats() {
    if (_teamData == null) {
      return const SizedBox.shrink();
    }

    final direct = _teamData!['directCount']?.toString() ?? '0';
    final teamCount = _teamData!['teamCount']?.toString() ?? _teamData!['totalCount']?.toString() ?? '0';
    final publicCount = _teamData!['publicCount']?.toString() ?? '0';

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(13),
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      padding: const EdgeInsets.all(20),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _buildStatItem('直推人数', direct),
          _buildStatItem('7层内团队', teamCount),
          _buildStatItem('公排成员', publicCount),
        ],
      ),
    );
  }

  Widget _buildStatItem(String label, String value) {
    return Column(
      children: [
        Text(
          value,
          style: const TextStyle(
            fontSize: 28,
            fontWeight: FontWeight.bold,
            color: Color(0xFFFF6B6B),
          ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          style: const TextStyle(
            fontSize: 14,
            color: Colors.grey,
          ),
        ),
      ],
    );
  }

  Widget _buildLayerView(AuthProvider authProvider) {
    final team = (_teamData?['team'] as List?) ?? [];
    final currentUserId = authProvider.user?['id']?.toString();
    final filteredTeam = team.where((m) => m['id']?.toString() != currentUserId).toList();

    final Map<int, List<dynamic>> byLevel = {};
    for (final m in filteredTeam) {
      final l = (m['level'] is int) ? m['level'] as int : int.tryParse(m['level']?.toString() ?? '') ?? 0;
      byLevel.putIfAbsent(l, () => []).add(m);
    }

    final levels = byLevel.keys.toList()..sort();

    return RefreshIndicator(
      onRefresh: _loadTeam,
      color: const Color(0xFFFF6B6B),
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildHeaderCard(authProvider),
          const SizedBox(height: 16),
          _buildTeamStats(),
          const SizedBox(height: 16),
          _buildSelfCard(authProvider),
          const SizedBox(height: 16),
          if (levels.isEmpty)
            const Center(child: Padding(padding: EdgeInsets.symmetric(vertical: 40), child: Text('暂无团队成员')))
          else
            ...levels.map((level) {
              final members = byLevel[level] ?? [];
              final displayLevel = level + 1;
              final isTeam = level <= 7;
              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: [
                    BoxShadow(color: Colors.black.withAlpha(13), blurRadius: 10, offset: const Offset(0, 2)),
                  ],
                ),
                child: ExpansionTile(
                  tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                  childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                  title: Row(
                    children: [
                      Text('第$displayLevel层', style: const TextStyle(fontWeight: FontWeight.bold)),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: isTeam ? const Color(0xFFF6FFED) : const Color(0xFFF0F5FF),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(isTeam ? '团队成员' : '公排成员', style: TextStyle(color: isTeam ? const Color(0xFF52C41A) : const Color(0xFF1677FF), fontSize: 12)),
                      ),
                      const Spacer(),
                      Text('${members.length}人', style: const TextStyle(color: Color(0xFF999999))),
                    ],
                  ),
                  children: [
                    ...List.generate(members.length, (idx) => Padding(padding: const EdgeInsets.only(top: 10), child: _buildTeamMemberCard(members[idx], idx))),
                  ],
                ),
              );
            }),
          const SizedBox(height: 20),
        ],
      ),
    );
  }

  Widget _buildTreeView() {
    final tree = _treeData;
    if (tree == null) {
      return RefreshIndicator(
        onRefresh: _loadTeam,
        color: const Color(0xFFFF6B6B),
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: const [
            SizedBox(height: 120),
            Center(child: Text('暂无公排数据')),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadTeam,
      color: const Color(0xFFFF6B6B),
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildTreeNode(tree, 0, showPosition: false),
          const SizedBox(height: 16),
        ],
      ),
    );
  }

  Widget _buildTreeNode(Map<String, dynamic> node, int depth, {required bool showPosition}) {
    final children = (node['children'] as List?) ?? [];
    final hasChildren = children.isNotEmpty;
    final username = node['username']?.toString();
    final phone = node['phone']?.toString();
    final status = node['status']?.toString() ?? 'unactivated';
    final position = node['position']?.toString();
    final level = (node['level'] is int) ? node['level'] as int : int.tryParse(node['level']?.toString() ?? '') ?? 0;
    final isTeam = level <= 7;

    Widget titleRow() {
      return Row(
        children: [
          if (showPosition && position != null)
            Container(
              width: 28,
              height: 28,
              decoration: BoxDecoration(
                color: position == 'A' ? const Color(0xFFFF4D4F) : position == 'B' ? const Color(0xFF1677FF) : const Color(0xFF52C41A),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Center(child: Text(position, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold))),
            ),
          if (showPosition && position != null) const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(username?.isNotEmpty == true ? username! : (phone ?? '成员'), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.bold)),
                const SizedBox(height: 2),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: status == 'activated' ? const Color(0xFFF6FFED) : const Color(0xFFFFF7E6),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(status == 'activated' ? '已激活' : '未激活', style: TextStyle(color: status == 'activated' ? const Color(0xFF52C41A) : const Color(0xFFFA8C16), fontSize: 11)),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: isTeam ? const Color(0xFFF6FFED) : const Color(0xFFF0F5FF),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(isTeam ? '团队' : '公排', style: TextStyle(color: isTeam ? const Color(0xFF52C41A) : const Color(0xFF1677FF), fontSize: 11)),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      );
    }

    final padding = EdgeInsets.only(left: depth == 0 ? 0 : 12.0 * depth);

    if (!hasChildren) {
      return Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: padding.add(const EdgeInsets.symmetric(horizontal: 12, vertical: 12)),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          boxShadow: [BoxShadow(color: Colors.black.withAlpha(13), blurRadius: 10, offset: const Offset(0, 2))],
        ),
        child: titleRow(),
      );
    }

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        boxShadow: [BoxShadow(color: Colors.black.withAlpha(13), blurRadius: 10, offset: const Offset(0, 2))],
      ),
      child: ExpansionTile(
        tilePadding: padding.add(const EdgeInsets.symmetric(horizontal: 12, vertical: 6)),
        childrenPadding: const EdgeInsets.fromLTRB(0, 0, 0, 12),
        title: titleRow(),
        children: [
          ...children.map((c) => _buildTreeNode((c as Map).cast<String, dynamic>(), depth + 1, showPosition: true)),
        ],
      ),
    );
  }

  Widget _buildSelfCard(AuthProvider authProvider) {
    final status = authProvider.user?['status']?.toString() ?? 'unactivated';
    final username = authProvider.user?['username']?.toString();
    final phone = authProvider.user?['phone']?.toString();
    final inviteCode = authProvider.user?['invite_code']?.toString() ?? '';

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [BoxShadow(color: Colors.black.withAlpha(13), blurRadius: 10, offset: const Offset(0, 2))],
      ),
      padding: const EdgeInsets.all(16),
      child: Row(
        children: [
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: const Color(0xFFFFF0F0),
              borderRadius: BorderRadius.circular(14),
            ),
            child: const Icon(Icons.person, color: Color(0xFFFF6B6B)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(username?.isNotEmpty == true ? username! : (phone ?? '我'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                const SizedBox(height: 6),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: status == 'activated' ? const Color(0xFFF6FFED) : const Color(0xFFFFF7E6),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(status == 'activated' ? '已激活' : '未激活', style: TextStyle(color: status == 'activated' ? const Color(0xFF52C41A) : const Color(0xFFFA8C16), fontSize: 12)),
                    ),
                    const SizedBox(width: 10),
                    if (inviteCode.isNotEmpty) Expanded(child: Text('邀请码：$inviteCode', style: const TextStyle(color: Color(0xFF666666), fontSize: 12), overflow: TextOverflow.ellipsis)),
                  ],
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: const Color(0xFFF5F7FA),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Text('第1层', style: TextStyle(fontSize: 12, color: Color(0xFF666666))),
          ),
        ],
      ),
    );
  }

  Widget _buildTeamMemberCard(dynamic member, int index) {
    final status = member['status']?.toString() ?? 'unactivated';
    final position = member['position']?.toString();
    final level = (member['level'] is int) ? member['level'] as int : int.tryParse(member['level']?.toString() ?? '') ?? 0;
    final isTeam = level <= 7;
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(13),
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      padding: const EdgeInsets.all(16),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(30),
            child: Image.network(
              _avatarImages[index % _avatarImages.length],
              width: 50,
              height: 50,
              fit: BoxFit.cover,
              errorBuilder: (context, error, stackTrace) {
                return Container(
                  width: 50,
                  height: 50,
                  decoration: BoxDecoration(
                    color: const Color(0xFFFF6B6B),
                    borderRadius: BorderRadius.circular(30),
                  ),
                  child: const Icon(Icons.person, color: Colors.white, size: 24),
                );
              },
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  member['username'] ?? member['phone'] ?? '团队成员',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: status == 'activated' ? const Color(0xFFF6FFED) : const Color(0xFFFFF7E6),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        status == 'activated' ? '已激活' : '未激活',
                        style: TextStyle(color: status == 'activated' ? const Color(0xFF52C41A) : const Color(0xFFFA8C16), fontSize: 12),
                      ),
                    ),
                    const SizedBox(width: 8),
                    if (position != null)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: position == 'A' ? const Color(0xFFFFF1F0) : position == 'B' ? const Color(0xFFE6F4FF) : const Color(0xFFF6FFED),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          '$position位',
                          style: TextStyle(color: position == 'A' ? const Color(0xFFFF4D4F) : position == 'B' ? const Color(0xFF1677FF) : const Color(0xFF52C41A), fontSize: 12, fontWeight: FontWeight.bold),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  '第${level + 1}层  ${isTeam ? '团队成员' : '公排成员'}',
                  style: const TextStyle(
                    fontSize: 12,
                    color: Colors.grey,
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF0F0),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              '${member['points_balance'] ?? 0}积分',
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.bold,
                color: Color(0xFFFF6B6B),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
