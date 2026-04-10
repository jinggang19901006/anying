import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../utils/app_toast.dart';

class ProfileInfoScreen extends StatefulWidget {
  const ProfileInfoScreen({super.key});

  @override
  State<ProfileInfoScreen> createState() => _ProfileInfoScreenState();
}

class _ProfileInfoScreenState extends State<ProfileInfoScreen> {
  final ApiService _apiService = ApiService();
  final ImagePicker _picker = ImagePicker();
  final TextEditingController _nameController = TextEditingController();
  final _pwFormKey = GlobalKey<FormState>();
  final TextEditingController _oldController = TextEditingController();
  final TextEditingController _codeController = TextEditingController();
  final TextEditingController _newController = TextEditingController();
  final TextEditingController _confirmController = TextEditingController();
  bool _savingProfile = false;
  bool _savingPassword = false;
  bool _uploadingAvatar = false;
  Uint8List? _avatarBytes;

  @override
  void initState() {
    super.initState();
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    _nameController.text = authProvider.user?['username']?.toString() ?? '';
  }

  @override
  void dispose() {
    _nameController.dispose();
    _oldController.dispose();
    _codeController.dispose();
    _newController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('data:')) return url;
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  Future<void> _saveProfile() async {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    if (authProvider.user == null) return;
    if (_savingProfile) return;

    final username = _nameController.text.trim();
    setState(() {
      _savingProfile = true;
    });

    try {
      final userId = authProvider.user!['id'].toString();
      final result = await _apiService.updateUserProfile(userId, username: username);
      if (!mounted) return;
      if (result['success'] == true && result['user'] != null) {
        await authProvider.setUser((result['user'] as Map).cast<String, dynamic>());
        if (!mounted) return;
        AppToast.show(context, '保存成功');
      } else {
        AppToast.show(context, result['error']?.toString() ?? '保存失败');
      }
    } catch (e) {
      if (!mounted) return;
      AppToast.show(context, '保存失败：${e.toString().replaceFirst('Exception: ', '')}');
    } finally {
      if (mounted) {
        setState(() {
          _savingProfile = false;
        });
      }
    }
  }

