import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../utils/app_toast.dart';

class PointsScreen extends StatefulWidget {
  const PointsScreen({super.key});

  @override
  State<PointsScreen> createState() => _PointsScreenState();
}

class _PointsScreenState extends State<PointsScreen> {
  final ApiService _apiService = ApiService();
  List<dynamic> _records = [];
  List<dynamic> _withdrawals = [];
  double _exchangeRate = 0.01;
  bool _isLoading = true;
  final _pointsController = TextEditingController();
  bool _isWithdrawing = false;
  double _inputPoints = 0;

  @override
  void initState() {
    super.initState();
    _pointsController.addListener(() {
      final v = double.tryParse(_pointsController.text) ?? 0;
      if (v == _inputPoints) return;
      setState(() {
        _inputPoints = v;
      });
    });
    _loadData();
  }

  Future<void> _loadData() async {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    if (authProvider.user == null) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _records = [];
          _withdrawals = [];
        });
      }
      return;
    }

    try {
      final userId = authProvider.user!['id'].toString();
      final settingsResult = await _apiService.getPointSettings();
      final recordsResult = await _apiService.getPointRecords(userId);
      final withdrawalsResult = await _apiService.getWithdrawals(userId);
      final userResult = await _apiService.getUser(userId);
      final user = (userResult['user'] as Map?)?.cast<String, dynamic>();
      if (user != null) {
        await authProvider.setUser(user);
      }

      setState(() {
        _exchangeRate = settingsResult['exchange_rate'];
        _records = recordsResult['records'];
        _withdrawals = withdrawalsResult['withdrawals'];
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _isLoading = false;
      });
      if (mounted) {
        AppToast.show(context, '加载数据失败：${e.toString().replaceFirst('Exception: ', '')}');
      }
    }
  }

  Future<void> _withdraw() async {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    if (authProvider.user == null) return;

    final points = double.tryParse(_pointsController.text);
    if (points == null || points <= 0) {
      AppToast.show(context, '请输入有效的积分数量');
      return;
    }

    if (points > authProvider.user!['points_balance']) {
      AppToast.show(context, '积分余额不足');
      return;
    }

    setState(() {
      _isWithdrawing = true;
    });

    try {
      final userId = authProvider.user!['id'].toString();
      await _apiService.withdraw(userId, points);
      if (mounted) {
        AppToast.show(context, '提现申请已提交');
        _pointsController.clear();
        await _loadData();
      }
    } catch (e) {
      if (mounted) {
        AppToast.show(context, '提现失败：${e.toString().replaceFirst('Exception: ', '')}');
      }
    } finally {
      if (mounted) {
        setState(() {
          _isWithdrawing = false;
        });
      }
    }
  }

  String _getTypeText(String type) {
    switch (type) {
      case 'rebate':
        return '返佣';
      case 'withdraw':
        return '提现';
      case 'withdraw_refund':
        return '提现退回';
      default:
        return type;
    }
  }

  String _getWithdrawalStatusText(String status) {
    switch (status) {
      case 'pending':
        return '待审核';
      case 'approved':
        return '已通过';
      case 'rejected':
        return '已驳回';
      default:
        return status;
    }
  }

  Color _getWithdrawalStatusColor(String status) {
    switch (status) {
      case 'approved':
        return Colors.green;
      case 'rejected':
        return Colors.red;
      default:
        return Colors.orange;
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    final balance = double.tryParse(authProvider.user?['points_balance']?.toString() ?? '') ?? 0;
    final cashAmount = (_inputPoints > 0 ? _inputPoints : 0) * _exchangeRate;

    return Scaffold(
      appBar: AppBar(
        title: const Text('积分与提现'),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              children: [
                Container(
                  padding: const EdgeInsets.all(24.0),
                  decoration: const BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [Color(0xFF667EEA), Color(0xFF764BA2)],
                    ),
                  ),
                  child: Column(
                    children: [
                      const Text(
                        '积分余额',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        balance.toStringAsFixed(0),
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 48,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        '1积分 = ¥$_exchangeRate',
                        style: const TextStyle(
                          color: Colors.white70,
                        ),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        '申请提现',
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 16),
                      TextField(
                        controller: _pointsController,
                        decoration: const InputDecoration(
                          labelText: '提现积分',
                          border: OutlineInputBorder(),
                          prefixText: '积分: ',
                        ),
                        keyboardType: TextInputType.number,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        '可提现金额: ¥${cashAmount.toStringAsFixed(2)}',
                        style: const TextStyle(fontSize: 16),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '可用积分: ${balance.toStringAsFixed(0)}',
                        style: const TextStyle(color: Color(0xFF999999)),
                      ),
                      const SizedBox(height: 16),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton(
                          onPressed: _isWithdrawing ? null : _withdraw,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFFFF6B6B),
                            foregroundColor: Colors.white,
                          ),
                          child: _isWithdrawing
                              ? const CircularProgressIndicator(color: Colors.white)
                              : const Text('申请提现'),
                        ),
                      ),
                    ],
                  ),
                ),
                const Divider(height: 1),
                const Padding(
                  padding: EdgeInsets.all(16.0),
                  child: Text(
                    '积分明细',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                if (_records.isEmpty)
                  const Padding(
                    padding: EdgeInsets.all(16.0),
                    child: Center(child: Text('暂无积分记录')),
                  )
                else
                  ..._records.map((record) {
                    final orderNo = record['order_no']?.toString();
                    return ListTile(
                      title: Text(_getTypeText(record['type']?.toString() ?? '')),
                      subtitle: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(record['created_at']?.toString() ?? '-'),
                          if (orderNo != null && orderNo.isNotEmpty) Text('订单号：$orderNo', style: const TextStyle(fontSize: 12, color: Color(0xFF999999))),
                        ],
                      ),
                      trailing: Text(
                        '${record['amount'] > 0 ? '+' : ''}${record['amount']}',
                        style: TextStyle(
                          color: record['amount'] > 0 ? Colors.green : Colors.red,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    );
                  }),
                const Divider(height: 1),
                const Padding(
                  padding: EdgeInsets.all(16.0),
                  child: Text(
                    '提现记录',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                if (_withdrawals.isEmpty)
                  const Padding(
                    padding: EdgeInsets.all(16.0),
                    child: Center(child: Text('暂无提现记录')),
                  )
                else
                  ..._withdrawals.map((withdrawal) {
                    final status = withdrawal['status']?.toString() ?? '';
                    final reason = withdrawal['reject_reason']?.toString();
                    final processedAt = withdrawal['processed_at']?.toString();
                    return ListTile(
                      title: Text('${withdrawal['points']} 积分'),
                      subtitle: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(withdrawal['created_at']?.toString() ?? '-'),
                          if (status == 'rejected' && reason != null && reason.isNotEmpty)
                            Text('驳回原因：$reason', style: const TextStyle(color: Colors.red)),
                          if (processedAt != null && processedAt.isNotEmpty)
                            Text('处理时间：$processedAt', style: const TextStyle(color: Color(0xFF999999), fontSize: 12)),
                        ],
                      ),
                      trailing: Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            '¥${withdrawal['amount']}',
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                          Text(
                            _getWithdrawalStatusText(withdrawal['status']),
                            style: TextStyle(
                              color: _getWithdrawalStatusColor(status),
                            ),
                          ),
                        ],
                      ),
                    );
                  }),
              ],
            ),
    );
  }

  @override
  void dispose() {
    _pointsController.dispose();
    super.dispose();
  }
}
