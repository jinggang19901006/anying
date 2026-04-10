import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../services/api_service.dart';

class AuthProvider with ChangeNotifier {
  final ApiService _apiService = ApiService();
  Map<String, dynamic>? _user;
  bool _isLoading = true;
  String? _error;

  Map<String, dynamic>? get user => _user;
  bool get isLoading => _isLoading;
  String? get error => _error;
  bool get isAuthenticated => _user != null;
  bool get isActivated => _user?['status'] == 'activated';

  Future<void> loadUser() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final userData = prefs.getString('user');
      if (userData != null && userData.trim().isNotEmpty) {
        final decoded = jsonDecode(userData);
        if (decoded is Map) {
          _user = decoded.cast<String, dynamic>();
        } else {
          await prefs.remove('user');
          _user = null;
        }
      }
    } catch (_) {
      try {
        final prefs = await SharedPreferences.getInstance();
        await prefs.remove('user');
      } catch (_) {}
      _user = null;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> loginWithPassword(String phone, String password) async {
    return login(phone: phone, password: password, loginType: 'password');
  }

  Future<bool> loginWithCode(String phone, String code) async {
    return login(phone: phone, password: '', code: code, loginType: 'code');
  }

  Future<bool> login({
    required String phone,
    required String password,
    String? code,
    required String loginType,
  }) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final result = await _apiService.login(phone: phone, password: password, code: code, loginType: loginType);
      if (result['success'] == true) {
        _user = result['user'];
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('user', jsonEncode(_user!));
        _isLoading = false;
        notifyListeners();
        return true;
      } else {
        _error = result['error'] ?? 'Login failed';
        _isLoading = false;
        notifyListeners();
        return false;
      }
    } catch (e) {
      _error = e.toString().replaceFirst('Exception: ', '');
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<bool> register({
    required String phone,
    required String password,
    String? inviteCode,
    String? code,
  }) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final result = await _apiService.register(
        phone: phone,
        password: password,
        inviteCode: inviteCode,
        code: code,
      );
      if (result['success'] == true) {
        _user = result['user'];
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('user', jsonEncode(_user!));
        _isLoading = false;
        notifyListeners();
        return true;
      } else {
        _error = result['error'] ?? 'Registration failed';
        _isLoading = false;
        notifyListeners();
        return false;
      }
    } catch (e) {
      _error = e.toString().replaceFirst('Exception: ', '');
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<void> logout() async {
    _user = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('user');
    notifyListeners();
  }

  Future<void> setUser(Map<String, dynamic> user) async {
    _user = user;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('user', jsonEncode(_user!));
    notifyListeners();
  }

  Future<void> refreshUser() async {
    if (_user == null) return;
    final userId = _user!['id']?.toString();
    if (userId == null || userId.isEmpty) return;
    try {
      final result = await _apiService.getUser(userId);
      final user = (result['user'] as Map?)?.cast<String, dynamic>();
      if (user == null) return;
      await setUser(user);
    } catch (_) {}
  }
}
