import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import 'order_detail_screen.dart';
import '../utils/app_toast.dart';

class OrdersScreen extends StatefulWidget {
  final String? initialFilter;

  const OrdersScreen({super.key, this.initialFilter});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  final ApiService _apiService = ApiService();
  List<dynamic> _orders = [];
  String _filter = 'all';
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _filter = widget.initialFilter ?? 'all';
    _loadOrders();
  }

  Future<void> _loadOrders() async {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    if (authProvider.user == null) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _orders = [];
        });
      }
      return;
    }

    try {
      final result = await _apiService.getOrders(authProvider.user!['id']);
      setState(() {
        _orders = result['orders'] ?? [];
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _isLoading = false;
      });
      if (mounted) {
        AppToast.show(context, '加载订单失败：${e.toString().replaceFirst('Exception: ', '')}');
      }
    }
  }

  String _getStatusText(String status) {
    // 用户端 pending 可能表示“已下单待提交截图/待审核”
    switch (status) {
      case 'pending':
        return '待审核';
      case 'paid':
        return '审核通过';
      case 'shipped':
        return '已发货';
      case 'completed':
        return '已完成';
      case 'cancelled':
        return '已驳回';
      default:
        return status;
    }
  }

  Color _getStatusColor(String status) {
    switch (status) {
      case 'pending':
        return Colors.orange;
      case 'paid':
        return Colors.blue;
      case 'shipped':
        return Colors.purple;
      case 'completed':
        return Colors.green;
      case 'cancelled':
        return Colors.red;
      default:
        return Colors.grey;
    }
  }

  String _getPendingHint(dynamic order) {
    final proof = order['transfer_proof'];
    if (proof == null || proof.toString().isEmpty) return '待提交转账截图';
    return '已提交截图，待审核';
  }

  String _getFilterTitle() {
    switch (_filter) {
      case 'pending_submit':
        return '待提交';
      case 'pending_audit':
        return '待审核';
      case 'paid':
        return '待发货';
      case 'shipped':
        return '已发货';
      case 'completed':
        return '已完成';
      case 'cancelled':
        return '已驳回';
      default:
        return '全部';
    }
  }

  List<dynamic> _filteredList() {
    if (_filter == 'all') return _orders;
    return _orders.where((o) {
      if (o is! Map) return false;
      final m = o.cast<String, dynamic>();
      final status = m['status']?.toString() ?? '';
      final proof = m['transfer_proof']?.toString() ?? '';
      if (_filter == 'pending_submit') return status == 'pending' && proof.isEmpty;
      if (_filter == 'pending_audit') return status == 'pending' && proof.isNotEmpty;
      return status == _filter;
    }).toList();
  }

  Widget _filterChips() {
    Widget chip(String label, String value) {
      final selected = _filter == value;
      return GestureDetector(
        onTap: () => setState(() => _filter = value),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: BoxDecoration(
            color: selected ? const Color(0xFFFF6B6B) : Colors.white,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: selected ? const Color(0xFFFF6B6B) : const Color(0xFFE8E8E8)),
          ),
          child: Text(label, style: TextStyle(color: selected ? Colors.white : const Color(0xFF666666), fontWeight: FontWeight.bold)),
        ),
      );
    }

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          chip('全部', 'all'),
          const SizedBox(width: 10),
          chip('待提交', 'pending_submit'),
          const SizedBox(width: 10),
          chip('待审核', 'pending_audit'),
          const SizedBox(width: 10),
          chip('待发货', 'paid'),
          const SizedBox(width: 10),
          chip('已发货', 'shipped'),
          const SizedBox(width: 10),
          chip('已完成', 'completed'),
          const SizedBox(width: 10),
          chip('已驳回', 'cancelled'),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final list = _filteredList();
    return Scaffold(
      appBar: AppBar(
        title: Text('我的订单（${_getFilterTitle()}）'),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _orders.isEmpty
              ? const Center(child: Text('暂无订单'))
              : RefreshIndicator(
                  onRefresh: _loadOrders,
                  child: ListView.builder(
                    itemCount: list.length + 1,
                    itemBuilder: (context, index) {
                      if (index == 0) {
                        return Padding(
                          padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
                          child: _filterChips(),
                        );
                      }
                      final order = list[index - 1];
                      final product = order['product'] as Map?;
                      final status = order['status']?.toString() ?? '';
                      final productType = product?['type']?.toString();
                      final isActivation = productType == 'activation';
                      final titleText = product != null ? (product['name'] ?? '商品') : (order['product_name'] ?? '商品');
                      return GestureDetector(
                        onTap: () async {
                          final authProvider = Provider.of<AuthProvider>(context, listen: false);
                          final orderId = order['id']?.toString();
                          if (orderId == null) return;
                          await Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => OrderDetailScreen(orderId: orderId),
                            ),
                          );
                          if (mounted) {
                            await authProvider.refreshUser();
                          }
                          if (mounted) {
                            _loadOrders();
                          }
                        },
                        child: Card(
                          margin: const EdgeInsets.all(8.0),
                          child: Padding(
                            padding: const EdgeInsets.all(16.0),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        titleText.toString(),
                                        style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 16,
                                        ),
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 4,
                                      ),
                                      decoration: BoxDecoration(
                                        color: _getStatusColor(status),
                                        borderRadius: BorderRadius.circular(4),
                                      ),
                                      child: Text(
                                        _getStatusText(status),
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 12,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 8),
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
                                    const SizedBox(width: 10),
                                    if (status == 'pending')
                                      Text(_getPendingHint(order), style: const TextStyle(color: Color(0xFF999999), fontSize: 12)),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                Text('订单号: ${order['order_no'] ?? order['id']}'),
                                const SizedBox(height: 4),
                                Text('金额: ¥${order['amount']}'),
                                const SizedBox(height: 4),
                                Text('下单时间: ${order['created_at']}'),
                                if (status == 'cancelled' && order['reject_reason'] != null) ...[
                                  const SizedBox(height: 6),
                                  Text('驳回原因: ${order['reject_reason']}', style: const TextStyle(color: Colors.red)),
                                ],
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}
