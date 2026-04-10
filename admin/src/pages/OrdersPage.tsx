import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Card,
  Typography,
  Modal,
  Select,
  message,
  Image,
  Input,
  Popconfirm,
  Tabs,
} from 'antd';
import { EyeOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { Order } from '../types';
import { apiService } from '../services/api';

const { Title } = Typography;
const { Option } = Select;
const { TextArea } = Input;

const OrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [auditModalVisible, setAuditModalVisible] = useState(false);
  const [shippingModalVisible, setShippingModalVisible] = useState(false);
  const [orderRejectReason, setOrderRejectReason] = useState('');
  const [trackingInfo, setTrackingInfo] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterProductType, setFilterProductType] = useState<string>('all');

  const [withdrawalsLoading, setWithdrawalsLoading] = useState(false);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [withdrawalStatusFilter, setWithdrawalStatusFilter] = useState<string>('pending');
  const [withdrawRejectModalVisible, setWithdrawRejectModalVisible] = useState(false);
  const [withdrawRejectReason, setWithdrawRejectReason] = useState('');
  const [rejectingWithdrawalId, setRejectingWithdrawalId] = useState<string>('');

  useEffect(() => {
    fetchOrders();
  }, [filterStatus, filterProductType]);

  useEffect(() => {
    fetchWithdrawals();
  }, [withdrawalStatusFilter]);

  const resolveAssetUrl = (url?: string) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    const host = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace('/api', '');
    return `${host}${url}`;
  };

  const formatTime = (raw?: string) => {
    if (!raw) return '-';
    const s = raw.trim();
    if (!s) return '-';
    const iso = s.includes('T') ? s : s.replace(' ', 'T');
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return raw;
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}`;
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filterStatus !== 'all') params.status = filterStatus;
      if (filterProductType !== 'all') params.product_type = filterProductType;
      const response = await apiService.getOrders(params);
      setOrders(response.orders || []);
    } catch (error) {
      message.error('获取订单列表失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchWithdrawals = async () => {
    setWithdrawalsLoading(true);
    try {
      const data = await apiService.getWithdrawals(withdrawalStatusFilter === 'all' ? undefined : withdrawalStatusFilter);
      setWithdrawals(data.withdrawals || []);
    } catch (error) {
      message.error('获取提现申请失败');
    } finally {
      setWithdrawalsLoading(false);
    }
  };

  const getStatusTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      pending: { color: 'orange', text: '待审核' },
      paid: { color: 'blue', text: '已支付' },
      shipped: { color: 'cyan', text: '已发货' },
      completed: { color: 'green', text: '已完成' },
      cancelled: { color: 'red', text: '已驳回' },
    };
    const info = statusMap[status] || { color: 'default', text: status };
    return <Tag color={info.color}>{info.text}</Tag>;
  };

  const getWithdrawalStatusTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      pending: { color: 'orange', text: '待审核' },
      approved: { color: 'green', text: '已通过' },
      rejected: { color: 'red', text: '已驳回' },
      completed: { color: 'blue', text: '已完成' },
    };
    const info = statusMap[status] || { color: 'default', text: status };
    return <Tag color={info.color}>{info.text}</Tag>;
  };

  const handleViewDetail = (order: Order) => {
    setSelectedOrder(order);
    setDetailModalVisible(true);
  };

  const handleUpdateStatus = async (orderId: string, data: Partial<Pick<Order, 'status' | 'transfer_proof' | 'tracking_info' | 'reject_reason'>>) => {
    try {
      await apiService.updateOrderStatus(orderId, data);
      message.success('状态更新成功');
      fetchOrders();
    } catch (error) {
      message.error('状态更新失败');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await apiService.deleteOrder(orderId);
      message.success('删除成功');
      fetchOrders();
    } catch (error) {
      message.error('删除失败');
    }
  };

  const openAuditModal = (order: Order) => {
    setSelectedOrder(order);
    setOrderRejectReason('');
    setAuditModalVisible(true);
  };

  const openShippingModal = (order: Order) => {
    setSelectedOrder(order);
    setTrackingInfo(order.tracking_info || '');
    setShippingModalVisible(true);
  };

  const handleApprove = async () => {
    if (!selectedOrder) return;
    await handleUpdateStatus(selectedOrder.id, { status: 'paid', transfer_proof: selectedOrder.transfer_proof });
    setAuditModalVisible(false);
  };

  const handleReject = async () => {
    if (!selectedOrder) return;
    if (!orderRejectReason.trim()) {
      message.error('请填写驳回原因');
      return;
    }
    await handleUpdateStatus(selectedOrder.id, { status: 'cancelled', reject_reason: orderRejectReason.trim() });
    setAuditModalVisible(false);
  };

  const handleShip = async () => {
    if (!selectedOrder) return;
    if (!trackingInfo.trim()) {
      message.error('请填写物流信息');
      return;
    }
    await handleUpdateStatus(selectedOrder.id, { status: 'shipped', tracking_info: trackingInfo.trim() });
    setShippingModalVisible(false);
  };

  const columns: ColumnsType<Order> = [
    {
      title: '订单号',
      dataIndex: 'order_no',
      key: 'order_no',
      render: (_, record) => record.order_no || record.id,
    },
    {
      title: '用户',
      dataIndex: ['user', 'phone'],
      key: 'user',
    },
    {
      title: '商品',
      dataIndex: ['product', 'name'],
      key: 'product',
    },
    {
      title: '总金额',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount) => `¥${amount}`,
    },
    {
      title: '类型',
      key: 'kind',
      render: (_, record) => {
        const t = record.product?.type;
        if (t === 'activation') {
          const fromLv = Number.isFinite(Number(record.from_level)) ? Number(record.from_level) : null;
          const toLv = Number.isFinite(Number(record.to_level)) ? Number(record.to_level) : null;
          if (fromLv && toLv && toLv > fromLv) return <Tag color="purple">升级 V{fromLv}→V{toLv}</Tag>;
          return <Tag color="red">激活</Tag>;
        }
        return <Tag color="gold">通用</Tag>;
      },
    },
    {
      title: '收款方',
      key: 'payee',
      render: (_, record) => {
        const type = record.payee_type;
        if (!type) return '-';
        const map: Record<string, string> = { inviter: '推荐人', level_match: '等级节点', default: '默认收款人' };
        return map[type] || type;
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => getStatusTag(status),
    },
    {
      title: '下单时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 170,
      render: (t) => formatTime(t),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleViewDetail(record)}>
            详情
          </Button>
          {record.status === 'pending' && (
            <Button type="link" size="small" icon={<CheckOutlined />} onClick={() => openAuditModal(record)}>
              审核
            </Button>
          )}
          {record.status === 'paid' && (
            <Button
              type="link"
              size="small"
              onClick={() => openShippingModal(record)}
            >
              发货
            </Button>
          )}
          {record.status === 'shipped' && (
            <Button
              type="link"
              size="small"
              onClick={() => handleUpdateStatus(record.id, { status: 'completed' })}
            >
              完成
            </Button>
          )}
          <Popconfirm
            title="确认删除订单？"
            description="删除后不可恢复，且会同时删除关联积分记录"
            okText="删除"
            cancelText="取消"
            onConfirm={() => handleDeleteOrder(record.id)}
          >
            <Button type="link" size="small" danger>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const withdrawalColumns: ColumnsType<any> = [
    {
      title: '用户',
      dataIndex: 'user_phone',
      key: 'user',
      render: (v, r) => v || r.user_id,
    },
    {
      title: '提现积分',
      dataIndex: 'points',
      key: 'points',
      width: 120,
    },
    {
      title: '折算现金',
      dataIndex: 'amount',
      key: 'amount',
      width: 120,
      render: (v) => `¥${Number(v).toFixed(2)}`,
    },
    {
      title: '申请时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 170,
      render: (t) => formatTime(t),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (s) => getWithdrawalStatusTag(s),
    },
    {
      title: '驳回原因',
      dataIndex: 'reject_reason',
      key: 'reject_reason',
      ellipsis: true,
    },
    {
      title: '操作',
      key: 'action',
      width: 160,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            disabled={record.status !== 'pending'}
            onClick={async () => {
              try {
                await apiService.approveWithdrawal(record.id);
                message.success('已通过');
                fetchWithdrawals();
              } catch (_) {
                message.error('操作失败');
              }
            }}
          >
            通过
          </Button>
          <Button
            type="link"
            size="small"
            danger
            disabled={record.status !== 'pending'}
            onClick={() => {
              setRejectingWithdrawalId(record.id);
              setWithdrawRejectReason('');
              setWithdrawRejectModalVisible(true);
            }}
          >
            驳回
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        订单管理
      </Title>

      <Card>
        <Tabs
          items={[
            {
              key: 'orders',
              label: '订单管理',
              children: (
                <div>
                  <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Space>
                      <Select value={filterStatus} onChange={setFilterStatus} style={{ width: 140 }}>
                        <Option value="all">全部状态</Option>
                        <Option value="pending">待审核</Option>
                        <Option value="paid">已支付</Option>
                        <Option value="shipped">已发货</Option>
                        <Option value="completed">已完成</Option>
                        <Option value="cancelled">已驳回</Option>
                      </Select>
                      <Select value={filterProductType} onChange={setFilterProductType} style={{ width: 160 }}>
                        <Option value="all">全部类型</Option>
                        <Option value="activation">指定激活商品</Option>
                        <Option value="general">通用商品</Option>
                      </Select>
                    </Space>
                    <Button onClick={fetchOrders}>刷新</Button>
                  </div>

                  <Table
                    columns={columns}
                    dataSource={orders}
                    rowKey="id"
                    loading={loading}
                    pagination={{
                      pageSize: 10,
                      showSizeChanger: true,
                      showTotal: (total) => `共 ${total} 条`,
                    }}
                  />
                </div>
              ),
            },
            {
              key: 'withdrawals',
              label: '提现审核',
              children: (
                <div>
                  <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Space>
                      <Select value={withdrawalStatusFilter} onChange={setWithdrawalStatusFilter} style={{ width: 160 }}>
                        <Option value="pending">待审核</Option>
                        <Option value="approved">已通过</Option>
                        <Option value="rejected">已驳回</Option>
                        <Option value="all">全部</Option>
                      </Select>
                    </Space>
                    <Button onClick={fetchWithdrawals}>刷新</Button>
                  </div>

                  <Table
                    columns={withdrawalColumns}
                    dataSource={withdrawals}
                    rowKey="id"
                    loading={withdrawalsLoading}
                    pagination={{
                      pageSize: 10,
                      showSizeChanger: true,
                      showTotal: (total) => `共 ${total} 条`,
                    }}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title="订单详情"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
        ]}
        width={600}
      >
        {selectedOrder && (
          <div>
            <p><strong>订单号:</strong> {selectedOrder.order_no || selectedOrder.id}</p>
            <p><strong>用户手机号:</strong> {selectedOrder.user?.phone}</p>
            <p><strong>商品名称:</strong> {selectedOrder.product?.name}</p>
            <p><strong>总金额:</strong> ¥{selectedOrder.amount}</p>
            <p><strong>下单时间:</strong> {formatTime(selectedOrder.created_at)}</p>
            {selectedOrder.merchant_amount && (
              <p><strong>商家金额:</strong> ¥{selectedOrder.merchant_amount}</p>
            )}
            {selectedOrder.superior_amount && (
              <p><strong>上级金额:</strong> ¥{selectedOrder.superior_amount}</p>
            )}
            {selectedOrder.tracking_info && (
              <p><strong>物流信息:</strong> {selectedOrder.tracking_info}</p>
            )}
            {selectedOrder.reject_reason && (
              <p><strong>驳回原因:</strong> {selectedOrder.reject_reason}</p>
            )}
            <p><strong>状态:</strong> {getStatusTag(selectedOrder.status)}</p>
            {selectedOrder.transfer_proof && (
              <div>
                <p><strong>转账截图:</strong></p>
                <Image
                  src={resolveAssetUrl(selectedOrder.transfer_proof)}
                  style={{ maxWidth: '100%', maxHeight: 300 }}
                />
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        title="转账截图审核"
        open={auditModalVisible}
        onCancel={() => setAuditModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setAuditModalVisible(false)}>取消</Button>,
          <Button key="reject" danger icon={<CloseOutlined />} onClick={handleReject}>驳回</Button>,
          <Button key="approve" type="primary" icon={<CheckOutlined />} onClick={handleApprove}>通过</Button>,
        ]}
        width={600}
      >
        {selectedOrder && (
          <div>
            <p><strong>订单号:</strong> {selectedOrder.order_no || selectedOrder.id}</p>
            <p><strong>用户:</strong> {selectedOrder.user?.phone}</p>
            <p><strong>商品:</strong> {selectedOrder.product?.name}</p>
            <p><strong>金额:</strong> ¥{selectedOrder.amount}</p>
            <p><strong>下单时间:</strong> {formatTime(selectedOrder.created_at)}</p>
            {selectedOrder.transfer_proof ? (
              <Image src={resolveAssetUrl(selectedOrder.transfer_proof)} style={{ maxWidth: '100%', maxHeight: 320 }} />
            ) : (
              <p style={{ color: '#999' }}>未上传转账截图</p>
            )}
            <div style={{ marginTop: 12 }}>
              <div style={{ fontWeight: 500, marginBottom: 8 }}>驳回原因（驳回时必填）</div>
              <TextArea value={orderRejectReason} onChange={(e) => setOrderRejectReason(e.target.value)} rows={3} placeholder="请输入驳回原因" />
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title="确认发货"
        open={shippingModalVisible}
        onCancel={() => setShippingModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setShippingModalVisible(false)}>取消</Button>,
          <Button key="ship" type="primary" onClick={handleShip}>确认发货</Button>,
        ]}
        width={520}
      >
        {selectedOrder && (
          <div>
            <p><strong>订单号:</strong> {selectedOrder.order_no || selectedOrder.id}</p>
            <p><strong>用户:</strong> {selectedOrder.user?.phone}</p>
            <p><strong>商品:</strong> {selectedOrder.product?.name}</p>
            <div style={{ marginTop: 12 }}>
              <div style={{ fontWeight: 500, marginBottom: 8 }}>物流信息</div>
              <TextArea value={trackingInfo} onChange={(e) => setTrackingInfo(e.target.value)} rows={3} placeholder="例如：顺丰 SF1234567890" />
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title="驳回提现申请"
        open={withdrawRejectModalVisible}
        onCancel={() => setWithdrawRejectModalVisible(false)}
        onOk={async () => {
          if (!rejectingWithdrawalId) return;
          if (!withdrawRejectReason.trim()) {
            message.error('请填写驳回原因');
            return;
          }
          try {
            await apiService.rejectWithdrawal(rejectingWithdrawalId, withdrawRejectReason.trim());
            message.success('已驳回');
            setWithdrawRejectModalVisible(false);
            fetchWithdrawals();
          } catch (_) {
            message.error('操作失败');
          }
        }}
        okText="确认驳回"
        okButtonProps={{ danger: true }}
      >
        <div style={{ marginBottom: 8 }}>驳回原因</div>
        <TextArea value={withdrawRejectReason} onChange={(e) => setWithdrawRejectReason(e.target.value)} rows={3} placeholder="请输入驳回原因" />
      </Modal>
    </div>
  );
};

export default OrdersPage;
