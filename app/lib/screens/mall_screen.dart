import 'package:flutter/material.dart';
import '../services/api_service.dart';
import 'product_detail_screen.dart';

class MallScreen extends StatefulWidget {
  const MallScreen({super.key});

  @override
  State<MallScreen> createState() => _MallScreenState();
}

class _MallScreenState extends State<MallScreen> {
  final ApiService _apiService = ApiService();
  final TextEditingController _searchController = TextEditingController();
  List<dynamic> _products = [];
  List<dynamic> _filteredProducts = [];
  bool _isLoading = true;
  String _selectedCategory = 'all';
  bool _searching = false;

  final List<String> _productImages = [
    'https://picsum.photos/seed/mall1/300/300',
    'https://picsum.photos/seed/mall2/300/300',
    'https://picsum.photos/seed/mall3/300/300',
    'https://picsum.photos/seed/mall4/300/300',
    'https://picsum.photos/seed/mall5/300/300',
    'https://picsum.photos/seed/mall6/300/300',
    'https://picsum.photos/seed/mall7/300/300',
    'https://picsum.photos/seed/mall8/300/300',
  ];

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  void _onSearchChanged(String query) {
    setState(() {
      if (query.isEmpty) {
        _searching = false;
        _filterByCategory(_selectedCategory);
      } else {
        _searching = true;
        _filteredProducts = _products
            .where((p) =>
                p['name'].toString().toLowerCase().contains(query.toLowerCase()))
            .toList();
      }
    });
  }

  void _filterByCategory(String category) {
    setState(() {
      _selectedCategory = category;
      _searching = false;
      if (category == 'all') {
        _filteredProducts = _products;
      } else if (category == 'activation') {
        _filteredProducts = _products.where((p) => p['type'] == 'activation').toList();
      } else {
        _filteredProducts = _products.where((p) => p['type'] == 'general').toList();
      }
    });
  }