  Future<void> _pickAndUploadAvatar(AuthProvider authProvider) async {
    final userId = authProvider.user?['id']?.toString();
    if (userId == null || userId.isEmpty) return;
    if (_uploadingAvatar) return;

    final file = await _picker.pickImage(source: ImageSource.gallery, imageQuality: 85);
    if (file == null) return;

    final bytes = await file.readAsBytes();
    final base64Str = base64Encode(bytes);
    final dataUrl = 'data:image/jpeg;base64,$base64Str';

    setState(() {
      _avatarBytes = bytes;
      _uploadingAvatar = true;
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
          _uploadingAvatar = false;
        });
      }
    }
  }

  Future<void> _submitPassword(AuthProvider authProvider) async {
    final userId = authProvider.user?['id']?.toString();
    if (userId == null || userId.isEmpty) return;
    if (!(_pwFormKey.currentState?.validate() ?? false)) return;
    if (_savingPassword) return;

    setState(() => _savingPassword = true);
    try {
      final res = await _apiService.updatePassword(
        userId,
        oldPassword: _oldController.text,
        newPassword: _newController.text,
        code: _codeController.text,
      );
      if (!mounted) return;
      if (res['success'] == true) {
        _oldController.clear();
        _codeController.clear();
        _newController.clear();
        _confirmController.clear();
        AppToast.show(context, '密码修改成功');
      } else {
        AppToast.show(context, res['error']?.toString() ?? '密码修改失败');
      }
    } catch (e) {
      if (!mounted) return;
      AppToast.show(context, '密码修改失败：${e.toString().replaceFirst('Exception: ', '')}');
    } finally {
      if (mounted) setState(() => _savingPassword = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    if (authProvider.user == null) {
      return const Scaffold(body: Center(child: Text('请先登录')));
    }

    final phone = authProvider.user?['phone']?.toString() ?? '';
    final inviteCode = authProvider.user?['invite_code']?.toString() ?? '';
    final remoteAvatar = _resolveUrl(authProvider.user?['avatar_url']?.toString());

    return Scaffold(
      appBar: AppBar(
        title: const Text('账号与安全'),
      ),
      backgroundColor: const Color(0xFFF5F7FA),
      body: ListView(
        padding: const EdgeInsets.all(16),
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
                    ClipRRect(
                      borderRadius: BorderRadius.circular(36),
                      child: _avatarBytes != null
                          ? Image.memory(_avatarBytes!, width: 72, height: 72, fit: BoxFit.cover)
                          : (remoteAvatar.isNotEmpty
                              ? Image.network(
                                  remoteAvatar,
                                  width: 72,
                                  height: 72,
                                  fit: BoxFit.cover,
                                  errorBuilder: (context, error, stackTrace) {
                                    return Container(
                                      width: 72,
                                      height: 72,
                                      color: const Color(0xFFF5F7FA),
                                      child: const Icon(Icons.person, size: 36, color: Color(0xFFFF6B6B)),
                                    );
                                  },
                                )
                              : Container(
                                  width: 72,
                                  height: 72,
                                  color: const Color(0xFFF5F7FA),
                                  child: const Icon(Icons.person, size: 36, color: Color(0xFFFF6B6B)),
                                )),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _nameController.text.isNotEmpty ? _nameController.text : (phone.isNotEmpty ? phone : '用户'),
                            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 6),
                          Text('手机号：$phone', style: const TextStyle(color: Color(0xFF666666))),
                          const SizedBox(height: 4),
                          Text('邀请码：$inviteCode', style: const TextStyle(color: Color(0xFF666666))),
                        ],
                      ),
                    ),
                    const SizedBox(width: 10),
                    ElevatedButton(
                      onPressed: _uploadingAvatar ? null : () => _pickAndUploadAvatar(authProvider),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFFFF6B6B),
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      ),
                      child: _uploadingAvatar
                          ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Text('更换头像'),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                const Text('昵称', style: TextStyle(fontWeight: FontWeight.bold)),
                const SizedBox(height: 10),
                TextField(
                  controller: _nameController,
                  decoration: InputDecoration(
                    hintText: '请输入昵称',
                    filled: true,
                    fillColor: const Color(0xFFF5F7FA),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                  ),
                  textInputAction: TextInputAction.done,
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: ElevatedButton(
                    onPressed: _savingProfile ? null : _saveProfile,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFFF6B6B),
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                    child: _savingProfile
                        ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                        : const Text('保存昵称', style: TextStyle(fontWeight: FontWeight.bold)),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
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
            child: Form(
              key: _pwFormKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('修改密码', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _oldController,
                    obscureText: true,
                    decoration: InputDecoration(
                      labelText: '旧密码',
                      filled: true,
                      fillColor: const Color(0xFFF5F7FA),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                    ),
                    validator: (v) {
                      final oldPw = v?.trim() ?? '';
                      final code = _codeController.text.trim();
                      if (oldPw.isEmpty && code.isEmpty) return '请输入旧密码或验证码';
                      return null;
                    },
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _codeController,
                    decoration: InputDecoration(
                      labelText: '验证码（旧用户初始化密码可用）',
                      filled: true,
                      fillColor: const Color(0xFFF5F7FA),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _newController,
                    obscureText: true,
                    decoration: InputDecoration(
                      labelText: '新密码（至少6位）',
                      filled: true,
                      fillColor: const Color(0xFFF5F7FA),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                    ),
                    validator: (v) {
                      if (v == null || v.isEmpty) return '请输入新密码';
                      if (v.length < 6) return '新密码至少6位';
                      return null;
                    },
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _confirmController,
                    obscureText: true,
                    decoration: InputDecoration(
                      labelText: '确认新密码',
                      filled: true,
                      fillColor: const Color(0xFFF5F7FA),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                    ),
                    validator: (v) {
                      if (v == null || v.isEmpty) return '请再次输入新密码';
                      if (v != _newController.text) return '两次输入不一致';
                      return null;
                    },
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    height: 48,
                    child: ElevatedButton(
                      onPressed: _savingPassword ? null : () => _submitPassword(authProvider),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFFFF6B6B),
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                      child: _savingPassword
                          ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Text('保存密码', style: TextStyle(fontWeight: FontWeight.bold)),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text('提示：昵称用于展示，手机号与邀请码不可修改', style: TextStyle(color: Color(0xFF999999))),
        ],
      ),
    );
  }
}
