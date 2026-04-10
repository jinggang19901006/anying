import React, { useEffect, useState } from 'react';
import { Card, Typography, Form, InputNumber, Button, message, Space, Upload, Image, Table, Modal, Input, Switch, Tag, Select } from 'antd';
import { apiService } from '../services/api';
import type { ColumnsType } from 'antd/es/table';

const { Title } = Typography;

const SettingsPage: React.FC = () => {
  const [form] = Form.useForm();
  const [bannerForm] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [merchantQrLoading, setMerchantQrLoading] = useState(false);
  const [merchantQr, setMerchantQr] = useState<string | null>(null);
  const [defaultRewardLoading, setDefaultRewardLoading] = useState(false);
  const [defaultRewardSaving, setDefaultRewardSaving] = useState(false);
  const [defaultRewardUserId, setDefaultRewardUserId] = useState<string>('');
  const [users, setUsers] = useState<any[]>([]);
  const [bannersLoading, setBannersLoading] = useState(false);
  const [banners, setBanners] = useState<any[]>([]);
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<any | null>(null);
  const [bannerImage, setBannerImage] = useState<string>('');
  const [bannerImageDirty, setBannerImageDirty] = useState(false);

  useEffect(() => {
    fetchSettings();
    fetchBanners();
    fetchUsers();
    fetchDefaultRewardUser();
  }, []);

  const fetchSettings = async () => {
    try {
      const data = await apiService.getPointSettings();
      form.setFieldsValue({ pointExchangeRate: data.exchange_rate });
      const qr = await apiService.getMerchantQr();
      setMerchantQr(qr.merchant_qr || null);
    } catch (error) {
      message.error('获取设置失败');
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await apiService.getUsers();
      setUsers(res.users || []);
    } catch (_) {}
  };

  const fetchDefaultRewardUser = async () => {
    setDefaultRewardLoading(true);
    try {
      const res = await apiService.getDefaultRewardUser();
      setDefaultRewardUserId(res.default_reward_user_id || '');
    } catch (_) {
      message.error('获取默认收款人失败');
    } finally {
      setDefaultRewardLoading(false);
    }
  };

  const saveDefaultRewardUser = async () => {
    if (!defaultRewardUserId) return message.error('请选择默认收款人');
    setDefaultRewardSaving(true);
    try {
      const res: any = await apiService.updateDefaultRewardUser(defaultRewardUserId);
      if (!res.success) return message.error(res.message || res.error || '保存失败');
      message.success('保存成功');
      fetchDefaultRewardUser();
    } catch (_) {
      message.error('保存失败');
    } finally {
      setDefaultRewardSaving(false);
    }
  };

  const resolveAssetUrl = (url?: string | null) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    const host = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace('/api', '');
    return `${host}${url}`;
  };

  const uploadMerchantQr = async (file: File) => {
    try {
      setMerchantQrLoading(true);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('read file failed'));
        reader.readAsDataURL(file);
      });
      const res = await apiService.updateMerchantQr(dataUrl);
      if (res.success) {
        const qr = await apiService.getMerchantQr();
        setMerchantQr(qr.merchant_qr || null);
        message.success('上传成功');
      } else {
        message.error(res.message || '上传失败');
      }
    } catch (e) {
      message.error('上传失败');
    } finally {
      setMerchantQrLoading(false);
    }
  };

  const fetchBanners = async () => {
    setBannersLoading(true);
    try {
      const res = await apiService.getBanners(true);
      setBanners(res.banners || []);
    } catch (e) {
      message.error('获取活动Banner失败');
    } finally {
      setBannersLoading(false);
    }
  };

  const fileToDataUrl = async (file: File) => {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('read file failed'));
      reader.readAsDataURL(file);
    });
  };

  const openAddBanner = () => {
    setEditingBanner(null);
    setBannerImage('');
    setBannerImageDirty(false);
    bannerForm.resetFields();
    bannerForm.setFieldsValue({ sort_order: 0, is_active: true });
    setBannerModalOpen(true);
  };

  const openEditBanner = (banner: any) => {
    setEditingBanner(banner);
    setBannerImage(banner.image_url || '');
    setBannerImageDirty(false);
    bannerForm.resetFields();
    bannerForm.setFieldsValue({
      title: banner.title || '',
      link_url: banner.link_url || '',
      sort_order: banner.sort_order ?? 0,
      is_active: !!banner.is_active,
    });
    setBannerModalOpen(true);
  };

  const submitBanner = async (values: any) => {
    try {
      const payload: any = {
        title: values.title ? String(values.title).trim() : null,
        link_url: values.link_url ? String(values.link_url).trim() : null,
        sort_order: Number.isFinite(Number(values.sort_order)) ? Number(values.sort_order) : 0,
        is_active: values.is_active === false ? false : true,
      };

      if (!editingBanner) {
        if (!bannerImage) return message.error('请先上传Banner图片');
        payload.image_url = bannerImage;
        const res: any = await apiService.createBanner(payload);
        if (!res.success) return message.error(res.message || '创建失败');
        message.success('创建成功');
      } else {
        if (bannerImageDirty) {
          if (!bannerImage) return message.error('请先上传Banner图片');
          payload.image_url = bannerImage;
        }
        const res: any = await apiService.updateBanner(editingBanner.id, payload);
        if (!res.success) return message.error(res.message || '更新失败');
        message.success('更新成功');
      }

      setBannerModalOpen(false);
      fetchBanners();
    } catch (e) {
      message.error('操作失败');
    }
  };

  const resolveAnyUrl = (url?: string | null) => {
    if (!url) return '';
    if (url.startsWith('data:')) return url;
    return resolveAssetUrl(url);
  };

  const bannerColumns: ColumnsType<any> = [
    { title: '标题', dataIndex: 'title', key: 'title', width: 180, ellipsis: true, render: (v) => v || '-' },
    {
      title: '图片',
      dataIndex: 'image_url',
      key: 'image_url',
      width: 120,
      render: (v) => (v ? <Image src={resolveAnyUrl(String(v))} width={72} height={72} style={{ objectFit: 'cover' }} /> : '-'),
    },
    { title: '排序', dataIndex: 'sort_order', key: 'sort_order', width: 90, render: (v) => v ?? 0 },
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      width: 90,
      render: (v) => (v ? <Tag color="green">启用</Tag> : <Tag color="default">停用</Tag>),
    },
    {
      title: '操作',
      key: 'action',
      width: 160,
      render: (_, r) => (
        <Space size="small">
          <Button type="link" size="small" onClick={() => openEditBanner(r)}>
            编辑
          </Button>
          <Button
            type="link"
            size="small"
            danger
            onClick={() => {
              Modal.confirm({
                title: '确认删除',
                content: '确定要删除这个Banner吗？',
                onOk: async () => {
                  try {
                    const res: any = await apiService.deleteBanner(r.id);
                    if (!res.success) return message.error(res.message || '删除失败');
                    message.success('删除成功');
                    fetchBanners();
                  } catch (_) {
                    message.error('删除失败');
                  }
                },
              });
            }}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  const handleSaveSettings = async (values: any) => {
    setLoading(true);
    try {
      await apiService.updatePointSettings(values.pointExchangeRate);
      message.success('设置保存成功');
      fetchSettings();
    } catch (error) {
      message.error('保存失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        系统管理
      </Title>

      <Card title="商家收款码设置" style={{ marginBottom: 24 }}>
        <Space orientation="vertical" style={{ width: '100%' }} size="middle">
          <div style={{ color: '#666' }}>用于用户下单时展示的统一商家收款码（微信/支付宝任选其一或使用聚合码）。</div>
          <div>
            <Upload
              accept="image/*"
              showUploadList={false}
              beforeUpload={(file) => {
                uploadMerchantQr(file as File);
                return false;
              }}
            >
              <Button loading={merchantQrLoading}>选择图片并上传</Button>
            </Upload>
          </div>
          {merchantQr ? (
            <Image src={resolveAssetUrl(merchantQr)} style={{ maxWidth: 360, maxHeight: 360 }} />
          ) : (
            <div style={{ color: '#999' }}>未配置</div>
          )}
        </Space>
      </Card>

      <Card title="系统默认收款人" style={{ marginBottom: 24 }}>
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <div style={{ color: '#666' }}>升级奖励向上找不到满足等级节点时，收款方将自动兜底到该用户。</div>
          <Space>
            <Select
              style={{ width: 320 }}
              placeholder="选择默认收款人"
              loading={defaultRewardLoading}
              value={defaultRewardUserId || undefined}
              onChange={(v) => setDefaultRewardUserId(v)}
              showSearch
              optionFilterProp="label"
              options={(users || []).map((u: any) => ({
                value: u.id,
                label: `${u.username || u.phone}（${u.status === 'activated' ? '已激活' : '未激活'}）`,
              }))}
            />
            <Button type="primary" loading={defaultRewardSaving} onClick={saveDefaultRewardUser}>
              保存
            </Button>
          </Space>
          <div style={{ color: '#999' }}>请确保该用户已上传微信/支付宝收款码。</div>
        </Space>
      </Card>

      <Card
        title="活动Banner管理"
        style={{ marginBottom: 24 }}
        extra={
          <Space>
            <Button onClick={fetchBanners} loading={bannersLoading}>
              刷新
            </Button>
            <Button type="primary" onClick={openAddBanner}>
              新增Banner
            </Button>
          </Space>
        }
      >
        <Table columns={bannerColumns} dataSource={banners} rowKey="id" loading={bannersLoading} pagination={{ pageSize: 10 }} />
      </Card>

      <Card title="积分规则设置" style={{ marginBottom: 24 }}>
        <Form form={form} layout="vertical" onFinish={handleSaveSettings}>
          <Form.Item label="积分与现金折算比例" rules={[{ required: true, message: '请输入折算比例' }]} extra="1积分 = 多少元现金">
            <Space.Compact style={{ width: '100%' }}>
              <Form.Item name="pointExchangeRate" noStyle rules={[{ required: true, message: '请输入折算比例' }]}>
                <InputNumber min={0.0001} max={1} step={0.0001} precision={4} style={{ width: '100%' }} />
              </Form.Item>
              <div style={{ padding: '0 12px', display: 'flex', alignItems: 'center', background: '#fafafa', border: '1px solid #d9d9d9', borderLeft: 'none' }}>
                元/积分
              </div>
            </Space.Compact>
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading}>
              保存设置
            </Button>
          </Form.Item>
        </Form>
      </Card>

      <Modal
        title={editingBanner ? '编辑Banner' : '新增Banner'}
        open={bannerModalOpen}
        onCancel={() => setBannerModalOpen(false)}
        onOk={() => bannerForm.submit()}
        width={640}
      >
        <Form form={bannerForm} layout="vertical" onFinish={submitBanner}>
          <Form.Item label="Banner图片" required>
            <Space orientation="vertical" style={{ width: '100%' }}>
              <Upload
                accept="image/*"
                showUploadList={false}
                beforeUpload={(file) => {
                  fileToDataUrl(file as File)
                    .then((d) => {
                      setBannerImage(d);
                      setBannerImageDirty(true);
                    })
                    .catch(() => {
                      message.error('读取图片失败');
                    });
                  return false;
                }}
              >
                <Button>选择图片</Button>
              </Upload>
              {bannerImage ? <Image src={resolveAnyUrl(bannerImage)} width={240} /> : <div style={{ color: '#999' }}>未选择</div>}
            </Space>
          </Form.Item>

          <Form.Item name="title" label="标题">
            <Input placeholder="可选" />
          </Form.Item>

          <Form.Item name="link_url" label="跳转链接">
            <Input placeholder="可选，http(s)链接" />
          </Form.Item>

          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="is_active" label="启用" valuePropName="checked" style={{ marginBottom: 0 }}>
              <Switch />
            </Form.Item>
            <Form.Item name="sort_order" label="排序" style={{ marginBottom: 0, flex: 1 }} initialValue={0}>
              <InputNumber min={0} step={1} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  );
};

export default SettingsPage;