  Future<void> _loadData() async {
    try {
      final productResult = await _apiService.getProducts();
      setState(() {
        _products = productResult['products'] ?? [];
        if (_products.isEmpty) {
          _products = [
            {
              'id': 1,
              'name': '指定激活商品 - 精选礼盒',
              'total_amount': '999',
              'type': 'activation',
              'image': _productImages[0],
            },
            {
              'id': 2,
              'name': '指定激活商品 - 尊享套装',
              'total_amount': '1999',
              'type': 'activation',
              'image': _productImages[1],
            },
            {
              'id': 3,
              'name': '普通商品 - 日常用品A',
              'total_amount': '99',
              'type': 'general',
              'image': _productImages[2],
            },
            {
              'id': 4,
              'name': '普通商品 - 日常用品B',
              'total_amount': '199',
              'type': 'general',
              'image': _productImages[3],
            },
            {
              'id': 5,
              'name': '普通商品 - 日常用品C',
              'total_amount': '299',
              'type': 'general',
              'image': _productImages[4],
            },
            {
              'id': 6,
              'name': '指定激活商品 - 限量版',
              'total_amount': '2999',
              'type': 'activation',
              'image': _productImages[5],
            },
            {
              'id': 7,
              'name': '普通商品 - 精选好物',
              'total_amount': '159',
              'type': 'general',
              'image': _productImages[6],
            },
            {
              'id': 8,
              'name': '普通商品 - 特惠商品',
              'total_amount': '89',
              'type': 'general',
              'image': _productImages[7],
            },
          ];
        }
        _filteredProducts = _products;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _products = [
          {
            'id': 1,
            'name': '指定激活商品 - 精选礼盒',
            'total_amount': '999',
            'type': 'activation',
            'image': _productImages[0],
          },
          {
            'id': 2,
            'name': '指定激活商品 - 尊享套装',
            'total_amount': '1999',
            'type': 'activation',
            'image': _productImages[1],
          },
          {
            'id': 3,
            'name': '普通商品 - 日常用品A',
            'total_amount': '99',
            'type': 'general',
            'image': _productImages[2],
          },
          {
            'id': 4,
            'name': '普通商品 - 日常用品B',
            'total_amount': '199',
            'type': 'general',
            'image': _productImages[3],
          },
        ];
        _filteredProducts = _products;
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F7FA),
      body: RefreshIndicator(
        onRefresh: _loadData,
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
                '商城',
                style: TextStyle(
                  color: Colors.black,
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                ),
              ),
              centerTitle: true,
            ),
            if (_isLoading)
              const SliverFillRemaining(
                child: Center(child: CircularProgressIndicator(color: Color(0xFFFF6B6B))),
              )
            else
              SliverToBoxAdapter(
                child: Column(
                  children: [
                    _buildSearchBar(),
                    _buildCategoryTabs(),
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

  Widget _buildSearchBar() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(30),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withAlpha(13),
            blurRadius: 15,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: TextField(
        controller: _searchController,
        onChanged: _onSearchChanged,
        decoration: InputDecoration(
          hintText: '搜索商品...',
          hintStyle: TextStyle(color: Colors.grey[400], fontSize: 15),
          prefixIcon: Padding(
            padding: const EdgeInsets.only(left: 20, right: 12),
            child: Icon(Icons.search, color: Colors.grey[400], size: 24),
          ),
          border: InputBorder.none,
          contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
        ),
      ),
    );
  }

  Widget _buildCategoryTabs() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      height: 50,
      child: ListView(
        scrollDirection: Axis.horizontal,
        children: [
          _buildCategoryTab('全部', 'all'),
          const SizedBox(width: 12),
          _buildCategoryTab('指定激活商品', 'activation'),
          const SizedBox(width: 12),
          _buildCategoryTab('通用商品', 'general'),
        ],
      ),
    );
  }

  Widget _buildCategoryTab(String label, String category) {
    final isSelected = _selectedCategory == category;
    return GestureDetector(
      onTap: () => _filterByCategory(category),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFFFF6B6B) : Colors.white,
          borderRadius: BorderRadius.circular(25),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withAlpha(13),
              blurRadius: 10,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Text(
          label,
          style: TextStyle(
            color: isSelected ? Colors.white : const Color(0xFF333333),
            fontSize: 15,
            fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
          ),
        ),
      ),
    );
  }

  Widget _buildProductGrid() {
    if (_searching) {
      return Container(
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        child: _filteredProducts.isEmpty
            ? Container(
                padding: const EdgeInsets.all(40),
                child: const Center(
                  child: Text('暂无商品', style: TextStyle(fontSize: 16, color: Colors.grey)),
                ),
              )
            : GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  childAspectRatio: 0.75,
                  crossAxisSpacing: 16,
                  mainAxisSpacing: 16,
                ),
                itemCount: _filteredProducts.length,
                itemBuilder: (context, index) {
                  final product = _filteredProducts[index];
                  return _buildProductCard(product, index);
                },
              ),
      );
    }

    final activationProducts = _filteredProducts.where((p) => p['type'] == 'activation').toList();
    final generalProducts = _filteredProducts.where((p) => p['type'] == 'general').toList();

    Widget section(String title, List<dynamic> list) {
      if (list.isEmpty) return const SizedBox.shrink();
      return Container(
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.only(left: 4, bottom: 10),
              child: Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
            ),
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                childAspectRatio: 0.75,
                crossAxisSpacing: 16,
                mainAxisSpacing: 16,
              ),
              itemCount: list.length,
              itemBuilder: (context, index) => _buildProductCard(list[index], index),
            ),
          ],
        ),
      );
    }

    if (activationProducts.isEmpty && generalProducts.isEmpty) {
      return Container(
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        padding: const EdgeInsets.all(40),
        child: const Center(child: Text('暂无商品', style: TextStyle(fontSize: 16, color: Colors.grey))),
      );
    }

    return Column(
      children: [
        section('指定激活商品', activationProducts),
        section('通用商品', generalProducts),
        const SizedBox(height: 8),
      ],
    );
  }

  Widget _buildProductCard(dynamic product, int index) {
    final isActivation = product['type'] == 'activation';
    final imageUrl = _resolveUrl(product['image']?.toString());
    final tags = (product['tags'] is List) ? (product['tags'] as List).map((e) => e.toString()).toList() : <String>[];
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
                        child: Image.network(
                          imageUrl.isNotEmpty ? imageUrl : _productImages[index % _productImages.length],
                          fit: BoxFit.cover,
                          errorBuilder: (context, error, stackTrace) {
                            return Center(child: Icon(Icons.image, size: 50, color: Colors.grey[300]));
                          },
                        ),
                      ),
                    ),
                    if (isActivation)
                      Positioned(
                        top: 12,
                        left: 12,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            gradient: const LinearGradient(
                              colors: [Color(0xFFFF6B6B), Color(0xFFFF8E53)],
                            ),
                            borderRadius: BorderRadius.circular(20),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFFFF6B6B).withAlpha(77),
                                blurRadius: 8,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                          child: const Text(
                            '指定激活',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ),
                    if (tags.isNotEmpty)
                      Positioned(
                        top: 12,
                        right: 12,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: tags.take(2).map((t) {
                            final bg = t == '热销'
                                ? const LinearGradient(colors: [Color(0xFFFF4D4F), Color(0xFFFF7A45)])
                                : t == '推荐'
                                    ? const LinearGradient(colors: [Color(0xFFFA8C16), Color(0xFFFFD666)])
                                    : const LinearGradient(colors: [Color(0xFF999999), Color(0xFFCCCCCC)]);
                            return Container(
                              margin: const EdgeInsets.only(bottom: 6),
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                              decoration: BoxDecoration(
                                gradient: bg,
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Text(
                                t,
                                style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                              ),
                            );
                          }).toList(),
                        ),
                      ),
                    if (tags.isEmpty)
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
                      const Spacer(),
                      if (!isActivation && (double.tryParse(product['rebate_ratio']?.toString() ?? '') ?? 0) > 0)
                        Text(
                          '返${product['rebate_ratio']}%',
                          style: const TextStyle(fontSize: 12, color: Color(0xFFFA8C16), fontWeight: FontWeight.bold),
                        )
                      else if (isActivation)
                        const Text(
                          '可激活',
                          style: TextStyle(fontSize: 12, color: Color(0xFF52C41A), fontWeight: FontWeight.bold),
                        ),
                    ],
                  ),
                  if ((double.tryParse(product['original_amount']?.toString() ?? '') ?? 0) >
                      (double.tryParse(product['total_amount']?.toString() ?? '') ?? 0)) ...[
                    const SizedBox(height: 6),
                    Text(
                      '¥${product['original_amount'].toString()}',
                      style: TextStyle(
                        color: Colors.grey[400],
                        fontSize: 12,
                        decoration: TextDecoration.lineThrough,
                      ),
                    ),
                  ],
                  const SizedBox(height: 6),
                  Text(
                    '库存 ${product['stock'] ?? '不限'} · 已售 ${product['sold_count'] ?? 0}',
                    style: const TextStyle(fontSize: 12, color: Color(0xFF999999))),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
