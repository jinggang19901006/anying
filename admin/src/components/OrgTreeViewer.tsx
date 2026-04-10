import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, Space, Tag, message } from 'antd';
import { MinusOutlined, PlusOutlined, RedoOutlined, DownloadOutlined, SearchOutlined, ShrinkOutlined, ArrowsAltOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

type TreeNode = {
  id: string;
  phone?: string;
  username?: string | null;
  invite_code?: string;
  status?: string;
  position?: 'A' | 'B' | 'C';
  level?: number;
  children?: TreeNode[];
};

const OrgTreeViewer: React.FC<{ tree: TreeNode }> = ({ tree }) => {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragging = useRef(false);
  const last = useRef({ x: 0, y: 0 });
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<string[]>([]);
  const [matchIndex, setMatchIndex] = useState(0);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [pathIds, setPathIds] = useState<Set<string>>(new Set());

  const reset = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const zoom = (delta: number) => {
    setScale((s) => {
      const next = Math.min(2.5, Math.max(0.4, Number((s + delta).toFixed(2))));
      return next;
    });
  };

  const onMouseDown = (e: React.MouseEvent) => {
    dragging.current = true;
    last.current = { x: e.clientX, y: e.clientY };
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - last.current.x;
    const dy = e.clientY - last.current.y;
    last.current = { x: e.clientX, y: e.clientY };
    setOffset((o) => ({ x: o.x + dx, y: o.y + dy }));
  };

  const onMouseUp = () => {
    dragging.current = false;
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    zoom(e.deltaY > 0 ? -0.08 : 0.08);
  };

  const { parentMap, nodesWithChildren } = useMemo(() => {
    const parent = new Map<string, string | null>();
    const hasChildren = new Set<string>();
    const stack: Array<{ node: TreeNode; parentId: string | null }> = [{ node: tree, parentId: null }];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      parent.set(cur.node.id, cur.parentId);
      const children = cur.node.children || [];
      if (children.length > 0) hasChildren.add(cur.node.id);
      for (const c of children) stack.push({ node: c, parentId: cur.node.id });
    }
    return { parentMap: parent, nodesWithChildren: hasChildren };
  }, [tree]);

  const calcPath = (id: string) => {
    const path: string[] = [];
    let cur: string | null | undefined = id;
    let guard = 0;
    while (cur && guard < 2000) {
      guard += 1;
      path.push(cur);
      cur = parentMap.get(cur);
    }
    return path.reverse();
  };

  const expandPath = (path: string[]) => {
    setCollapsed((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set(prev);
      for (const id of path) next.delete(id);
      return next;
    });
  };

  useEffect(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      setMatches([]);
      setMatchIndex(0);
      setFocusId(null);
      setPathIds(new Set());
      return;
    }

    const result: string[] = [];
    const stack: TreeNode[] = [tree];
    while (stack.length > 0) {
      const n = stack.pop()!;
      const hay = `${n.phone || ''} ${n.username || ''} ${n.invite_code || ''} ${n.id}`.toLowerCase();
      if (hay.includes(q)) result.push(n.id);
      const children = n.children || [];
      for (const c of children) stack.push(c);
    }

    setMatches(result);
    setMatchIndex(0);
    if (result.length > 0) setFocusId(result[0]);
  }, [query, tree]);

  useEffect(() => {
    if (!focusId) return;
    const path = calcPath(focusId);
    expandPath(path);
    setPathIds(new Set(path));
  }, [focusId]);

  useEffect(() => {
    if (!focusId) return;
    const nodeEl = nodeRefs.current[focusId];
    const vp = viewportRef.current;
    if (!nodeEl || !vp) return;
    const nodeRect = nodeEl.getBoundingClientRect();
    const vpRect = vp.getBoundingClientRect();
    const nodeCenterX = nodeRect.left + nodeRect.width / 2;
    const nodeCenterY = nodeRect.top + nodeRect.height / 2;
    const vpCenterX = vpRect.left + vpRect.width / 2;
    const vpCenterY = vpRect.top + vpRect.height / 2;
    const dx = vpCenterX - nodeCenterX;
    const dy = vpCenterY - nodeCenterY;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    setOffset((o) => ({ x: o.x + dx / scale, y: o.y + dy / scale }));
  }, [focusId, scale]);

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const collapseAll = () => {
    setCollapsed(new Set(nodesWithChildren));
  };

  const expandAll = () => {
    setCollapsed(new Set());
  };

  const nextMatch = () => {
    if (matches.length === 0) return;
    const idx = (matchIndex + 1) % matches.length;
    setMatchIndex(idx);
    setFocusId(matches[idx]);
  };

  const prevMatch = () => {
    if (matches.length === 0) return;
    const idx = (matchIndex - 1 + matches.length) % matches.length;
    setMatchIndex(idx);
    setFocusId(matches[idx]);
  };

  const exportPng = async () => {
    const el = exportRef.current;
    if (!el) return;
    try {
      const dataUrl = await toPng(el, { cacheBust: true, backgroundColor: '#ffffff', pixelRatio: 2 });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `network_${Date.now()}.png`;
      a.click();
    } catch (e: any) {
      message.error(e?.message || '导出失败');
    }
  };

  const exportPdf = async () => {
    const el = exportRef.current;
    if (!el) return;
    try {
      const dataUrl = await toPng(el, { cacheBust: true, backgroundColor: '#ffffff', pixelRatio: 2 });
      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const ratio = Math.min(pageW / img.width, pageH / img.height);
      const w = img.width * ratio;
      const h = img.height * ratio;
      pdf.addImage(dataUrl, 'PNG', (pageW - w) / 2, (pageH - h) / 2, w, h);
      pdf.save(`network_${Date.now()}.pdf`);
    } catch (e: any) {
      message.error(e?.message || '导出失败');
    }
  };

  const treeHeight = useMemo(() => {
    const calc = (n: TreeNode): number => {
      if (!n.children || n.children.length === 0) return 1;
      return 1 + Math.max(...n.children.map(calc));
    };
    return calc(tree);
  }, [tree]);

  const NodeCard: React.FC<{ node: TreeNode; isRoot?: boolean; level?: number }> = ({ node, isRoot = false, level = 0 }) => {
    const children = node.children || [];
    const hasChildren = children.length > 0;
    const isCollapsed = collapsed.has(node.id);
    const positionColor = node.position === 'A' ? '#ff4d4f' : node.position === 'B' ? '#1890ff' : '#52c41a';
    const cardWidth = 180;
    const childGap = 60;
    const verticalGap = 50;
    const isOnPath = pathIds.has(node.id);
    const isFocused = focusId === node.id;

    return (
      <div key={node.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div
          ref={(el) => {
            nodeRefs.current[node.id] = el;
          }}
          style={{
            background: '#ffffff',
            border: `3px solid ${isFocused ? '#722ed1' : isOnPath ? '#52c41a' : node.status === 'activated' ? '#1890ff' : node.status === 'frozen' ? '#ff4d4f' : '#faad14'}`,
            borderRadius: 12,
            padding: '16px 20px',
            width: cardWidth,
            textAlign: 'center',
            boxShadow: isFocused ? '0 10px 28px rgba(114,46,209,0.25)' : isOnPath ? '0 8px 22px rgba(82,196,26,0.18)' : '0 4px 16px rgba(0,0,0,0.12)',
            position: 'relative',
            zIndex: 10,
          }}
        >
          {node.position && !isRoot && (
            <div
              style={{
                position: 'absolute',
                top: -10,
                right: -10,
                background: positionColor,
                color: 'white',
                width: 32,
                height: 32,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                fontWeight: 700,
                boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                zIndex: 20,
              }}
            >
              {node.position}
            </div>
          )}

          <div
            style={{
              fontWeight: 700,
              fontSize: 15,
              marginBottom: 4,
              color: '#1a1a1a',
              lineHeight: 1.3,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {node.username || node.phone || node.id}
          </div>

          <div style={{ fontSize: 12, color: '#8c8c8c', marginBottom: 10, fontFamily: 'monospace' }}>
            {node.phone || node.id}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Tag
              color={node.status === 'activated' ? 'success' : node.status === 'frozen' ? 'error' : 'warning'}
              style={{ fontSize: 11, padding: '2px 10px', borderRadius: 6, margin: 0 }}
            >
              {node.status === 'activated' ? '已激活' : node.status === 'frozen' ? '已冻结' : '未激活'}
            </Tag>
            {level > 0 && (
              <Tag color="default" style={{ fontSize: 11, padding: '2px 10px', borderRadius: 6, margin: 0 }}>
                第{level}层
              </Tag>
            )}
            {hasChildren && (
              <Button
                size="small"
                type="text"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCollapse(node.id);
                }}
                icon={isCollapsed ? <ArrowsAltOutlined /> : <ShrinkOutlined />}
              />
            )}
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div style={{ position: 'relative', marginTop: verticalGap }}>
            {(() => {
              const childCount = children.length;
              const totalWidth = childCount * cardWidth + (childCount - 1) * childGap;
              return (
                <>
                  <div
                    style={{
                      position: 'absolute',
                      top: -verticalGap,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      width: totalWidth,
                      height: verticalGap,
                      zIndex: 5,
                    }}
                  >
                    <svg style={{ width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }}>
                      {children.map((child, index) => {
                        const parentCenterX = totalWidth / 2;
                        const childCenterX = index * (cardWidth + childGap) + cardWidth / 2;
                        const strokeColor = child.position === 'A' ? '#ff4d4f' : child.position === 'B' ? '#1890ff' : '#52c41a';
                        return (
                          <g key={child.id}>
                            <path
                              d={`M ${parentCenterX} 0 L ${parentCenterX} ${verticalGap / 2} L ${childCenterX} ${verticalGap / 2} L ${childCenterX} ${verticalGap}`}
                              fill="none"
                              stroke={strokeColor}
                              strokeWidth="4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <circle cx={parentCenterX} cy={0} r="7" fill={node.status === 'activated' ? '#1890ff' : '#faad14'} stroke="white" strokeWidth="2" />
                            <circle cx={childCenterX} cy={verticalGap} r="7" fill={strokeColor} stroke="white" strokeWidth="2" />
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  <div style={{ display: 'flex', gap: childGap, justifyContent: 'center', position: 'relative' }}>
                    {children.map((child) => (
                      <NodeCard key={child.id} node={child} level={level + 1} />
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <Button icon={<MinusOutlined />} onClick={() => zoom(-0.1)} />
        <Button icon={<PlusOutlined />} onClick={() => zoom(0.1)} />
        <Button icon={<RedoOutlined />} onClick={reset} />
        <Button onClick={collapseAll}>全部折叠</Button>
        <Button onClick={expandAll}>全部展开</Button>
        <Button icon={<DownloadOutlined />} onClick={exportPng}>
          导出PNG
        </Button>
        <Button icon={<DownloadOutlined />} onClick={exportPdf}>
          导出PDF
        </Button>
        <span style={{ color: '#666' }}>{Math.round(scale * 100)}%</span>
        <span style={{ color: '#666' }}>深度≈{treeHeight - 1}</span>
      </Space>

      <Space style={{ marginBottom: 12 }} wrap>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索：手机号/用户名/邀请码/ID"
          style={{ width: 320 }}
          prefix={<SearchOutlined />}
          allowClear
        />
        <Button icon={<LeftOutlined />} onClick={prevMatch} disabled={matches.length === 0} />
        <Button icon={<RightOutlined />} onClick={nextMatch} disabled={matches.length === 0} />
        <span style={{ color: '#666' }}>{matches.length > 0 ? `${matchIndex + 1}/${matches.length}` : '0/0'}</span>
      </Space>

      <div
        style={{
          width: '100%',
          height: 640,
          border: '1px solid #f0f0f0',
          borderRadius: 12,
          background: '#fafafa',
          overflow: 'hidden',
          cursor: dragging.current ? 'grabbing' : 'grab',
          userSelect: 'none',
        }}
        ref={viewportRef}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onWheel={onWheel}
      >
        <div
          ref={exportRef}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transformOrigin: '0 0',
            padding: 24,
            width: 'max-content',
          }}
        >
          <NodeCard node={tree} isRoot level={0} />
        </div>
      </div>
      <div style={{ marginTop: 8, color: '#999', fontSize: 12 }}>按住拖拽平移；按住 Ctrl + 滚轮缩放</div>
    </div>
  );
};

export default OrgTreeViewer;
