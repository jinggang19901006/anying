import 'dart:convert';
import 'package:flutter/foundation.dart';

class AppLogger {
  static String _nowIso() => DateTime.now().toUtc().toIso8601String();

  static void info(String event, {Map<String, dynamic>? data}) {
    _write('info', event, data: data);
  }

  static void warn(String event, {Map<String, dynamic>? data}) {
    _write('warn', event, data: data);
  }

  static void error(String event, {Map<String, dynamic>? data}) {
    _write('error', event, data: data);
  }

  static void _write(String level, String event, {Map<String, dynamic>? data}) {
    final payload = <String, dynamic>{
      'ts': _nowIso(),
      'level': level,
      'event': event,
      if (data != null) ...data,
    };
    debugPrint(jsonEncode(payload));
  }
}

