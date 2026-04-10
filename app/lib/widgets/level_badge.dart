import 'package:flutter/material.dart';

class LevelBadge extends StatelessWidget {
  final int level;
  final VoidCallback? onTap;
  final bool compact;

  const LevelBadge({
    super.key,
    required this.level,
    this.onTap,
    this.compact = false,
  });

  static int normalize(dynamic raw) {
    final lv = int.tryParse(raw?.toString() ?? '') ?? 0;
    if (lv <= 0) return 1;
    if (lv > 7) return 7;
    return lv;
  }

  static List<Color> _gradient(int lv) {
    switch (lv) {
      case 1:
        return const [Color(0xFF5B8CFF), Color(0xFF1677FF)];
      case 2:
        return const [Color(0xFF36CFC9), Color(0xFF13C2C2)];
      case 3:
        return const [Color(0xFF73D13D), Color(0xFF52C41A)];
      case 4:
        return const [Color(0xFFFFC53D), Color(0xFFFA8C16)];
      case 5:
        return const [Color(0xFFFF7875), Color(0xFFFF4D4F)];
      case 6:
        return const [Color(0xFFB37FEB), Color(0xFF722ED1)];
      case 7:
      default:
        return const [Color(0xFF1F1F1F), Color(0xFF434343)];
    }
  }

  static Color _glow(int lv) {
    switch (lv) {
      case 1:
        return const Color(0xFF1677FF);
      case 2:
        return const Color(0xFF13C2C2);
      case 3:
        return const Color(0xFF52C41A);
      case 4:
        return const Color(0xFFFA8C16);
      case 5:
        return const Color(0xFFFF4D4F);
      case 6:
        return const Color(0xFF722ED1);
      case 7:
      default:
        return const Color(0xFF111111);
    }
  }

  @override
  Widget build(BuildContext context) {
    final lv = level <= 0 ? 1 : (level > 7 ? 7 : level);
    final w = compact ? 54.0 : 72.0;
    final h = compact ? 36.0 : 44.0;
    final radius = compact ? 14.0 : 16.0;

    final child = Container(
      width: w,
      height: h,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: _gradient(lv),
        ),
        borderRadius: BorderRadius.circular(radius),
        boxShadow: [
          BoxShadow(color: _glow(lv).withAlpha(64), blurRadius: 14, offset: const Offset(0, 6)),
        ],
        border: Border.all(color: Colors.white.withAlpha(90), width: 1),
      ),
      child: Stack(
        children: [
          Positioned(
            right: -10,
            top: -14,
            child: Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: Colors.white.withAlpha(30),
                borderRadius: BorderRadius.circular(20),
              ),
            ),
          ),
          Center(
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (!compact && lv >= 6) ...[
                  const Icon(Icons.workspace_premium, size: 16, color: Colors.white),
                  const SizedBox(width: 6),
                ],
                Text(
                  'V$lv',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: compact ? 14 : 16,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 0.5,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );

    if (onTap == null) return child;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(radius),
      child: child,
    );
  }
}

