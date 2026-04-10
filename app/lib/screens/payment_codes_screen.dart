import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../utils/app_toast.dart';

class PaymentCodesScreen extends StatefulWidget {
  const PaymentCodesScreen({super.key});

  @override
  State<PaymentCodesScreen> createState() => _PaymentCodesScreenState();
}

class _PaymentCodesScreenState extends State<PaymentCodesScreen> {
  final ApiService _apiService = ApiService();
  final ImagePicker _picker = ImagePicker();

  bool _uploadingWechat = false;
  bool _uploadingAlipay = false;
  Uint8List? _wechatBytes;
  Uint8List? _alipayBytes;

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  Future<void> _pickAndUpload(AuthProvider authProvider, String type) async {
    if (authProvider.user == null) return;
    final file = await _picker.pickImage(source: ImageSource.gallery, imageQuality: 85);
    if (file == null) return;

    final bytes = await file.readAsBytes();
    final base64Str = base64Encode(bytes);
    final dataUrl = 'data:image/jpeg;base64,$base64Str';

    if (type == 'wechat') {
      setState(() {
        _wechatBytes = bytes;
        _uploadingWechat = true;
      });
    } else {
      setState(() {
        _alipayBytes = bytes;
        _uploadingAlipay = true;
      });
    }

    try {
      final userId = authProvider.user!['id'].toString();
      final result = await _apiService.updatePaymentCodes(
        userId,
        wechatQr: type == 'wechat' ? dataUrl : null,
        alipayQr: type == 'alipay' ? dataUrl : null,
      );

      if (!mounted) return;
      if (result['success'] == true && result['user'] != null) {
        await authProvider.setUser((result['user'] as Map).cast<String, dynamic>());
        if (!mounted) return;
        AppToast.show(context, '上传成功');
      } else {
        AppToast.show(context, result['error']?.toString() ?? '上传失败');
      }
    } catch (e) {
      if (!mounted) return;
      AppToast.show(context, '上传失败：${e.toString().replaceFirst('Exception: ', '')}');
    } finally {
      if (mounted) {
        setState(() {
          _uploadingWechat = false;
          _uploadingAlipay = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    if (authProvider.user == null) {
      return const Scaffold(body: Center(child: Text('请先登录')));
    }

    final wechatQr = _resolveUrl(authProvider.user?['wechat_qr']?.toString());
    final alipayQr = _resolveUrl(authProvider.user?['alipay_qr']?.toString());

    Widget buildTile({
      required String title,
      required String type,
      required bool uploading,
      required Uint8List? localBytes,
      required String remoteUrl,
    }) {
      return Expanded(
        child: Container(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                const SizedBox(height: 12),
                Container(
                  height: 160,
                  width: double.infinity,
                  decoration: BoxDecoration(
                    color: const Color(0xFFF5F7FA),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE8E8E8)),
                  ),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: localBytes != null
                        ? Image.memory(localBytes, fit: BoxFit.cover)
                        : (remoteUrl.isNotEmpty
                            ? Image.network(remoteUrl, fit: BoxFit.cover, errorBuilder: (context, error, stackTrace) => const Center(child: Text('加载失败')))
                            : const Center(child: Text('未上传'))),
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: uploading ? null : () => _pickAndUpload(authProvider, type),
                    style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFFFF6B6B), foregroundColor: Colors.white),
                    child: uploading ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('选择并上传'),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      backgroundColor: const Color(0xFFF5F7FA),
      appBar: AppBar(
        title: const Text('收款码管理'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text('用于下级付款时展示，请确保清晰可识别', style: TextStyle(color: Color(0xFF666666))),
          const SizedBox(height: 16),
          Row(
            children: [
              buildTile(
                title: '微信收款码',
                type: 'wechat',
                uploading: _uploadingWechat,
                localBytes: _wechatBytes,
                remoteUrl: wechatQr,
              ),
              const SizedBox(width: 12),
              buildTile(
                title: '支付宝收款码',
                type: 'alipay',
                uploading: _uploadingAlipay,
                localBytes: _alipayBytes,
                remoteUrl: alipayQr,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
