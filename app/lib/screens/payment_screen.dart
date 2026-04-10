import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../services/api_service.dart';
import '../utils/app_toast.dart';

class PaymentScreen extends StatefulWidget {
  final Map<String, dynamic> order;

  const PaymentScreen({super.key, required this.order});

  @override
  State<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends State<PaymentScreen> {
  final ApiService _apiService = ApiService();
  final ImagePicker _picker = ImagePicker();
  Uint8List? _proofBytes;
  String? _proofDataUrl;
  bool _submitting = false;

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  Future<void> _pickProof() async {
    final file = await _picker.pickImage(source: ImageSource.gallery, imageQuality: 85);
    if (file == null) return;
    final bytes = await file.readAsBytes();
    final base64Str = base64Encode(bytes);
    setState(() {
      _proofBytes = bytes;
      _proofDataUrl = 'data:image/jpeg;base64,$base64Str';
    });
  }

  Future<void> _submitProof() async {
    if (_proofDataUrl == null) {
      AppToast.show(context, '请先选择转账截图');
      return;
    }
    setState(() {
      _submitting = true;
    });
    try {
      await _apiService.updateOrder(
        widget.order['id'],
        transferProof: _proofDataUrl,
      );
      if (!mounted) return;
      AppToast.show(context, '已提交审核');
      Navigator.pop(context, true);
    } catch (e) {
      if (!mounted) return;
      AppToast.show(context, '提交失败：${e.toString().replaceFirst('Exception: ', '')}');
    } finally {
      if (mounted) {
        setState(() {
          _submitting = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final product = (widget.order['product'] as Map?)?.cast<String, dynamic>() ?? <String, dynamic>{};
    final payment = (widget.order['payment'] as Map?)?.cast<String, dynamic>() ?? <String, dynamic>{};
    final type = product['type']?.toString();
    final isActivation = type == 'activation';

    final amount = widget.order['amount'] ?? product['total_amount'];
    final merchantAmount = widget.order['merchant_amount'];
    final superiorAmount = widget.order['superior_amount'];
    final rebatePoints = widget.order['rebate_points'];
    final hasRebate = !isActivation && rebatePoints != null && (double.tryParse(rebatePoints.toString()) ?? 0) > 0;
    final fromLevel = int.tryParse(widget.order['from_level']?.toString() ?? '');
    final toLevel = int.tryParse(widget.order['to_level']?.toString() ?? '');

    final merchantQr = _resolveUrl(payment['merchant_qr']?.toString() ?? product['merchant_qr']?.toString());
    final payeeType = payment['payee_type']?.toString() ?? '';
    final payeeName = payment['payee_name']?.toString() ?? '';
    final payeeUser = (payment['payee_user'] as Map?)?.cast<String, dynamic>();
    final payeeWechatQr = _resolveUrl(payment['payee_wechat_qr']?.toString() ?? payment['superior_wechat_qr']?.toString());
    final payeeAlipayQr = _resolveUrl(payment['payee_alipay_qr']?.toString() ?? payment['superior_alipay_qr']?.toString());
    final payeeQrUrls = [
      if (payeeWechatQr.isNotEmpty) payeeWechatQr,
      if (payeeAlipayQr.isNotEmpty) payeeAlipayQr,
    ];

    String payeeTitle = '请扫码支付给上级';
    if (payeeType == 'inviter') payeeTitle = '请扫码支付给推荐人';
    if (payeeType == 'level_match') payeeTitle = '请扫码支付给升级奖励节点';
    if (payeeType == 'default') payeeTitle = '请扫码支付给系统默认收款人';

    String payeeLabel = '上级';
    if (payeeType == 'inviter') payeeLabel = '推荐人';
    if (payeeType == 'level_match') payeeLabel = '升级节点';
    if (payeeType == 'default') payeeLabel = '系统默认收款人';

    return Scaffold(
      appBar: AppBar(
        title: const Text('付款与提交审核'),
      ),
      backgroundColor: const Color(0xFFF5F7FA),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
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
                    product['name']?.toString() ?? '订单',
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                        decoration: BoxDecoration(
                          color: isActivation ? const Color(0xFFFFF0F0) : const Color(0xFFF5F5F5),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          isActivation
                              ? ((fromLevel != null && toLevel != null && fromLevel >= 1 && toLevel > fromLevel)
                                  ? '升级订单：V$fromLevel → V$toLevel'
                                  : '指定激活：完成流程后自动激活V1')
                              : '通用商品',
                          style: TextStyle(
                            color: isActivation ? const Color(0xFFFF6B6B) : const Color(0xFF666666),
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                      if (hasRebate) ...[
                        const SizedBox(width: 10),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFFF7E6),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            '返佣 ${rebatePoints.toString()} 积分',
                            style: const TextStyle(color: Color(0xFFFA8C16), fontWeight: FontWeight.bold),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 10),
                  Text('订单号：${widget.order['order_no'] ?? widget.order['id']}', style: const TextStyle(color: Color(0xFF666666))),
                  const SizedBox(height: 6),
                  Text('总金额：¥$amount', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                ],
              ),
            ),
            const SizedBox(height: 16),
            if (isActivation) ...[
              _PayBlock(
                title: '请扫码支付给商家',
                amountText: merchantAmount != null ? '¥$merchantAmount' : '¥$amount',
                qrUrl: merchantQr,
              ),
              const SizedBox(height: 16),
              _PayeeInfoCard(
                label: payeeLabel,
                payeeName: payeeName,
                user: payeeUser,
              ),
              const SizedBox(height: 12),
              _PayBlock(
                title: payeeTitle,
                amountText: superiorAmount != null ? '¥$superiorAmount' : '',
                qrUrl: payeeWechatQr.isNotEmpty ? payeeWechatQr : payeeAlipayQr,
                extraQrUrls: payeeQrUrls,
              ),
              if (payeeQrUrls.isEmpty) ...[
                const SizedBox(height: 10),
                const Text(
                  '提示：收款方未上传收款码，请联系对方在个人中心上传微信/支付宝收款码',
                  style: TextStyle(color: Color(0xFFFA8C16)),
                ),
              ],
            ] else ...[
              _PayBlock(
                title: '请扫码支付给商家',
                amountText: '¥$amount',
                qrUrl: merchantQr,
              ),
              const SizedBox(height: 12),
              if (hasRebate)
                Text('返佣提示：您的上级可获得 ${rebatePoints.toString()} 积分返佣', style: const TextStyle(color: Color(0xFFFA8C16), fontWeight: FontWeight.w600)),
            ],
            const SizedBox(height: 20),
            const Text('上传转账截图', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            const SizedBox(height: 10),
            if (_proofBytes != null)
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: Image.memory(_proofBytes!, height: 220, width: double.infinity, fit: BoxFit.cover),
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
                child: const Center(child: Text('未选择图片')),
              ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: _submitting ? null : _pickProof,
                    child: const Text('选择截图'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton(
                    onPressed: _submitting ? null : _submitProof,
                    child: _submitting
                        ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2))
                        : const Text('提交审核'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _PayeeInfoCard extends StatelessWidget {
  final String label;
  final String payeeName;
  final Map<String, dynamic>? user;

  const _PayeeInfoCard({
    required this.label,
    required this.payeeName,
    required this.user,
  });

  @override
  Widget build(BuildContext context) {
    final username = user?['username']?.toString().trim() ?? '';
    final phone = user?['phone']?.toString().trim() ?? '';
    final lv = int.tryParse(user?['level']?.toString() ?? '') ?? 0;
    final display = username.isNotEmpty ? username : (payeeName.isNotEmpty ? payeeName : '-');
    final subtitleParts = <String>[];
    if (phone.isNotEmpty) subtitleParts.add(phone);
    if (lv > 0) subtitleParts.add('V$lv');
    final subtitle = subtitleParts.isNotEmpty ? subtitleParts.join(' · ') : null;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        boxShadow: [
          BoxShadow(color: Colors.black.withAlpha(10), blurRadius: 12, offset: const Offset(0, 4)),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: const Color(0xFFF5F7FA),
              borderRadius: BorderRadius.circular(14),
            ),
            child: const Icon(Icons.verified_user, color: Color(0xFFFF6B6B)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('$label收款人', style: const TextStyle(color: Color(0xFF888888), fontSize: 12)),
                const SizedBox(height: 4),
                Text(display, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Color(0xFF111111))),
                if (subtitle != null) ...[
                  const SizedBox(height: 2),
                  Text(subtitle, style: const TextStyle(color: Color(0xFF666666), fontSize: 12)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PayBlock extends StatelessWidget {
  final String title;
  final String amountText;
  final String qrUrl;
  final List<String> extraQrUrls;

  const _PayBlock({
    required this.title,
    required this.amountText,
    required this.qrUrl,
    this.extraQrUrls = const [],
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      elevation: 0,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
            if (amountText.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(amountText, style: const TextStyle(fontSize: 18, color: Colors.red, fontWeight: FontWeight.bold)),
            ],
            const SizedBox(height: 10),
            if (extraQrUrls.isNotEmpty)
              SizedBox(
                height: 220,
                child: DefaultTabController(
                  length: extraQrUrls.length,
                  child: Column(
                    children: [
                      TabBar(
                        tabs: List.generate(
                          extraQrUrls.length,
                          (i) => Tab(text: i == 0 ? '微信' : '支付宝'),
                        ),
                      ),
                      Expanded(
                        child: TabBarView(
                          children: extraQrUrls
                              .map(
                                (u) => Padding(
                                  padding: const EdgeInsets.only(top: 10),
                                  child: Image.network(
                                    u,
                                    fit: BoxFit.contain,
                                    errorBuilder: (context, error, stackTrace) => const Center(child: Text('收款码加载失败')),
                                  ),
                                ),
                              )
                              .toList(),
                        ),
                      ),
                    ],
                  ),
                ),
              )
            else if (qrUrl.isNotEmpty)
              SizedBox(
                height: 220,
                width: double.infinity,
                child: Image.network(
                  qrUrl,
                  fit: BoxFit.contain,
                  errorBuilder: (context, error, stackTrace) => const Center(child: Text('收款码加载失败')),
                ),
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
}
