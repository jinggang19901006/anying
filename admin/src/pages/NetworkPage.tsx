import React, { useEffect, useMemo, useState } from 'react';
import { Card, Typography, Select, Button, Space, Table, Tag, Input, message, Row, Col, Divider, Timeline, Tabs, Collapse } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { apiService } from '../services/api';
import type { User } from '../types';
import { useAuth } from '../contexts/AuthContext';
import OrgTreeViewer from '../components/OrgTreeViewer';
import ReassignUserModal from '../components/ReassignUserModal';

const { Title } = Typography;
const { Option } = Select;

type TreeNode = User & { level?: number; position?: 'A' | 'B' | 'C'; children?: TreeNode[] };

type LevelStat = {
  level: number;
  total: number;
  activated: number;
  unactivated: number;
  frozen: number;
  activation_rate: number;
};

const NetworkPage: React.FC = () => {
  const auth = useAuth();
  const [roots, setRoots] = useState<User[]>([]);
  const [rootId, setRootId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [users, setUsers] = useState<User[]>([]);
  const [tree, setTree] = useState<TreeNode | null>(null);
  const [levelStats, setLevelStats] = useState<LevelStat[]>([]);
  const [loading, setLoading] = useState(false);

  const [traceQuery, setTraceQuery] = useState('');
  const [traceLoading, setTraceLoading] = useState(false);
  const [traceUser, setTraceUser] = useState<User | null>(null);
  const [trace, setTrace] = useState<any[]>([]);
  const [placementLogs, setPlacementLogs] = useState<any[]>([]);
  const [reassignOpen, setReassignOpen] = useState(false);
  const [reassignUser, setReassignUser] = useState<User | null>(null);
  const [fullTreeLoading, setFullTreeLoading] = useState(false);
  const [fullTree, setFullTree] = useState<any>(null);
  const [fullDepth, setFullDepth] = useState<number>(7);

  const fetchRoots = async () => {
    const res = await apiService.getNetworkRoots();
    const list = (res.roots || []) as User[];
    setRoots(list);
    if (!rootId && list.length > 0) setRootId(list[0].id);
  };

  const fetchUsers = async () => {
    const res = await apiService.getUsers();
    setUsers(res.users || []);
  };

  const fetchTree = async (rid: string) => {
    const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000/api'}/users/${rid}/tree`);
    const data = await res.json();
    setTree(data.tree || null);
  };

  const fetchLayerStats = async (rid: string) => {
    const res = await apiService.getNetworkLayerStats(rid, statusFilter === 'all' ? undefined : statusFilter);
    setLevelStats(res.levels || []);
  };

  const refresh = async () => {
    if (!rootId) return;
    setLoading(true);
    try {
      await Promise.all([fetchUsers(), fetchTree(rootId), fetchLayerStats(rootId)]);
    } catch (e) {
      message.error('加载网体数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchRoots(), fetchUsers()])
      .catch(() => message.error('初始化失败'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!rootId) return;
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootId, statusFilter]);

  const layerTableData = useMemo(() => {
    return levelStats.map((s) => ({ ...s, key: String(s.level) }));
  }, [levelStats]);

  const layerColumns: ColumnsType<any> = [
    { title: '层级', dataIndex: 'level', key: 'level', width: 80, render: (v) => `第${v}层` },
    { title: '总人数', dataIndex: 'total', key: 'total', width: 100 },
    { title: '已激活', dataIndex: 'activated', key: 'activated', width: 100 },
    { title: '未激活', dataIndex: 'unactivated', key: 'unactivated', width: 100 },
    { title: '已冻结', dataIndex: 'frozen', key: 'frozen', width: 100 },
    { title: '激活率', dataIndex: 'activation_rate', key: 'activation_rate', render: (v) => `${v}%` },
  ];

  const flattenTree = useMemo(() => {
    if (!tree) return [];
    const rows: any[] = [];
    const queue: Array<{ node: TreeNode; parentId: string | null; parentPhone: string | null; parentName: string | null; position?: 'A' | 'B' | 'C' }> = [
      { node: tree, parentId: null, parentPhone: null, parentName: null, position: undefined },
    ];
    while (queue.length > 0) {
      const item = queue.shift()!;
      const n = item.node;
      rows.push({
        key: n.id,
        id: n.id,
        level: n.level ?? 0,
        position: item.position,
        phone: n.phone,
        username: n.username,
        status: n.status,
        parentId: item.parentId,
        parentPhone: item.parentPhone,
        parentName: item.parentName,
      });
      if (n.children && n.children.length > 0) {
        for (const c of n.children) {
          queue.push({
            node: c,
            parentId: n.id,
            parentPhone: n.phone,
            parentName: n.username || null,
            position: c.position,
          });
        }
      }
    }
    return rows;
  }, [tree]);

  const memberColumns: ColumnsType<any> = [
    { title: '层级', dataIndex: 'level', key: 'level', width: 90, render: (v) => `第${v}层` },
    {
      title: '点位',
      dataIndex: 'position',
      key: 'position',
      width: 80,
      render: (v) => {
        if (!v) return '-';
        const color = v === 'A' ? 'red' : v === 'B' ? 'blue' : 'green';
        return <Tag color={color}>{v}</Tag>;
      },
    },
    { title: '手机号', dataIndex: 'phone', key: 'phone', width: 140 },
    { title: '用户名', dataIndex: 'username', key: 'username', width: 120, render: (v) => v || '-' },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (v) => {
        const map: any = { activated: { color: 'green', text: '已激活' }, unactivated: { color: 'orange', text: '未激活' }, frozen: { color: 'red', text: '已冻结' } };
        const info = map[v] || { color: 'default', text: v };
        return <Tag color={info.color}>{info.text}</Tag>;
      },
    },
    {
      title: '上级(放置)',
      key: 'parent',
      render: (_, r) => {
        const label = r.parentName || r.parentPhone || r.parentId;
        return label || '-';
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_, r) => (
        <Button
          type="link"
          onClick={() => {
            const u = users.find((x) => x.id === r.id) || null;
            setReassignUser(u);
            setReassignOpen(true);
          }}
        >
          调整上下级
        </Button>
      ),
    },
  ];

  const handleTraceSearch = async (q: string) => {
    const query = q.trim();
    if (!query) return;
    const found =
      users.find((u) => u.phone === query) ||
      users.find((u) => u.invite_code === query) ||
      users.find((u) => u.id === query) ||
      users.find((u) => u.phone.includes(query)) ||
      users.find((u) => (u.username || '').includes(query)) ||
      null;

    if (!found) {
      message.error('未找到用户');
      return;
    }

    setTraceUser(found);
    setTraceLoading(true);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      const [traceRes, logsRes] = await Promise.all([
        fetch(`${base}/users/${found.id}/placement-trace`).then((r) => r.json()),
        apiService.getPlacementLogs(found.id),
      ]);
      setTrace(traceRes.trace || []);
      setPlacementLogs(logsRes.logs || []);
    } catch (e) {
      message.error('查询滑落轨迹失败');
    } finally {
      setTraceLoading(false);
    }
  };

  const logsColumns: ColumnsType<any> = [
    { title: '时间', dataIndex: 'created_at', key: 'created_at', width: 180 },
    { title: '上级(邀请码)', dataIndex: 'inviter_id', key: 'inviter_id', width: 220, ellipsis: true },
    { title: '放置父节点', dataIndex: 'placement_parent_id', key: 'placement_parent_id', width: 220, ellipsis: true },
    { title: '点位', dataIndex: 'placement_position', key: 'placement_position', width: 80 },
  ];

  const allRootsTrees = useMemo(() => {
    const selected = roots.slice(0, 10);
    return selected.map((r) => ({ id: r.id, label: `${r.username || r.phone} (${r.phone})` }));
  }, [roots]);

  const loadFullTree = async () => {
    setFullTreeLoading(true);
    try {
      const res = await apiService.getNetworkFullTree(fullDepth);
      setFullTree(res.tree || null);
    } catch (e) {
      message.error('加载全网大图失败');
    } finally {
      setFullTreeLoading(false);
    }
  };

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>
        公排网体管理
      </Title>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <div>
            <div style={{ fontSize: 12, color: '#666', marginBottom: 6 }}>根节点</div>
            <Select value={rootId} style={{ width: 260 }} onChange={setRootId} loading={loading}>
              {roots.map((r) => (
                <Option key={r.id} value={r.id}>
                  {r.username || r.phone} ({r.phone})
                </Option>
              ))}
            </Select>
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#666', marginBottom: 6 }}>状态筛选</div>
            <Select value={statusFilter} style={{ width: 160 }} onChange={setStatusFilter}>
              <Option value="all">全部</Option>
              <Option value="activated">已激活</Option>
              <Option value="unactivated">未激活</Option>
              <Option value="frozen">已冻结</Option>
            </Select>
          </div>
          <div style={{ paddingTop: 18 }}>
            <Button
              onClick={() => {
                const id = auth.user?.id;
                if (id) setRootId(id);
              }}
            >
              查看我的下属
            </Button>
          </div>
          <div style={{ paddingTop: 18 }}>
            <Button onClick={refresh}>刷新</Button>
          </div>
        </Space>
      </Card>

      <Tabs
        items={[
          {
            key: 'graph',
            label: '关系图',
            children: (
              <div>
                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={12}>
                    <Card title="当前根节点关系图（拖拽/缩放）">
                      {tree ? <OrgTreeViewer tree={tree as any} /> : <div style={{ color: '#999' }}>暂无数据</div>}
                    </Card>
                  </Col>
                  <Col xs={24} lg={12}>
                    <Card
                      title="全网关系图"
                      extra={
                        <Space>
                          <Select value={fullDepth} style={{ width: 110 }} onChange={(v) => setFullDepth(v)}>
                            <Option value={3}>深度3</Option>
                            <Option value={5}>深度5</Option>
                            <Option value={7}>深度7</Option>
                            <Option value={10}>深度10</Option>
                          </Select>
                          <Button loading={fullTreeLoading} onClick={loadFullTree}>
                            加载全网大图
                          </Button>
                        </Space>
                      }
                    >
                      <Tabs
                        items={[
                          {
                            key: 'split',
                            label: '按根节点拆分',
                            children: (
                              <div>
                                <Collapse
                                  items={allRootsTrees.map((r) => ({
                                    key: r.id,
                                    label: r.label,
                                    children: <RootTreePanel rootId={r.id} />,
                                  }))}
                                />
                                <div style={{ marginTop: 8, color: '#999', fontSize: 12 }}>默认仅展示前 10 个根节点，避免页面过重</div>
                              </div>
                            ),
                          },
                          {
                            key: 'full',
                            label: '全网大图',
                            children: fullTree ? <OrgTreeViewer tree={fullTree} /> : <div style={{ color: '#999' }}>请先点击“加载全网大图”</div>,
                          },
                        ]}
                      />
                    </Card>
                  </Col>
                </Row>
              </div>
            ),
          },
          {
            key: 'stats',
            label: '层级统计',
            children: (
              <Row gutter={[16, 16]}>
                <Col xs={24}>
                  <Card title="层级统计（0-7层）">
                    <Table columns={layerColumns} dataSource={layerTableData} pagination={false} size="small" loading={loading} />
                  </Card>
                </Col>
              </Row>
            ),
          },
          {
            key: 'members',
            label: '成员列表',
            children: (
              <Card title="网体成员（树展开后的列表）">
                <Table
                  columns={memberColumns}
                  dataSource={flattenTree.filter((r) => (statusFilter === 'all' ? true : r.status === statusFilter))}
                  loading={loading}
                  pagination={{ pageSize: 20 }}
                  size="middle"
                />
              </Card>
            ),
          },
          {
            key: 'trace',
            label: '滑落轨迹',
            children: (
              <Row gutter={[16, 16]}>
                <Col xs={24} lg={12}>
                  <Card title="滑落轨迹查询">
                    <Space orientation="vertical" style={{ width: '100%' }} size={12}>
                      <Input.Search
                        placeholder="输入手机号 / 邀请码 / 用户ID"
                        value={traceQuery}
                        onChange={(e) => setTraceQuery(e.target.value)}
                        onSearch={handleTraceSearch}
                        loading={traceLoading}
                        enterButton="查询"
                      />
                      {traceUser && (
                        <div style={{ color: '#666' }}>
                          当前用户：{traceUser.username || traceUser.phone}（{traceUser.phone}）
                        </div>
                      )}
                      {trace.length > 0 && (
                        <>
                          <Divider style={{ margin: '8px 0' }} />
                          <Timeline
                            items={trace.map((t: any) => ({
                              color: t.status === 'activated' ? 'green' : t.status === 'frozen' ? 'red' : 'blue',
                              children: (
                                <div>
                                  <div style={{ fontWeight: 600 }}>{t.username || t.phone}</div>
                                  <div style={{ color: '#666', fontSize: 12 }}>
                                    {t.phone}  {t.placement_position ? `${t.placement_position}位` : ''}  {t.status}
                                  </div>
                                </div>
                              ),
                            }))}
                          />
                        </>
                      )}
                    </Space>
                  </Card>
                </Col>
                <Col xs={24} lg={12}>
                  <Card title="放置日志">
                    <Table
                      columns={logsColumns}
                      dataSource={(placementLogs || []).map((l: any, idx: number) => ({ ...l, key: l.id || String(idx) }))}
                      loading={traceLoading}
                      pagination={{ pageSize: 10 }}
                      size="small"
                    />
                  </Card>
                </Col>
              </Row>
            ),
          },
        ]}
      />

      <ReassignUserModal
        open={reassignOpen}
        onClose={() => setReassignOpen(false)}
        onSuccess={() => refresh()}
        users={users}
        user={reassignUser}
      />
    </div>
  );
};

export default NetworkPage;

const RootTreePanel: React.FC<{ rootId: string }> = ({ rootId }) => {
  const [loading, setLoading] = useState(false);
  const [tree, setTree] = useState<any>(null);

  const fetchTree = async () => {
    setLoading(true);
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      const res = await fetch(`${base}/users/${rootId}/tree`);
      const data = await res.json();
      setTree(data.tree || null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTree();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootId]);

  if (loading) return <div style={{ color: '#999' }}>加载中...</div>;
  if (!tree) return <div style={{ color: '#999' }}>暂无数据</div>;
  return <OrgTreeViewer tree={tree} />;
};
