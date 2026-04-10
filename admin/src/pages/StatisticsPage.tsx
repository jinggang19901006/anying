import React, { useEffect, useMemo, useState } from 'react';
import { Card, Row, Col, Statistic, Typography, Spin, message, Table, DatePicker, Select, Space, Button, Radio } from 'antd';
import {
  UserOutlined,
  ShoppingCartOutlined,
  DollarOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { apiService } from '../services/api';
import type { ColumnsType } from 'antd/es/table';
import type { Product, User } from '../types';

const { Title } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

type PieDatum = { label: string; value: number; color: string };

function PieChart({ data }: { data: PieDatum[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const size = 160;
  const radius = 64;
  const cx = size / 2;
  const cy = size / 2;

  const arcs = useMemo(() => {
    if (total <= 0) return [];
    let a = -Math.PI / 2;
    return data
      .filter((d) => d.value > 0)
      .map((d) => {
        const frac = d.value / total;
        const a2 = a + frac * Math.PI * 2;
        const large = a2 - a > Math.PI ? 1 : 0;
        const x1 = cx + radius * Math.cos(a);
        const y1 = cy + radius * Math.sin(a);
        const x2 = cx + radius * Math.cos(a2);
        const y2 = cy + radius * Math.sin(a2);
        const path = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`;
        a = a2;
        return { label: d.label, value: d.value, color: d.color, path };
      });
  }, [data, total]);

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
      <div style={{ width: size, height: size, position: 'relative' }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle cx={cx} cy={cy} r={radius} fill="#F5F7FA" />
          {arcs.map((a) => (
            <path key={a.label} d={a.path} fill={a.color} />
          ))}
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#333' }}>{total}</div>
            <div style={{ fontSize: 12, color: '#999' }}>总计</div>
          </div>
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        {data.map((d) => {
          const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
          return (
            <div key={d.label} style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: d.color, marginRight: 10 }} />
              <div style={{ flex: 1, color: '#666', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</div>
              <div style={{ width: 54, textAlign: 'right', fontWeight: 700, color: '#333' }}>{d.value}</div>
              <div style={{ width: 54, textAlign: 'right', color: '#999' }}>{pct}%</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BarChart({
  data,
  valueFormatter,
}: {
  data: { label: string; value: number; color?: string }[];
  valueFormatter?: (v: number) => string;
}) {
  const max = Math.max(...data.map((d) => d.value), 0);
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {data.map((d) => {
        const pct = max > 0 ? (d.value / max) * 100 : 0;
        return (
          <div key={d.label} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 120, color: '#666', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={d.label}>
              {d.label}
            </div>
            <div style={{ flex: 1, height: 10, background: '#F0F0F0', borderRadius: 6, overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: d.color || '#1677FF' }} />
            </div>
            <div style={{ width: 120, textAlign: 'right', fontWeight: 700, color: '#333' }}>
              {valueFormatter ? valueFormatter(d.value) : d.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const StatisticsPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [salesLoading, setSalesLoading] = useState(false);
  const [sales, setSales] = useState<any>({ by_type: [], by_product: [] });
  const [receiptsLoading, setReceiptsLoading] = useState(false);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [range, setRange] = useState<any>(null);
  const [receiptRange, setReceiptRange] = useState<any>(null);
  const [receiptProductType, setReceiptProductType] = useState<string>('all');
  const [receiptProductId, setReceiptProductId] = useState<string>('all');
  const [receiptUserId, setReceiptUserId] = useState<string>('all');
  const [receiptStatus, setReceiptStatus] = useState<string>('all');
  const [salesDimension, setSalesDimension] = useState<'type' | 'product'>('type');
  const [salesMetric, setSalesMetric] = useState<'order_count' | 'amount_sum'>('amount_sum');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [res, prodRes, userRes] = await Promise.all([
        apiService.getStatisticsOverview(),
        apiService.getProducts(true),
        apiService.getUsers(),
      ]);
      setData(res);
      setProducts(prodRes.products || []);
      setUsers(userRes.users || []);
    } catch (e) {
      message.error('获取统计数据失败');
    } finally {
      setLoading(false);
    }
  };

  const getRangeParams = (v: any) => {
    if (!v || !v[0] || !v[1]) return {};
    return {
      start: v[0].format('YYYY-MM-DD 00:00:00'),
      end: v[1].format('YYYY-MM-DD 23:59:59'),
    };
  };

  const fetchSales = async () => {
    setSalesLoading(true);
    try {
      const params = getRangeParams(range);
      const res = await apiService.getStatisticsSales(params);
      setSales(res);
    } catch (e) {
      message.error('获取销量统计失败');
    } finally {
      setSalesLoading(false);
    }
  };

  const fetchReceipts = async () => {
    setReceiptsLoading(true);
    try {
      const params: any = { ...getRangeParams(receiptRange) };
      if (receiptProductType !== 'all') params.product_type = receiptProductType;
      if (receiptProductId !== 'all') params.product_id = receiptProductId;
      if (receiptUserId !== 'all') params.user_id = receiptUserId;
      if (receiptStatus !== 'all') params.status = receiptStatus;
      const res = await apiService.getStatisticsReceipts(params);
      setReceipts(res.receipts || []);
    } catch (e) {
      message.error('获取收款明细失败');
    } finally {
      setReceiptsLoading(false);
    }
  };

  const usersTotal = data?.users?.total ?? 0;
  const usersActivated = data?.users?.activated ?? 0;
  const ordersTotal = data?.orders?.total ?? 0;
  const ordersAmountSum = data?.orders?.amount_sum ?? 0;
  const activationRate = data?.users?.activation_rate ?? 0;
  const pointsIssuedSum = data?.points?.issued_sum ?? 0;
  const withdrawalsAmountSum = data?.withdrawals?.amount_sum ?? 0;
  const withdrawalApproveRate = data?.withdrawals?.approve_rate ?? 0;

  const salesByTypeColumns: ColumnsType<any> = [
    { title: '商品类型', dataIndex: 'product_type', key: 'product_type', render: (v) => (v === 'activation' ? '指定激活商品' : v === 'general' ? '通用商品' : v || '-') },
    { title: '销量(订单数)', dataIndex: 'order_count', key: 'order_count', width: 140 },
    { title: '交易额', dataIndex: 'amount_sum', key: 'amount_sum', render: (v) => `¥${Number(v).toFixed(2)}` },
  ];

  const salesByProductColumns: ColumnsType<any> = [
    { title: '商品', dataIndex: 'product_name', key: 'product_name' },
    { title: '类型', dataIndex: 'product_type', key: 'product_type', width: 140, render: (v) => (v === 'activation' ? '指定激活' : v === 'general' ? '通用' : v || '-') },
    { title: '销量', dataIndex: 'order_count', key: 'order_count', width: 100 },
    { title: '交易额', dataIndex: 'amount_sum', key: 'amount_sum', width: 140, render: (v) => `¥${Number(v).toFixed(2)}` },
  ];

  const receiptColumns: ColumnsType<any> = [
    { title: '订单号', dataIndex: 'order_no', key: 'order_no', width: 180, ellipsis: true },
    { title: '时间', dataIndex: 'created_at', key: 'created_at', width: 170 },
    { title: '用户', dataIndex: 'user_phone', key: 'user_phone', width: 140, render: (v, r) => v || r.user_id },
    { title: '商品', dataIndex: 'product_name', key: 'product_name', width: 180, ellipsis: true },
    { title: '类型', dataIndex: 'product_type', key: 'product_type', width: 110, render: (v) => (v === 'activation' ? '指定激活' : v === 'general' ? '通用' : v || '-') },
    { title: '总金额', dataIndex: 'amount', key: 'amount', width: 120, render: (v) => `¥${Number(v).toFixed(2)}` },
    { title: '商家金额', dataIndex: 'merchant_amount', key: 'merchant_amount', width: 120, render: (v) => (v == null ? '-' : `¥${Number(v).toFixed(2)}`) },
    { title: '上级金额', dataIndex: 'superior_amount', key: 'superior_amount', width: 120, render: (v) => (v == null ? '-' : `¥${Number(v).toFixed(2)}`) },
    { title: '状态', dataIndex: 'status', key: 'status', width: 100 },
  ];

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        数据统计
      </Title>

      <Spin spinning={loading}>
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="总用户数"
                value={usersTotal}
                prefix={<UserOutlined />}
                styles={{ content: { color: '#1890ff' } }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="激活用户"
                value={usersActivated}
                prefix={<CheckCircleOutlined />}
                styles={{ content: { color: '#52c41a' } }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="订单总数"
                value={ordersTotal}
                prefix={<ShoppingCartOutlined />}
                styles={{ content: { color: '#722ed1' } }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="交易总额"
                value={Number(ordersAmountSum).toFixed(2)}
                prefix={<DollarOutlined />}
                suffix="元"
                styles={{ content: { color: '#fa8c16' } }}
              />
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="激活率"
                value={activationRate}
                suffix="%"
                styles={{ content: { color: '#13c2c2' } }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="积分发放总额"
                value={Number(pointsIssuedSum).toFixed(0)}
                suffix="积分"
                styles={{ content: { color: '#eb2f96' } }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="提现总额"
                value={Number(withdrawalsAmountSum).toFixed(2)}
                suffix="元"
                styles={{ content: { color: '#faad14' } }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="提现审核通过率"
                value={withdrawalApproveRate}
                suffix="%"
                styles={{ content: { color: '#52c41a' } }}
              />
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          <Col xs={24} lg={12}>
            <Card title="订单状态分布">
              <PieChart
                data={[
                  { label: '待审核', value: Number(data?.orders?.pending ?? 0), color: '#FA8C16' },
                  { label: '已支付', value: Number(data?.orders?.paid ?? 0), color: '#1677FF' },
                  { label: '已发货', value: Number(data?.orders?.shipped ?? 0), color: '#13C2C2' },
                  { label: '已完成', value: Number(data?.orders?.completed ?? 0), color: '#52C41A' },
                  { label: '已驳回', value: Number(data?.orders?.cancelled ?? 0), color: '#FF4D4F' },
                ]}
              />
            </Card>
          </Col>
          <Col xs={24} lg={12}>
            <Card title="提现状态分布">
              <PieChart
                data={[
                  { label: '待审核', value: Number(data?.withdrawals?.pending ?? 0), color: '#FA8C16' },
                  { label: '已通过', value: Number(data?.withdrawals?.approved ?? 0), color: '#52C41A' },
                  { label: '已驳回', value: Number(data?.withdrawals?.rejected ?? 0), color: '#FF4D4F' },
                ]}
              />
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          <Col xs={24} lg={12}>
            <Card
              title="销量与交易额统计"
              extra={
                <Space>
                  <RangePicker value={range} onChange={setRange} />
                  <Radio.Group value={salesDimension} onChange={(e) => setSalesDimension(e.target.value)}>
                    <Radio.Button value="type">按类型</Radio.Button>
                    <Radio.Button value="product">按商品</Radio.Button>
                  </Radio.Group>
                  <Radio.Group value={salesMetric} onChange={(e) => setSalesMetric(e.target.value)}>
                    <Radio.Button value="amount_sum">交易额</Radio.Button>
                    <Radio.Button value="order_count">订单数</Radio.Button>
                  </Radio.Group>
                  <Button loading={salesLoading} onClick={fetchSales}>
                    查询
                  </Button>
                </Space>
              }
            >
              {(() => {
                const list = salesDimension === 'type' ? (sales?.by_type || []) : (sales?.by_product || []);
                const chartData = (list as any[])
                  .slice()
                  .sort((a, b) => Number(b[salesMetric] || 0) - Number(a[salesMetric] || 0))
                  .slice(0, 8)
                  .map((r) => {
                    const label =
                      salesDimension === 'type'
                        ? (r.product_type === 'activation' ? '指定激活' : r.product_type === 'general' ? '通用' : r.product_type || '-')
                        : r.product_name || '-';
                    return { label, value: Number(r[salesMetric] || 0), color: '#1677FF' };
                  });
                const valueFormatter =
                  salesMetric === 'amount_sum' ? (v: number) => `¥${Number(v).toFixed(2)}` : (v: number) => `${v}`;
                const columns = salesDimension === 'type' ? salesByTypeColumns : salesByProductColumns;
                const dataSource = (list as any[]).map((r, idx) => ({ ...r, key: `${salesDimension}_${r.product_id || r.product_type || 'x'}_${idx}` }));
                return (
                  <Row gutter={[16, 16]}>
                    <Col span={24}>
                      <BarChart data={chartData} valueFormatter={valueFormatter} />
                    </Col>
                    <Col span={24}>
                      <Table columns={columns} dataSource={dataSource} pagination={salesDimension === 'type' ? false : { pageSize: 10 }} size="small" loading={salesLoading} />
                    </Col>
                  </Row>
                );
              })()}
            </Card>
          </Col>
          <Col xs={24} lg={12}>
            <Card
              title="收款明细（最多1000条）"
              extra={
                <Space wrap>
                  <RangePicker value={receiptRange} onChange={setReceiptRange} />
                  <Select value={receiptProductType} onChange={setReceiptProductType} style={{ width: 120 }}>
                    <Option value="all">全部类型</Option>
                    <Option value="activation">指定激活</Option>
                    <Option value="general">通用</Option>
                  </Select>
                  <Select
                    value={receiptProductId}
                    onChange={setReceiptProductId}
                    style={{ width: 160 }}
                    showSearch
                    optionFilterProp="label"
                    options={[
                      { value: 'all', label: '全部商品' },
                      ...products.map((p) => ({ value: p.id, label: p.name })),
                    ]}
                  />
                  <Select
                    value={receiptUserId}
                    onChange={setReceiptUserId}
                    style={{ width: 160 }}
                    showSearch
                    optionFilterProp="label"
                    options={[
                      { value: 'all', label: '全部用户' },
                      ...users.map((u) => ({ value: u.id, label: `${u.phone}${u.username ? `(${u.username})` : ''}` })),
                    ]}
                  />
                  <Select value={receiptStatus} onChange={setReceiptStatus} style={{ width: 120 }}>
                    <Option value="all">默认状态</Option>
                    <Option value="paid">已支付</Option>
                    <Option value="shipped">已发货</Option>
                    <Option value="completed">已完成</Option>
                    <Option value="pending">待审核</Option>
                    <Option value="cancelled">已驳回</Option>
                  </Select>
                  <Button loading={receiptsLoading} onClick={fetchReceipts}>
                    查询
                  </Button>
                </Space>
              }
            >
              <Table
                columns={receiptColumns}
                dataSource={receipts.map((r: any) => ({ ...r, key: r.id }))}
                loading={receiptsLoading}
                pagination={{ pageSize: 10 }}
                size="small"
                scroll={{ x: 1200 }}
              />
            </Card>
          </Col>
        </Row>
      </Spin>
    </div>
  );
};

export default StatisticsPage;
