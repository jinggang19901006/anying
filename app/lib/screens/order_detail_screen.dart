import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import 'payment_screen.dart';
import '../utils/app_toast.dart';

class OrderDetailScreen extends StatefulWidget {
  final String orderId;

  const OrderDetailScreen({super.key, required this.orderId});

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  final ApiService _apiService = ApiService();
  bool _loading = true;
  Map<String, dynamic>? _order;

  DateTime? _parseDate(String? raw) {
    if (raw == null) return null;
    final s = raw.trim();
    if (s.isEmpty) return null;
    final iso = s.contains('T') ? s : s.replaceFirst(' ', 'T');
    return DateTime.tryParse(iso);
  }

  String _formatDate(String? raw) {
    final dt = _parseDate(raw);
    if (dt == null) return raw?.toString() ?? '-';
    final y = dt.year.toString().padLeft(4, '0');
    final m = dt.month.toString().padLeft(2, '0');
    final d = dt.day.toString().padLeft(2, '0');
    final hh = dt.hour.toString().padLeft(2, '0');
    final mm = dt.minute.toString().padLeft(2, '0');
    return '$y-$m-$d $hh:$mm';
  }

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
    });
    try {
      final data = await _apiService.getOrderDetail(widget.orderId);
      setState(() {
        _order = (data['order'] as Map?)?.cast<String, dynamic>();
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
      });
      AppToast.show(context, '加载订单失败：${e.toString().replaceFirst('Exception: ', '')}');
    }
  }

  Future<void> _confirmReceipt() async {
    if (_order == null) return;
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    try {
      await _apiService.updateOrder(_order!['id'].toString(), status: 'completed');
      if (!mounted) return;
      await authProvider.refreshUser();
      if (!mounted) return;
      AppToast.show(context, '已确认收货');
      _load();
    } catch (e) {
      if (!mounted) return;
      AppToast.show(context, '操作失败：${e.toString().replaceFirst('Exception: ', '')}');
    }
  }

  Widget _statusTag(String status) {
    Color bg;
    String text;
    switch (status) {
      case 'pending':
        bg = const Color(0xFFFFF7E6);
        text = '待审核';
        break;
      case 'paid':
        bg = const Color(0xFFE6F7FF);
        text = '已支付';
        break;
      case 'shipped':
        bg = const Color(0xFFE6FFFB);
        text = '已发货';
        break;
      case 'completed':
        bg = const Color(0xFFF6FFED);
        text = '已完成';
        break;
      case 'cancelled':
        bg = const Color(0xFFFFF1F0);
        text = '已驳回';
        break;
      default:
        bg = const Color(0xFFF5F5F5);
        text = status;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(text, style: const TextStyle(fontSize: 12)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    if (authProvider.user == null) {
      return const Scaffold(body: Center(child: Text('请先登录')));
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('订单详情'),
        actions: [
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
        ],
      ),
      backgroundColor: const Color(0xFFF5F7FA),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _order == null
              ? const Center(child: Text('订单不存在'))
              : _buildDetail(),
    );
  }

  Widget _buildDetail() {
    final order = _order!;
    final product = (order['product'] as Map?)?.cast<String, dynamic>() ?? {};
    final payment = (order['payment'] as Map?)?.cast<String, dynamic>() ?? {};
    final status = order['status']?.toString() ?? '';
    final type = product['type']?.toString();
    final isActivation = type == 'activation';
    final proof = order['transfer_proof']?.toString() ?? '';
    final pendingHint = status == 'pending' ? (proof.isEmpty ? '待提交转账截图' : '已提交截图，待审核') : null;
    final isRebate = !isActivation && order['rebate_points'] != null && (double.tryParse(order['rebate_points']?.toString() ?? '') ?? 0) > 0;

    final merchantQr = _resolveUrl(payment['merchant_qr']?.toString() ?? product['merchant_qr']?.toString());
    final superiorWechatQr = _resolveUrl(payment['superior_wechat_qr']?.toString());
    final superiorAlipayQr = _resolveUrl(payment['superior_alipay_qr']?.toString());
    final transferProof = _resolveUrl(order['transfer_proof']?.toString());
    final trackingInfo = order['tracking_info']?.toString();

    return SingleChildScrollView(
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
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        product['name']?.toString() ?? '订单',
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                      ),
                    ),
                    _statusTag(status),
                  ],
                ),
                const SizedBox(height: 10),
                Text('订单号：${order['order_no'] ?? order['id']}', style: const TextStyle(color: Color(0xFF666666))),
                const SizedBox(height: 6),
                Text('下单时间：${_formatDate(order['created_at']?.toString())}', style: const TextStyle(color: Color(0xFF666666))),
                const SizedBox(height: 12),
                Text('总金额：¥${order['amount'] ?? '-'}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: isActivation ? const Color(0xFFFFF0F0) : const Color(0xFFF5F5F5),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        isActivation ? '指定激活商品' : '通用商品',
                        style: TextStyle(
                          color: isActivation ? const Color(0xFFFF6B6B) : const Color(0xFF666666),
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    if (pendingHint != null) ...[
                      const SizedBox(width: 10),
                      Expanded(child: Text(pendingHint, style: const TextStyle(color: Color(0xFF999999), fontSize: 12), overflow: TextOverflow.ellipsis)),
                    ],
                  ],
                ),
                const SizedBox(height: 12),
                _buildProgress(status, proof.isNotEmpty),
                if (order['merchant_amount'] != null) ...[
                  const SizedBox(height: 8),
                  Text('商家金额：¥${order['merchant_amount']}', style: const TextStyle(color: Color(0xFF666666))),
                ],
                if (order['superior_amount'] != null) ...[
                  const SizedBox(height: 6),
                  Text('上级金额：¥${order['superior_amount']}', style: const TextStyle(color: Color(0xFF666666))),
                ],
                if (isRebate) ...[
                  const SizedBox(height: 6),
                  Text('返佣积分：${order['rebate_points']}', style: const TextStyle(color: Color(0xFFFA8C16), fontWeight: FontWeight.bold)),
                ],
                if (order['reject_reason'] != null) ...[
                  const SizedBox(height: 10),
                  Text('驳回原因：${order['reject_reason']}', style: const TextStyle(color: Colors.red)),
                ],
                if (isActivation) ...[
                  const SizedBox(height: 10),
                  const Text('提示：指定激活商品订单完成后将自动激活分销权限', style: TextStyle(color: Color(0xFFFA8C16))),
                ],
                if (trackingInfo != null && trackingInfo.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Text('物流信息：$trackingInfo'),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
          const Text('付款信息', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          const SizedBox(height: 10),
          _qrBlock('商家收款码', merchantQr),
          const SizedBox(height: 12),
          if (isActivation) _qrTabsBlock('上级收款码', [superiorWechatQr, superiorAlipayQr].where((e) => e.isNotEmpty).toList()),
          const SizedBox(height: 18),
          const Text('转账截图', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          const SizedBox(height: 10),
          if (transferProof.isNotEmpty)
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.network(
                transferProof,
                height: 240,
                width: double.infinity,
                fit: BoxFit.cover,
                errorBuilder: (context, error, stackTrace) => Container(
                  height: 160,
                  decoration: BoxDecoration(
                    color: Colors.grey.shade100,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: Colors.grey.shade300),
                  ),
                  child: const Center(child: Text('加载失败')),
                ),
              ),
            )
          else
            Container(
              height: 160,
              width: double.infinity,
              decoration: BoxDecoration(
                color: Colors.grey.shade100,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: Colors.grey.shade300),
              ),
              child: const Center(child: Text('未上传')),
            ),
          const SizedBox(height: 12),
          if (status == 'pending' || status == 'cancelled')
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () async {
                  final submitted = await Navigator.push<bool>(
                    context,
                    MaterialPageRoute(
                      builder: (_) => PaymentScreen(order: order),
                    ),
                  );
                  if (submitted == true && mounted) {
                    _load();
                  }
                },
                child: Text(status == 'cancelled' ? '重新提交转账截图' : (transferProof.isEmpty ? '去提交转账截图' : '补交转账截图')),
              ),
            ),
          if (status == 'shipped')
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _confirmReceipt,
                child: const Text('确认收货'),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildProgress(String status, bool hasProof) {
    if (status == 'cancelled') {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: const Color(0xFFFFF1F0),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFFFCCC7)),
        ),
        child: const Text('订单已驳回，可补交截图后重新提交审核', style: TextStyle(color: Color(0xFFCF1322), fontWeight: FontWeight.bold)),
      );
    }

    int step = 0;
    if (status == 'pending') {
      step = hasProof ? 1 : 0;
    } else if (status == 'paid') {
      step = 2;
    } else if (status == 'shipped') {
      step = 3;
    } else if (status == 'completed') {
      step = 4;
    }

    const labels = ['提交截图', '待审核', '待发货', '已发货', '已完成'];
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFF5F7FA),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: List.generate(labels.length, (i) {
          final active = i <= step;
          final isLast = i == labels.length - 1;
          return Expanded(
            child: Row(
              children: [
                Container(
                  width: 22,
                  height: 22,
                  decoration: BoxDecoration(
                    color: active ? const Color(0xFFFF6B6B) : const Color(0xFFDDDDDD),
                    shape: BoxShape.circle,
                  ),
                  child: Center(
                    child: Text('${i + 1}', style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold)),
                  ),
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(labels[i], style: TextStyle(color: active ? const Color(0xFF333333) : const Color(0xFF999999), fontSize: 12)),
                ),
                if (!isLast)
                  Container(
                    width: 16,
                    height: 2,
                    color: active ? const Color(0xFFFF6B6B) : const Color(0xFFDDDDDD),
                  ),
              ],
            ),
          );
        }),
      ),
    );
  }

  Widget _qrBlock(String title, String url) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 10),
            if (url.isNotEmpty)
              SizedBox(
                height: 220,
                width: double.infinity,
                child: Image.network(url, fit: BoxFit.contain, errorBuilder: (context, error, stackTrace) => const Center(child: Text('加载失败'))),
              )
            else
              Container(
                height: 160,
                width: double.infinity,
                decoration: BoxDecoration(
                  color: Colors.grey.shade100,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.grey.shade300),
                ),
                child: const Center(child: Text('暂无收款码')),
              ),
          ],
        ),
      ),
    );
  }

  Widget _qrTabsBlock(String title, List<String> urls) {
    if (urls.isEmpty) return _qrBlock(title, '');
    if (urls.length == 1) return _qrBlock(title, urls.first);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 10),
            SizedBox(
              height: 260,
              child: DefaultTabController(
                length: urls.length,
                child: Column(
                  children: [
                    const TabBar(
                      tabs: [
                        Tab(text: '微信'),
                        Tab(text: '支付宝'),
                      ],
                    ),
                    Expanded(
                      child: TabBarView(
                        children: [
                          Padding(
                            padding: const EdgeInsets.only(top: 10),
                            child: Image.network(urls[0], fit: BoxFit.contain, errorBuilder: (context, error, stackTrace) => const Center(child: Text('加载失败'))),
                          ),
                          Padding(
                            padding: const EdgeInsets.only(top: 10),
                            child: Image.network(urls[1], fit: BoxFit.contain, errorBuilder: (context, error, stackTrace) => const Center(child: Text('加载失败'))),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
