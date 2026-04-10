import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../providers/auth_provider.dart';
import '../services/api_service.dart';
import '../utils/app_toast.dart';

class InvitePosterScreen extends StatefulWidget {
  const InvitePosterScreen({super.key});

  @override
  State<InvitePosterScreen> createState() => _InvitePosterScreenState();
}

class _InvitePosterScreenState extends State<InvitePosterScreen> {
  final ApiService _apiService = ApiService();
  bool _loading = true;
  List<dynamic> _templates = [];

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  @override
  void initState() {
    super.initState();
    _loadTemplates();
  }

  Future<void> _loadTemplates() async {
    setState(() {
      _loading = true;
    });
    try {
      final data = await _apiService.getActivePosterTemplates();
      setState(() {
        _templates = (data['templates'] as List?) ?? [];
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
      });
      AppToast.show(context, '获取海报模板失败：${e.toString().replaceFirst('Exception: ', '')}');
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    final inviteCode = authProvider.user?['invite_code']?.toString() ?? '';

    return Scaffold(
      appBar: AppBar(
        title: const Text('邀请海报'),
        actions: [
          IconButton(
            onPressed: _loadTemplates,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : Container(
              color: const Color(0xFFF5F7FA),
              child: _templates.isEmpty
                  ? _buildDefaultPosterEntry(context, inviteCode)
                  : Column(
                      children: [
                        Container(
                          width: double.infinity,
                          margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: const Color(0xFFE8E8E8)),
                          ),
                          child: Text(
                            inviteCode.isNotEmpty ? '邀请码：$inviteCode（点击模板生成海报，可在预览页复制邀请码）' : '邀请码为空，请重新登录后再试',
                            style: const TextStyle(color: Color(0xFF666666)),
                          ),
                        ),
                        const SizedBox(height: 12),
                        Expanded(
                          child: GridView.builder(
                            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              crossAxisSpacing: 12,
                              mainAxisSpacing: 12,
                              childAspectRatio: 0.62,
                            ),
                            itemCount: _templates.length,
                            itemBuilder: (context, index) {
                              final tpl = (_templates[index] as Map).cast<String, dynamic>();
                              final bg = _resolveUrl(tpl['background_image']?.toString());
                              return GestureDetector(
                                onTap: () {
                                  Navigator.push(
                                    context,
                                    MaterialPageRoute(
                                      builder: (_) => _PosterPreviewScreen(template: tpl),
                                    ),
                                  );
                                },
                                child: Container(
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(16),
                                    boxShadow: [
                                      BoxShadow(
                                        color: Colors.black.withAlpha(15),
                                        blurRadius: 12,
                                        offset: const Offset(0, 4),
                                      ),
                                    ],
                                  ),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Expanded(
                                        child: ClipRRect(
                                          borderRadius: const BorderRadius.vertical(top: Radius.circular(16)),
                                          child: bg.isNotEmpty
                                              ? Image.network(
                                                  bg,
                                                  fit: BoxFit.cover,
                                                  width: double.infinity,
                                                  errorBuilder: (context, error, stackTrace) => Container(
                                                    color: Colors.grey.shade200,
                                                    child: const Center(child: Text('背景图加载失败')),
                                                  ),
                                                )
                                              : Container(
                                                  color: Colors.grey.shade200,
                                                  child: const Center(child: Text('无背景图')),
                                                ),
                                        ),
                                      ),
                                      Padding(
                                        padding: const EdgeInsets.all(12),
                                        child: Text(
                                          tpl['name']?.toString() ?? '海报模板',
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
                        ),
                      ],
                    ),
            ),
    );
  }

  Widget _buildDefaultPosterEntry(BuildContext context, String inviteCode) {
    final tpl = <String, dynamic>{
      'name': '默认海报',
      'width': 750,
      'height': 1334,
      'background_image': null,
      'elements': [
        {
          'type': 'text',
          'content': '邀请好友注册',
          'x': 60,
          'y': 120,
          'fontSize': 44,
          'fontColor': '#FFFFFF',
          'fontWeight': 'bold',
        },
        {
          'type': 'text',
          'content': '邀请码：{invitecode}',
          'x': 60,
          'y': 190,
          'fontSize': 28,
          'fontColor': '#FFFFFF',
          'fontWeight': 'bold',
        },
        {
          'type': 'text',
          'content': '扫码或输入邀请码完成注册',
          'x': 60,
          'y': 240,
          'fontSize': 22,
          'fontColor': '#FFFFFF',
        },
        {'type': 'qrcode', 'x': 60, 'y': 300, 'width': 280, 'height': 280},
        {
          'type': 'text',
          'content': '提示：指定激活商品订单完成后可解锁分销权限',
          'x': 60,
          'y': 610,
          'fontSize': 20,
          'fontColor': '#FFFFFF',
        },
      ],
    };

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFFE8E8E8)),
          ),
          child: Text(
            inviteCode.isNotEmpty ? '暂无可用海报模板，已提供默认海报（可正常使用）' : '邀请码为空，请重新登录后再试',
            style: const TextStyle(color: Color(0xFF666666)),
          ),
        ),
        const SizedBox(height: 12),
        GestureDetector(
          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => _PosterPreviewScreen(template: tpl))),
          child: Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              boxShadow: [BoxShadow(color: Colors.black.withAlpha(15), blurRadius: 12, offset: const Offset(0, 4))],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: AspectRatio(
                aspectRatio: 750 / 1334,
                child: Container(
                  decoration: const BoxDecoration(
                    gradient: LinearGradient(colors: [Color(0xFFFF6B6B), Color(0xFF764BA2)], begin: Alignment.topLeft, end: Alignment.bottomRight),
                  ),
                  child: const Center(child: Text('默认海报预览', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold))),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _PosterPreviewScreen extends StatelessWidget {
  final Map<String, dynamic> template;

  const _PosterPreviewScreen({required this.template});

  String _resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    final host = ApiService.baseUrl.replaceFirst('/api', '');
    return '$host$url';
  }

  String _renderText(String content, Map<String, dynamic>? user) {
    var text = content;
    final username = user?['username']?.toString().trim().isNotEmpty == true ? user!['username'].toString() : (user?['phone']?.toString() ?? '');
    final userid = user?['phone']?.toString() ?? (user?['id']?.toString() ?? '');
    final invitecode = user?['invite_code']?.toString() ?? '';
    text = text.replaceAll('{username}', username);
    text = text.replaceAll('{userid}', userid);
    text = text.replaceAll('{invitecode}', invitecode);
    return text;
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    final user = authProvider.user;
    final width = ((template['width'] ?? 750) as num).toDouble();
    final height = ((template['height'] ?? 1334) as num).toDouble();
    final bg = _resolveUrl(template['background_image']?.toString());
    final elements = (template['elements'] as List?) ?? [];
    final inviteCode = user?['invite_code']?.toString() ?? '';
    final qrData = inviteCode.isNotEmpty ? 'INVITE:$inviteCode' : 'INVITE:';

    return Scaffold(
      appBar: AppBar(
        title: Text(template['name']?.toString() ?? '海报预览'),
        actions: [
          if (inviteCode.isNotEmpty)
            IconButton(
              onPressed: () async {
                await Clipboard.setData(ClipboardData(text: inviteCode));
                if (!context.mounted) return;
                AppToast.show(context, '邀请码已复制');
              },
              icon: const Icon(Icons.copy),
            ),
        ],
      ),
      body: LayoutBuilder(
        builder: (context, constraints) {
          final scale = constraints.maxWidth / width;
          final canvasHeight = height * scale;
          return SingleChildScrollView(
            child: Column(
              children: [
                SizedBox(
                  width: constraints.maxWidth,
                  height: canvasHeight,
                  child: Stack(
                    children: [
                      Positioned.fill(
                        child: bg.isNotEmpty
                            ? Image.network(
                                bg,
                                fit: BoxFit.cover,
                                errorBuilder: (context, error, stackTrace) => Container(
                                  color: Colors.grey.shade200,
                                  child: const Center(child: Text('背景图加载失败')),
                                ),
                              )
                            : Container(color: Colors.grey.shade200),
                      ),
                      ...elements.map((e) {
                        final element = (e as Map).cast<String, dynamic>();
                        final type = element['type']?.toString();
                        final left = ((element['x'] ?? 0) as num).toDouble() * scale;
                        final top = ((element['y'] ?? 0) as num).toDouble() * scale;
                        final w = element['width'] != null ? ((element['width'] as num).toDouble() * scale) : null;
                        final h = element['height'] != null ? ((element['height'] as num).toDouble() * scale) : null;

                        if (type == 'text') {
                          final content = _renderText(element['content']?.toString() ?? '', user);
                          final fontSize = element['fontSize'] != null ? ((element['fontSize'] as num).toDouble() * scale) : (16 * scale);
                          final colorStr = element['fontColor']?.toString() ?? '#333333';
                          final fontWeight = element['fontWeight']?.toString() == 'bold' ? FontWeight.bold : FontWeight.normal;
                          final textAlignStr = element['textAlign']?.toString() ?? 'left';
                          final textAlign = textAlignStr == 'center'
                              ? TextAlign.center
                              : textAlignStr == 'right'
                                  ? TextAlign.right
                                  : TextAlign.left;

                          Color color = const Color(0xFF333333);
                          if (colorStr.startsWith('#') && (colorStr.length == 7 || colorStr.length == 9)) {
                            final hex = colorStr.replaceFirst('#', '');
                            final val = int.tryParse(hex.length == 6 ? 'FF$hex' : hex, radix: 16);
                            if (val != null) color = Color(val);
                          }

                          return Positioned(
                            left: left,
                            top: top,
                            width: w,
                            height: h,
                            child: Text(
                              content,
                              textAlign: textAlign,
                              style: TextStyle(fontSize: fontSize, color: color, fontWeight: fontWeight),
                            ),
                          );
                        }

                        if (type == 'qrcode') {
                          final size = (w ?? (200 * scale)).clamp(80.0, 320.0);
                          return Positioned(
                            left: left,
                            top: top,
                            width: size,
                            height: size,
                            child: Container(
                              color: Colors.white,
                              child: QrImageView(
                                data: qrData,
                                version: QrVersions.auto,
                                padding: const EdgeInsets.all(8),
                              ),
                            ),
                          );
                        }

                        return const SizedBox.shrink();
                      }),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                if (inviteCode.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: Row(
                      children: [
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: const Color(0xFFE8E8E8)),
                            ),
                            child: Text('邀请码：$inviteCode', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                          ),
                        ),
                      ],
                    ),
                  ),
                const SizedBox(height: 12),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: inviteCode.isEmpty
                              ? null
                              : () async {
                                  await Clipboard.setData(ClipboardData(text: inviteCode));
                                  if (!context.mounted) return;
                                  AppToast.show(context, '邀请码已复制');
                                },
                          child: const Text('复制邀请码'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: ElevatedButton(
                          onPressed: inviteCode.isEmpty
                              ? null
                              : () async {
                                  final text = '邀请码：$inviteCode\n二维码内容：$qrData';
                                  await Clipboard.setData(ClipboardData(text: text));
                                  if (!context.mounted) return;
                                  AppToast.show(context, '邀请信息已复制');
                                },
                          style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFFFF6B6B), foregroundColor: Colors.white),
                          child: const Text('复制邀请信息'),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 20),
              ],
            ),
          );
        },
      ),
    );
  }
}
