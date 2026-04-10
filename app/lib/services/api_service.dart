import 'dart:convert';
import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../utils/app_logger.dart';

class ApiService {
  static const Duration _timeout = Duration(seconds: 15);
  static final Random _rand = Random();

  static String get baseUrl {
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://192.168.140.68:3000/api';
    }
    return 'http://localhost:3000/api';
  }

  String _requestId() {
    final n = _rand.nextInt(1 << 30);
    return '${DateTime.now().microsecondsSinceEpoch}-$n';
  }

  Exception _exceptionFromResponse(http.Response response, String fallbackMessage) {
    try {
      final parsed = json.decode(response.body);
      if (parsed is Map) {
        final m = parsed.cast<String, dynamic>();
        final msg = m['error']?.toString() ?? m['message']?.toString();
        if (msg != null && msg.trim().isNotEmpty) {
          return Exception(msg);
        }
      }
    } catch (_) {}
    return Exception(fallbackMessage);
  }

  Future<Map<String, dynamic>> _send(String method, String url, {Map<String, dynamic>? body}) async {
    final rid = _requestId();
    final uri = Uri.parse(url);
    final start = DateTime.now().microsecondsSinceEpoch;

    http.Response response;
    int? status;
    try {
      final headers = <String, String>{
        'x-request-id': rid,
        if (method != 'GET') 'Content-Type': 'application/json',
      };
      if (method == 'GET') {
        response = await http.get(uri, headers: headers).timeout(_timeout);
      } else if (method == 'POST') {
        response = await http.post(uri, headers: headers, body: json.encode(body ?? const {})).timeout(_timeout);
      } else if (method == 'PUT') {
        response = await http.put(uri, headers: headers, body: json.encode(body ?? const {})).timeout(_timeout);
      } else if (method == 'DELETE') {
        response = await http.delete(uri, headers: headers).timeout(_timeout);
      } else {
        throw Exception('Unsupported method: $method');
      }
      status = response.statusCode;
    } catch (e) {
      AppLogger.error('http_error', data: {'request_id': rid, 'method': method, 'url': uri.path, 'message': e.toString()});
      rethrow;
    } finally {
      final end = DateTime.now().microsecondsSinceEpoch;
      final durationMs = (end - start) / 1000.0;
      AppLogger.info('http', data: {'request_id': rid, 'method': method, 'url': uri.path, 'status': status, 'duration_ms': durationMs});
    }

    if (response.statusCode == 200) {
      return (json.decode(response.body) as Map).cast<String, dynamic>();
    }
    throw _exceptionFromResponse(response, '请求失败');
  }

  Future<Map<String, dynamic>> sendVerificationCode(String phone) async {
    return _send('POST', '$baseUrl/auth/send-code', body: {'phone': phone});
  }

  Future<Map<String, dynamic>> verifyCode(String phone, String code) async {
    return _send('POST', '$baseUrl/auth/verify-code', body: {'phone': phone, 'code': code});
  }

  Future<Map<String, dynamic>> getBanners() async {
    return _send('GET', '$baseUrl/auth/banners');
  }

  Future<Map<String, dynamic>> getProducts() async {
    final data = await _send('GET', '$baseUrl/products');
    final products = data['products'];
    if (products is List) {
      data['products'] = products.map((p) {
        if (p is Map) {
          final m = p.cast<String, dynamic>();
          final t = m['type']?.toString();
          if (t == 'featured') m['type'] = 'activation';
          return m;
        }
        return p;
      }).toList();
    }
    return data;
  }

  Future<Map<String, dynamic>> getUsers() async {
    return _send('GET', '$baseUrl/users');
  }

  Future<Map<String, dynamic>> login({
    required String phone,
    String password = '',
    String? code,
    required String loginType,
  }) async {
    return _send('POST', '$baseUrl/auth/login', body: {
      'phone': phone,
      'password': password,
      if (code != null && code.isNotEmpty) 'code': code,
      if (loginType.isNotEmpty) 'login_type': loginType,
    });
  }

  Future<Map<String, dynamic>> register({
    required String phone,
    required String password,
    String? inviteCode,
    String? code,
  }) async {
    return _send('POST', '$baseUrl/auth/register', body: {
      'phone': phone,
      'password': password,
      'invite_code': inviteCode,
      if (code != null && code.isNotEmpty) 'code': code,
    });
  }

  Future<Map<String, dynamic>> createOrder(String userId, String productId) async {
    return _send('POST', '$baseUrl/orders', body: {'user_id': userId, 'product_id': productId});
  }

  Future<Map<String, dynamic>> getOrders(String? userId) async {
    String url = '$baseUrl/orders';
    if (userId != null) {
      url += '?user_id=$userId';
    }
    return _send('GET', url);
  }

  Future<Map<String, dynamic>> getUser(String userId) async {
    return _send('GET', '$baseUrl/users/$userId');
  }

  Future<Map<String, dynamic>> getOrderDetail(String orderId) async {
    return _send('GET', '$baseUrl/orders/$orderId');
  }

  Future<Map<String, dynamic>> updateOrder(
    String orderId, {
    String? status,
    String? transferProof,
    String? trackingInfo,
    String? rejectReason,
  }) async {
    final body = <String, dynamic>{};
    if (status != null) body['status'] = status;
    if (transferProof != null) body['transfer_proof'] = transferProof;
    if (trackingInfo != null) body['tracking_info'] = trackingInfo;
    if (rejectReason != null) body['reject_reason'] = rejectReason;
    return _send('PUT', '$baseUrl/orders/$orderId/status', body: body);
  }

  Future<Map<String, dynamic>> updatePaymentCodes(
    String userId, {
    String? wechatQr,
    String? alipayQr,
  }) async {
    final body = <String, dynamic>{};
    if (wechatQr != null) body['wechat_qr'] = wechatQr;
    if (alipayQr != null) body['alipay_qr'] = alipayQr;
    return _send('PUT', '$baseUrl/users/$userId/payment-codes', body: body);
  }

  Future<Map<String, dynamic>> updateUserProfile(
    String userId, {
    String? username,
  }) async {
    final body = <String, dynamic>{};
    if (username != null) body['username'] = username;
    return _send('PUT', '$baseUrl/users/$userId', body: body);
  }

  Future<Map<String, dynamic>> updateAvatar(
    String userId, {
    required String avatarUrl,
  }) async {
    return _send('PUT', '$baseUrl/users/$userId/avatar', body: {'avatar_url': avatarUrl});
  }

  Future<Map<String, dynamic>> updatePassword(
    String userId, {
    required String oldPassword,
    required String newPassword,
    String? code,
  }) async {
    return _send('PUT', '$baseUrl/users/$userId/password', body: {
      'old_password': oldPassword,
      'new_password': newPassword,
      if (code != null && code.isNotEmpty) 'code': code,
    });
  }

  Future<Map<String, dynamic>> getActivePosterTemplates() async {
    return _send('GET', '$baseUrl/poster-templates/active');
  }

  Future<Map<String, dynamic>> getPointRecords(String userId) async {
    return _send('GET', '$baseUrl/points/records/$userId');
  }

  Future<Map<String, dynamic>> getPointSettings() async {
    return _send('GET', '$baseUrl/points/settings');
  }

  Future<Map<String, dynamic>> withdraw(String userId, double points) async {
    return _send('POST', '$baseUrl/points/withdraw', body: {'user_id': userId, 'points': points});
  }

  Future<Map<String, dynamic>> getWithdrawals(String userId) async {
    return _send('GET', '$baseUrl/points/withdrawals/$userId');
  }

  Future<Map<String, dynamic>> getTeam(String userId, {int maxDepth = 10}) async {
    return _send('GET', '$baseUrl/users/$userId/team?max_depth=$maxDepth');
  }

  Future<Map<String, dynamic>> getUserTree(String userId, {int maxDepth = 10}) async {
    return _send('GET', '$baseUrl/users/$userId/tree?max_depth=$maxDepth');
  }
}
