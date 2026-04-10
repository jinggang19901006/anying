import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../utils/app_toast.dart';

class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({super.key});

  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final ApiService _apiService = ApiService();
  final _formKey = GlobalKey<FormState>();
  final _oldController = TextEditingController();
  final _codeController = TextEditingController();
  final _newController = TextEditingController();
  final _confirmController = TextEditingController();
  bool _saving = false;

  @override
  void dispose() {
    _oldController.dispose();
    _codeController.dispose();
    _newController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  Future<void> _submit(AuthProvider authProvider) async {
    final userId = authProvider.user?['id']?.toString();
    if (userId == null || userId.isEmpty) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;

    setState(() => _saving = true);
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
        Navigator.maybePop(context);
      } else {
        AppToast.show(context, res['error']?.toString() ?? '密码修改失败');
      }
    } catch (e) {
      if (!mounted) return;
      AppToast.show(context, '密码修改失败：${e.toString().replaceFirst('Exception: ', '')}');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    if (authProvider.user == null) {
      return const Scaffold(body: Center(child: Text('请先登录')));
    }

    return Scaffold(
      appBar: AppBar(title: const Text('修改密码')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Form(
          key: _formKey,
          child: Column(
            children: [
              TextFormField(
                controller: _oldController,
                obscureText: true,
                decoration: const InputDecoration(labelText: '旧密码'),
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
                decoration: const InputDecoration(labelText: '验证码（旧用户初始化密码可用）'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _newController,
                obscureText: true,
                decoration: const InputDecoration(labelText: '新密码（至少6位）'),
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
                decoration: const InputDecoration(labelText: '确认新密码'),
                validator: (v) {
                  if (v == null || v.isEmpty) return '请再次输入新密码';
                  if (v != _newController.text) return '两次输入不一致';
                  return null;
                },
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _saving ? null : () => _submit(authProvider),
                  child: _saving ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('保存'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
