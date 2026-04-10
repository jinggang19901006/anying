import React, { useEffect, useMemo, useState } from 'react';
import { Card, Row, Col, Statistic, Typography } from 'antd';
import {
  UserOutlined,
  ShoppingCartOutlined,
  DollarOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { apiService } from '../services/api';

const { Title } = Typography;

const LineChart: React.FC<{ labels: string[]; values: number[]; color: string }> = ({ labels, values, color }) => {
  const { points, maxValue } = useMemo(() => {
    const safeValues = values.length ? values : [0];
    const max = Math.max(...safeValues, 1);
    const width = 100;
    const height = 40;
    const padding = 6;
    const step = safeValues.length > 1 ? (width - padding * 2) / (safeValues.length - 1) : 0;
    const pts = safeValues.map((v, i) => {
      const x = padding + i * step;
      const y = height - padding - (v / max) * (height - padding * 2);
      return `${x},${y}`;
    });
    return { points: pts.join(' '), maxValue: max };
  }, [values]);

  return (
    <div>
      <svg viewBox="0 0 100 40" width="100%" height="160">
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2"
          points={points}
        />
        {points.split(' ').map((p, i) => {
          const [x, y] = p.split(',');
          return <circle key={`${x}-${y}-${i}`} cx={x} cy={y} r="1.5" fill={color} />;
        })}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#999', fontSize: 12 }}>
        <span>{labels[0] || '-'}</span>
        <span>峰值 {maxValue}</span>
        <span>{labels[labels.length - 1] || '-'}</span>
      </div>
    </div>
  );
};

const DashboardPage: React.FC = () => {
  const [overview, setOverview] = useState<any>(null);
  const [orderTrend, setOrderTrend] = useState<{ days: string[]; counts: number[]; amounts: number[] }>({
    days: [],
    counts: [],
    amounts: [],
  });
  const [userTrend, setUserTrend] = useState<{ days: string[]; counts: number[] }>({ days: [], counts: [] });

  useEffect(() => {
    const load = async () => {
      try {
        const [ov, ot, ut] = await Promise.all([
          apiService.getStatisticsOverview(),
          apiService.getOrderTrend(14),
          apiService.getUserTrend(14),
        ]);
        setOverview(ov || null);
        setOrderTrend(ot || { days: [], counts: [], amounts: [] });
        setUserTrend(ut || { days: [], counts: [] });
      } catch (e) {
        setOverview(null);
        setOrderTrend({ days: [], counts: [], amounts: [] });
        setUserTrend({ days: [], counts: [] });
      }
    };
    load();
  }, []);

  const totalUsers = overview?.users?.total ?? 0;
  const activatedUsers = overview?.users?.activated ?? 0;
  const totalOrders = overview?.orders?.total ?? 0;
  const totalAmount = overview?.orders?.amount_sum ?? 0;

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        数据概览
      </Title>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="总用户数"
              value={totalUsers}
              prefix={<UserOutlined />}
              styles={{ content: { color: '#1890ff' } }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="激活用户"
              value={activatedUsers}
              prefix={<CheckCircleOutlined />}
              styles={{ content: { color: '#52c41a' } }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="订单总数"
              value={totalOrders}
              prefix={<ShoppingCartOutlined />}
              styles={{ content: { color: '#722ed1' } }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="商家收款总额"
              value={totalAmount}
              prefix={<DollarOutlined />}
              suffix="元"
              styles={{ content: { color: '#fa8c16' } }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        <Col xs={24} lg={12}>
          <Card title="订单趋势" style={{ minHeight: 320 }}>
            {orderTrend.days.length ? (
              <LineChart labels={orderTrend.days} values={orderTrend.counts} color="#722ed1" />
            ) : (
              <div style={{ textAlign: 'center', color: '#999', padding: 40 }}>暂无数据</div>
            )}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="注册用户趋势" style={{ minHeight: 320 }}>
            {userTrend.days.length ? (
              <LineChart labels={userTrend.days} values={userTrend.counts} color="#1890ff" />
            ) : (
              <div style={{ textAlign: 'center', color: '#999', padding: 40 }}>暂无数据</div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default DashboardPage;
