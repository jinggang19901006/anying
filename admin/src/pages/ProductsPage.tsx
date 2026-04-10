import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Card,
  Typography,
  Modal,
  Form,
  Input,
  InputNumber,
  Radio,
  Switch,
  message,
  Select,
  Upload,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { UploadFile } from 'antd/es/upload/interface';
import type { Product } from '../types';
import { apiService } from '../services/api';

const { Title } = Typography;
const { Option } = Select;

const ProductsPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form] = Form.useForm();
  const [imageFileList, setImageFileList] = useState<UploadFile[]>([]);
  const [detailFileList, setDetailFileList] = useState<UploadFile[]>([]);
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
  const fileHost = apiBase.replace(/\/api\/?$/, '');

  const toFileItem = (url: string, uid: string): UploadFile => {
    const displayUrl = url.startsWith('http://') || url.startsWith('https://') ? url : `${fileHost}${url}`;
    return { uid, name: uid, status: 'done', url: displayUrl, thumbUrl: displayUrl };
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await apiService.getProducts(true);
      setProducts(response.products || []);
    } catch (error) {
      message.error('获取商品列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingProduct(null);
    form.resetFields();
    setImageFileList([]);
    setDetailFileList([]);
    setModalVisible(true);
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    form.resetFields();
    form.setFieldsValue({
      name: product.name,
      total_amount: product.total_amount,
      original_amount: product.original_amount ?? null,
      stock: product.stock ?? null,
      sold_count: product.sold_count ?? 0,
      type: product.type,
      split_mode: product.split_mode,
      merchant_amount: product.merchant_amount,
      superior_amount: product.superior_amount,
      merchant_ratio: product.merchant_ratio,
      superior_ratio: product.superior_ratio,
      rebate_ratio: product.rebate_ratio,
      image: product.image || null,
      description: product.description || '',
      detail_images: product.detail_images || [],
      tags: product.tags || [],
      sort_order: product.sort_order ?? 0,
      is_pinned: product.is_pinned ?? false,
      is_active: product.is_active,
    });
    setImageFileList(product.image ? [toFileItem(product.image, 'image')] : []);
    setDetailFileList((product.detail_images || []).map((url, idx) => toFileItem(url, `detail_${idx}`)));
    setModalVisible(true);
  };

  const handleUploadSingle = async (file: File) => {
    const res = await apiService.uploadFile(file, 'products');
    return res.url;
  };

  const handleUploadDetail = async (file: File) => {
    const res = await apiService.uploadFile(file, 'product_details');
    return res.url;
  };

  const handleDelete = async (id: string) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个商品吗？',
      onOk: async () => {
        try {
          await apiService.deleteProduct(id);
          message.success('删除成功');
          fetchProducts();
        } catch (error) {
          message.error('删除失败');
        }
      },
    });
  };

  const handleSubmit = async (values: any) => {
    try {
      if (values && Object.prototype.hasOwnProperty.call(values, 'merchant_qr')) {
        delete values.merchant_qr;
      }
      if (values && Object.prototype.hasOwnProperty.call(values, 'detail_images')) {
        values.detail_images = Array.isArray(values.detail_images) ? values.detail_images : [];
      }
      if (editingProduct) {
        await apiService.updateProduct(editingProduct.id, values);
        message.success('更新成功');
      } else {
        await apiService.createProduct(values);
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchProducts();
    } catch (error: any) {
      message.error(error?.response?.data?.error || error?.response?.data?.message || error?.message || '操作失败');
    }
  };

  const getTypeTag = (type: string) => {
    return type === 'activation' ? (
      <Tag color="purple">指定激活商品</Tag>
    ) : (
      <Tag color="blue">通用商品</Tag>
    );
  };

  const columns: ColumnsType<Product> = [
    {
      title: '商品名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type) => getTypeTag(type),
    },
    {
      title: '总金额',
      dataIndex: 'total_amount',
      key: 'total_amount',
      render: (amount) => `¥${amount}`,
    },
    {
      title: '原价',
      dataIndex: 'original_amount',
      key: 'original_amount',
      render: (amount) => (amount ? `¥${amount}` : '-'),
    },
    {
      title: '库存',
      dataIndex: 'stock',
      key: 'stock',
      render: (v) => (v === null || v === undefined ? '不限' : v),
    },
    {
      title: '销量',
      dataIndex: 'sold_count',
      key: 'sold_count',
      render: (v) => (v === null || v === undefined ? 0 : v),
    },
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive) => (
        <Tag color={isActive ? 'green' : 'red'}>
          {isActive ? '上架' : '下架'}
        </Tag>
      ),
    },
    {
      title: '标签',
      dataIndex: 'tags',
      key: 'tags',
      render: (tags?: string[]) => (
        <Space size={4} wrap>
          {(tags || []).map((t) => (
            <Tag key={t} color={t === '热销' ? 'volcano' : t === '推荐' ? 'gold' : 'default'}>
              {t}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: '排序',
      key: 'sort',
      width: 140,
      render: (_, r) => (
        <Space size={6}>
          {r.is_pinned ? <Tag color="red">置顶</Tag> : null}
          <span>{r.sort_order ?? 0}</span>
        </Space>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record.id)}>
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        商品管理
      </Title>

      <Card>
        <div style={{ marginBottom: 16, textAlign: 'right' }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            新增商品
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={products}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
          }}
        />
      </Card>

      <Modal
        title={editingProduct ? '编辑商品' : '新增商品'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={() => form.submit()}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            name="name"
            label="商品名称"
            rules={[{ required: true, message: '请输入商品名称' }]}
          >
            <Input placeholder="请输入商品名称" />
          </Form.Item>

          <Form.Item name="image" label="商品主图">
            <Upload
              listType="picture-card"
              fileList={imageFileList}
              maxCount={1}
              customRequest={async (options) => {
                try {
                  const url = await handleUploadSingle(options.file as File);
                  setImageFileList([toFileItem(url, String(Date.now()))]);
                  form.setFieldsValue({ image: url });
                  options.onSuccess?.({ url }, options.file as File);
                } catch (e: any) {
                  message.error(e?.response?.data?.error || '上传失败');
                  options.onError?.(e);
                }
              }}
              onRemove={() => {
                setImageFileList([]);
                form.setFieldsValue({ image: null });
                return true;
              }}
            >
              上传主图
            </Upload>
          </Form.Item>

          <Form.Item name="description" label="商品简介">
            <Input.TextArea rows={3} placeholder="请输入商品简介" />
          </Form.Item>

          <Form.Item name="detail_images" label="商品详情图">
            <Upload
              listType="picture-card"
              fileList={detailFileList}
              multiple
              customRequest={async (options) => {
                try {
                  const url = await handleUploadDetail(options.file as File);
                  const nextList = [...detailFileList, toFileItem(url, String(Date.now()))];
                  setDetailFileList(nextList);
                  form.setFieldsValue({ detail_images: nextList.map((f) => f.url?.replace(fileHost, '') || f.url).filter(Boolean) });
                  options.onSuccess?.({ url }, options.file as File);
                } catch (e: any) {
                  message.error(e?.response?.data?.error || '上传失败');
                  options.onError?.(e);
                }
              }}
              onRemove={(file) => {
                const nextList = detailFileList.filter((f) => f.uid !== file.uid);
                setDetailFileList(nextList);
                form.setFieldsValue({ detail_images: nextList.map((f) => f.url?.replace(fileHost, '') || f.url).filter(Boolean) });
                return true;
              }}
            >
              上传详情图
            </Upload>
          </Form.Item>

          <Form.Item
            name="total_amount"
            label="折后价"
            rules={[{ required: true, message: '请输入折后价' }]}
          >
            <InputNumber
              placeholder="请输入折后价"
              min={0}
              precision={2}
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="original_amount" label="原价" style={{ marginBottom: 0, flex: 1 }}>
              <InputNumber min={0} precision={2} style={{ width: '100%' }} placeholder="可选" />
            </Form.Item>
            <Form.Item name="stock" label="库存" style={{ marginBottom: 0, flex: 1 }}>
              <InputNumber min={0} step={1} style={{ width: '100%' }} placeholder="可选，不填表示不限" />
            </Form.Item>
            <Form.Item name="sold_count" label="销量" style={{ marginBottom: 0, flex: 1 }} initialValue={0}>
              <InputNumber min={0} step={1} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <div style={{ height: 12 }} />

          <Form.Item
            name="tags"
            label="商品标签"
            extra="可多选：用于客户端展示角标"
          >
            <Select mode="multiple" placeholder="请选择标签（可多选）">
              <Option value="热销">热销</Option>
              <Option value="推荐">推荐</Option>
            </Select>
          </Form.Item>

          <Space style={{ width: '100%' }} size="large">
            <Form.Item name="is_pinned" label="置顶" valuePropName="checked" style={{ marginBottom: 0 }}>
              <Switch />
            </Form.Item>
            <Form.Item name="sort_order" label="排序值" style={{ marginBottom: 0, flex: 1 }} initialValue={0}>
              <InputNumber min={0} step={1} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <div style={{ height: 12 }} />

          <Form.Item
            name="type"
            label="商品类型"
            rules={[{ required: true, message: '请选择商品类型' }]}
          >
            <Radio.Group>
              <Radio value="activation">指定激活商品</Radio>
              <Radio value="general">通用商品</Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.type !== currentValues.type}
          >
            {({ getFieldValue }) => {
              const type = getFieldValue('type');
              if (type === 'activation') {
                return (
                  <>
                    <Form.Item
                      name="split_mode"
                      label="拆分方式"
                      rules={[{ required: true, message: '请选择拆分方式' }]}
                    >
                      <Radio.Group>
                        <Radio value="fixed">固定金额</Radio>
                        <Radio value="ratio">按比例</Radio>
                      </Radio.Group>
                    </Form.Item>

                    <Form.Item
                      noStyle
                      shouldUpdate={(prevValues, currentValues) => prevValues.split_mode !== currentValues.split_mode}
                    >
                      {({ getFieldValue }) => {
                        const splitMode = getFieldValue('split_mode');
                        if (splitMode === 'fixed') {
                          return (
                            <>
                              <Form.Item
                                name="merchant_amount"
                                label="商家实收金额"
                                rules={[
                                  { required: true, message: '请输入商家实收金额' },
                                  ({ getFieldValue }) => ({
                                    validator(_, value) {
                                      const superiorAmount = getFieldValue('superior_amount');
                                      const totalAmount = getFieldValue('total_amount');
                                      if (value === undefined || value === null || superiorAmount === undefined || superiorAmount === null || totalAmount === undefined || totalAmount === null) return Promise.resolve();
                                      if (Number(value) + Number(superiorAmount) !== Number(totalAmount)) return Promise.reject(new Error('商家金额 + 上级金额 必须等于 商品总金额'));
                                      return Promise.resolve();
                                    },
                                  }),
                                ]}
                              >
                                <InputNumber
                                  placeholder="请输入商家实收金额"
                                  min={0}
                                  precision={2}
                                  style={{ width: '100%' }}
                                />
                              </Form.Item>

                              <Form.Item
                                name="superior_amount"
                                label="上级实收金额"
                                rules={[
                                  { required: true, message: '请输入上级实收金额' },
                                  ({ getFieldValue }) => ({
                                    validator(_, value) {
                                      const merchantAmount = getFieldValue('merchant_amount');
                                      const totalAmount = getFieldValue('total_amount');
                                      if (value === undefined || value === null || merchantAmount === undefined || merchantAmount === null || totalAmount === undefined || totalAmount === null) return Promise.resolve();
                                      if (Number(value) + Number(merchantAmount) !== Number(totalAmount)) return Promise.reject(new Error('商家金额 + 上级金额 必须等于 商品总金额'));
                                      return Promise.resolve();
                                    },
                                  }),
                                ]}
                              >
                                <InputNumber
                                  placeholder="请输入上级实收金额"
                                  min={0}
                                  precision={2}
                                  style={{ width: '100%' }}
                                />
                              </Form.Item>
                            </>
                          );
                        } else if (splitMode === 'ratio') {
                          return (
                            <>
                              <Form.Item
                                name="merchant_ratio"
                                label="商家分成比例 (%)"
                                rules={[
                                  { required: true, message: '请输入商家分成比例' },
                                  ({ getFieldValue }) => ({
                                    validator(_, value) {
                                      const superiorRatio = getFieldValue('superior_ratio');
                                      if (value === undefined || value === null || superiorRatio === undefined || superiorRatio === null) return Promise.resolve();
                                      if (Number(value) + Number(superiorRatio) !== 100) return Promise.reject(new Error('商家比例 + 上级比例 必须等于 100%'));
                                      return Promise.resolve();
                                    },
                                  }),
                                ]}
                              >
                                <InputNumber
                                  placeholder="请输入商家分成比例"
                                  min={0}
                                  max={100}
                                  style={{ width: '100%' }}
                                />
                              </Form.Item>

                              <Form.Item
                                name="superior_ratio"
                                label="上级分成比例 (%)"
                                rules={[
                                  { required: true, message: '请输入上级分成比例' },
                                  ({ getFieldValue }) => ({
                                    validator(_, value) {
                                      const merchantRatio = getFieldValue('merchant_ratio');
                                      if (value === undefined || value === null || merchantRatio === undefined || merchantRatio === null) return Promise.resolve();
                                      if (Number(value) + Number(merchantRatio) !== 100) return Promise.reject(new Error('商家比例 + 上级比例 必须等于 100%'));
                                      return Promise.resolve();
                                    },
                                  }),
                                ]}
                              >
                                <InputNumber
                                  placeholder="请输入上级分成比例"
                                  min={0}
                                  max={100}
                                  style={{ width: '100%' }}
                                />
                              </Form.Item>
                            </>
                          );
                        }
                        return null;
                      }}
                    </Form.Item>
                  </>
                );
              } else if (type === 'general') {
                return (
                  <Form.Item
                    name="rebate_ratio"
                    label="上级返佣比例 (%)"
                    rules={[{ required: true, message: '请输入上级返佣比例' }]}
                  >
                    <InputNumber
                      placeholder="请输入上级返佣比例"
                      min={0}
                      max={100}
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                );
              }
              return null;
            }}
          </Form.Item>

          <Form.Item name="is_active" label="上架状态" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ProductsPage;
