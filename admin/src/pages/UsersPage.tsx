import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Input,
  Card,
  Typography,
  Modal,
  message,
  Select,
  Tabs,
  Form,
  Upload,
} from 'antd';
import { SearchOutlined, EditOutlined, UserOutlined, DeleteOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { UploadFile } from 'antd/es/upload/interface';
import type { User } from '../types';
import { apiService } from '../services/api';
import ReassignUserModal from '../components/ReassignUserModal';
import OrgTreeViewer from '../components/OrgTreeViewer';

const { Title } = Typography;
const { Option } = Select;

interface TreeNode extends User {
  position?: string;
  level?: number;
  children?: TreeNode[];
}

const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'tree'>('list');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [treeData, setTreeData] = useState<TreeNode | null>(null);
  const [selectedRootUser, setSelectedRootUser] = useState<string>('');
  const [reassignOpen, setReassignOpen] = useState(false);
  const [reassignUser, setReassignUser] = useState<User | null>(null);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [createUserSubmitting, setCreateUserSubmitting] = useState(false);
  const [createForm] = Form.useForm();
  const [pointsModalOpen, setPointsModalOpen] = useState(false);
  const [pointsUser, setPointsUser] = useState<User | null>(null);
  const [pointsSubmitting, setPointsSubmitting] = useState(false);
  const [pointsForm] = Form.useForm();
  const [wechatFileList, setWechatFileList] = useState<UploadFile[]>([]);
  const [alipayFileList, setAlipayFileList] = useState<UploadFile[]>([]);
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
  const fileHost = apiBase.replace(/\/api\/?$/, '');

  const toFileItem = (url: string, uid: string): UploadFile => {
    const displayUrl = url.startsWith('http://') || url.startsWith('https://') ? url : `${fileHost}${url}`;
    return { uid, name: uid, status: 'done', url: displayUrl, thumbUrl: displayUrl };
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    if (users.length > 0 && !selectedRootUser) {
      const admin = users.find(u => u.role === 'admin');
      if (admin) {
        setSelectedRootUser(admin.id);
      }
    }
  }, [users, selectedRootUser]);

  useEffect(() => {
    if (selectedRootUser) {
      fetchTreeData(selectedRootUser);
    }
  }, [selectedRootUser]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await apiService.getUsers();
      setUsers(response.users || []);
    } catch (error) {
      message.error('获取用户列表失败');
    } finally {
      setLoading(false);
    }
  };

  const refreshAll = async () => {
    await fetchUsers();
    if (viewMode === 'tree' && selectedRootUser) {
      await fetchTreeData(selectedRootUser);
    }
  };

  const openCreateUser = () => {
    createForm.resetFields();
    createForm.setFieldsValue({ role: 'user', status: 'unactivated' });
    setCreateUserOpen(true);
  };

  const submitCreateUser = async () => {
    try {
      const values = await createForm.validateFields();
      setCreateUserSubmitting(true);
      const res: any = await apiService.createUser({
        phone: String(values.phone).trim(),
        username: values.username ? String(values.username).trim() : null,
        password: String(values.password),
        role: values.role,
        status: values.status,
        invite_code: values.invite_code ? String(values.invite_code).trim() : null,
      });
      if (!res.success) return message.error(res.message || res.error || '创建失败');
      message.success('创建成功');
      setCreateUserOpen(false);
      refreshAll();
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(e?.response?.data?.error || e?.message || '创建失败');
    } finally {
      setCreateUserSubmitting(false);
    }
  };

  const fetchTreeData = async (userId: string) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000/api'}/users/${userId}/tree`);
      const data = await response.json();
      if (data.tree) {
        setTreeData(data.tree);
      }
    } catch (error) {
      console.error('获取树状数据失败:', error);
    }
  };

  const OrgTreeNode = ({ node, isRoot = false, level = 0 }: { node: TreeNode; isRoot?: boolean; level?: number }) => {
    const hasChildren = node.children && node.children.length > 0;
    
    const positionColor = node.position === 'A' ? '#ff4d4f' : node.position === 'B' ? '#1890ff' : '#52c41a';
    
    const cardWidth = 180;
    const childGap = 60;
    const verticalGap = 50;
    
    return (
      <div key={node.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div
          style={{
            background: '#ffffff',
            border: `3px solid ${node.status === 'activated' ? '#1890ff' : '#faad14'}`,
            borderRadius: 12,
            padding: '16px 20px',
            width: cardWidth,
            textAlign: 'center',
            boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
            position: 'relative',
            zIndex: 10,
          }}
        >
          {node.position && !isRoot && (
            <div style={{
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
            }}>
              {node.position}
            </div>
          )}
          
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 12,
          }}>
            <div style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: node.status === 'activated' 
                ? 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)' 
                : 'linear-gradient(135deg, #faad14 0%, #d48806 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              border: '3px solid white',
            }}>
              <UserOutlined style={{ fontSize: 28, color: 'white' }} />
            </div>
          </div>
          
          <div style={{ 
            fontWeight: 700, 
            fontSize: 15, 
            marginBottom: 4,
            color: '#1a1a1a',
            lineHeight: 1.3,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}>
            {node.username || node.phone}
          </div>
          
          <div style={{ 
            fontSize: 12, 
            color: '#8c8c8c',
            marginBottom: 10,
            fontFamily: 'monospace',
          }}>
            {node.phone}
          </div>
          
          <div style={{ 
            display: 'flex', 
            justifyContent: 'center', 
            gap: 6, 
            flexWrap: 'wrap',
          }}>
            <Tag 
              color={node.status === 'activated' ? 'success' : 'warning'} 
              style={{ 
                fontSize: 11,
                padding: '2px 10px',
                borderRadius: 6,
                margin: 0,
              }}
            >
              {node.status === 'activated' ? '已激活' : '未激活'}
            </Tag>
            {level > 0 && (
              <Tag 
                color="default" 
                style={{ 
                  fontSize: 11,
                  padding: '2px 10px',
                  borderRadius: 6,
                  margin: 0,
                }}
              >
                第{level}层
              </Tag>
            )}
          </div>
        </div>
        
        {hasChildren && (
          <div style={{ position: 'relative', marginTop: verticalGap }}>
            {(() => {
              const childCount = node.children!.length;
              const totalWidth = childCount * cardWidth + (childCount - 1) * childGap;
              
              return (
                <>
                  <div style={{
                    position: 'absolute',
                    top: -verticalGap,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: totalWidth,
                    height: verticalGap,
                    zIndex: 5,
                  }}>
                    <svg 
                      style={{
                        width: '100%',
                        height: '100%',
                        overflow: 'visible',
                        pointerEvents: 'none',
                      }}
                    >
                      {node.children!.map((child, index) => {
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
                  
                  <div style={{ 
                    display: 'flex', 
                    gap: childGap,
                    justifyContent: 'center',
                    position: 'relative',
                  }}>
                    {node.children!.map((child) => (
                      <OrgTreeNode key={child.id} node={child} level={level + 1} />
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

  const getStatusTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      activated: { color: 'green', text: '已激活' },
      unactivated: { color: 'orange', text: '未激活' },
      frozen: { color: 'red', text: '已冻结' },
    };
    const info = statusMap[status] || { color: 'default', text: status };
    return <Tag color={info.color}>{info.text}</Tag>;
  };

  const getPositionLabel = (user: User) => {
    const pos = user.placement_position;
    if (!pos) return '-';
    const color = pos === 'A' ? 'red' : pos === 'B' ? 'blue' : 'green';
    return <Tag color={color}>{pos}位</Tag>;
  };

  const handleEdit = (user: User) => {
    setEditingUser({ ...user });
    setNewPassword('');
    setConfirmPassword('');
    setWechatFileList(user.wechat_qr ? [toFileItem(String(user.wechat_qr), 'wechat_qr')] : []);
    setAlipayFileList(user.alipay_qr ? [toFileItem(String(user.alipay_qr), 'alipay_qr')] : []);
    setEditModalVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!editingUser) return;

    try {
      await apiService.updateUser(editingUser.id, {
        status: editingUser.status,
        level: editingUser.level,
      });
      await apiService.updateUserPaymentCodes(editingUser.id, {
        wechat_qr: editingUser.wechat_qr ? String(editingUser.wechat_qr) : null,
        alipay_qr: editingUser.alipay_qr ? String(editingUser.alipay_qr) : null,
      });
      if (newPassword.trim()) {
        if (newPassword.trim().length < 6) {
          return message.error('新密码至少6位');
        }
        if (newPassword.trim() != confirmPassword.trim()) {
          return message.error('两次输入密码不一致');
        }
        await apiService.adminResetUserPassword(editingUser.id, newPassword.trim());
      }
      message.success('更新成功');
      setEditModalVisible(false);
      refreshAll();
    } catch (error: any) {
      message.error(error?.response?.data?.error || error?.response?.data?.message || error?.message || '更新失败');
    }
  };

  const handleDeleteUser = (user: User) => {
    Modal.confirm({
      title: '确认删除用户',
      content: `确认删除用户 ${user.username || user.phone}？删除后不可恢复`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await apiService.adminDeleteUser(user.id);
          message.success('删除成功');
          refreshAll();
        } catch (error: any) {
          message.error(error?.response?.data?.error || '删除失败');
        }
      },
    });
  };

  const openPointsModal = (user: User) => {
    setPointsUser(user);
    pointsForm.resetFields();
    pointsForm.setFieldsValue({
      points_balance: Number(user.points_balance || 0),
    });
    setPointsModalOpen(true);
  };

  const submitPoints = async () => {
    if (!pointsUser) return;
    try {
      const values = await pointsForm.validateFields();
      setPointsSubmitting(true);
      await apiService.adminUpdateUserPoints(pointsUser.id, Number(values.points_balance));
      message.success('积分已更新');
      setPointsModalOpen(false);
      setPointsUser(null);
      refreshAll();
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(e?.response?.data?.error || e?.response?.data?.message || e?.message || '更新失败');
    } finally {
      setPointsSubmitting(false);
    }
  };

  const columns: ColumnsType<User> = [
    {
      title: '手机号',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: '用户名',
      dataIndex: 'username',
      key: 'username',
      render: (username) => username || '-',
    },
    {
      title: '邀请码',
      dataIndex: 'invite_code',
      key: 'invite_code',
    },
    {
      title: '点位',
      key: 'position',
      render: (_, record) => getPositionLabel(record),
    },
    {
      title: '推荐人(邀请)',
      key: 'inviter',
      render: (_, record) => {
        const inviter = users.find(u => u.id === record.inviter_id);
        return inviter ? (inviter.username || inviter.phone) : '-';
      },
    },
    {
      title: '放置上级(公排)',
      key: 'placement_parent',
      render: (_, record) => {
        const parent = users.find(u => u.id === record.placement_parent_id);
        return parent ? (parent.username || parent.phone) : '-';
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => getStatusTag(status),
    },
    {
      title: '等级',
      dataIndex: 'level',
      key: 'level',
      render: (level, record) => {
        const lv = Number.isFinite(Number(level)) ? Number(level) : 0;
        if (record.status !== 'activated') return <Tag color="default">未激活</Tag>;
        return <Tag color="purple">V{lv > 0 ? lv : 1}</Tag>;
      },
    },
    {
      title: '直推人数',
      dataIndex: 'direct_referrals',
      key: 'direct_referrals',
      render: (v) => (Number.isFinite(Number(v)) ? Number(v) : 0),
    },
    {
      title: '升级资格',
      dataIndex: 'upgrade_eligible',
      key: 'upgrade_eligible',
      render: (v) => (v ? <Tag color="green">满足</Tag> : <Tag color="default">不足</Tag>),
    },
    {
      title: '积分余额',
      dataIndex: 'points_balance',
      key: 'points_balance',
      render: (points) => `${points}`,
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            onClick={() => {
              setReassignUser(record);
              setReassignOpen(true);
            }}
          >
            调整上下级
          </Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Button type="link" size="small" onClick={() => openPointsModal(record)}>
            调整积分
          </Button>
          {record.role !== 'admin' && (
            <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => handleDeleteUser(record)}>
              删除
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const filteredUsers = users.filter(
    (user) =>
      user.phone.includes(searchText) ||
      user.invite_code?.toLowerCase().includes(searchText.toLowerCase()) ||
      (user.username && user.username.toLowerCase().includes(searchText.toLowerCase()))
  );

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        用户管理
      </Title>

      <Card>
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <Input
              placeholder="搜索手机号、用户名或邀请码"
              prefix={<SearchOutlined />}
              style={{ width: 300 }}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
            {viewMode === 'tree' && (
              <Select
                placeholder="选择根用户"
                style={{ width: 200 }}
                value={selectedRootUser}
                onChange={setSelectedRootUser}
              >
                {users.map(user => (
                  <Option key={user.id} value={user.id}>
                    {user.username || user.phone}
                  </Option>
                ))}
              </Select>
            )}
          </div>
          <Space>
            <Tabs
              activeKey={viewMode}
              onChange={(key) => setViewMode(key as 'list' | 'tree')}
              items={[
                { key: 'list', label: '列表视图' },
                { key: 'tree', label: '树形视图' },
              ]}
            />
            <Button type="primary" onClick={openCreateUser}>
              新增用户
            </Button>
            <Button onClick={refreshAll}>刷新</Button>
          </Space>
        </div>

        {viewMode === 'list' ? (
          <Table
            columns={columns}
            dataSource={filteredUsers}
            rowKey="id"
            loading={loading}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showTotal: (total) => `共 ${total} 条`,
            }}
          />
        ) : (
          <div style={{ padding: 24, minHeight: 500, overflow: 'auto' }}>
            {treeData ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '40px 20px' }}>
                <OrgTreeViewer tree={treeData as any} />
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
                <UserOutlined style={{ fontSize: 48, marginBottom: 16 }} />
                <p>选择根用户查看团队树</p>
              </div>
            )}
          </div>
        )}
      </Card>

      <Modal
        title="编辑用户"
        open={editModalVisible}
        onOk={handleSaveEdit}
        onCancel={() => setEditModalVisible(false)}
        width={600}
      >
        {editingUser && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>手机号</label>
              <Input value={editingUser.phone} disabled />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>状态</label>
              <Select
                value={editingUser.status}
                onChange={(value) => setEditingUser({ ...editingUser, status: value })}
                style={{ width: '100%' }}
              >
                <Option value="unactivated">未激活</Option>
                <Option value="activated">已激活</Option>
                <Option value="frozen">已冻结</Option>
              </Select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>等级</label>
              <Select
                value={Number.isFinite(Number(editingUser.level)) ? Number(editingUser.level) : (editingUser.status === 'activated' ? 1 : 0)}
                onChange={(value) => setEditingUser({ ...editingUser, level: value })}
                style={{ width: '100%' }}
                disabled={editingUser.status !== 'activated'}
              >
                <Option value={0}>未激活(0)</Option>
                <Option value={1}>V1</Option>
                <Option value={2}>V2</Option>
                <Option value={3}>V3</Option>
                <Option value={4}>V4</Option>
                <Option value={5}>V5</Option>
                <Option value={6}>V6</Option>
                <Option value={7}>V7</Option>
              </Select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>微信收款码</label>
              <Upload
                listType="picture-card"
                fileList={wechatFileList}
                maxCount={1}
                customRequest={async (options) => {
                  try {
                    const res = await apiService.uploadFile(options.file as File, 'payment_codes');
                    const url = res.url;
                    setWechatFileList([toFileItem(url, String(Date.now()))]);
                    setEditingUser({ ...editingUser, wechat_qr: url });
                    options.onSuccess?.({ url }, options.file as File);
                  } catch (e: any) {
                    message.error(e?.response?.data?.error || e?.response?.data?.message || '上传失败');
                    options.onError?.(e);
                  }
                }}
                onRemove={() => {
                  setWechatFileList([]);
                  setEditingUser({ ...editingUser, wechat_qr: undefined });
                  return true;
                }}
              >
                上传
              </Upload>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>支付宝收款码</label>
              <Upload
                listType="picture-card"
                fileList={alipayFileList}
                maxCount={1}
                customRequest={async (options) => {
                  try {
                    const res = await apiService.uploadFile(options.file as File, 'payment_codes');
                    const url = res.url;
                    setAlipayFileList([toFileItem(url, String(Date.now()))]);
                    setEditingUser({ ...editingUser, alipay_qr: url });
                    options.onSuccess?.({ url }, options.file as File);
                  } catch (e: any) {
                    message.error(e?.response?.data?.error || e?.response?.data?.message || '上传失败');
                    options.onError?.(e);
                  }
                }}
                onRemove={() => {
                  setAlipayFileList([]);
                  setEditingUser({ ...editingUser, alipay_qr: undefined });
                  return true;
                }}
              >
                上传
              </Upload>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>新密码</label>
              <Input.Password value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="至少6位，不填则不修改" />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>确认新密码</label>
              <Input.Password value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="再次输入新密码" />
            </div>
          </div>
        )}
      </Modal>

      <ReassignUserModal
        open={reassignOpen}
        onClose={() => setReassignOpen(false)}
        onSuccess={() => refreshAll()}
        users={users}
        user={reassignUser}
      />

      <Modal
        title="调整积分"
        open={pointsModalOpen}
        onCancel={() => setPointsModalOpen(false)}
        onOk={submitPoints}
        confirmLoading={pointsSubmitting}
        width={480}
      >
        <Form form={pointsForm} layout="vertical">
          <Form.Item
            name="points_balance"
            label="积分余额"
            rules={[{ required: true, message: '请输入积分余额' }]}
          >
            <Input type="number" min={0} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="新增用户"
        open={createUserOpen}
        onCancel={() => setCreateUserOpen(false)}
        onOk={submitCreateUser}
        confirmLoading={createUserSubmitting}
        width={560}
      >
        <Form form={createForm} layout="vertical">
          <Form.Item name="phone" label="手机号" rules={[{ required: true, message: '请输入手机号' }]}>
            <Input placeholder="11位手机号" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password placeholder="请输入密码" />
          </Form.Item>
          <Form.Item name="username" label="用户名">
            <Input placeholder="可选" />
          </Form.Item>
          <Form.Item name="invite_code" label="绑定邀请码">
            <Input placeholder="可选，绑定到已激活上级" />
          </Form.Item>
          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="role" label="角色" style={{ marginBottom: 0, flex: 1 }}>
              <Select>
                <Option value="user">用户</Option>
                <Option value="admin">管理员</Option>
              </Select>
            </Form.Item>
            <Form.Item name="status" label="状态" style={{ marginBottom: 0, flex: 1 }}>
              <Select>
                <Option value="unactivated">未激活</Option>
                <Option value="activated">已激活</Option>
                <Option value="frozen">已冻结</Option>
              </Select>
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  );
};

export default UsersPage;
