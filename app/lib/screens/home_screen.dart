import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import 'invite_poster_screen.dart';
import 'mall_screen.dart';
import 'orders_screen.dart';
import 'points_screen.dart';
import 'product_detail_screen.dart';
import 'team_screen.dart';
import '../utils/app_toast.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final ApiService _apiService = ApiService();
  final PageController _pageController = PageController();
  List<dynamic> _banners = [];
  List<dynamic> _products = [];
  List<dynamic> _filteredProducts = [];
  bool _isLoading = true;
  int _currentBannerIndex = 0;

  final List<Map<String, dynamic>> _categoryIcons = [
    {'icon': Icons.storefront, 'label': '进入商城', 'color': const Color(0xFFFF6B6B), 'action': 'mall'},
    {'icon': Icons.people_alt, 'label': '我的团队', 'color': const Color(0xFF667EEA), 'action': 'team'},
    {'icon': Icons.shopping_bag, 'label': '我的订单', 'color': const Color(0xFFFFA500), 'action': 'orders'},
    {'icon': Icons.stars, 'label': '积分提现', 'color': const Color(0xFF9B59B6), 'action': 'points'}
  ];

  final List<String> _fallbackBannerImages = [
    'https://picsum.photos/seed/banner1/800/400',
    'https://picsum.photos/seed/banner2/800/400',
    'https://picsum.photos/seed/banner3/800/400',
  ];

  final List<String> _fallbackProductImages = [
    'https://picsum.photos/seed/product1/300/300',
    'https://picsum.photos/seed/product2/300/300',
    'https://picsum.photos/seed/product3/300/300',
    'https://picsum.photos/seed/product4/300/300',
    'https://picsum.photos/seed/product5/300/300',
    'https://picsum.photos/seed/product6/300/300',
  ];

  @override
  void initState() {
    super.initState();
    _loadData();
    _startAutoScroll();
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  void _startAutoScroll() {
    Future.doWhile(() async {
      await Future.delayed(const Duration(seconds: 5));
      if (mounted) {
        final count = _bannerCount;
        if (count > 1) {
          final nextIndex = (_currentBannerIndex + 1) % count;
          _pageController.animateToPage(
            nextIndex,
            duration: const Duration(milliseconds: 500),
            curve: Curves.easeInOut,
          );
        }
      }
      return mounted;
    });
  }

  int get _bannerCount => _banners.isNotEmpty ? _banners.length : _fallbackBannerImages.length;

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  Future<void> _loadData() async {
    try {
      final bannerResult = await _apiService.getBanners();
      final productResult = await _apiService.getProducts();
      setState(() {
        _banners = bannerResult['banners'] ?? [];
        _products = productResult['products'] ?? [];
        if (_products.isEmpty) {
          _products = List.generate(6, (index) => {
            'id': index + 1,
            'name': '精选商品 ${index + 1}',
            'total_amount': (99 + index * 50).toString(),
            'type': 'general',
            'image': _fallbackProductImages[index],
          });
        }
        _filteredProducts = _products.where((p) => p['type'] == 'general').toList();
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _products = List.generate(6, (index) => {
          'id': index + 1,
          'name': '精选商品 ${index + 1}',
          'total_amount': (99 + index * 50).toString(),
          'type': 'general',
          'image': _fallbackProductImages[index],
        });
        _filteredProducts = _products;
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);

    return Scaffold(
      backgroundColor: const Color(0xFFF5F7FA),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFFFF6B6B)))
          : RefreshIndicator(
              onRefresh: () async {
                await Provider.of<AuthProvider>(context, listen: false).refreshUser();
                await _loadData();
              },
              color: const Color(0xFFFF6B6B),
              child: CustomScrollView(
                slivers: [
                  SliverAppBar(
                    expandedHeight: 0,
                    floating: true,
                    pinned: false,
                    backgroundColor: Colors.white,
                    elevation: 0,
                    title: const Text(
                      '首页',
                      style: TextStyle(
                        color: Colors.black,
                        fontSize: 20,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    centerTitle: true,
                    actions: [
                      if (authProvider.user != null)
                        Padding(
                          padding: const EdgeInsets.only(right: 16.0),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                            decoration: BoxDecoration(
                              color: const Color(0xFFFFF0F0),
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.monetization_on, color: Color(0xFFFF6B6B), size: 18),
                                const SizedBox(width: 4),
                                Text(
                                  '${authProvider.user!['points_balance'] ?? 0}',
                                  style: const TextStyle(
                                    color: Color(0xFFFF6B6B),
                                    fontSize: 14,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                    ],
                  ),
                  SliverToBoxAdapter(
                    child: Column(
                      children: [
                        _buildBannerSection(),
                        _buildUserStatusCard(authProvider),
                        _buildCategoryIcons(authProvider),
                        _buildActivationSection(authProvider),
                        _buildProductGrid(),
                        const SizedBox(height: 20),
                      ],
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  void _onCategoryTap(String action, AuthProvider authProvider) {
    switch (action) {
      case 'mall':
        Navigator.push(context, MaterialPageRoute(builder: (_) => const MallScreen()));
        break;
      case 'orders':
        Navigator.push(context, MaterialPageRoute(builder: (_) => const OrdersScreen()));
        break;
      case 'team':
        Navigator.push(context, MaterialPageRoute(builder: (_) => const TeamScreen()));
        break;
      case 'points':
        Navigator.push(context, MaterialPageRoute(builder: (_) => const PointsScreen()));
        break;
      case 'invite_poster':
        if (!authProvider.isActivated) {
          AppToast.show(context, '未激活用户暂无法邀请好友');
          break;
        }
        Navigator.push(context, MaterialPageRoute(builder: (_) => const InvitePosterScreen()));
        break;
      default:
        AppToast.show(context, '功能开发中: $action');
    }
  }

  Widget _buildUserStatusCard(AuthProvider authProvider) {
    final user = authProvider.user;
    final username = user?['username']?.toString();
    final phone = user?['phone']?.toString();
    final inviteCode = user?['invite_code']?.toString() ?? '';
    final isActivated = authProvider.isActivated;

    return Container(
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(10),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: isActivated ? const [Color(0xFF52C41A), Color(0xFF13C2C2)] : const [Color(0xFFFF6B6B), Color(0xFFFF8E53)],
              ),
              borderRadius: BorderRadius.circular(14),
            ),
            child: const Icon(Icons.person, color: Colors.white),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  username?.isNotEmpty == true ? username! : (phone ?? '用户'),
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: isActivated ? const Color(0xFFF6FFED) : const Color(0xFFFFF7E6),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        isActivated ? '已激活' : '未激活',
                        style: TextStyle(
                          color: isActivated ? const Color(0xFF52C41A) : const Color(0xFFFA8C16),
                          fontSize: 12,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    if (inviteCode.isNotEmpty)
                      Expanded(
                        child: Text(
                          '邀请码：$inviteCode',
                          style: const TextStyle(fontSize: 12, color: Color(0xFF666666)),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          if (isActivated)
            ElevatedButton(
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const InvitePosterScreen())),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFFF6B6B),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              ),
              child: const Text('邀请海报'),
            )
          else
            OutlinedButton(
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const MallScreen())),
              style: OutlinedButton.styleFrom(
                foregroundColor: const Color(0xFFFF6B6B),
                side: const BorderSide(color: Color(0xFFFF6B6B)),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              ),
              child: const Text('去激活'),
            ),
        ],
      ),
    );
  }

  Widget _buildBannerSection() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Column(
        children: [
          Container(
            height: 200,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFFFF6B6B).withAlpha(51),
                  blurRadius: 20,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(20),
              child: PageView.builder(
                controller: _pageController,
                onPageChanged: (index) {
                  setState(() {
                    _currentBannerIndex = index;
                  });
                },
                itemCount: _bannerCount,
                itemBuilder: (context, index) {
                  return _buildBannerCard(index);
                },
              ),
            ),
          ),
          const SizedBox(height: 16),
          SizedBox(
            height: 10,
            child: Center(
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: List.generate(
                    _bannerCount,
                    (index) => AnimatedContainer(
                      duration: const Duration(milliseconds: 300),
                      width: index == _currentBannerIndex ? 28 : 8,
                      height: 8,
                      margin: const EdgeInsets.symmetric(horizontal: 4),
                      decoration: BoxDecoration(
                        color: index == _currentBannerIndex ? const Color(0xFFFF6B6B) : Colors.grey.shade300,
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBannerCard(int index) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: index == 0
              ? [const Color(0xFFFF6B6B), const Color(0xFFFF8E53)]
              : index == 1
              ? [const Color(0xFF667EEA), const Color(0xFF764BA2)]
              : [const Color(0xFF11998E), const Color(0xFF38EF7D)],
        ),
      ),
      child: Stack(
        children: [
          Positioned.fill(
            child: Image.network(
              _banners.isNotEmpty ? _resolveUrl(_banners[index]['image_url']?.toString()) : _fallbackBannerImages[index],
              fit: BoxFit.cover,
              errorBuilder: (context, error, stackTrace) {
                return Container(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: index == 0
                          ? [const Color(0xFFFF6B6B), const Color(0xFFFF8E53)]
                          : index == 1
                          ? [const Color(0xFF667EEA), const Color(0xFF764BA2)]
                          : [const Color(0xFF11998E), const Color(0xFF38EF7D)],
                    ),
                  ),
                );
              },
            ),
          ),
          Positioned.fill(
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.bottomCenter,
                  end: Alignment.topCenter,
                  colors: [
                    Colors.black.withAlpha(128),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
          ),
          Positioned(
            left: 24,
            bottom: 24,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.white.withAlpha(242),
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withAlpha(26),
                        blurRadius: 10,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        index == 0 ? Icons.local_fire_department : index == 1 ? Icons.star : Icons.card_giftcard,
                        color: const Color(0xFFFF6B6B),
                        size: 20,
                      ),
                      const SizedBox(width: 8),
                      Text(
                        index == 0 ? '限时特惠' : index == 1 ? '新品上架' : '精选好礼',
                        style: const TextStyle(
                          color: Colors.black87,
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFF6B6B),
                    borderRadius: BorderRadius.circular(25),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFFFF6B6B).withAlpha(102),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: const Text(
                    '立即抢购',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCategoryIcons(AuthProvider authProvider) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(8),
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: GridView.builder(
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 4,
          childAspectRatio: 1.0,
          crossAxisSpacing: 12,
          mainAxisSpacing: 12,
        ),
        itemCount: _categoryIcons.length,
        itemBuilder: (context, index) {
          final item = _categoryIcons[index];
          return GestureDetector(
            onTap: () => _onCategoryTap(item['action'], authProvider),
            child: Column(
              children: [
                Container(
                  width: 50,
                  height: 50,
                  decoration: BoxDecoration(
                    color: (item['color'] as Color).withAlpha(26),
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: (item['color'] as Color).withAlpha(38),
                        blurRadius: 8,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Icon(
                    item['icon'],
                    size: 26,
                    color: item['color'],
                  ),
                ),
                const SizedBox(height: 6),
                Flexible(
                  child: Text(
                    item['label'],
                    style: const TextStyle(
                      fontSize: 11,
                      color: Colors.black87,
                      fontWeight: FontWeight.w500,
                    ),
                    textAlign: TextAlign.center,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildActivationSection(AuthProvider authProvider) {
    final activationProducts = _products.where((p) => p['type'] == 'activation').toList();
    if (activationProducts.isEmpty) {
      if (authProvider.isActivated) return const SizedBox.shrink();
      return Container(
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withAlpha(10),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Row(
          children: [
            const Icon(Icons.verified, color: Color(0xFFFF6B6B)),
            const SizedBox(width: 10),
            const Expanded(
              child: Text('未激活用户需购买指定激活商品后才可邀请好友', style: TextStyle(color: Color(0xFF666666))),
            ),
            TextButton(
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const MallScreen())),
              child: const Text('去商城'),
            ),
          ],
        ),
      );
    }

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFF6B6B), Color(0xFFFF8E53)],
        ),
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFFFF6B6B).withAlpha(77),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(18, 18, 18, 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: Colors.white.withAlpha(51),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    authProvider.isActivated ? '指定激活商品' : '购买激活分销权限',
                    style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                  ),
                ),
                const Spacer(),
                TextButton(
                  onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const MallScreen())),
                  style: TextButton.styleFrom(foregroundColor: Colors.white),
                  child: const Text('更多'),
                ),
              ],
            ),
            const SizedBox(height: 12),
            SizedBox(
              height: 140,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: activationProducts.length > 10 ? 10 : activationProducts.length,
                separatorBuilder: (context, index) => const SizedBox(width: 12),
                itemBuilder: (context, index) {
                  final p = activationProducts[index];
                  final image = _resolveUrl(p['image']?.toString());
                  return GestureDetector(
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ProductDetailScreen(product: p))),
                    child: Container(
                      width: 240,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.white.withAlpha(41),
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: Colors.white.withAlpha(46)),
                      ),
                      child: Row(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(14),
                            child: image.isNotEmpty
                                ? Image.network(
                                    image,
                                    width: 88,
                                    height: 116,
                                    fit: BoxFit.cover,
                                    errorBuilder: (context, error, stackTrace) => Container(width: 88, height: 116, color: Colors.white.withAlpha(51)),
                                  )
                                : Container(width: 88, height: 116, color: Colors.white.withAlpha(51)),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  p['name']?.toString() ?? '激活商品',
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.bold),
                                ),
                                const Spacer(),
                                Text(
                                  '¥${p['total_amount'] ?? '-'}',
                                  style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold),
                                ),
                                const SizedBox(height: 6),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                  child: const Text('去下单', style: TextStyle(color: Color(0xFFFF6B6B), fontSize: 12, fontWeight: FontWeight.bold)),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildProductGrid() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    width: 4,
                    height: 20,
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [Color(0xFFFF6B6B), Color(0xFFFF8E53)],
                      ),
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                  const SizedBox(width: 12),
                  const Text(
                    '精选商品',
                    style: TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.bold,
                      color: Colors.black87,
                    ),
                  ),
                ],
              ),
              GestureDetector(
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const MallScreen())),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFF0F0),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: const Row(
                    children: [
                      Text(
                        '更多',
                        style: TextStyle(
                          color: Color(0xFFFF6B6B),
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      SizedBox(width: 4),
                      Icon(Icons.arrow_forward_ios, color: Color(0xFFFF6B6B), size: 14),
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              childAspectRatio: 0.75,
              crossAxisSpacing: 16,
              mainAxisSpacing: 16,
            ),
            itemCount: _filteredProducts.length > 6 ? 6 : _filteredProducts.length,
            itemBuilder: (context, index) {
              final product = _filteredProducts[index];
              return _buildProductCard(product, index);
            },
          ),
        ],
      ),
    );
  }

  Widget _buildProductCard(dynamic product, int index) {
    final imageUrl = _resolveUrl(product['image']?.toString());
    return GestureDetector(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => ProductDetailScreen(product: product),
          ),
        );
      },
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withAlpha(13),
              blurRadius: 15,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: ClipRRect(
                borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                child: Stack(
                  children: [
                    Positioned.fill(
                      child: Container(
                        color: const Color(0xFFF8F9FA),
                        child: imageUrl.isNotEmpty
                            ? Image.network(
                                imageUrl,
                                fit: BoxFit.cover,
                                errorBuilder: (context, error, stackTrace) {
                                  return Center(child: Icon(Icons.image, size: 50, color: Colors.grey[300]));
                                },
                              )
                            : Image.network(
                                _fallbackProductImages[index % _fallbackProductImages.length],
                                fit: BoxFit.cover,
                                errorBuilder: (context, error, stackTrace) {
                                  return Center(child: Icon(Icons.image, size: 50, color: Colors.grey[300]));
                                },
                              ),
                      ),
                    ),
                    Positioned(
                      top: 12,
                      right: 12,
                      child: Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: Colors.white.withAlpha(242),
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withAlpha(26),
                              blurRadius: 8,
                              offset: const Offset(0, 2),
                            ),
                          ],
                        ),
                        child: const Icon(
                          Icons.favorite_border,
                          color: Color(0xFFFF6B6B),
                          size: 20,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    product['name'],
                    style: const TextStyle(
                      fontSize: 14,
                      color: Colors.black87,
                      fontWeight: FontWeight.w600,
                    ),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Text(
                        '¥${product['total_amount'].toString()}',
                        style: const TextStyle(
                          color: Color(0xFFFF6B6B),
                          fontWeight: FontWeight.bold,
                          fontSize: 20,
                        ),
                      ),
                      if ((double.tryParse(product['original_amount']?.toString() ?? '') ?? 0) >
                          (double.tryParse(product['total_amount']?.toString() ?? '') ?? 0)) ...[
                        const SizedBox(width: 8),
                        Text(
                          '¥${product['original_amount'].toString()}',
                          style: TextStyle(
                            color: Colors.grey[400],
                            fontSize: 12,
                            decoration: TextDecoration.lineThrough,
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '库存 ${product['stock'] ?? '不限'} · 已售 ${product['sold_count'] ?? 0}',
                    style: const TextStyle(fontSize: 12, color: Color(0xFF999999)),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
