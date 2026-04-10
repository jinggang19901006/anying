import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../utils/app_toast.dart';

class AvatarScreen extends StatefulWidget {
  const AvatarScreen({super.key});

  @override
  State<AvatarScreen> createState() => _AvatarScreenState();
}

class _AvatarScreenState extends State<AvatarScreen> {
  final ApiService _apiService = ApiService();
  final ImagePicker _picker = ImagePicker();
  bool _uploading = false;
  Uint8List? _localBytes;

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('data:')) return url;
    if (url.startsWith('https://img.your-domain.com/') || url.startsWith('http://img.your-domain.com/')) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  Future<void> _pickAndUpload(AuthProvider authProvider) async {
    final userId = authProvider.user?['id']?.toString();
    if (userId == null || userId.isEmpty) return;

    final file = await _picker.pickImage(source: ImageSource.gallery, imageQuality: 85);
    if (file == null) return;

    final bytes = await file.readAsBytes();
    final base64Str = base64Encode(bytes);
    final dataUrl = 'data:image/jpeg;base64,$base64Str';

    setState(() {
      _localBytes = bytes;
      _uploading = true;
    });

    try {
      final result = await _apiService.updateAvatar(userId, avatarUrl: dataUrl);
      if (!mounted) return;
      if (result['success'] == true && result['user'] != null) {
        await authProvider.setUser((result['user'] as Map).cast<String, dynamic>());
        if (!mounted) return;
        AppToast.show(context, '头像更新成功');
      } else {
        AppToast.show(context, result['error']?.toString() ?? '头像更新失败');
      }
    } catch (e) {
      if (!mounted) return;
      AppToast.show(context, '头像更新失败：${e.toString().replaceFirst('Exception: ', '')}');
    } finally {
      if (mounted) {
        setState(() {
          _uploading = false;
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

    final remote = _resolveUrl(authProvider.user?['avatar_url']?.toString());

    return Scaffold(
      appBar: AppBar(title: const Text('头像设置')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Center(
              child: ClipRRect(
                borderRadius: BorderRadius.circular(72),
                child: _localBytes != null
                    ? Image.memory(_localBytes!, width: 144, height: 144, fit: BoxFit.cover)
                    : (remote.isNotEmpty
                        ? Image.network(
                            remote,
                            width: 144,
                            height: 144,
                            fit: BoxFit.cover,
                            errorBuilder: (context, error, stackTrace) {
                              return Container(
                                width: 144,
                                height: 144,
                                color: const Color(0xFFF5F7FA),
                                child: const Icon(Icons.person, size: 72, color: Color(0xFFFF6B6B)),
                              );
                            },
                          )
                        : Container(
                            width: 144,
                            height: 144,
                            color: const Color(0xFFF5F7FA),
                            child: const Icon(Icons.person, size: 72, color: Color(0xFFFF6B6B)),
                          )),
              ),
            ),
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _uploading ? null : () => _pickAndUpload(authProvider),
                child: _uploading ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('选择图片并上传'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
