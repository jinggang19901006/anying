import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import 'payment_screen.dart';
import '../utils/app_toast.dart';

class ProductDetailScreen extends StatefulWidget {
  final dynamic product;

  const ProductDetailScreen({super.key, required this.product});

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  final ApiService _apiService = ApiService();
  bool _isCreatingOrder = false;

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  Future<void> _createOrder() async {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    if (authProvider.user == null) {
      AppToast.show(context, '请先登录');
      return;
    }

    final type = widget.product['type']?.toString();
    final isActivation = type == 'activation';
    final status = authProvider.user?['status']?.toString() ?? '';
    if (isActivation && status == 'activated') {
      final eligible = authProvider.user?['upgrade_eligible'] == true;
      final lv = int.tryParse(authProvider.user?['level']?.toString() ?? '') ?? 0;
      final current = lv > 0 ? lv : 1;
      if (!eligible) {
        AppToast.show(context, '直推不足2人，暂无升级资格');
        return;
      }
      if (current >= 7) {
        AppToast.show(context, '已达最高等级V7，无需复购升级');
        return;
      }
    }

    setState(() {
      _isCreatingOrder = true;
    });

    try {
      final result = await _apiService.createOrder(
        authProvider.user!['id'],
        widget.product['id'],
      );
      if (mounted) {
        final reused = result['reused'] == true;
        if (reused) {
          AppToast.show(context, '检测到未完成订单，已为你打开继续提交');
        }
        final order = (result['order'] as Map).cast<String, dynamic>();
        final submitted = await Navigator.push<bool>(
          context,
          MaterialPageRoute(
            builder: (context) => PaymentScreen(order: order),
          ),
        );
        if (submitted == true && mounted) {
          AppToast.show(context, '已提交审核');
        }
      }
    } catch (e) {
      if (mounted) {
        AppToast.show(context, '创建订单失败：${e.toString().replaceFirst('Exception: ', '')}');
      }
    } finally {
      if (mounted) {
        setState(() {
          _isCreatingOrder = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final type = widget.product['type']?.toString();
    final isActivation = type == 'activation';
    final total = double.tryParse(widget.product['total_amount']?.toString() ?? '') ?? 0;
    final originalAmount = double.tryParse(widget.product['original_amount']?.toString() ?? '') ?? 0;
    final rebateRatio = double.tryParse(widget.product['rebate_ratio']?.toString() ?? '') ?? 0;
    final rebatePoints = total > 0 ? (total * rebateRatio / 100) : 0;
    final imageUrl = _resolveUrl(widget.product['image']?.toString());
    final tags = (widget.product['tags'] is List) ? (widget.product['tags'] as List).map((e) => e.toString()).toList() : <String>[];
    final description = widget.product['description']?.toString().trim() ?? '';
    final detailImages = (widget.product['detail_images'] is List)
        ? (widget.product['detail_images'] as List).map((e) => _resolveUrl(e?.toString())).where((e) => e.isNotEmpty).toList()
        : <String>[];
    final hasRebate = !isActivation && rebateRatio > 0;
    final showOriginal = originalAmount > total;
    final stock = widget.product['stock'];
    final soldCount = int.tryParse(widget.product['sold_count']?.toString() ?? '') ?? 0;
    final topInset = MediaQuery.of(context).padding.top;
    final headerTopPadding = topInset + kToolbarHeight;

    return Scaffold(
      backgroundColor: const Color(0xFFF5F7FA),
      body: CustomScrollView(
        slivers: [
          SliverAppBar(
            pinned: true,
            expandedHeight: 320 + headerTopPadding,
            backgroundColor: Colors.white,
            title: Text(
              widget.product['name']?.toString() ?? '商品详情',
              style: const TextStyle(color: Colors.black),
            ),
            iconTheme: const IconThemeData(color: Colors.black),
            flexibleSpace: FlexibleSpaceBar(
              background: Stack(
                fit: StackFit.expand,
                children: [
                  Positioned.fill(
                    top: headerTopPadding,
                    child: Image.network(
                      imageUrl.isNotEmpty ? imageUrl : 'https://picsum.photos/seed/product_detail/800/600',
                      fit: BoxFit.cover,
                      errorBuilder: (context, error, stackTrace) {
                        return Container(
                          color: const Color(0xFFF5F7FA),
                          child: const Center(child: Icon(Icons.image, size: 72, color: Color(0xFFCCCCCC))),
                        );
                      },
                    ),
                  ),
                  Positioned.fill(
                    top: headerTopPadding,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [
                            Colors.black.withAlpha(0),
                            Colors.black.withAlpha(38),
                            Colors.black.withAlpha(102),
                          ],
                        ),
                      ),
                    ),
                  ),
                  Positioned(
                    left: 16,
                    bottom: 16,
                    right: 16,
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: isActivation ? const Color(0xFFFF6B6B) : Colors.white.withAlpha(230),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Text(
                            isActivation ? '指定激活' : '通用商品',
                            style: TextStyle(
                              color: isActivation ? Colors.white : const Color(0xFF333333),
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                            ),
                          ),
                        ),
                        if (hasRebate) ...[
                          const SizedBox(width: 10),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            decoration: BoxDecoration(
                              color: const Color(0xFFFFF7E6),
                              borderRadius: BorderRadius.circular(14),
                            ),
                            child: Text(
                              '返${rebateRatio.toStringAsFixed(rebateRatio % 1 == 0 ? 0 : 2)}%',
                              style: const TextStyle(color: Color(0xFFFA8C16), fontWeight: FontWeight.bold, fontSize: 12),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 120),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(18),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withAlpha(10),
                          blurRadius: 12,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.product['name']?.toString() ?? '-',
                          style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: Color(0xFF111111)),
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Text(
                              '¥${widget.product['total_amount']}',
                              style: const TextStyle(fontSize: 28, color: Color(0xFFFF6B6B), fontWeight: FontWeight.bold),
                            ),
                            if (showOriginal) ...[
                              const SizedBox(width: 10),
                              Text(
                                '¥${widget.product['original_amount']}',
                                style: const TextStyle(
                                  color: Color(0xFFBBBBBB),
                                  fontSize: 14,
                                  decoration: TextDecoration.lineThrough,
                                ),
                              ),
                            ],
                            const Spacer(),
                            if (tags.isNotEmpty)
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: tags.take(2).map((t) {
                                  final bg = t == '热销'
                                      ? const Color(0xFFFF4D4F)
                                      : t == '推荐'
                                          ? const Color(0xFFFA8C16)
                                          : const Color(0xFF999999);
                                  return Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                    decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(14)),
                                    child: Text(t, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12)),
                                  );
                                }).toList(),
                              ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Text(
                          '库存 ${stock ?? '不限'} · 已售 $soldCount',
                          style: const TextStyle(color: Color(0xFF999999)),
                        ),
                        if (isActivation) ...[
                          const SizedBox(height: 12),
                          const Text(
                            '完成订单流程后将自动激活分销权限；已激活用户满足直推≥2且未到V7可复购升级',
                            style: TextStyle(color: Color(0xFF666666)),
                          ),
                        ] else if (hasRebate) ...[
                          const SizedBox(height: 12),
                          Text(
                            '返佣：上级可获得 ${rebatePoints.toStringAsFixed(0)} 积分',
                            style: const TextStyle(color: Color(0xFFFA8C16), fontWeight: FontWeight.w600),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  if (isActivation)
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(18),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withAlpha(8),
                            blurRadius: 10,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('金额拆分', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                          const SizedBox(height: 10),
                          if (widget.product['split_mode'] == 'fixed') ...[
                            Row(
                              children: [
                                const Text('商家实收', style: TextStyle(color: Color(0xFF666666))),
                                const Spacer(),
                                Text('¥${widget.product['merchant_amount']}', style: const TextStyle(fontWeight: FontWeight.bold)),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Row(
                              children: [
                                const Text('上级实收', style: TextStyle(color: Color(0xFF666666))),
                                const Spacer(),
                                Text('¥${widget.product['superior_amount']}', style: const TextStyle(fontWeight: FontWeight.bold)),
                              ],
                            ),
                          ] else if (widget.product['split_mode'] == 'ratio') ...[
                            Row(
                              children: [
                                const Text('商家分成', style: TextStyle(color: Color(0xFF666666))),
                                const Spacer(),
                                Text('${widget.product['merchant_ratio']}%', style: const TextStyle(fontWeight: FontWeight.bold)),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Row(
                              children: [
                                const Text('上级分成', style: TextStyle(color: Color(0xFF666666))),
                                const Spacer(),
                                Text('${widget.product['superior_ratio']}%', style: const TextStyle(fontWeight: FontWeight.bold)),
                              ],
                            ),
                          ] else ...[
                            const Text('以付款页展示为准', style: TextStyle(color: Color(0xFF999999))),
                          ],
                        ],
                      ),
                    ),
                  if (!isActivation && hasRebate) ...[
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(18),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withAlpha(8),
                            blurRadius: 10,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      child: Row(
                        children: [
                          const Text('上级返佣比例', style: TextStyle(color: Color(0xFF666666))),
                          const Spacer(),
                          Text('${rebateRatio.toStringAsFixed(rebateRatio % 1 == 0 ? 0 : 2)}%', style: const TextStyle(fontWeight: FontWeight.bold)),
                        ],
                      ),
                    ),
                  ],
                  if (description.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(18),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withAlpha(8),
                            blurRadius: 10,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('商品简介', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                          const SizedBox(height: 10),
                          Text(description, style: const TextStyle(color: Color(0xFF333333), height: 1.5)),
                        ],
                      ),
                    ),
                  ],
                  if (detailImages.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(18),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withAlpha(8),
                            blurRadius: 10,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('详情图片', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                          const SizedBox(height: 12),
                          Column(
                            children: detailImages.map((u) {
                              return Padding(
                                padding: const EdgeInsets.only(bottom: 12),
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(14),
                                  child: AspectRatio(
                                    aspectRatio: 16 / 9,
                                    child: Image.network(
                                      u,
                                      fit: BoxFit.cover,
                                      errorBuilder: (context, error, stackTrace) {
                                        return Container(
                                          color: const Color(0xFFF5F7FA),
                                          child: const Center(child: Text('加载失败', style: TextStyle(color: Color(0xFF999999)))),
                                        );
                                      },
                                    ),
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Container(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
          decoration: BoxDecoration(
            color: Colors.white,
            boxShadow: [
              BoxShadow(
                color: Colors.black.withAlpha(10),
                blurRadius: 12,
                offset: const Offset(0, -4),
              ),
            ],
          ),
          child: SizedBox(
            height: 52,
            child: ElevatedButton(
              onPressed: _isCreatingOrder ? null : _createOrder,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFFF6B6B),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
              child: _isCreatingOrder
                  ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : const Text('立即购买', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
            ),
          ),
        ),
      ),
    );
  }
}
