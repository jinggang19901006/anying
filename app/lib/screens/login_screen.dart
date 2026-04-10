import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../utils/app_toast.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _phoneController = TextEditingController();
  final _codeController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final _inviteCodeController = TextEditingController();
  final ApiService _apiService = ApiService();
  bool _isRegisterMode = false;
  bool _useCodeLogin = false;
  bool _isLoading = false;
  bool _isSendingCode = false;
  int _countdown = 0;

  Future<void> _sendVerificationCode() async {
    if (_phoneController.text.isEmpty || _phoneController.text.length != 11) {
      AppToast.show(context, '请输入正确的手机号');
      return;
    }

    setState(() {
      _isSendingCode = true;
    });

    try {
      final result = await _apiService.sendVerificationCode(_phoneController.text);
      if (result['success'] == true && mounted) {
        AppToast.show(context, '验证码已发送');
        _startCountdown();
      }
    } catch (e) {
      if (mounted) {
        AppToast.show(context, '发送验证码失败：${e.toString().replaceFirst('Exception: ', '')}');
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSendingCode = false;
        });
      }
    }
  }

  void _startCountdown() {
    setState(() {
      _countdown = 60;
    });

    Future.doWhile(() async {
      await Future.delayed(const Duration(seconds: 1));
      if (mounted) {
        setState(() {
          _countdown--;
        });
      }
      return _countdown > 0 && mounted;
    });
  }

  Future<void> _handleSubmit(AuthProvider authProvider) async {
    if (_formKey.currentState!.validate()) {
      setState(() {
        _isLoading = true;
      });

      try {
        bool success;
        if (_isRegisterMode) {
          if (_codeController.text.trim().isEmpty) {
            AppToast.show(context, '请输入验证码');
            return;
          }
          success = await authProvider.register(
            phone: _phoneController.text,
            password: _passwordController.text,
            inviteCode: _inviteCodeController.text.isEmpty
                ? null
                : _inviteCodeController.text,
            code: _codeController.text.trim(),
          );
          if (success && mounted) {
            AppToast.show(context, '注册成功');
          }
        } else {
          if (_useCodeLogin) {
            if (_codeController.text.trim().isEmpty) {
              AppToast.show(context, '请输入验证码');
              return;
            }
            success = await authProvider.loginWithCode(_phoneController.text, _codeController.text.trim());
          } else {
            success = await authProvider.loginWithPassword(_phoneController.text, _passwordController.text);
          }
          if (success && mounted) {
            AppToast.show(context, '登录成功');
          }
        }

        if (!success && mounted) {
          AppToast.show(context, authProvider.error ?? '登录失败');
        }
      } catch (e) {
        if (mounted) {
          AppToast.show(context, '操作失败：${e.toString().replaceFirst('Exception: ', '')}');
        }
      } finally {
        if (mounted) {
          setState(() {
            _isLoading = false;
          });
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);

    return Scaffold(
      body: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Colors.blue.shade50,
              Colors.white,
            ],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Form(
                key: _formKey,
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    _buildLogo(),
                    const SizedBox(height: 32),
                    _buildTitle(),
                    const SizedBox(height: 32),
                    _buildPhoneField(),
                    if (_isRegisterMode) ...[
                      const SizedBox(height: 16),
                      _buildCodeField(),
                    ],
                    if (!_isRegisterMode) ...[
                      const SizedBox(height: 16),
                      _buildLoginTypeToggle(),
                    ],
                    if (!_isRegisterMode && _useCodeLogin) ...[
                      const SizedBox(height: 16),
                      _buildCodeField(),
                    ] else ...[
                      const SizedBox(height: 16),
                      _buildPasswordField(),
                    ],
                    if (_isRegisterMode) ...[
                      const SizedBox(height: 16),
                      _buildConfirmPasswordField(),
                    ],
                    if (_isRegisterMode) ...[
                      const SizedBox(height: 16),
                      _buildInviteCodeField(),
                    ],
                    const SizedBox(height: 32),
                    _buildSubmitButton(authProvider),
                    const SizedBox(height: 24),
                    _buildToggleButton(),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLogo() {
    return Container(
      width: 120,
      height: 120,
      decoration: BoxDecoration(
        color: Colors.blue,
        borderRadius: BorderRadius.circular(30),
        boxShadow: [
          BoxShadow(
            color: Colors.blue.withAlpha(77),
            blurRadius: 20,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: const Icon(
        Icons.shopping_bag_outlined,
        size: 60,
        color: Colors.white,
      ),
    );
  }

  Widget _buildTitle() {
    return Column(
      children: [
        Text(
          _isRegisterMode ? '创建账号' : '欢迎回来',
          style: const TextStyle(
            fontSize: 28,
            fontWeight: FontWeight.bold,
            color: Colors.black87,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          _isRegisterMode ? '填写信息开始使用' : '请登录您的账号',
          style: TextStyle(
            fontSize: 16,
            color: Colors.grey.shade600,
          ),
        ),
      ],
    );
  }

  Widget _buildPhoneField() {
    return TextFormField(
      controller: _phoneController,
      decoration: InputDecoration(
        labelText: '手机号',
        hintText: '请输入手机号',
        prefixIcon: Container(
          margin: const EdgeInsets.only(left: 12, right: 8),
          child: Icon(Icons.phone_outlined, color: Colors.blue.shade700),
        ),
        filled: true,
        fillColor: Colors.white,
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(color: Colors.grey.shade300, width: 1.5),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(color: Colors.blue.shade700, width: 2),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: Colors.red, width: 1.5),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: Colors.red, width: 2),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
      ),
      keyboardType: TextInputType.phone,
      validator: (value) {
        if (value == null || value.isEmpty) {
          return '请输入手机号';
        }
        if (value.length != 11) {
          return '手机号格式不正确';
        }
        return null;
      },
    );
  }

  Widget _buildCodeField() {
    return Row(
      children: [
        Expanded(
          child: TextFormField(
            controller: _codeController,
            decoration: InputDecoration(
              labelText: '验证码',
              hintText: '请输入验证码',
              prefixIcon: Container(
                margin: const EdgeInsets.only(left: 12, right: 8),
                child: Icon(Icons.sms_outlined, color: Colors.blue.shade700),
              ),
              filled: true,
              fillColor: Colors.white,
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: BorderSide(color: Colors.grey.shade300, width: 1.5),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: BorderSide(color: Colors.blue.shade700, width: 2),
              ),
              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
            ),
            keyboardType: TextInputType.number,
            validator: (value) {
              final s = value?.trim() ?? '';
              final need = _isRegisterMode || _useCodeLogin;
              if (!need) return null;
              if (s.isEmpty) return '请输入验证码';
              if (s.length != 6) return '验证码格式不正确';
              return null;
            },
          ),
        ),
        const SizedBox(width: 12),
        SizedBox(
          height: 56,
          child: ElevatedButton(
            onPressed: (_isSendingCode || _countdown > 0)
                ? null
                : _sendVerificationCode,
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.blue.shade700,
              foregroundColor: Colors.white,
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            child: _isSendingCode
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      color: Colors.white,
                      strokeWidth: 2,
                    ),
                  )
                : Text(
                    _countdown > 0 ? '$_countdown s' : '获取验证码',
                    style: const TextStyle(fontSize: 14),
                  ),
          ),
        ),
      ],
    );
  }

  Widget _buildPasswordField() {
    return TextFormField(
      controller: _passwordController,
      obscureText: true,
      decoration: InputDecoration(
        labelText: _isRegisterMode ? '密码' : '',
        hintText: _isRegisterMode ? '至少6位' : '至少6位，旧用户可用验证码登录',
        prefixIcon: const Icon(Icons.lock_outline),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
        filled: true,
        fillColor: Colors.white,
      ),
      validator: (value) {
        final v = value?.trim() ?? '';
        if (_isRegisterMode) {
          if (v.isEmpty) return '请输入密码';
          if (v.length < 6) return '密码至少6位';
          return null;
        }

        final code = _codeController.text.trim();
        if (v.isEmpty && code.isEmpty) return '请输入密码或验证码';
        if (v.isNotEmpty && v.length < 6) return '密码至少6位';
        return null;
      },
    );
  }

  Widget _buildConfirmPasswordField() {
    return TextFormField(
      controller: _confirmPasswordController,
      obscureText: true,
      decoration: InputDecoration(
        labelText: '确认密码',
        hintText: '再次输入密码',
        prefixIcon: const Icon(Icons.lock_outline),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
        filled: true,
        fillColor: Colors.white,
      ),
      validator: (value) {
        if (!_isRegisterMode) return null;
        if (value == null || value.isEmpty) return '请再次输入密码';
        if (value != _passwordController.text) return '两次输入不一致';
        return null;
      },
    );
  }

  Widget _buildInviteCodeField() {
    return TextFormField(
      controller: _inviteCodeController,
      decoration: InputDecoration(
        labelText: '邀请码（可选）',
        hintText: '如有邀请码请输入',
        prefixIcon: Container(
          margin: const EdgeInsets.only(left: 12, right: 8),
          child: Icon(Icons.card_giftcard_outlined, color: Colors.blue.shade700),
        ),
        filled: true,
        fillColor: Colors.white,
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(color: Colors.grey.shade300, width: 1.5),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(color: Colors.blue.shade700, width: 2),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
      ),
    );
  }

  Widget _buildSubmitButton(AuthProvider authProvider) {
    return SizedBox(
      width: double.infinity,
      height: 56,
      child: ElevatedButton(
        onPressed: _isLoading || authProvider.isLoading
            ? null
            : () => _handleSubmit(authProvider),
        style: ElevatedButton.styleFrom(
          backgroundColor: Colors.blue.shade700,
          foregroundColor: Colors.white,
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
        ),
        child: _isLoading || authProvider.isLoading
            ? const SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(
                  color: Colors.white,
                  strokeWidth: 2.5,
                ),
              )
            : Text(
                _isRegisterMode ? '注册' : '登录',
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                ),
              ),
      ),
    );
  }

  Widget _buildToggleButton() {
    return TextButton(
      onPressed: () {
        setState(() {
          _isRegisterMode = !_isRegisterMode;
          _codeController.clear();
          _passwordController.clear();
          _confirmPasswordController.clear();
          _inviteCodeController.clear();
          _useCodeLogin = false;
        });
      },
      style: TextButton.styleFrom(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
      ),
      child: RichText(
        text: TextSpan(
          text: _isRegisterMode ? '已有账号，' : '没有账号，',
          style: TextStyle(
            fontSize: 15,
            color: Colors.grey.shade600,
          ),
          children: [
            TextSpan(
              text: _isRegisterMode ? '去登录' : '去注册',
              style: TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.bold,
                color: Colors.blue.shade700,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildLoginTypeToggle() {
    final activeColor = Colors.blue.shade700;
    return Container(
      height: 44,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.grey.shade200),
      ),
      child: Row(
        children: [
          Expanded(
            child: GestureDetector(
              onTap: () {
                setState(() {
                  _useCodeLogin = false;
                  _codeController.clear();
                });
              },
              child: Container(
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: !_useCodeLogin ? activeColor.withAlpha(18) : Colors.transparent,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Text(
                  '密码登录',
                  style: TextStyle(
                    color: !_useCodeLogin ? activeColor : const Color(0xFF666666),
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            child: GestureDetector(
              onTap: () {
                setState(() {
                  _useCodeLogin = true;
                  _passwordController.clear();
                });
              },
              child: Container(
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: _useCodeLogin ? activeColor.withAlpha(18) : Colors.transparent,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Text(
                  '验证码登录',
                  style: TextStyle(
                    color: _useCodeLogin ? activeColor : const Color(0xFF666666),
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _phoneController.dispose();
    _codeController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    _inviteCodeController.dispose();
    super.dispose();
  }
}
